# NacroStudios

The NacroStudios website: Minecraft server setups, plugins, menus, custom configs and optimizations, with a client area for purchases and licences.

Built with Next.js, React and TypeScript.

```sh
npm install
npm run dev        # http://localhost:3000
npm run build && npm start
npm run lint && npm run typecheck
```

- `src/content/site.ts` holds the home page wording, camera positions, gallery and questions.
- `src/app/globals.css` holds the colours, type and layout.
- `src/components/world` draws the 3D islands that assemble as you scroll.
- `scripts/world/islands.mjs` describes the islands block by block. After changing it, run `npm run world` to rebuild `public/world`.
- `public/pictures` holds the cutout pictures of the chapters, and a screenshot of each chapter that still has an island, shown when a browser can't draw 3D.
- `scripts/pictures/desk.js` and `servers.js` are the 3D scenes behind the Server setups and Optimizations pictures. `node scripts/pictures/draw.mjs <desk|servers>` redraws one.

To add real pictures to "Our work", put them in `public/work` and edit `work` in `src/content/site.ts`. The pictures there now are samples and are labelled as such.

`/login` and `/register` are linked but not built yet.

