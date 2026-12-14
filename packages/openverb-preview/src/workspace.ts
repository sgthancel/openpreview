import { readFile, readdir, stat } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import type { DetectionResult, Diagnosis, Project, ProjectFile } from "@openverb/preview-core";
import { detect } from "@openverb/preview-detector";
import { IGNORE_RE, LIMITS, fileView, fromGitHub, fromZip, stripWrapper } from "@openverb/preview-importer";
import { runPreview, type RuntimeAdapter, type RuntimeSession } from "@openverb/preview-runtime";

/**
 * What an agent may do through these verbs. The defaults are deliberately narrow: a host
 * widens them on purpose.
 */
export interface PreviewPolicy {
  /** Folders preview.import may read from (folder and zip sources). Default: the current directory. */
  roots?: string[];
  /** Allow preview.import from GitHub. Default true. */
  allowGitHub?: boolean;
  /** Runtime adapters preview.start may use, by name. Default: any. */
  adapters?: string[];
  /** Most previews running at once in this executor. Default 3. */
  maxSessions?: number;
  /** Allow preview.start to pass `env` to the project. Default false: imported code never sees host values unless the host opts in. */
  allowEnv?: boolean;
}

export interface PreviewWorkspaceOptions {
  policy?: PreviewPolicy;
  /** Runtime for preview.start when the call names none: an adapter name or instance. Default: the runtime's own choice (OPENPREVIEW_RUNTIME, else the first available). */
  adapter?: string | RuntimeAdapter;
  /** GitHub token for private repositories or higher rate limits. */
  githubToken?: string;
  /** Timeouts passed to the runtime. */
  installTimeoutMs?: number;
  readyTimeoutMs?: number;
  sessionTimeoutMs?: number;
  /** fetch used by preview.inspect / preview.test (default: global fetch). */
  fetch?: typeof fetch;
}

export type SessionStatus = "starting" | "ready" | "failed" | "stopped";

export interface PreviewSessionRecord {
  id: string;
  projectId: string;
  status: SessionStatus;
  url: string | null;
  adapter: string | null;
  framework: string | null;
  startedAt: number;
  logs: string[];
  diagnosis?: Diagnosis;
  error?: string;
  session: RuntimeSession | null;
}

interface ImportedProject {
  id: string;
  project: Project;
  detection?: DetectionResult;
}

const MAX_LOG_LINES = 2000;

export class PolicyError extends Error {}

/** Holds the projects and previews one executor works with, and enforces its policy. */
export class PreviewWorkspace {
  readonly policy: Required<Omit<PreviewPolicy, "adapters">> & { adapters?: string[] };
  private projects = new Map<string, ImportedProject>();
  private sessions = new Map<string, PreviewSessionRecord>();

  constructor(private options: PreviewWorkspaceOptions = {}) {
    const p = options.policy ?? {};
    this.policy = {
      roots: (p.roots ?? [process.cwd()]).map((r) => path.resolve(r)),
      allowGitHub: p.allowGitHub ?? true,
      adapters: p.adapters,
      maxSessions: p.maxSessions ?? 3,
      allowEnv: p.allowEnv ?? false,
    };
  }

  /* ------------------------------------------------------------ projects */

  private insideRoots(target: string) {
    const full = path.resolve(target);
    return this.policy.roots.some((root) => {
      const rel = path.relative(root, full);
      return rel === "" || (!rel.startsWith("..") && !path.isAbsolute(rel));
    });
  }

  private checkPath(target: string) {
    if (!this.insideRoots(target)) {
      throw new PolicyError(`"${target}" is outside the folders this host allows (${this.policy.roots.join(", ")}).`);
    }
  }

  private async readFolder(dir: string): Promise<ProjectFile[]> {
    const files: ProjectFile[] = [];
    let bytes = 0;
    const walk = async (rel: string) => {
      for (const entry of await readdir(path.join(dir, rel), { withFileTypes: true })) {
        const child = rel ? `${rel}/${entry.name}` : entry.name;
        if (IGNORE_RE.test(child)) continue;
        if (entry.isDirectory()) await walk(child);
        else if (entry.isFile()) {
          const data = new Uint8Array(await readFile(path.join(dir, child)));
          bytes += data.byteLength;
          files.push({ path: child, data });
          if (files.length > LIMITS.maxFiles) throw new Error(`More than ${LIMITS.maxFiles} files.`);
          if (bytes > LIMITS.maxBytes) throw new Error(`More than ${LIMITS.maxBytes / 1024 / 1024} MB.`);
        }
      }
    };
    await walk("");
    return stripWrapper(files);
  }

  async importProject(input: {
    source: string;
    path?: string;
    url?: string;
    files?: Record<string, unknown>;
    name?: string;
  }): Promise<ImportedProject> {
    let project: Project;
    switch (input.source) {
      case "folder": {
        if (!input.path) throw new Error("source 'folder' needs a path.");
        this.checkPath(input.path);
        if (!(await stat(input.path)).isDirectory()) throw new Error(`"${input.path}" is not a folder.`);
        project = { name: input.name ?? path.basename(path.resolve(input.path)), source: "folder", files: await this.readFolder(input.path) };
        break;
      }
      case "zip": {
        if (!input.path) throw new Error("source 'zip' needs a path.");
        this.checkPath(input.path);
        project = fromZip(new Uint8Array(await readFile(input.path)), input.name ?? path.basename(input.path, ".zip"));
        break;
      }
      case "github": {
        if (!this.policy.allowGitHub) throw new PolicyError("This host does not allow importing from GitHub.");
        if (!input.url) throw new Error("source 'github' needs a url.");
        project = await fromGitHub(input.url, { token: this.options.githubToken, fetchImpl: this.options.fetch });
        if (input.name) project.name = input.name;
        break;
      }
      case "files": {
        if (!input.files || typeof input.files !== "object") throw new Error("source 'files' needs files: { path: content }.");
        const enc = new TextEncoder();
        const files = Object.entries(input.files).map(([p, content]) => {
          const clean = p.replace(/\\/g, "/").replace(/^\/+/, "");
          if (!clean || clean.split("/").includes("..")) throw new Error(`Invalid file path "${p}".`);
          return { path: clean, data: enc.encode(String(content ?? "")) };
        });
        if (!files.length) throw new Error("files is empty.");
        project = { name: input.name ?? "project", source: "api", files };
        break;
      }
      default:
        throw new Error(`Unknown source "${input.source}": use folder, zip, github or files.`);
    }
    if (!project.files.length) throw new Error("The project has no files.");
    const entry = { id: "prj_" + randomUUID().slice(0, 8), project };
    this.projects.set(entry.id, entry);
    return entry;
  }

  getProject(id: unknown): ImportedProject {
    const entry = this.projects.get(String(id ?? ""));
    if (!entry) throw new Error(`No imported project "${id}". Call preview.import first.`);
    return entry;
  }

  detect(projectId: unknown): DetectionResult {
    const entry = this.getProject(projectId);
    entry.detection ??= detect(fileView(entry.project.files));
    return entry.detection;
  }

  /* ------------------------------------------------------------ sessions */

  private running() {
    return [...this.sessions.values()].filter((s) => s.status === "starting" || s.status === "ready");
  }

  async start(projectId: unknown, opts: { adapter?: string; env?: Record<string, unknown> }): Promise<PreviewSessionRecord> {
    const entry = this.getProject(projectId);
    if (this.running().length >= this.policy.maxSessions) {
      throw new PolicyError(`At most ${this.policy.maxSessions} previews may run at once. Stop one with preview.stop.`);
    }
    const adapter = opts.adapter ?? this.options.adapter;
    const adapterName = typeof adapter === "object" ? adapter.name : adapter;
    if (this.policy.adapters && !(adapterName && this.policy.adapters.includes(adapterName))) {
      throw new PolicyError(`This host allows only these runtimes: ${this.policy.adapters.join(", ")}. Pass one as adapter.`);
    }
    if (opts.env && Object.keys(opts.env).length && !this.policy.allowEnv) {
      throw new PolicyError("This host does not let previews receive environment variables.");
    }
    const env = opts.env ? Object.fromEntries(Object.entries(opts.env).map(([k, v]) => [k, String(v)])) : undefined;

    const record: PreviewSessionRecord = {
      id: "pvw_" + randomUUID().slice(0, 8),
      projectId: entry.id,
      status: "starting",
      url: null,
      adapter: adapterName ?? null,
      framework: null,
      startedAt: Date.now(),
      logs: [],
      session: null,
    };
    this.sessions.set(record.id, record);

    const pushLog = (text: string) => {
      for (const line of text.split(/\r?\n/)) {
        if (!line.trim()) continue;
        record.logs.push(line);
        if (record.logs.length > MAX_LOG_LINES) record.logs.splice(0, record.logs.length - MAX_LOG_LINES);
      }
    };

    try {
      const result = await runPreview(
        entry.project,
        (e) => {
          if (e.type === "log") pushLog(e.level === "stdout" || e.level === "stderr" ? e.message : `[${e.level}] ${e.message}`);
          else if (e.type === "step") pushLog(`[${e.step}] ${e.status}${e.message ? `: ${e.message}` : ""}`);
          else if (e.type === "detected") record.framework = e.detection.framework;
          else if (e.type === "error") { record.diagnosis = e.diagnosis; record.error = e.message; }
        },
        {
          adapter,
          env,
          installTimeoutMs: this.options.installTimeoutMs,
          readyTimeoutMs: this.options.readyTimeoutMs,
          sessionTimeoutMs: this.options.sessionTimeoutMs,
        },
      );
      Object.assign(record, { status: "ready", url: result.url, adapter: result.adapter, session: result.session });
      record.framework ??= result.detection.framework;
      return record;
    } catch (err) {
      record.status = "failed";
      record.error ??= (err as Error).message;
      throw Object.assign(new Error(record.error), { record });
    }
  }

  getSession(id: unknown): PreviewSessionRecord {
    const record = this.sessions.get(String(id ?? ""));
    if (!record) throw new Error(`No preview "${id}". Call preview.start first, or preview.list to see them.`);
    return record;
  }

  readySession(id: unknown): PreviewSessionRecord & { session: RuntimeSession; url: string } {
    const record = this.getSession(id);
    if (record.status !== "ready" || !record.session || !record.url) {
      throw new Error(`Preview "${record.id}" is ${record.status}, not running.`);
    }
    return record as PreviewSessionRecord & { session: RuntimeSession; url: string };
  }

  async update(id: unknown, files: Record<string, unknown>) {
    const record = this.readySession(id);
    const enc = new TextEncoder();
    const list = Object.entries(files ?? {}).map(([p, content]) => {
      const clean = p.replace(/\\/g, "/").replace(/^\/+/, "");
      if (!clean || clean.split("/").includes("..")) throw new Error(`Invalid file path "${p}".`);
      return { path: clean, data: enc.encode(String(content ?? "")) };
    });
    if (!list.length) throw new Error("files is empty.");
    // Paths are relative to the imported project; the runtime holds the detected root only.
    const root = this.detect(record.projectId).root;
    // Files outside the root never reached the runtime (runPreview uploads the root only).
    const inRoot = list
      .filter((f) => !root || f.path.startsWith(root))
      .map((f) => ({ path: f.path.slice(root.length), data: f.data }));
    if (inRoot.length) await record.session.writeFiles(inRoot);
    // Keep the imported project in step, so a later restart runs the changed files.
    const project = this.getProject(record.projectId).project;
    for (const f of list) {
      const i = project.files.findIndex((x) => x.path === f.path);
      if (i >= 0) project.files[i] = f;
      else project.files.push(f);
    }
    this.getProject(record.projectId).detection = undefined;
    const needsRestart = list.some((f) => /(^|\/)(package\.json|package-lock\.json|pnpm-lock\.yaml|yarn\.lock|bun\.lockb?)$/.test(f.path) ||
      /(^|\/)(next|vite|astro|svelte|nuxt|tailwind|postcss)\.config\.[cm]?[jt]s$/.test(f.path));
    return { written: list.length, needsRestart };
  }

  async stop(id: unknown): Promise<boolean> {
    const record = this.getSession(id);
    if (record.status === "stopped" || record.status === "failed") return false;
    await record.session?.stop().catch(() => {});
    record.status = "stopped";
    record.session = null;
    return true;
  }

  /** Stop every running preview (e.g. when the host shuts down). */
  async stopAll() {
    await Promise.all(this.running().map((s) => this.stop(s.id)));
  }

  list() {
    return {
      projects: [...this.projects.values()].map((p) => ({ project_id: p.id, name: p.project.name, file_count: p.project.files.length })),
      sessions: [...this.sessions.values()].map((s) => ({
        session_id: s.id,
        project_id: s.projectId,
        status: s.status,
        url: s.url,
        adapter: s.adapter,
        framework: s.framework,
        started_at: new Date(s.startedAt).toISOString(),
      })),
    };
  }

  /* ------------------------------------------------------------- looking */

  async load(id: unknown, pagePath: unknown) {
    const record = this.readySession(id);
    const p = typeof pagePath === "string" && pagePath ? (pagePath.startsWith("/") ? pagePath : `/${pagePath}`) : "/";
    const url = new URL(p, record.url.endsWith("/") ? record.url : record.url + "/").toString();
    const doFetch = this.options.fetch ?? fetch;
    let status = 0;
    let html = "";
    let fetchError: string | undefined;
    try {
      const res = await doFetch(url, { redirect: "follow", signal: AbortSignal.timeout(30_000) });
      status = res.status;
      html = await res.text();
    } catch (e) {
      fetchError = (e as Error).message;
    }
    const title = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1]?.trim() ?? "";
    const text = html
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<[^>]+>/g, " ")
      .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"')
      .replace(/\s+/g, " ")
      .trim();
    const overlay = /vite-error-overlay|nextjs__container_errors|Unhandled Runtime Error|Build Error|Failed to compile|Internal Server Error|astro-error|\[plugin:vite/i.test(html);
    const hasError = Boolean(fetchError) || status >= 500 || overlay;
    const recentErrors = record.logs.slice(-200).filter((l) => /\b(error|failed|cannot find|is not defined|unexpected token|module not found)\b/i.test(l)).slice(-10);
    return { url, status, title, text: text.slice(0, 800), hasError, recentErrors, fetchError };
  }
}
