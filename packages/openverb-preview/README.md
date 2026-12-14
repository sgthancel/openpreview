# @openverb/preview

OpenPreview as [OpenVerb](https://www.openverb.org) verbs. An AI agent built on OpenVerb can
import a website project, run **the project's own dev server**, look at the running site,
test its pages, change its files and stop it: as governed actions, under a policy you set,
with a receipt for every action.

```bash
npm install @openverb/preview
```

```ts
import { createPreviewExecutor } from "@openverb/preview";

const preview = createPreviewExecutor({ adapter: "local" });

const { data: project } = await preview.execute({
  verb: "preview.import",
  params: { source: "folder", path: "./my-site" },
});
const { data: session } = await preview.execute({
  verb: "preview.start",
  params: { project_id: project.project_id },
});
// session.url → http://localhost:5173 (or a sandbox URL)

await preview.execute({ verb: "preview.test", params: { session_id: session.session_id, paths: ["/", "/about"] } });
await preview.execute({ verb: "preview.update", params: { session_id: session.session_id, files: { "src/App.tsx": "…" } } });
await preview.execute({ verb: "preview.stop", params: { session_id: session.session_id } });
```

## Verbs

The library is [`openverb.preview.json`](openverb.preview.json) (namespace `openverb.preview`).
Hand it to your model as its tool list; every verb says what it touches in `effects`.

| Verb | Effects | What it does |
| --- | --- | --- |
| `preview.import` | read | Load a project: a folder or ZIP on this machine, a GitHub repository, or inline files. Returns a `project_id`. |
| `preview.detect` | read | Framework, package manager, install and dev commands, warnings and blockers. |
| `preview.start` | external | Install dependencies, start the dev server in an isolated runtime, wait until it answers. Returns `session_id` and `url`. Asks for confirmation. |
| `preview.inspect` | read | One page of the running site: status, title, visible text, and whether it shows an error. |
| `preview.test` | read | Load several pages and report which pass (below HTTP 400, no error overlay). |
| `preview.logs` | read | Recent install and dev server output, and a diagnosis when a start failed. |
| `preview.update` | external | Write changed files into the running preview; the dev server hot-reloads them. Says when a change needs a restart instead. |
| `preview.stop` | external | Stop the preview and free its runtime. |
| `preview.list` | read | Imported projects and previews, with status and URLs. |

Errors come back as OpenVerb error results, never thrown. A result the policy refused also
carries `refused: true`, so an agent can tell "not allowed" from "broken".

## Policy, confirmation and receipts

```ts
const preview = createPreviewExecutor({
  adapter: "vercel-sandbox",          // runtime used when a call names none
  policy: {
    roots: ["/srv/projects"],         // folders preview.import may read (default: the current directory)
    allowGitHub: true,                // default true
    adapters: ["vercel-sandbox"],     // runtimes preview.start may use (default: any)
    maxSessions: 3,                   // previews running at once (default 3)
    allowEnv: false,                  // pass env to imported code (default false)
  },
  confirm: async (action) => askTheUser(action),   // before verbs that require confirmation
  onReceipt: (receipt) => auditLog.push(receipt),   // after every action
});
```

A receipt records the verb, its params (file contents and env values summarised, never
copied), its effects, how it ended and how long it took.

## Runtimes

Previews run through [`@openverb/preview-runtime`](../runtime): `local` (child processes on
this machine, development only) or `vercel-sandbox` (a Firecracker microVM per project). Pass
an adapter name or an adapter instance as `adapter`, e.g. one from
`createVercelSandboxAdapter({ credentials })`.

## Using your own executor

`registerPreviewVerbs(executor, workspace?)` registers the handlers on any object with a
`register(verb, handler)` method, and returns the `PreviewWorkspace` holding the projects and
previews. Call `workspace.stopAll()` when your host shuts down.

## License

MIT
