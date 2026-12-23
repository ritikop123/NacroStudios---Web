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
- `public/pictures` holds a screenshot of each chapter, shown when a browser can't draw 3D. Retake them if the islands change.

To add real pictures to "Our work", put them in `public/work` and edit `work` in `src/content/site.ts`. The pictures there now are samples and are labelled as such.

`/login` and `/register` are linked but not built yet, and the licence screen on the home page is a preview that runs on sample data.

`public/software` holds the Paper, Purpur and Folia logos, taken from papermc.io and purpurmc.org. They belong to those projects: keep them unchanged ([Paper logo rules](https://docs.papermc.io/misc/assets/)).
