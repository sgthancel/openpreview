# @openverb/preview-detector

Work out how to run a website project: its framework, package manager, install command and
native dev-server command. Part of [OpenPreview](https://github.com/sgthancel/openpreview).

```bash
npm install @openverb/preview-detector
```

```ts
import { detect, resolveCommand } from "@openverb/preview-detector";
import { fileView } from "@openverb/preview-importer";

const d = detect(fileView(project.files));
d.label;       // "Next.js (App Router) · TypeScript · Tailwind"
d.install;     // { cmd: "pnpm", args: ["install", "--no-frozen-lockfile"] }
d.dev;         // { cmd: "npx", args: ["--no-install", "next", "dev", "-H", "0.0.0.0", "-p", "{PORT}"] }
d.blockers;    // ["Python projects are not supported yet."] when it can't run
d.warnings;    // missing env vars, database drivers…

const cmd = resolveCommand(d.dev!, 3000); // fills in {PORT}
```

Detects static HTML, Vite (React, Vue, Svelte), Next.js (App and Pages Router), Astro,
SvelteKit, Nuxt, Remix, Gatsby, Angular, Create React App and Node servers (including
Express + Vite). Picks npm, pnpm, yarn or bun from the lockfile, and finds the real project
root when it's nested a folder deep. Pure function, no I/O: runs anywhere.

MIT License.
