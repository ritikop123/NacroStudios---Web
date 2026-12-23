# NacroStudios

The NacroStudios website: Minecraft server setups, plugins and maps, with a client area for purchases and licences.

Built with Next.js, React and TypeScript.

```sh
npm install
npm run dev        # http://localhost:3000
npm run build && npm start
npm run lint && npm run typecheck
```

- `src/content/site.ts` holds the home page wording, products and questions.
- `src/app/globals.css` holds the colours, type and layout.
- `scripts/art/scenes.mjs` describes the block artwork. After changing it, run `npm run art` to redraw `public/art`.

The home page is finished. `/login` and `/register` are linked but not built yet, and the licence screen on the home page is a preview that runs on sample data.
