import 'server-only';
import { createHash } from 'node:crypto';
import { getCloudflareContext } from '@opennextjs/cloudflare';
import { query } from './db';
import { type CheckGeo, recordAndEvaluateLicenceCheck } from './licence-abuse';

// How long a signed "yes" stays good while the plugin can't reach us again (offline grace, in days).
// The plugin keeps the signed reply on disk and runs on it for up to this long if the site is down,
// then stops. It can't be back-dated: the reply is signed and dated. 7 days matches the plugin's default.
export const LICENCE_TTL_DAYS = 7;

// Server-only functional pack capability secret for NacroPacks (never embedded in the plugin binary).
// Blinded per licence key + per-licence salt and covered by the Ed25519 grant signature so patching
// the plugin's boolean check to "return true" without a valid signed reply leaves packs broken.
const NACROPACKS_PACK_SECRET = BigInt('0xA64D9E27C18B53F9');

export type CheckRequest = {
  key: string;
  port: number;
  nonce: string;
  version?: string;
  product?: string;
  cap?: number;
};

export type CheckResult =
  | { ok: false; reason: string }
  | {
      ok: true;
      product?: string;
      ip: string;
      port: number;
      issued: number;
      ttlDays: number;
      nonce: string;
      cap?: string;
      sig: string;
    };

/** Computes a per-licence blinded capability token `<8-hex-salt>:<16-hex-blindedKey>` for NacroPacks. */
export function buildSignedPackCapability(licenceId: string, licenceKey: string): string {
  const saltHex = createHash('sha256')
    .update(`nacropacks:lic-salt:v1:${licenceId}:${licenceKey}`)
    .digest('hex')
    .slice(0, 8);
  const maskBuf = createHash('sha256')
    .update(`nacropacks:cap-mask:v1:${licenceKey}:${saltHex}`)
    .digest();
  const mask64 = maskBuf.readBigUInt64BE(0);
  const blinded64 = (NACROPACKS_PACK_SECRET ^ mask64) & BigInt('0xFFFFFFFFFFFFFFFF');
  return `${saltHex}:${blinded64.toString(16).padStart(16, '0')}`;
}

/** The Ed25519 private key (PKCS8, base64) that signs grants. Its public half is baked into the plugin jar. */
async function privateKeyBase64(): Promise<string | null> {
  if (process.env.LICENCE_PRIVATE_KEY) return process.env.LICENCE_PRIVATE_KEY;
  try {
    const { env } = await getCloudflareContext({ async: true });
    return (env as { LICENCE_PRIVATE_KEY?: string }).LICENCE_PRIVATE_KEY ?? null;
  } catch {
    return null;
  }
}

let keyPromise: Promise<CryptoKey> | null = null;
async function signingKey(): Promise<CryptoKey> {
  if (!keyPromise) {
    keyPromise = (async () => {
      const base64 = await privateKeyBase64();
      if (!base64) throw new Error('LICENCE_PRIVATE_KEY is not set, so licences cannot be signed.');
      const der = Uint8Array.from(atob(base64.trim()), (c) => c.charCodeAt(0));
      return crypto.subtle.importKey('pkcs8', der, { name: 'Ed25519' }, false, ['sign']);
    })().catch((error) => {
      keyPromise = null; // let a later request try again once the secret is in place
      throw error;
    });
  }
  return keyPromise;
}

async function sign(message: string): Promise<string> {
  const key = await signingKey();
  const signature = await crypto.subtle.sign({ name: 'Ed25519' }, key, new TextEncoder().encode(message));
  return btoa(String.fromCharCode(...new Uint8Array(signature)));
}

/**
 * Answers one licence check from the plugin. Logs every check, runs 24h abuse detection, decides
 * allow or deny from the database, and — when allowed — signs a reply tied to the exact key,
 * product (if sent), server IP, port, and per-licence functional capability token (if requested).
 */
export async function checkLicence(
  request: CheckRequest,
  ip: string,
  geo: CheckGeo = { country: null, latitude: null, longitude: null },
): Promise<CheckResult> {
  const key = request.key.trim();
  const { port, nonce, product, version } = request;
  if (!key || !nonce || !Number.isInteger(port) || port < 1 || port > 65535) {
    return { ok: false, reason: 'bad request' };
  }

  const [licence] = await query<{
    id: string;
    status: string;
    serverLimit: number;
    expired: boolean;
    productSlug: string;
    productName: string;
  }>(
    `select l.id::text, l.status, l.server_limit as "serverLimit",
       p.slug as "productSlug", p.name as "productName",
       (l.expires_at is not null and l.expires_at < now()) as expired
     from licences l join products p on p.id = l.product_id
     where l.licence_key = $1`,
    [key],
  );

  const deny = async (licenceRow: typeof licence | null, reason: string): Promise<CheckResult> => {
    await recordAndEvaluateLicenceCheck({
      licenceId: licenceRow?.id ?? null,
      licenceKey: key,
      serverLimit: licenceRow?.serverLimit ?? 1,
      currentStatus: licenceRow?.status ?? 'unknown',
      ip,
      port,
      geo,
      product,
      version,
      allowed: false,
      reason,
    });
    return { ok: false, reason };
  };

  if (!licence) return deny(null, 'unknown key');
  if (product && licence.productSlug.toLowerCase() !== product) {
    return deny(licence, `this licence key is for ${licence.productName}, not ${product}`);
  }
  if (licence.status === 'revoked') return deny(licence, 'licence revoked');
  if (licence.status === 'suspended') return deny(licence, 'licence suspended');
  if (licence.expired) return deny(licence, 'licence expired');

  // Is this exact server (IP + port) on the licence? Postgres normalises inet, so forms like
  // a trimmed IPv6 match. A bad IP string would fail the cast; treat that as "not on the licence".
  let matchedServerId: string | null = null;
  try {
    const rows = await query<{ id: string }>(
      'select id::text from licence_servers where licence_id = $1 and ip = $2::inet and port = $3',
      [licence.id, ip, port],
    );
    if (rows.length > 0) matchedServerId = rows[0].id;
  } catch {
    return deny(licence, 'bad request');
  }
  if (!matchedServerId) {
    return deny(licence, `this server (${ip}:${port}) is not on your licence. Add it in your NacroStudios client area.`);
  }

  // Log the check and run server-side abuse detection before signing a grant.
  const abuse = await recordAndEvaluateLicenceCheck({
    licenceId: licence.id,
    licenceKey: key,
    serverLimit: licence.serverLimit,
    currentStatus: licence.status,
    ip,
    port,
    geo,
    product,
    version,
    allowed: true,
  });
  if (abuse.autoPaused) {
    return { ok: false, reason: 'licence suspended' };
  }

  await query('update licence_servers set last_seen_at = now() where id = $1', [matchedServerId]);

  const issued = Date.now();
  if (product) {
    if (request.cap === 1 && product === 'nacropacks') {
      const cap = buildSignedPackCapability(licence.id, key);
      const message = `${key}|${product}|${ip}|${port}|${issued}|${LICENCE_TTL_DAYS}|${nonce}|${cap}`;
      return { ok: true, product, ip, port, issued, ttlDays: LICENCE_TTL_DAYS, nonce, cap, sig: await sign(message) };
    }
    const message = `${key}|${product}|${ip}|${port}|${issued}|${LICENCE_TTL_DAYS}|${nonce}`;
    return { ok: true, product, ip, port, issued, ttlDays: LICENCE_TTL_DAYS, nonce, sig: await sign(message) };
  }
  const message = `${key}|${ip}|${port}|${issued}|${LICENCE_TTL_DAYS}|${nonce}`;
  return { ok: true, ip, port, issued, ttlDays: LICENCE_TTL_DAYS, nonce, sig: await sign(message) };
}
