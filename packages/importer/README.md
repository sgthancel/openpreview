# @openverb/preview-importer

Turn a folder, a ZIP or a GitHub repository into an OpenPreview `Project` (a list of files).
Part of [OpenPreview](https://github.com/sgthancel/openpreview). Works in the browser and in
Node.

```bash
npm install @openverb/preview-importer
```

```ts
import { fromZip, fromFileList, fromGitHub, toZip } from "@openverb/preview-importer";

const a = fromZip(zipBytes, "my-site");                       // Uint8Array of a .zip
const b = await fromFileList(input.files);                    // <input type="file" webkitdirectory>
const c = await fromGitHub("https://github.com/owner/repo");  // public repos; pass { token } for private
const zip = toZip(a.files);                                   // back to a .zip
```

- Skips `node_modules`, `.git`, build output (`.next`, `dist`, …) and OS junk.
- Strips the single wrapper folder ZIPs and GitHub tarballs usually have.
- Enforces size limits (`LIMITS`) and throws `ImportError` with a readable message.
- Also exports `fileView` (input for `@openverb/preview-detector`), `buildTree` (file tree
  for UIs) and `parseGitHubUrl`.

MIT License.
