import { extractCheckGeo } from '@/lib/licence-abuse';
import { checkLicence, type CheckRequest } from '@/lib/licence-check';

// The plugin on a customer's Minecraft server calls this when it starts, and every few hours after.
// It sends { key, port, nonce, v, product, cap }; we reply with a signed yes/no (+ signed functional
// secret when cap=1). Cloudflare sets CF-Connecting-IP and geolocation metadata that callers can't forge.

const asRequest = (body: unknown): CheckRequest | null => {
  if (!body || typeof body !== 'object') return null;
  const { key, port, nonce, v, product, cap } = body as Record<string, unknown>;
  if (typeof key !== 'string' || typeof nonce !== 'string') return null;
  const asPort = typeof port === 'number' ? port : Number.parseInt(String(port), 10);
  if (!Number.isInteger(asPort)) return null;
  const cleanProduct = typeof product === 'string' && product.trim() ? product.trim().toLowerCase() : undefined;
  const cleanCap = cap === 1 || cap === '1' ? 1 : undefined;
  return {
    key,
    port: asPort,
    nonce,
    version: typeof v === 'string' ? v : undefined,
    product: cleanProduct,
    cap: cleanCap,
  };
};

export async function POST(request: Request) {
  let parsed: CheckRequest | null;
  try {
    parsed = asRequest(await request.json());
  } catch {
    parsed = null;
  }
  if (!parsed) return Response.json({ ok: false, reason: 'bad request' });

  // Cloudflare's header is authoritative in production; x-forwarded-for only helps local testing.
  const ip = (request.headers.get('cf-connecting-ip') ?? request.headers.get('x-forwarded-for')?.split(',')[0] ?? '').trim();
  if (!ip) return Response.json({ ok: false, reason: 'bad request' });
  const geo = extractCheckGeo(request);

  try {
    return Response.json(await checkLicence(parsed, ip, geo));
  } catch (error) {
    // A missing signing key or a database hiccup. Reply with a NON-JSON body on purpose: the plugin
    // can't parse it, so it treats us as unreachable and falls back to its offline grace, keeping the
    // customer's server running for a few days — instead of a JSON "no", which would stop it at once.
    console.error('Licence check failed:', error);
    return new Response('temporarily unavailable', { status: 503, headers: { 'content-type': 'text/plain' } });
  }
}

// A plain GET is handy for a quick "is it up?" check, and makes a misconfigured URL obvious.
export function GET() {
  return Response.json({ ok: false, reason: 'POST a licence check here' }, { status: 405 });
}
