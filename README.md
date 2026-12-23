# NacroStudios

The NacroStudios website: Minecraft server setups, plugins, menus and optimizations, with a client area for purchases and licences.

Built with Next.js, React and TypeScript.

```sh
npm install
npm run dev        # http://localhost:3000
npm run build && npm start
npm run lint && npm run typecheck
```

- `src/content/site.ts` holds the home page wording, product points and questions.
- `src/content/products.ts` lists what is on `/products/plugins` and `/products/server-setups`. The products, prices and versions there are made up: replace them before launch.
- `src/content/explore/` holds the page behind each product's Explore button. A page is a list of blocks (headings, text, pictures, YouTube videos, lists, steps, tables, config files), in any order; `blocks.ts` lists them all.
- `src/app/globals.css` holds the colours, type and layout.
- `src/components/Story.tsx` lays out the opening and the product sections.
- `public/pictures` holds the cutout pictures of the chapters.
- `src/components/AccountForm.tsx` is the login and register page; its wording, including everything the character says, is in `src/content/account.ts`. `src/lib/password.ts` judges how strong a password is.
- `scripts/pictures/desk.js` and `servers.js` are the 3D scenes behind the Server setups and Optimizations pictures. `node scripts/pictures/draw.mjs <desk|servers>` redraws one. `keeper.js` is the login and register character, drawn once per pose: `draw.mjs keeper 48 <wave|point|hide|peek|cheer>`.
- `scripts/pictures/products.js` draws the example products: `draw.mjs products 48 <crates|claims|shops|survival|lobby|arena>`. Add `-close` to a name for the wide picture on its own page.
- `scripts/pictures/edges.mjs` draws the block terrain between the home page sections.

`/login` and `/register` check what is typed, but accounts are not connected yet: `submit` in `src/components/AccountForm.tsx` is where sign-in goes.


## Database

PostgreSQL. `database/migrations` holds the tables, and `database/migrate.sh` applies the files a database does not have yet. Add a new numbered file for each change instead of editing one that has been applied.

`sudo bash database/check.sh` shows what already runs on a server and changes nothing. `sudo bash database/setup.sh` gives the site its own PostgreSQL cluster on the server, next to anything already there, and applies new migrations when run again. `bash database/paste.sh` prints all of it as one block to paste into the server.

There are two database accounts: `nacro_owner` owns the tables and cannot sign in, and the website signs in as `nacro_web`, which can read and write rows but not change the tables. No passwords belong in this repository.
