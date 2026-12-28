# Plugin licences

How the website hands out and checks licences for plugins that need one (such as **NacroPacks** and **DupeDetective**).

The flow is the same one DupeDetective already uses, moved into this website so everything lives in
one place: the licence keys and the servers they run on are kept in the `nacro` database, and
customers manage them in the **Client area** instead of a separate portal.

## How it works

1. A customer buys a plugin (checkout is not built yet — for now an admin grants a licence by hand at
   **/admin/licences**). This creates a **licence key** in the database, tied to their account.
2. The customer opens the **Client area**, copies their key into the plugin's config (`plugins/NacroPacks/license.yml` for **NacroPacks**, or `config.yml` for **DupeDetective**), and adds
   their server's **IP and port** (up to the licence's server limit).
3. When their Minecraft server starts, the plugin sends the website the key + its port (plus `product`, e.g. `"nacropacks"`, for multi-product plugins). The website
   reads the server's real IP from Cloudflare's `CF-Connecting-IP` header, checks the key, product slug, status, IP
   and port, and replies with a **signed** yes/no (Ed25519). The plugin trusts only replies signed by
   our key, so a fake licence server can't unlock it.
4. The plugin keeps the signed "yes" on disk. If the website is ever unreachable at startup, the
   plugin keeps working for a few days on that saved copy (offline grace), then stops.
5. Pausing or revoking a licence at **/admin/licences** takes effect on the customer's next restart —
   it never cuts off a game that is already running.

The check endpoint is **`POST /api/licence/check`** (`https://nacrostudios.com/api/licence/check`, hardcoded and TLS SPKI-pinned inside **NacroPacks**, so `plugins/NacroPacks/license.yml` contains only `license.key`). Every check is logged (`licence_checks`) and evaluated for 24h IP spread, IP/port slot churn, and simultaneous distant geolocations, surfacing flags and auto-pauses at **/admin/licences**.

## One-time setup

1. **Make the signing keys** (once, on your own machine):

   ```
   node scripts/licence-keys.mjs
   ```

   It shows the **public** key on screen and copies the **private** key to your clipboard — the
   private key is never printed, so you can't paste it somewhere public by accident. (If there's no
   clipboard, it writes the private key to a git-ignored `.env.local` instead.)

2. **Bake the public key into the plugin.**
   - In **NacroPacks**:

     ```
     bake-key.bat "<the public key>"
     ```
     (or `./bake-key.sh "<the public key>"`), then run `gradlew clean build` to seal `NacroPacks-4.1.1.jar`.

   - In **DupeDetective**:

     ```
     ./bake-key.sh "<the public key>"
     ```
     Then build and sell the resulting `-secure.jar`.

3. **Give the website the private key** (it's on your clipboard from step 1).
   - On Cloudflare (live): the Worker's **Settings → Variables and Secrets → Add**, name it
     `LICENCE_PRIVATE_KEY`, paste the private key, mark it a Secret, and save. (Or
     `npx wrangler secret put LICENCE_PRIVATE_KEY` and paste it.)
   - For `npm run dev`: put it in a git-ignored `.env.local` file in the project root:

     ```
     LICENCE_PRIVATE_KEY=<the private key>
     ```

   - For `npm run preview` (the Cloudflare runtime locally): put the same line in a git-ignored
     `.dev.vars` file next to `wrangler.jsonc`.

Keep the private key secret and backed up. If it is lost, every sold copy baked with the matching
public key stops renewing — make a new pair and rebuild the plugin.

## Which products need a licence

A product needs a licence when its **server limit** is set (in the product editor). Products with no
server limit are sold without one. A licence's server limit is copied from the product when the
licence is created.

## Notes

- The signed reply is tied to the exact key, server IP and port, so it can't be moved to another
  server or forged.
- Offline grace is 7 days (`LICENCE_TTL_DAYS` in `src/lib/licence-check.ts`), matching the plugin's
  default.
- A genuine outage (missing key, database down) is answered with a non-JSON 503 on purpose, so the
  plugin treats the website as unreachable and falls back to offline grace rather than stopping.
- `issueLicencesForOrder(orderId)` in `src/lib/licence.ts` is what the checkout will call once a
  payment is confirmed; it is safe to call more than once for the same order.
