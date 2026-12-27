import 'server-only';
import { isIP } from 'node:net';
import { query, transaction } from './db';

export type CheckGeo = {
  country: string | null;
  latitude: number | null;
  longitude: number | null;
};

export type AbuseFlag = {
  kind: 'high_ip_spread' | 'excessive_slot_flips' | 'simultaneous_distant_geo';
  summary: string;
  at: string;
  severe: boolean;
};

export type AbuseEvaluation = {
  flagged: boolean;
  autoPaused: boolean;
  flags: AbuseFlag[];
};

const pgCode = (error: unknown): string | undefined => (error as { code?: string } | null)?.code;
const isMissingSchema = (error: unknown): boolean => {
  const c = pgCode(error);
  return c === '42P01' || c === '42703';
};

/** Reads Cloudflare geolocation metadata from `request.cf` or `CF-IP*` headers when present. */
export function extractCheckGeo(request: Request): CheckGeo {
  const cf = (request as Request & { cf?: { country?: unknown; latitude?: unknown; longitude?: unknown } }).cf;
  const rawCountry = (typeof cf?.country === 'string' ? cf.country : request.headers.get('cf-ipcountry') ?? '').trim().toUpperCase();
  const country = /^[A-Z]{2}$/.test(rawCountry) && rawCountry !== 'XX' && rawCountry !== 'T1' ? rawCountry : null;

  const rawLat = typeof cf?.latitude === 'string' || typeof cf?.latitude === 'number'
    ? Number(cf.latitude)
    : Number.parseFloat(request.headers.get('cf-iplatitude') ?? '');
  const rawLon = typeof cf?.longitude === 'string' || typeof cf?.longitude === 'number'
    ? Number(cf.longitude)
    : Number.parseFloat(request.headers.get('cf-iplongitude') ?? '');

  const hasCoords = Number.isFinite(rawLat) && Number.isFinite(rawLon)
    && rawLat >= -90 && rawLat <= 90 && rawLon >= -180 && rawLon <= 180;

  return {
    country,
    latitude: hasCoords ? rawLat : null,
    longitude: hasCoords ? rawLon : null,
  };
}

/** Great-circle distance in kilometres between two WGS84 coordinates. */
export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2
    + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/** Logs a client-area server slot change so rapid IP/port slot churn can be spotted. */
export async function recordLicenceSlotEvent(
  licenceId: string,
  action: 'add' | 'edit' | 'remove',
  ip?: string | null,
  port?: number | null,
): Promise<void> {
  const safeIp = ip && isIP(ip) ? ip : null;
  const safePort = port && Number.isInteger(port) && port >= 1 && port <= 65535 ? port : null;
  try {
    await query(
      'insert into licence_slot_events (licence_id, action, ip, port) values ($1, $2, $3::inet, $4)',
      [licenceId, action, safeIp, safePort],
    );
  } catch (error) {
    if (!isMissingSchema(error)) {
      console.error('Failed recording slot event:', error);
      return;
    }
    await query(
      'insert into activity (action, subject, details) values ($1, $2, $3)',
      ['licence.slot_change', `licence:${licenceId}`, JSON.stringify({ action, ip: safeIp, port: safePort })],
    ).catch(() => {});
  }
}

type RecentCheckRow = {
  ip: string;
  port: number;
  country: string | null;
  latitude: number | null;
  longitude: number | null;
  ageMinutes: number;
};

/**
 * Logs one `/api/licence/check` call and evaluates 24h sliding-window abuse rules when the key
 * belongs to a real licence. Normal single-server (or N-slot) operation never crosses these bounds.
 */
export async function recordAndEvaluateLicenceCheck(entry: {
  licenceId: string | null;
  licenceKey: string;
  serverLimit: number;
  currentStatus: string;
  ip: string;
  port: number;
  geo: CheckGeo;
  product?: string;
  version?: string;
  allowed: boolean;
  reason?: string;
}): Promise<AbuseEvaluation> {
  const cleanIp = isIP(entry.ip) ? entry.ip : null;
  const cleanPort = Number.isInteger(entry.port) && entry.port >= 1 && entry.port <= 65535 ? entry.port : 25565;
  const safeKey = entry.licenceKey.slice(0, 80);

  if (!cleanIp) {
    return { flagged: false, autoPaused: false, flags: [] };
  }

  let useFallback = false;
  try {
    await query(
      `insert into licence_checks (licence_id, licence_key, ip, port, country, latitude, longitude, product, version, allowed, reason)
       values ($1, $2, $3::inet, $4, $5, $6, $7, $8, $9, $10, $11)`,
      [
        entry.licenceId,
        safeKey,
        cleanIp,
        cleanPort,
        entry.geo.country,
        entry.geo.latitude,
        entry.geo.longitude,
        entry.product ?? null,
        entry.version?.slice(0, 40) ?? null,
        entry.allowed,
        entry.reason?.slice(0, 200) ?? null,
      ],
    );
  } catch (error) {
    if (!isMissingSchema(error)) {
      console.error('Failed logging licence check:', error);
      return { flagged: false, autoPaused: false, flags: [] };
    }
    useFallback = true;
    await query(
      'insert into activity (action, subject, details) values ($1, $2, $3)',
      [
        'licence.check',
        entry.licenceId ? `licence:${entry.licenceId}` : `licence_key:${safeKey}`,
        JSON.stringify({
          key: safeKey,
          ip: cleanIp,
          port: cleanPort,
          country: entry.geo.country,
          lat: entry.geo.latitude,
          lon: entry.geo.longitude,
          product: entry.product ?? null,
          v: entry.version?.slice(0, 40) ?? null,
          allowed: entry.allowed,
          reason: entry.reason?.slice(0, 160) ?? null,
        }),
      ],
    ).catch(() => {});
  }

  if (!entry.licenceId) {
    return { flagged: false, autoPaused: false, flags: [] };
  }

  const limit = Math.max(1, entry.serverLimit || 1);
  let recentChecks: RecentCheckRow[] = [];
  let slotChanges24h = 0;
  let existingFlags: AbuseFlag[] = [];

  if (!useFallback) {
    try {
      const [meta] = await query<{ clearedAt: Date | null; flags: AbuseFlag[] }>(
        'select flags_cleared_at as "clearedAt", abuse_flags as flags from licences where id = $1',
        [entry.licenceId],
      );
      const sinceClause = meta?.clearedAt ? 'greatest(now() - interval \'24 hours\', $2::timestamptz)' : 'now() - interval \'24 hours\'';
      const params: unknown[] = meta?.clearedAt ? [entry.licenceId, meta.clearedAt] : [entry.licenceId];
      existingFlags = Array.isArray(meta?.flags) ? meta.flags : [];

      recentChecks = await query<RecentCheckRow>(
        `select host(ip) as ip, port, country, latitude, longitude,
           extract(epoch from (now() - created_at)) / 60.0 as "ageMinutes"
         from licence_checks
         where licence_id = $1 and created_at >= ${sinceClause}
         order by created_at desc limit 500`,
        params,
      );

      const [slotRow] = await query<{ count: number }>(
        `select count(*)::int as count from licence_slot_events
         where licence_id = $1 and created_at >= ${sinceClause}`,
        params,
      );
      slotChanges24h = slotRow?.count ?? 0;
    } catch (error) {
      if (!isMissingSchema(error)) throw error;
      useFallback = true;
    }
  }

  if (useFallback) {
    const subject = `licence:${entry.licenceId}`;
    const [cleared] = await query<{ at: Date }>(
      `select created_at as at from activity
       where subject = $1 and action = 'admin.licence.flag_cleared'
       order by created_at desc limit 1`,
      [subject],
    );
    const params: unknown[] = cleared?.at ? [subject, cleared.at] : [subject];
    const sinceSql = cleared?.at ? 'greatest(now() - interval \'24 hours\', $2::timestamptz)' : 'now() - interval \'24 hours\'';

    const rawChecks = await query<{ details: Record<string, unknown>; ageMinutes: number }>(
      `select details, extract(epoch from (now() - created_at)) / 60.0 as "ageMinutes"
       from activity
       where subject = $1 and action = 'licence.check' and created_at >= ${sinceSql}
       order by created_at desc limit 500`,
      params,
    );
    recentChecks = rawChecks
      .filter((r) => typeof r.details?.ip === 'string')
      .map((r) => ({
        ip: String(r.details.ip),
        port: Number(r.details.port) || 25565,
        country: typeof r.details.country === 'string' ? r.details.country : null,
        latitude: typeof r.details.lat === 'number' ? r.details.lat : null,
        longitude: typeof r.details.lon === 'number' ? r.details.lon : null,
        ageMinutes: Number(r.ageMinutes) || 0,
      }));

    const [slotRow] = await query<{ count: number }>(
      `select count(*)::int as count from activity
       where subject = $1 and action = 'licence.slot_change' and created_at >= ${sinceSql}`,
      params,
    );
    slotChanges24h = slotRow?.count ?? 0;

    const [lastFlag] = await query<{ details: { flags?: AbuseFlag[] } }>(
      `select details from activity
       where subject = $1 and action = 'licence.flagged' and created_at >= ${sinceSql}
       order by created_at desc limit 1`,
      params,
    );
    existingFlags = Array.isArray(lastFlag?.details?.flags) ? lastFlag.details.flags : [];
  }

  const nowIso = new Date().toISOString();
  const evaluatedFlags = evaluateWindowRules(limit, recentChecks, slotChanges24h, nowIso);
  if (!evaluatedFlags.length) {
    return { flagged: existingFlags.length > 0, autoPaused: false, flags: existingFlags };
  }

  // Merge by kind so each distinct rule holds its latest summary without duplicating forever.
  const mergedByKind = new Map<AbuseFlag['kind'], AbuseFlag>();
  for (const prev of existingFlags) mergedByKind.set(prev.kind, prev);
  for (const next of evaluatedFlags) mergedByKind.set(next.kind, next);
  const merged = Array.from(mergedByKind.values());

  const shouldAutoPause = merged.some((f) => f.severe) && entry.currentStatus === 'active';
  const summaryReasons = merged.map((f) => f.summary).join('; ');

  if (!useFallback) {
    await transaction(async (run) => {
      if (shouldAutoPause) {
        await run(
          `update licences
           set abuse_flags = $2::jsonb,
               flagged_at = coalesce(flagged_at, now()),
               auto_paused_at = now(),
               status = 'suspended'
           where id = $1`,
          [entry.licenceId, JSON.stringify(merged)],
        );
        await run(
          'insert into activity (action, subject, details) values ($1, $2, $3)',
          ['admin.licence.autopaused', `licence:${entry.licenceId}`, JSON.stringify({ status: 'suspended', name: entry.licenceKey, reasons: summaryReasons })],
        );
      } else {
        await run(
          `update licences
           set abuse_flags = $2::jsonb,
               flagged_at = coalesce(flagged_at, now())
           where id = $1`,
          [entry.licenceId, JSON.stringify(merged)],
        );
      }
    });
  } else {
    if (shouldAutoPause) {
      await query('update licences set status = \'suspended\' where id = $1 and status = \'active\'', [entry.licenceId]);
      await query(
        'insert into activity (action, subject, details) values ($1, $2, $3)',
        ['admin.licence.autopaused', `licence:${entry.licenceId}`, JSON.stringify({ status: 'suspended', name: entry.licenceKey, reasons: summaryReasons })],
      ).catch(() => {});
    }
    await query(
      'insert into activity (action, subject, details) values ($1, $2, $3)',
      ['licence.flagged', `licence:${entry.licenceId}`, JSON.stringify({ flags: merged, autoPaused: shouldAutoPause })],
    ).catch(() => {});
  }

  return { flagged: true, autoPaused: shouldAutoPause, flags: merged };
}

function evaluateWindowRules(
  serverLimit: number,
  recentChecks: RecentCheckRow[],
  slotChanges24h: number,
  nowIso: string,
): AbuseFlag[] {
  const out: AbuseFlag[] = [];

  // 1. Distinct IPs within 24h vs allowed server slots + slack.
  const distinctIps24h = new Set(recentChecks.map((r) => r.ip)).size;
  const flagIpThreshold = serverLimit + 2; // e.g. limit 1 -> >3 distinct IPs (4+) flags
  const pauseIpThreshold = Math.max(serverLimit * 3 + 2, serverLimit + 5); // e.g. limit 1 -> >=6 auto-pauses
  if (distinctIps24h > flagIpThreshold) {
    const severe = distinctIps24h >= pauseIpThreshold;
    out.push({
      kind: 'high_ip_spread',
      summary: `${distinctIps24h} distinct IPs in 24h (limit ${serverLimit})`,
      at: nowIso,
      severe,
    });
  }

  // 2. Rapid IP/port flipping or client-area slot churn within 24h.
  const distinctEndpoints24h = new Set(recentChecks.map((r) => `${r.ip}:${r.port}`)).size;
  const flagSlotChanges = serverLimit * 3 + 2; // limit 1 -> >5 slot edits in 24h
  const pauseSlotChanges = serverLimit * 6 + 4; // limit 1 -> >=10 slot edits in 24h
  const flagEndpoints = serverLimit * 2 + 2; // limit 1 -> >4 distinct ip:port endpoints in 24h
  const pauseEndpoints = serverLimit * 4 + 4; // limit 1 -> >=8 distinct ip:port endpoints in 24h

  if (slotChanges24h > flagSlotChanges || distinctEndpoints24h > flagEndpoints) {
    const severe = slotChanges24h >= pauseSlotChanges || distinctEndpoints24h >= pauseEndpoints;
    const detail = slotChanges24h > flagSlotChanges
      ? `${slotChanges24h} slot changes in 24h`
      : `${distinctEndpoints24h} IP:port endpoints in 24h`;
    out.push({
      kind: 'excessive_slot_flips',
      summary: detail,
      at: nowIso,
      severe,
    });
  }

  // 3. Simultaneous / near-simultaneous checks from far-apart geolocations (30-minute window).
  const window30m = recentChecks.filter((r) => r.ageMinutes <= 30);
  const byIp30m = new Map<string, RecentCheckRow>();
  for (const row of window30m) {
    if (!byIp30m.has(row.ip)) byIp30m.set(row.ip, row);
  }

  if (byIp30m.size > serverLimit) {
    const geoRows = Array.from(byIp30m.values());
    let maxKm = 0;
    let pairLabel = '';
    for (let i = 0; i < geoRows.length; i += 1) {
      for (let j = i + 1; j < geoRows.length; j += 1) {
        const a = geoRows[i];
        const b = geoRows[j];
        if (a.latitude !== null && a.longitude !== null && b.latitude !== null && b.longitude !== null) {
          const km = haversineKm(a.latitude, a.longitude, b.latitude, b.longitude);
          if (km > maxKm) {
            maxKm = km;
            pairLabel = `${a.country ?? a.ip} ↔ ${b.country ?? b.ip} (${Math.round(km).toLocaleString('en-US')} km)`;
          }
        }
      }
    }

    const countries15m = Array.from(
      new Set(
        window30m
          .filter((r) => r.ageMinutes <= 15 && r.country)
          .map((r) => r.country as string),
      ),
    );

    if (maxKm >= 1500) {
      const severe = byIp30m.size >= serverLimit + 3;
      out.push({
        kind: 'simultaneous_distant_geo',
        summary: `Distant geos within 30m: ${pairLabel}`,
        at: nowIso,
        severe,
      });
    } else if (countries15m.length > serverLimit) {
      const severe = countries15m.length >= serverLimit + 3 && byIp30m.size >= serverLimit + 3;
      out.push({
        kind: 'simultaneous_distant_geo',
        summary: `Simultaneous countries within 15m: ${countries15m.slice(0, 5).join(', ')}`,
        at: nowIso,
        severe,
      });
    }
  }

  return out;
}

/** Clears abuse flags on a licence (and optionally resumes it if suspended). */
export async function clearLicenceAbuseFlags(
  licenceId: string,
  adminUserId: string,
  resume: boolean,
): Promise<boolean> {
  try {
    const [updated] = await query<{ id: string }>(
      `update licences
       set abuse_flags = '[]'::jsonb,
           flagged_at = null,
           auto_paused_at = null,
           flags_cleared_at = now(),
           status = case when $2 and status = 'suspended' then 'active' else status end
       where id = $1
       returning id::text`,
      [licenceId, resume],
    );
    if (!updated) return false;
  } catch (error) {
    if (!isMissingSchema(error)) throw error;
    if (resume) {
      const [updated] = await query<{ id: string }>(
        'update licences set status = \'active\' where id = $1 and status = \'suspended\' returning id::text',
        [licenceId],
      );
      if (!updated) {
        const [exists] = await query<{ id: string }>('select id::text from licences where id = $1', [licenceId]);
        if (!exists) return false;
      }
    }
  }

  await query(
    'insert into activity (user_id, action, subject, details) values ($1, $2, $3, $4)',
    [adminUserId, 'admin.licence.flag_cleared', `licence:${licenceId}`, JSON.stringify({ status: resume ? 'active' : 'cleared' })],
  );
  return true;
}
