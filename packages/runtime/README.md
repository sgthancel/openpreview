# @openverb/preview-runtime

Run any website project's **native dev server** in an isolated runtime and get a preview
URL, with streamed progress events and failure diagnostics. The engine of
[OpenPreview](https://github.com/sgthancel/openpreview). Node.js only (server side).

```bash
npm install @openverb/preview-runtime
# for cloud previews (optional):
npm install @vercel/sandbox
```

```ts
import { fromZip } from "@openverb/preview-importer";
import { runPreview } from "@openverb/preview-runtime";

const project = fromZip(zipBytes, "my-site");
const { url, session, detection } = await runPreview(project, (event) => {
  // { type: "step" | "log" | "detected" | "ready" | "error", ... }
  console.log(event);
});
// show `url` in an iframe; when done:
await session.stop();
```

Pipeline: detect → create sandbox → upload → install → start dev server → wait until it
answers HTTP → ready. On failure an `error` event carries a `diagnosis` (dependency install,
missing env, compile error, port timeout, unsupported runtime) and the session is cleaned up.

## Bring your own runtime

OpenPreview is a library, not a hosted service. **You choose where projects run, and you
pay for that runtime** (if anything):

| Adapter | Where code runs | Isolation | Setup |
|---|---|---|---|
| `local` | child processes on the same machine | **none**: trusted code only | nothing; disabled when `NODE_ENV=production` unless `OPENPREVIEW_ALLOW_LOCAL=1` |
| `vercel-sandbox` *(experimental)* | a Firecracker microVM on your Vercel account | yes | install `@vercel/sandbox`; set `VERCEL_OIDC_TOKEN`, or `VERCEL_TOKEN` + `VERCEL_TEAM_ID` + `VERCEL_PROJECT_ID` |

Pick one with `runPreview(project, emit, { adapter: "local" })` or `OPENPREVIEW_RUNTIME`;
otherwise the first available adapter is used. Other providers (Docker, WebContainers, other
cloud sandboxes) implement the `RuntimeAdapter` interface exported here.

`adapter` also takes an adapter instance. On Vercel Functions, where the OIDC token is not in
`process.env`, the default `vercel-sandbox` adapter reads it with `getVercelOidcToken()` if
`@vercel/functions` is installed. To supply credentials yourself (per call, never stored):

```ts
import { createVercelSandboxAdapter, runPreview } from "@openverb/preview-runtime";

const adapter = createVercelSandboxAdapter({
  credentials: async () => ({ token, teamId, projectId }),
});
await runPreview(project, emit, { adapter, signal: request.signal });
```

`signal` cancels the run between steps and during install, and the session is always stopped
on failure, even if your `emit` callback throws. Supports `@vercel/sandbox` 1.x.

## Endpoint for `@openverb/preview-react`

The React hook expects a server endpoint that takes a ZIP and streams NDJSON events. In a
Next.js app:

```ts
// app/api/sessions/route.ts
import { fromZip } from "@openverb/preview-importer";
import { runPreview } from "@openverb/preview-runtime";

export const runtime = "nodejs";
export const maxDuration = 300;

export async function POST(req: Request) {
  const project = fromZip(new Uint8Array(await req.arrayBuffer()), "project");
  const enc = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const emit = (e: unknown) => controller.enqueue(enc.encode(JSON.stringify(e) + "\n"));
      try { await runPreview(project, emit, { signal: req.signal }); } catch { /* error event already sent */ }
      controller.close();
    },
  });
  return new Response(stream, { headers: { "content-type": "application/x-ndjson" } });
}

// app/api/sessions/stop/route.ts
import { adapters } from "@openverb/preview-runtime";
export async function POST(req: Request) {
  const { sessionId, adapter } = await req.json();
  await adapters[adapter]?.stopById(sessionId);
  return Response.json({ ok: true });
}
```

The full version (adapter choice, env vars, errors) is in the
[OpenPreview Studio](https://github.com/sgthancel/openpreview/tree/main/apps/studio/app/api/sessions).

MIT License.
