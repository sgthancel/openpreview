# Community fixtures

Drop any website project here, one folder per site, **unmodified**, exactly as the
coding agent produced it (Cursor, Claude, ChatGPT, Gemini, Manus, Lovable, Bolt, by hand…).

```
fixtures/community/
  cursor-portfolio/        ← whatever the agent generated
  chatgpt-todo-app/
  manus-landing-page/
```

To have an agent build a test site, click **Test prompt** in the Studio header (pick a stack
and idea, then **Copy prompt**), or copy it from [AGENT_PROMPT.md](AGENT_PROMPT.md). The
Studio reads that file, so editing it changes the in-app prompt too.
It asks for a normal project plus the test hooks and `openpreview.expect.json` described below.

Every folder here automatically:

- appears in the Studio's **Samples** menu, and
- runs in the compatibility suite (`pnpm test:e2e`).

Without an `openpreview.expect.json` the site gets a **smoke test**: the preview must
start, render visible content, and throw no uncaught page errors.

To check more, add an `openpreview.expect.json` next to the site's `package.json`:

```json
{
  "title": "Cursor portfolio",
  "category": "Community",
  "marker": "Exact text of an element with id=\"op-marker\"",
  "markerColor": "rgb(37, 99, 235)",
  "click": { "expect": "text of #op-result after clicking #op-button" },
  "navigate": { "path": "/about", "expect": "text of #op-page" },
  "asset": "/logo.svg",
  "api": { "path": "/api/health", "contains": "ok" }
}
```

Every field is optional. The `#op-*` checks require those ids in the site. For a site
you would rather not touch, use only `asset` and `api`, or rely on the smoke test.

Delete `node_modules`, `.next` and `dist` before copying a site in (they are git-ignored anyway).

## Current community sites

| Folder | Stack | Notes |
|---|---|---|
| `grow-together-garden/` | React 19 + Vite 7 + TypeScript + React Router | Community garden planner. Its photo (`public/images/community-garden.jpg`) is from Unsplash and is covered by the Unsplash License, not this repository's MIT license. |
| `harvest-table/` | React 19 + Vite 6 + TypeScript + Tailwind v4 + React Router | Recipe browser with search, filters and favourites. All artwork is local SVG. |

Assets inside community sites keep their own licenses; note any third-party asset here when adding a site.
