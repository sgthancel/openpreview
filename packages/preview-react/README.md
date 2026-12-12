# @openverb/preview-react

React component and hook for [OpenPreview](https://github.com/sgthancel/openpreview): start
a preview session for a project and render the live website in an isolated iframe.

```bash
npm install @openverb/preview-react @openverb/preview-importer
```

```tsx
"use client";
import { OpenPreview, usePreviewSession } from "@openverb/preview-react";
import { fromFileList } from "@openverb/preview-importer";

export function Preview() {
  const session = usePreviewSession("/api/sessions");
  return (
    <>
      <input type="file" multiple {...{ webkitdirectory: "" }}
        onChange={async (e) => e.target.files && session.start(await fromFileList(e.target.files))} />
      <p>{session.status} {session.detection?.label}</p>
      <OpenPreview url={session.url} viewport="desktop" style={{ height: 600 }} />
    </>
  );
}
```

- `usePreviewSession(endpoint)` → `{ status, events, detection, url, error, start(project), stop() }`.
  It needs a server endpoint backed by `@openverb/preview-runtime`; that package's README
  has a copy-paste Next.js route.
- `<OpenPreview url viewport="desktop|tablet|mobile" />` renders the site in a sandboxed
  iframe on its own origin, so your app's CSS never leaks into the preview.

Peer dependency: `react >= 18`. MIT License.
