# Architecture and design

## Design direction

Three possible visual directions considered: botanical editorial garden journal (0.08), warm civic noticeboard (0.06), and modern horticultural field guide (0.04). The selected direction is **botanical editorial garden journal**: tactile paper-like backgrounds, a confident forest-green identity, quiet field-note typography, and one warm garden photograph.

- **Design movement:** Contemporary botanical editorial with a hint of community field journal.
- **Core principles:** Welcoming before expert; useful details at a glance; natural warmth without rustic clichés; generous, accessible interaction.
- **Color philosophy:** Cream and sage feel like paper and leaves; deep forest green provides legible, reassuring anchors; rust accents echo terracotta and ripening fruit.
- **Layout paradigm:** An editorial two-column opening, generous horizontal bands, and compact plot cards; the About page uses a story-led split composition.
- **Signature elements:** A custom seedling mark, understated mono-script labels, and small harvest/status badges.
- **Interaction philosophy:** Filters and harvest logging respond immediately without modals, accounts, or external services.
- **Animation:** Short, restrained hover lift and link-arrow movement; all interaction honors reduced-motion preferences.
- **Typography:** Local system sans-serif for interface copy, a monospace system face for tiny field labels, and Georgia for warm editorial headings; no remote font dependency.
- **Brand essence:** A shared neighborhood garden made easier to join and care for; warm, practical, neighborly.
- **Brand voice:** Clear and encouraging, never gatekeeping. Example: “There’s room to grow.” / “Come as you are.”
- **Wordmark and logo:** Lowercase editorial wordmark paired with a simple custom two-leaf sprout drawn in the local `/mark.svg` asset.
- **Signature brand color:** Forest green `#173F2B`.

## Technical architecture

- React 19.1.1 + TypeScript 5.9.2 + Vite 7.3.8; React Router DOM 7.18.7 handles `/` and `/about`.
- Client-only application with no server, database, API, authentication, or environment variables.
- Plot records are typed, hard-coded data in `src/pages/HomePage.tsx`; UI state controls the plot filter and harvest result.
- Vite's normal `npm run dev`, `npm run build`, `npm run preview`, and `npm run typecheck` scripts are the only runtime/build commands.
- Public assets are served from `public/`: `/mark.svg`, `/favicon.svg`, and `/images/community-garden.jpg`.
- `openpreview.expect.json` describes the exact visible test hooks and is kept separate from application behavior.
