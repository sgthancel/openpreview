# OpenPreview

**Open-source, framework-independent website preview infrastructure.**

Import any website project (a folder, a ZIP, or a GitHub repo) and OpenPreview
**runs it**: it detects the framework, installs dependencies in an isolated runtime,
starts the project's own dev server, and shows the real, fully interactive site in an iframe.

It does not try to convert React, TypeScript or Next.js into static HTML. Previews look
and behave exactly like the site does for its developer, whoever made it: Cursor,
Claude, ChatGPT, Gemini, Manus, Lovable, Bolt or a person.

> **Status: early (v0.1).** The engine and Studio work end to end with the **local**
> runtime and pass the compatibility suite below. The **Vercel Sandbox** runtime is
> written but not yet verified in production. Packages are not yet published to npm.

## What it supports

| Project type | Detected as | Verified by fixture |
|---|---|---|
| Plain HTML / CSS / JS | Static site (built-in static server) | ✓ |
| React + Vite | Vite | ✓ |
| Next.js (App and Pages Router) | Next.js | ✓ App Router |
| Vue 3 + Vite (+ Vue Router) | Vite | ✓ |
| Svelte 5 + Vite | Vite | ✓ |
| Astro | Astro | ✓ |
| Tailwind v4, TypeScript | traits on any of the above | ✓ |
| Express (or any Node server) + React | Node.js server | ✓ |
| SvelteKit, Nuxt, Remix, Gatsby, Angular, CRA | detected, with native dev commands | not yet |
| Python, PHP, Ruby | reported as unsupported (no silent failure) | — |

The package manager comes from the lockfile (npm, pnpm, yarn, bun). Projects nested
one folder deep (the usual ZIP and GitHub tarball layout) are found automatically.
Missing environment variables and database drivers are reported as warnings.

## Quick start

Requirements: Node.js 20+ and pnpm 10.

```bash
pnpm install
pnpm dev            # Studio on http://localhost:4000
```

Open the Studio and click **Samples** to run a bundled fixture, or use **Import folder /
Import ZIP / Import repo** on your own project.

> The **local** runtime runs imported code as ordinary processes on your machine, with
> a stripped environment but **no real isolation**. Only import projects you trust
> locally. It is disabled when `NODE_ENV=production` unless `OPENPREVIEW_ALLOW_LOCAL=1`.

### Vercel Sandbox runtime (experimental)

Each project runs in its own Firecracker microVM. Provide either `VERCEL_OIDC_TOKEN`
(automatic on Vercel, or `vercel env pull`) or `VERCEL_TOKEN` + `VERCEL_TEAM_ID` +
`VERCEL_PROJECT_ID`. Choose a runtime with `OPENPREVIEW_RUNTIME=vercel-sandbox|local`,
or leave it unset to pick the first available one.

## How it works

```
import  →  detect  →  create sandbox  →  upload  →  install  →  start dev server  →  ready (URL)
```

Every step is streamed to the client as NDJSON events (`POST /api/sessions`), so the
Studio shows a live execution log, and failures come with a diagnosis (install
failure, missing env, port timeout, compile error, unsupported runtime).

## Repository layout

```
packages/
  core/          shared types: Project, DetectionResult, PreviewEvent…
  importer/      folder, ZIP and GitHub import; strips wrapper folders
  detector/      framework, package manager, install and dev commands, blockers
  runtime/       RuntimeAdapter interface, local + Vercel Sandbox adapters, pipeline
  diagnostics/   classifies failures from logs
  preview-react/ <OpenPreview/> iframe component + usePreviewSession hook
apps/studio/     Next.js Preview Studio (deployable to Vercel)
fixtures/        regression websites; fixtures/community/ = sites from other agents
tests/           unit (vitest) and compatibility/e2e (Playwright)
```

## Using the engine

```ts
import { fromZip } from "@openpreview/importer";
import { runPreview } from "@openpreview/runtime";

const project = fromZip(zipBytes, "my-site");
const { url, session } = await runPreview(project, (event) => console.log(event));
// … show `url` in an iframe; later:
await session.stop();
```

In React, `usePreviewSession("/api/sessions")` drives a session against the Studio API
and `<OpenPreview url={…} viewport="desktop" />` renders it.

## Testing

```bash
pnpm test                                  # unit tests
npx playwright install chromium            # once
pnpm test:e2e                              # starts the Studio and runs every fixture
BASE_URL=https://your-deploy pnpm test:e2e # same suite against a deployment
```

Each fixture's `openpreview.expect.json` declares what must work in the real running
site: a heading's text and computed colour (styles applied), a button click (JavaScript
running), a second route, an asset URL, and API endpoints. Sessions are stopped and
cleaned up after every test.

## Add websites from other coding agents

Click **Test prompt** in the Studio (or copy
[`fixtures/community/AGENT_PROMPT.md`](fixtures/community/AGENT_PROMPT.md)), pick a
stack and an app idea, and paste the prompt into any coding agent. Drop the result,
unmodified, into `fixtures/community/<name>/`. It appears in **Samples** and runs in the
suite automatically. See [`fixtures/community/README.md`](fixtures/community/README.md).

## Roadmap

- Verify the Vercel Sandbox runtime in production and run the suite against a deployment
- Publish `@openpreview/*` packages to npm
- More fixtures: SvelteKit, Nuxt, Remix, Next Pages Router, split-port Express + Vite
- Surface in-page build errors (Vite / Next overlays) in the execution log
- Optional OpenVerb integration (`@openverb/preview`): preview steps as governed verbs and `.ov` workflows
- First integration: FolderCopilot

## License

[MIT](LICENSE). Third-party assets inside `fixtures/community/` keep their own licenses
(listed in that folder's README).
