# Harvest Table

A small, responsive recipe browser with search, category filters, expandable recipes and in-memory favourites. All artwork is included as local SVG files. No accounts, services, environment variables or backend are needed.

## Run locally

Use Node.js 20.19+ or 22.12+ and npm.

```sh
npm install
npm run dev
```

Open the URL printed by Vite (normally http://localhost:5173).

For a production build, run `npm run build`, then `npm run preview`.

## Stack

React 19.1.0, Vite 6.3.5, TypeScript 5.8.3, Tailwind CSS 4.1.8, React Router 7.6.2. Routes: `/`, `/about`, `/favourites`. Favourites reset on a full reload. The project has no backend or API endpoint.

The root `openpreview.expect.json` describes the requested browser test hooks. On a fresh home page, the featured recipe is not saved; clicking its save button once changes the status to `Featured recipe saved!`.
