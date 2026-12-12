import { unzipSync, zipSync } from "fflate";
import type { Project, ProjectFile } from "@openverb/preview-core";

/** Paths that are never imported: generated output, dependencies, VCS data. */
export const IGNORE_RE = /(^|\/)(node_modules|\.git|\.next|\.nuxt|\.svelte-kit|\.astro|\.vercel|\.turbo|\.cache|\.parcel-cache|dist|build|out|coverage|__MACOSX)(\/|$)|(^|\/)\.DS_Store$/;

export const LIMITS = { maxFiles: 5000, maxBytes: 60 * 1024 * 1024 };

export class ImportError extends Error {}

function normalize(p: string) {
  return p.replace(/\\/g, "/").replace(/^\.?\//, "");
}

/** Remove a single wrapping directory (e.g. "my-site/" in a ZIP, "owner-repo-sha/" in GitHub archives). */
export function stripWrapper(files: ProjectFile[]): ProjectFile[] {
  if (!files.length) return files;
  const first = files[0].path.split("/")[0];
  const wrapped = files.every((f) => f.path.startsWith(first + "/"));
  return wrapped ? files.map((f) => ({ ...f, path: f.path.slice(first.length + 1) })) : files;
}

function finalize(files: ProjectFile[]): ProjectFile[] {
  const kept = stripWrapper(
    files.map((f) => ({ ...f, path: normalize(f.path) })).filter((f) => f.path && !f.path.endsWith("/") && !IGNORE_RE.test(f.path)),
  );
  if (!kept.length) throw new ImportError("The import contained no usable files.");
  if (kept.length > LIMITS.maxFiles) throw new ImportError(`Too many files (${kept.length} > ${LIMITS.maxFiles}).`);
  const total = kept.reduce((n, f) => n + f.data.byteLength, 0);
  if (total > LIMITS.maxBytes) throw new ImportError(`Project too large (${(total / 1e6).toFixed(1)} MB).`);
  return kept.sort((a, b) => a.path.localeCompare(b.path));
}

/** Browser: files picked through `<input type="file" webkitdirectory>` or drag-and-drop. */
export async function fromFileList(list: ArrayLike<File>, name?: string): Promise<Project> {
  const raw: ProjectFile[] = [];
  for (const f of Array.from(list)) {
    const path = (f as any).webkitRelativePath || (f as any).relativePath || f.name;
    if (IGNORE_RE.test(normalize(path))) continue; // skip before reading bytes
    raw.push({ path, data: new Uint8Array(await f.arrayBuffer()) });
  }
  const top = raw[0]?.path.replace(/\\/g, "/").split("/")[0];
  return { name: name ?? top ?? "project", source: "folder", files: finalize(raw) };
}

export function fromZip(bytes: Uint8Array, name = "project"): Project {
  let entries: Record<string, Uint8Array>;
  try {
    entries = unzipSync(bytes, { filter: (f) => !IGNORE_RE.test(normalize(f.name)) });
  } catch (e) {
    throw new ImportError("Could not read ZIP archive: " + (e as Error).message);
  }
  const files = Object.entries(entries).map(([path, data]) => ({ path, data }));
  return { name, source: "zip", files: finalize(files) };
}

export interface GitHubRef { owner: string; repo: string; ref?: string; subdir?: string }

export function parseGitHubUrl(input: string): GitHubRef {
  const s = input.trim().replace(/\.git$/, "");
  const short = s.match(/^([\w.-]+)\/([\w.-]+)$/);
  if (short) return { owner: short[1], repo: short[2] };
  const m = s.match(/github\.com\/([\w.-]+)\/([\w.-]+)(?:\/tree\/([^/]+)(?:\/(.+))?)?/);
  if (!m) throw new ImportError("Not a GitHub repository URL. Use https://github.com/owner/repo or owner/repo.");
  return { owner: m[1], repo: m[2], ref: m[3], subdir: m[4] };
}

/** Server or browser: download a repository archive from GitHub. Public repos work without a token. */
export async function fromGitHub(url: string, opts: { token?: string; fetchImpl?: typeof fetch } = {}): Promise<Project> {
  const g = parseGitHubUrl(url);
  const f = opts.fetchImpl ?? fetch;
  const api = `https://api.github.com/repos/${g.owner}/${g.repo}/zipball${g.ref ? "/" + encodeURIComponent(g.ref) : ""}`;
  const res = await f(api, {
    headers: { "User-Agent": "openpreview", ...(opts.token ? { Authorization: `Bearer ${opts.token}` } : {}) },
    redirect: "follow",
  });
  if (res.status === 404) throw new ImportError(`Repository ${g.owner}/${g.repo} not found (or private).`);
  if (!res.ok) throw new ImportError(`GitHub download failed: HTTP ${res.status}`);
  const project = fromZip(new Uint8Array(await res.arrayBuffer()), g.repo);
  project.source = "github";
  if (g.subdir) {
    const prefix = g.subdir.replace(/\/$/, "") + "/";
    project.files = project.files.filter((x) => x.path.startsWith(prefix)).map((x) => ({ ...x, path: x.path.slice(prefix.length) }));
    if (!project.files.length) throw new ImportError(`Folder "${g.subdir}" not found in repository.`);
  }
  return project;
}

/** Pack a project for upload to the runtime API. */
export function toZip(files: ProjectFile[]): Uint8Array {
  const tree: Record<string, Uint8Array> = {};
  for (const f of files) tree[f.path] = f.data;
  return zipSync(tree, { level: 6 });
}

const decoder = new TextDecoder();
export function fileView(files: ProjectFile[]) {
  const map = new Map(files.map((f) => [f.path, f]));
  return {
    paths: files.map((f) => f.path),
    read: (p: string) => {
      const f = map.get(p);
      return f && f.data.byteLength < 2_000_000 ? decoder.decode(f.data) : null;
    },
  };
}

export interface TreeNode { name: string; path: string; dir: boolean; children?: TreeNode[] }

export function buildTree(paths: string[]): TreeNode[] {
  const root: TreeNode = { name: "", path: "", dir: true, children: [] };
  for (const p of paths) {
    const parts = p.split("/");
    let node = root;
    parts.forEach((part, i) => {
      const isDir = i < parts.length - 1;
      let child = node.children!.find((c) => c.name === part && c.dir === isDir);
      if (!child) {
        child = { name: part, path: parts.slice(0, i + 1).join("/"), dir: isDir, children: isDir ? [] : undefined };
        node.children!.push(child);
      }
      node = child;
    });
  }
  const sort = (n: TreeNode) => {
    n.children?.sort((a, b) => (a.dir === b.dir ? a.name.localeCompare(b.name) : a.dir ? -1 : 1));
    n.children?.forEach(sort);
  };
  sort(root);
  return root.children!;
}
