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
- `src/app/globals.css` holds the colours, type and layout.
- `src/components/Story.tsx` lays out the opening and the product sections.
- `public/pictures` holds the cutout pictures of the chapters.
- `scripts/pictures/desk.js` and `servers.js` are the 3D scenes behind the Server setups and Optimizations pictures. `node scripts/pictures/draw.mjs <desk|servers>` redraws one.

`/login` and `/register` are linked but not built yet.

