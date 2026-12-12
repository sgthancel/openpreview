# Product requirements

## Product

Provide a friendly, finished, self-contained community garden planner that runs locally with the usual Node project commands and requires no services, API keys, environment variables, or database.

## Pages and behavior

- Home route `/`: show welcoming garden information, hard-coded garden plots with names/status/details, an interactive filter for currently open plots, and a harvest-note button whose result text changes immediately on click.
- About route `/about`: explain the community garden and provide links back to the home page; site navigation links between both routes.
- Bundle at least one locally served image or icon and provide responsive styling.

## Exact test hooks

- Home heading `#op-marker`: `Grow food. Grow closer.` with explicit text color `rgb(23, 63, 43)`.
- Home button `#op-button`: on one click, `#op-result` reads `Harvest logged for Plot 04 — Sunrise Beds.`.
- About heading `#op-page` at `/about`: `A better harvest starts with neighbors.`.
- Locally served image: `/images/community-garden.jpg`.
- A backend/API is not part of this client-only project, so API metadata is omitted.

## Acceptance checks

- `npm install` succeeds, `npm run typecheck` succeeds, `npm run build` succeeds.
- Vite serves `/` and `/about` with working client navigation.
- One harvest-button click produces the exact result above; the available-plots control filters to open plots.
