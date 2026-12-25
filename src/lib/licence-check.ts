import 'server-only';
import { getCloudflareContext } from '@opennextjs/cloudflare';
import { query } from './db';

// How long a signed "yes" stays good while the plugin can't reach us again (offline grace, in days).
// The plugin keeps the signed reply on disk and runs on it for up to this long if the site is down,
// then stops. It can't be back-dated: the reply is signed and dated. 7 days matches the plugin's default.
export const LICENCE_TTL_DAYS = 7;

export type CheckRequest = { key: string; port: number; nonce: string; version?: string; product?: string };
export type CheckResult =
  | { ok: false; reason: string }
  | { ok: true; product?: string; ip: string; port: number; issued: number; ttlDays: number; nonce: string; sig: string };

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
 * Answers one licence check from the plugin. Decides allow or deny from the database, then — when
 * allowed — signs a reply tied to the exact key, product (if sent), server IP and port, so it can't
 * be forged or reused elsewhere. When `product` is sent, the signed message is
 * `key|product|ip|port|issued|ttlDays|nonce`; otherwise `key|ip|port|issued|ttlDays|nonce` for
 * legacy single-product clients.
 */
export async function checkLicence(request: CheckRequest, ip: string): Promise<CheckResult> {
  const key = request.key.trim();
  const { port, nonce, product } = request;
  if (!key || !nonce || !Number.isInteger(port) || port < 1 || port > 65535) return { ok: false, reason: 'bad request' };

  const [licence] = await query<{ id: string; status: string; expired: boolean; productSlug: string; productName: string }>(
    `select l.id::text, l.status, p.slug as "productSlug", p.name as "productName",
       (l.expires_at is not null and l.expires_at < now()) as expired
     from licences l join products p on p.id = l.product_id
     where l.licence_key = $1`,
    [key],
  );
  if (!licence) return { ok: false, reason: 'unknown key' };
  if (product && licence.productSlug.toLowerCase() !== product) {
    return { ok: false, reason: `this licence key is for ${licence.productName}, not ${product}` };
  }
  if (licence.status === 'revoked') return { ok: false, reason: 'licence revoked' };
  if (licence.status === 'suspended') return { ok: false, reason: 'licence suspended' };
  if (licence.expired) return { ok: false, reason: 'licence expired' };

  // Is this exact server (IP + port) on the licence? Postgres normalises inet, so forms like
  // a trimmed IPv6 match. A bad IP string would fail the cast; treat that as "not on the licence".
  let onLicence = false;
  try {
    const rows = await query<{ id: string }>(
      'select id::text from licence_servers where licence_id = $1 and ip = $2::inet and port = $3',
      [licence.id, ip, port],
    );
    onLicence = rows.length > 0;
    if (onLicence) await query('update licence_servers set last_seen_at = now() where id = $1', [rows[0].id]);
  } catch {
    return { ok: false, reason: 'bad request' };
  }
  if (!onLicence) return { ok: false, reason: `this server (${ip}:${port}) is not on your licence. Add it in your NacroStudios client area.` };

  const issued = Date.now();
  if (product) {
    const message = `${key}|${product}|${ip}|${port}|${issued}|${LICENCE_TTL_DAYS}|${nonce}`;
    return { ok: true, product, ip, port, issued, ttlDays: LICENCE_TTL_DAYS, nonce, sig: await sign(message) };
  }
  const message = `${key}|${ip}|${port}|${issued}|${LICENCE_TTL_DAYS}|${nonce}`;
  return { ok: true, ip, port, issued, ttlDays: LICENCE_TTL_DAYS, nonce, sig: await sign(message) };
}
