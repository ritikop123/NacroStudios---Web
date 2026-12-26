# NacroStudios

The NacroStudios website: Minecraft server setups, plugins, menus and optimizations, with a client area for purchases and licences.

Built with Next.js, React and TypeScript.

```sh
npm install
npm run dev        # http://localhost:3000
npm run build && npm start
npm run lint && npm run typecheck
npm test
```

- `src/content/site.ts` holds the home page wording, product points and questions.
- `src/content/products.ts` holds the two shop categories. The products are in the database and are edited at `/admin/products`. The six from `database/migrations/004_first_products.sql` are made up: replace or delete them before launch.
- `src/content/blocks.ts` describes what a product's page is made of. Admins write it in `src/components/admin/RichEditor.tsx`, `src/lib/description.ts` checks it, and `src/components/Blocks.tsx` shows it.
- `src/app/admin` is the admin dashboard: orders, users, products and who is an admin. Every page and every action there calls `requireAdmin()`. Uploaded pictures are kept in the database and served from `/media/<id>`.
- `src/app/globals.css` holds the colours, type and layout.
- `src/components/Story.tsx` lays out the opening and the product sections.
- `public/pictures` holds the cutout pictures of the chapters.
- `src/components/AccountForm.tsx` is the login and register page; its wording, including everything the character says, is in `src/content/account.ts`. `src/lib/password.ts` judges how strong a password is.
- `scripts/pictures/desk.js` and `servers.js` are the 3D scenes behind the Server setups and Optimizations pictures. `node scripts/pictures/draw.mjs <desk|servers>` redraws one. `keeper.js` is the login and register character, drawn once per pose: `draw.mjs keeper 48 <wave|point|hide|peek|cheer>`.
- `scripts/pictures/products.js` draws the example products: `draw.mjs products 48 <crates|claims|shops|survival|lobby|arena>`. Add `-close` to a name for the wide picture on its own page.
- `scripts/pictures/edges.mjs` draws the block terrain between the home page sections.

## Accounts

`src/app/actions.ts` registers, logs in and logs out. `src/lib/session.ts` says who is logged in (`getUser`, `requireUser`, `requireAdmin`), and `src/lib/db.ts` runs the queries. Nothing sends email yet, so addresses are not confirmed and there is no "forgot password".

`npm run dev` starts a small database of its own, kept in `.nacrostudios-dev` in your home folder, so nothing else has to be installed. Delete that folder to start empty. While it runs, `npm run admin -- name@example.com` makes a registered account an admin there. For the real site, run `bash make-admin.sh name@example.com` in `/root/nacro-setup` on the server.

## Downloads and updates

Admins upload the jar or zip while adding or editing a product, or at `/admin/products/<id>/updates`, with a version number and what changed. The newest one is the download; the older ones stay available until deleted. Everyone sees the versions on the product's page. The client area offers the files to the accounts that own the product (`src/lib/releases.ts`): a paid order, a free one, or a licence given by hand, unless it was refunded, paused or revoked.

Files are kept in the database, in pieces of 0.5 MB that the browser sends and puts together itself, because Cloudflare's free plan gives one request 10 ms of processor time. The most is 500 MB per file (`src/content/files.ts`).

## Tools

`src/content/tools.ts` lists the free tools at `/tools` and holds their words. The first is the Pack Converter (`/tools/pack-converter`), which turns a Nexo pack, or a pack with only models, into one for NacroPacks.

It runs entirely in the visitor's browser, and must stay that way because many packs are paid: no uploads, and no analytics or error reports that hold a file name. `src/lib/converter/worker.ts` runs in a Web Worker and does the work: `archive.ts` opens the zip or RAR within the limits, `project.ts` finds out what it is and writes the new zip, `nexo.ts` knows the configs, and `resources.ts` checks models and textures. `src/components/converter` is the page. `node scripts/vanilla-names.mjs` updates the list of Minecraft's own files and items after a new Minecraft version. The tests are in `tests/converter`.

## Crypto payments

`src/content/coins.ts` holds the coins and the public addresses customers pay to. A coin without an address is not offered. Never put a private key or recovery phrase there.

Everyone pays to the same address, so each payment asks for an amount of its own, a little above the price. `src/lib/chains.ts` reads public explorers and nodes, and `src/lib/payments.ts` matches what arrived to an order, marks it paid and hands out the licences. It runs every minute (`worker.mjs`, times in `wrangler.jsonc`) and while a payment page is open. A customer can also paste the transaction ID, which is accepted by itself when the amount is within 10%. What does not match, such as a wrong amount or a second payment, waits for an admin at `/admin/payments`.

It all works without keys. These optional Worker secrets raise the limits of the services it reads: `TRONGRID_API_KEY`, `BSC_RPC_URL` (a node that allows `eth_getLogs`) and `SOLANA_RPC_URL`.

## Cloudflare

The site is built for Cloudflare Workers with [OpenNext](https://opennext.js.org/cloudflare) and reaches the database through Hyperdrive (`wrangler.jsonc`). `npm run preview` runs that build locally against `npm run dev`'s database, and `npm run deploy` puts it online.

Cloudflare also deploys by itself when the production branch changes (Workers Builds, Worker `nacrostudios---web`). Its settings under Settings > Build must be: build command `npx opennextjs-cloudflare build`, deploy command `npx wrangler deploy`. Without the build command the deploy stops, because nothing has been built.

## Database

PostgreSQL. `database/migrations` holds the tables, and `database/migrate.sh` applies the files a database does not have yet. Add a new numbered file for each change instead of editing one that has been applied.

`sudo bash database/check.sh` shows what already runs on a server and changes nothing. `sudo bash database/setup.sh` gives the site its own PostgreSQL cluster on the server, next to anything already there, and applies new migrations when run again. `bash database/paste.sh` prints all of it as one block to paste into the server.

There are two database accounts: `nacro_owner` owns the tables and cannot sign in, and the website signs in as `nacro_web`, which can read and write rows but not change the tables. No passwords belong in this repository.
