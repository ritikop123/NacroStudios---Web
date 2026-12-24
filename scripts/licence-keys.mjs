// Makes the Ed25519 key pair the licence system signs with.
//
//   node scripts/licence-keys.mjs
//
// It prints two things:
//   • a PUBLIC key  — you bake this into the DupeDetective plugin (./bake-key.sh "<public key>"),
//                     so the plugin trusts only grants this website signs.
//   • a PRIVATE key — the website signs with this. Keep it secret. Set it as LICENCE_PRIVATE_KEY,
//                     on Cloudflare (`npx wrangler secret put LICENCE_PRIVATE_KEY`); for local
//                     testing, in a git-ignored .env.local (for `npm run dev`) or .dev.vars
//                     (for `npm run preview`).
//
// Run it once and keep the output safe. If you lose the private key, every sold copy that was baked
// with the matching public key stops renewing its licence, so make a new pair and rebuild the plugin.
import { generateKeyPairSync } from 'node:crypto';

const { publicKey, privateKey } = generateKeyPairSync('ed25519');
const pub = publicKey.export({ type: 'spki', format: 'der' }).toString('base64');
const priv = privateKey.export({ type: 'pkcs8', format: 'der' }).toString('base64');

console.log('\n=== PUBLIC key — bake this into the plugin ===');
console.log('Run in the DupeDetective plugin project:  ./bake-key.sh "' + pub + '"');
console.log('\n=== PRIVATE key — keep this secret ===');
console.log('Set it on Cloudflare:   npx wrangler secret put LICENCE_PRIVATE_KEY');
console.log('(paste the line below when it asks for the value)');
console.log(priv);
console.log('\nFor `npm run dev`, create a git-ignored .env.local in the project root with:');
console.log('LICENCE_PRIVATE_KEY=' + priv);
console.log('(For `npm run preview`, put the same line in a .dev.vars file next to wrangler.jsonc.)');
console.log('\nDo not commit the private key, .env.local or .dev.vars to git.\n');
