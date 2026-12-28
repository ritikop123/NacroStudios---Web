// Makes the Ed25519 key pair the licence system signs with.
//
//   node scripts/licence-keys.mjs
//
// It shows ONLY the PUBLIC key on screen and copies the PRIVATE key to your clipboard, so the
// private key is never printed where it could be pasted or logged by accident.
//
//   • PUBLIC key  — shown here. Bake it into the DupeDetective plugin (./bake-key.sh "<public key>").
//   • PRIVATE key — now on your clipboard. Paste it straight into the LICENCE_PRIVATE_KEY secret on
//                   the Cloudflare Worker (Settings > Variables and Secrets), or into a git-ignored
//                   .env.local (for `npm run dev`) / .dev.vars (for `npm run preview`). Never paste it
//                   into a chat or commit it.
//
// If you ever expose a private key, treat that pair as burned: run this again for a fresh pair, set
// the new secret, and rebuild the plugin with the new public key.
import { generateKeyPairSync } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';

const { publicKey, privateKey } = generateKeyPairSync('ed25519');
const pub = publicKey.export({ type: 'spki', format: 'der' }).toString('base64');
const priv = privateKey.export({ type: 'pkcs8', format: 'der' }).toString('base64');

/** Copies text to the OS clipboard without echoing it. Returns true on success. */
function toClipboard(text) {
  const tries = process.platform === 'win32'
    ? [['clip']]
    : process.platform === 'darwin'
      ? [['pbcopy']]
      : [['wl-copy'], ['xclip', '-selection', 'clipboard'], ['xsel', '--clipboard', '--input']];
  for (const [cmd, ...args] of tries) {
    const result = spawnSync(cmd, args, { input: text });
    if (!result.error && result.status === 0) return true;
  }
  return false;
}

console.log('\n=== PUBLIC key — safe to share; bake this into the plugin ===');
console.log('Run in the DupeDetective plugin project:  ./bake-key.sh "' + pub + '"\n');

if (toClipboard(priv)) {
  console.log('=== PRIVATE key — copied to your clipboard (NOT shown here) ===');
  console.log('Paste it now into the Cloudflare Worker secret named LICENCE_PRIVATE_KEY.');
  console.log('(For local testing, paste it into a git-ignored .env.local as LICENCE_PRIVATE_KEY=...)');
  console.log('Keep it secret. Do not paste it into any chat.\n');
} else {
  // No clipboard available: write it to the git-ignored .env.local rather than print it.
  writeFileSync('.env.local', 'LICENCE_PRIVATE_KEY=' + priv + '\n', { flag: 'a' });
  console.log('=== PRIVATE key — written to .env.local (git-ignored), NOT shown here ===');
  console.log('Open .env.local, copy the LICENCE_PRIVATE_KEY value, and paste it into the Cloudflare');
  console.log('Worker secret named LICENCE_PRIVATE_KEY. Keep it secret; do not paste it into any chat.\n');
}
