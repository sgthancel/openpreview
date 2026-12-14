# OpenPreview

**Open-source, framework-independent website preview infrastructure for developers, AI agents, IDEs and app builders.**

Build websites with any coding agent. Preview them through one reusable execution engine.

Import a project (a folder, a ZIP, or a GitHub repo) and OpenPreview **runs it**: it detects
the framework, installs dependencies in an isolated runtime, starts the project's own dev
server, and shows the real, fully interactive site in an iframe.

> **Status: early (v0.1).** The engine and Preview Studio work end to end with the
> **local** runtime and pass the compatibility suite below. The **Vercel Sandbox** runtime
> is implemented but not yet verified in production. The engine is
> [published on npm](https://www.npmjs.com/package/@openverb/preview-runtime) as
> `@openverb/preview-*` (v0.1.0).

## Why OpenPreview exists

AI coding tools (ChatGPT, Claude, Cursor, Gemini, Manus, Lovable, Bolt, v0, Replit…) have
made *generating* a website fast. Reliably *executing and previewing* that website is a
different problem, and for anyone building their own AI builder, coding assistant or
browser IDE it is often the hardest part.

A preview that handles plain HTML often breaks on React, Next.js, TypeScript, Tailwind,
client routing or a full-stack app: stylesheets don't load, TypeScript doesn't compile,
assets 404, navigation breaks, dependencies fail to install, the parent app's CSS leaks
in, or the server half of the app never runs. Teams can spend weeks on this.

Often the problem isn't effort. It's the approach.

## Run the website, don't reconstruct it

OpenPreview is built on one principle: **do not try to convert the source into something
previewable. Run it.**

Instead of transforming React, JSX, TypeScript or Next.js into static HTML, OpenPreview
uses the project's native toolchain: its package manager, its dev server, its framework
runtime. The preview is the output of a real execution environment, not an approximation
of the app, so it looks and behaves exactly as it does for the developer who wrote it.

## The story

OpenPreview came out of [FolderCopilot](https://www.foldercopilot.com). Repeated attempts
to fix website previews *inside* that application kept running into the same wall: when a
preview failed, it was hard to tell whether the cause was the website, the preview engine,
the framework, the runtime or the surrounding app.

So the problem was taken out entirely: a new repository, a fresh coding agent, no shared
code. The goal was an engine that could independently import, run and display websites
built by any developer or agent, proven against sites it had never seen, before going
back into FolderCopilot or anything else.

That project is OpenPreview. FolderCopilot will be its first integration; that is still
ahead.

## Who it's for

Developers building AI website builders, coding assistants and agents, browser-based IDEs,
low-code tools, educational coding platforms, prototyping tools, internal developer
platforms, or automated website testing. Anyone who would otherwise have to build preview
infrastructure from scratch.

## What it supports

| Project type | Detected as | Verified by fixture |
|---|---|---|
| Plain HTML / CSS / JS | Static site (built-in static server) | ✓ |
| React + Vite | Vite | ✓ |
| Next.js App Router | Next.js | ✓ |
| Next.js Pages Router | Next.js | not yet |
| Vue 3 + Vite (+ Vue Router) | Vite | ✓ |
| Svelte 5 + Vite | Vite | ✓ |
| Astro | Astro | ✓ |
| Tailwind v4, TypeScript | traits on any of the above | ✓ |
| Express (or any Node server) + React | Node.js server | ✓ |
| SvelteKit, Nuxt, Remix, Gatsby, Angular, CRA | detected, with native dev commands | not yet |
| Python, PHP, Ruby | reported as unsupported (no silent failure) | — |

The package manager comes from the lockfile (npm, pnpm, yarn, bun). Projects nested one
folder deep (the usual ZIP and GitHub tarball layout) are found automatically. Missing
environment variables and database drivers are reported as warnings. Support is claimed
only where a test proves it.

## Quick start

Requirements: Node.js 20+ and pnpm 10.

```bash
git clone https://github.com/sgthancel/openpreview.git
cd openpreview
pnpm install
pnpm dev            # Studio on http://localhost:4000
```

Click **Samples** to run a bundled fixture, or use **Import folder / Import ZIP / Import
repo** on your own project.

## Bring your own runtime

OpenPreview is a **library, not a hosted service**. There is no OpenPreview server and no
OpenPreview account. Whoever integrates it decides where imported projects run, and pays
for that runtime if it costs anything.

| Runtime adapter | Where projects run | Isolation | Cost and setup |
|---|---|---|---|
| `local` | child processes on the same machine | **none** | free; nothing to set up |
| `vercel-sandbox` *(experimental)* | a Firecracker microVM in your own Vercel account | yes | billed by Vercel to you; install `@vercel/sandbox`, set `VERCEL_OIDC_TOKEN` (or `VERCEL_TOKEN` + `VERCEL_TEAM_ID` + `VERCEL_PROJECT_ID`) |
| your own | Docker, WebContainers, another cloud sandbox… | up to you | implement the `RuntimeAdapter` interface |

Choose one with `OPENPREVIEW_RUNTIME=local|vercel-sandbox` or per call
(`runPreview(project, emit, { adapter })`); otherwise the first available one is used.

> **The local runtime is not a sandbox.** It runs imported code as ordinary processes with
> a stripped environment but no real isolation, so only run projects you trust. It's ideal
> for development, desktop apps and CI. It is disabled when `NODE_ENV=production` unless
> `OPENPREVIEW_ALLOW_LOCAL=1`, and enabling it there is not a substitute for a sandbox.
> Serverless hosts (such as Vercel functions) can't keep a dev server running, so
> production web apps need a sandbox adapter.

## How it works

```
import → detect → create sandbox → upload → install → start dev server → ready (URL)
```

Every step is streamed to the client as NDJSON events (`POST /api/sessions`), so apps can
show a live execution log and see exactly where a run failed. Failures come with a
diagnosis: dependency install, missing env, port timeout, compile error, or unsupported
runtime.

```
packages/
  core/          @openverb/preview-core      shared types
  importer/      @openverb/preview-importer  folder, ZIP and GitHub import
  detector/      @openverb/preview-detector  framework, package manager, commands, blockers
  runtime/       @openverb/preview-runtime   pipeline, runtime adapters, diagnostics
  preview-react/ @openverb/preview-react     <OpenPreview/> iframe + usePreviewSession hook
  openverb-preview/ @openverb/preview       OpenVerb verbs for AI agents
apps/studio/     Next.js Preview Studio (deployable to Vercel)
fixtures/        regression websites; fixtures/community/ = sites from other agents
tests/           unit (vitest) and compatibility/e2e (Playwright)
```

## Packages

OpenPreview ships as six small packages on npm under the `@openverb` scope. Install only
what you need:

| Package | What it does | Runs in |
|---|---|---|
| [`@openverb/preview-runtime`](packages/runtime) | the engine: run a project, get a preview URL | Node (server) |
| [`@openverb/preview-react`](packages/preview-react) | `<OpenPreview/>` component and `usePreviewSession` hook | React |
| [`@openverb/preview-importer`](packages/importer) | folder, ZIP and GitHub import | browser + Node |
| [`@openverb/preview-detector`](packages/detector) | framework and command detection only | anywhere |
| [`@openverb/preview`](packages/openverb-preview) | OpenVerb verbs so AI agents can drive previews | Node (server) |
| [`@openverb/preview-core`](packages/core) | shared types (installed automatically) | anywhere |

Each ships ESM, CommonJS and TypeScript types. A typical web app installs:

```bash
npm install @openverb/preview-runtime @openverb/preview-importer @openverb/preview-react
npm install @vercel/sandbox   # only if you use the Vercel Sandbox runtime
```

## Using the engine

```ts
import { fromZip } from "@openverb/preview-importer";
import { runPreview } from "@openverb/preview-runtime";

const project = fromZip(zipBytes, "my-site");
const { url, session } = await runPreview(project, (event) => console.log(event));
// show `url` in an iframe; when done:
await session.stop();
```

In React, `usePreviewSession("/api/sessions")` drives a session against a server endpoint and
`<OpenPreview url={previewUrl} viewport="desktop" />` renders it. The
[runtime package README](packages/runtime#endpoint-for-openverbpreview-react) has a
copy-paste Next.js endpoint for the hook.

## Tested against real websites

A preview engine shouldn't be called reliable because it renders examples written for it.
OpenPreview keeps a growing collection of complete, **unmodified** websites, built with
different frameworks and by different coding agents, and runs every one of them on every
test run.

Each fixture has a small `openpreview.expect.json` saying what must work in the running
site:

```json
{
  "title": "Harvest Table",
  "marker": "Good food, every day.",
  "markerColor": "rgb(34, 74, 54)",
  "click": { "expect": "Featured recipe saved!" },
  "navigate": { "path": "/about", "expect": "Welcome to our kitchen." },
  "asset": "/logo.svg"
}
```

That checks the page rendered (heading text), styles applied (computed colour), JavaScript
runs (a click changes the page), routing works, assets load, API endpoints respond where
there are any, and the session is cleaned up afterwards. This separates a working preview
from a page that merely shows some HTML. The manifest is only for testing: ordinary
projects don't need one to be previewed.

```bash
pnpm test                                  # unit tests
npx playwright install chromium            # once
pnpm test:e2e                              # starts the Studio and runs every fixture
BASE_URL=https://your-deploy pnpm test:e2e # same suite against a deployment
```

## Contribute a website

You can contribute without touching the engine. **A website OpenPreview can't run is a
valuable contribution:** every reproducible failure shows a missing capability.

1. Click **Test prompt** in the Studio, or copy
   [`fixtures/community/AGENT_PROMPT.md`](fixtures/community/AGENT_PROMPT.md).
2. Pick a stack and an app idea, and paste the prompt into any coding agent.
3. Add the generated project, unmodified, to `fixtures/community/<name>/`.
4. Run `pnpm test:e2e`. It also appears in the Studio's **Samples** menu.

Over time this becomes a community-built compatibility benchmark across frameworks and
agents. See [`fixtures/community/README.md`](fixtures/community/README.md).

Other welcome contributions: framework support, runtime adapters, security hardening,
diagnostics, browser tests, docs and integration examples.

## OpenPreview and OpenVerb

Previewing a website is a sequence of executable operations: import, detect, install,
start, inspect, test, stop. [`@openverb/preview`](packages/openverb-preview) exposes them as
[OpenVerb](https://www.openverb.org) actions (`preview.import`, `preview.detect`,
`preview.start`, `preview.inspect`, `preview.test`, `preview.logs`, `preview.update`,
`preview.stop`, `preview.list`), so AI agents drive previews through governed actions: a
policy limits what they may read and run, verbs that start runtimes ask for confirmation, and
every action leaves a receipt.

The integration is **optional**. The engine works on its own, and keeps working without
OpenVerb. `.ov` documents describing portable preview and test workflows are next.

## Principles

- Generating a website and executing it are separate concerns.
- Run the native framework instead of reconstructing its output.
- Stay independent of any AI provider or platform.
- Prove compatibility with real projects, not assumptions.
- Run imported code inside real security boundaries.
- Make every failure observable and diagnosable.

The aim isn't to replace AI coding platforms, framework runtimes or sandbox providers.
It's an open, reusable layer that brings them together so developers don't have to
rebuild preview infrastructure.

## Roadmap

- [x] Standalone Preview Studio, importer and framework detection
- [x] Local runtime and reusable React preview component
- [x] Compatibility suite and community website fixtures
- [x] Vercel Sandbox adapter (experimental)
- [ ] Verify Vercel Sandbox in production; run the suite against a deployment
- [ ] More frameworks: SvelteKit, Nuxt, Remix, Next Pages Router, split-port Express + Vite
- [ ] Surface in-page build errors (Vite / Next overlays) in the execution log
- [x] Publishable `@openverb/preview-*` packages (ESM, CJS, types), tested from tarballs
- [x] Published to npm (v0.1.0)
- [x] Optional OpenVerb integration (`@openverb/preview`)
- [ ] `.ov` preview and test workflows
- [ ] First integration: FolderCopilot

## License

[MIT](LICENSE). Third-party assets inside `fixtures/community/` keep their own licenses
(listed in that folder's README).

## Related projects

- [FolderCopilot](https://www.foldercopilot.com): AI folder organizer and project
  structure generator, and OpenPreview's first planned integration.
- [OpenVerb](https://www.openverb.org): open execution layer for AI actions.

---

*AI is making website generation accessible to everyone. Reliable website execution and
preview should be too.*
