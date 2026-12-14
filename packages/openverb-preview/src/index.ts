/**
 * @openverb/preview — OpenPreview as OpenVerb verbs, so an AI agent built on OpenVerb can
 * import a website project, run its own dev server, look at the running site, test its
 * pages, change its files and stop it.
 *
 * ```ts
 * import { createPreviewExecutor } from "@openverb/preview"
 *
 * const preview = createPreviewExecutor({ adapter: "local" })
 * const { data: p } = await preview.execute({ verb: "preview.import", params: { source: "folder", path: "./site" } })
 * const { data: s } = await preview.execute({ verb: "preview.start", params: { project_id: p.project_id } })
 * await preview.execute({ verb: "preview.test", params: { session_id: s.session_id, paths: ["/", "/about"] } })
 * await preview.execute({ verb: "preview.stop", params: { session_id: s.session_id } })
 * ```
 */
import { createExecutor, loadLibrary } from "openverb";
import type { Action, ActionResult, VerbHandler, VerbLibrary } from "openverb";
import library from "../openverb.preview.json";
import { PolicyError, PreviewWorkspace, type PreviewWorkspaceOptions } from "./workspace";

export { PreviewWorkspace, PolicyError } from "./workspace";
export type { PreviewPolicy, PreviewWorkspaceOptions, PreviewSessionRecord, SessionStatus } from "./workspace";

export const PREVIEW_NAMESPACE = "openverb.preview";

/** What a verb touches: "read" looks only; "external" starts or changes a running process or sandbox. */
export type VerbEffects = "read" | "ui" | "data" | "external";

/** The verb library: everything an AI may do with OpenPreview. */
// The JSON's inferred type is narrower than VerbLibrary's open records, hence via unknown.
export const previewLibrary: VerbLibrary = loadLibrary(library as unknown as VerbLibrary);

/** Each verb's declared effects, by verb name. */
export const previewEffects: Record<string, VerbEffects> = Object.fromEntries(
  (library.verbs as Array<{ name: string; effects: VerbEffects }>).map((v) => [v.name, v.effects]),
);

/** Anything handlers can be registered on — an OpenVerb executor, or your own registry. */
export interface VerbRegistrar {
  register(verbName: string, handler: VerbHandler): void;
}

const ok = (verb: string, data: unknown): ActionResult => ({ verb, status: "success", data });
const fail = (verb: string, err: unknown, extra: Record<string, unknown> = {}): ActionResult => ({
  verb,
  status: "error",
  error_message: (err as Error)?.message ?? String(err),
  ...(err instanceof PolicyError ? { refused: true } : {}),
  ...extra,
});
const text = (v: unknown) => (v === undefined || v === null || v === "" ? undefined : String(v));

/** Wrap a handler so a thrown error becomes an error result naming the verb. */
function guard(verb: string, run: (params: Record<string, any>) => Promise<ActionResult> | ActionResult): VerbHandler {
  return async (params) => {
    try {
      return await run(params);
    } catch (err) {
      return fail(verb, err);
    }
  };
}

/** Register a handler for every preview verb on an executor, backed by one workspace. */
export function registerPreviewVerbs(executor: VerbRegistrar, workspace: PreviewWorkspace = new PreviewWorkspace()): PreviewWorkspace {
  executor.register("preview.import", guard("preview.import", async ({ source, path, url, files, name }) => {
    const { id, project } = await workspace.importProject({ source: String(source ?? ""), path: text(path), url: text(url), files, name: text(name) });
    return ok("preview.import", {
      project_id: id,
      name: project.name,
      file_count: project.files.length,
      files: project.files.slice(0, 200).map((f) => f.path),
    });
  }));

  executor.register("preview.detect", guard("preview.detect", ({ project_id }) => {
    const d = workspace.detect(project_id);
    const cmd = (c: { cmd: string; args: string[] } | null) => (c ? [c.cmd, ...c.args].join(" ") : null);
    return ok("preview.detect", {
      framework: d.framework,
      label: d.label,
      package_manager: d.packageManager,
      root: d.root,
      install: cmd(d.install),
      dev: cmd(d.dev),
      runnable: !d.blockers.length && Boolean(d.dev),
      warnings: d.warnings,
      blockers: d.blockers,
      env_keys_required: d.envKeysRequired,
    });
  }));

  executor.register("preview.start", async ({ project_id, adapter, env }) => {
    try {
      const r = await workspace.start(project_id, { adapter: text(adapter), env: env && typeof env === "object" ? env : undefined });
      return ok("preview.start", {
        session_id: r.id,
        url: r.url,
        adapter: r.adapter,
        framework: r.framework,
        duration_ms: Date.now() - r.startedAt,
      });
    } catch (err) {
      // A failed start still has a session_id, so preview.logs can explain it.
      const record = (err as { record?: { id: string; diagnosis?: unknown } }).record;
      return fail("preview.start", err, record ? { data: { session_id: record.id, diagnosis: record.diagnosis } } : {});
    }
  });

  executor.register("preview.inspect", guard("preview.inspect", async ({ session_id, path }) => {
    const page = await workspace.load(session_id, path);
    return ok("preview.inspect", {
      url: page.url,
      status: page.status,
      title: page.title,
      text: page.text,
      has_error: page.hasError,
      recent_errors: page.recentErrors,
      ...(page.fetchError ? { fetch_error: page.fetchError } : {}),
    });
  }));

  executor.register("preview.test", guard("preview.test", async ({ session_id, paths }) => {
    const list: string[] = Array.isArray(paths) && paths.length ? paths.map(String) : ["/"];
    const results = [];
    for (const p of list.slice(0, 50)) {
      const page = await workspace.load(session_id, p);
      const passed = !page.hasError && page.status > 0 && page.status < 400;
      results.push({
        path: p,
        status: page.status,
        ok: passed,
        title: page.title,
        error: passed ? null : page.fetchError ?? (page.status >= 400 ? `HTTP ${page.status}` : "The page shows an error.") ,
      });
    }
    const passed = results.filter((r) => r.ok).length;
    return ok("preview.test", { results, passed, failed: results.length - passed });
  }));

  executor.register("preview.logs", guard("preview.logs", ({ session_id, lines }) => {
    const record = workspace.getSession(session_id);
    const n = Math.min(Math.max(Number(lines) || 80, 1), 500);
    return ok("preview.logs", { lines: record.logs.slice(-n), status: record.status, diagnosis: record.diagnosis ?? null });
  }));

  executor.register("preview.update", guard("preview.update", async ({ session_id, files }) => {
    if (!files || typeof files !== "object" || Array.isArray(files)) throw new Error("files must be an object: { path: content }.");
    const { written, needsRestart } = await workspace.update(session_id, files);
    return ok("preview.update", { written, needs_restart: needsRestart });
  }));

  executor.register("preview.stop", guard("preview.stop", async ({ session_id }) => {
    return ok("preview.stop", { stopped: await workspace.stop(session_id) });
  }));

  executor.register("preview.list", guard("preview.list", () => ok("preview.list", workspace.list())));

  return workspace;
}

/** One executed action, for an audit log. */
export interface PreviewReceipt {
  verb: string;
  params: Record<string, unknown>;
  status: ActionResult["status"];
  effects: VerbEffects | undefined;
  error?: string;
  startedAt: string;
  durationMs: number;
}

export interface PreviewExecutorOptions extends PreviewWorkspaceOptions {
  /**
   * Called before a verb whose definition says requires_confirmation (preview.start).
   * Return false to refuse it. Without this, those verbs run.
   */
  confirm?: (action: Action) => boolean | Promise<boolean>;
  /** Called after every action with a receipt: what ran, how it ended, how long it took. */
  onReceipt?: (receipt: PreviewReceipt) => void;
}

/** Large or secret params are summarised in receipts rather than copied. */
function receiptParams(params: Record<string, unknown> = {}) {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(params)) {
    if (k === "files" && v && typeof v === "object") out[k] = `${Object.keys(v).length} files`;
    else if (k === "env" && v && typeof v === "object") out[k] = Object.keys(v);
    else out[k] = v;
  }
  return out;
}

/** An OpenVerb executor with every preview verb registered, plus its workspace. */
export function createPreviewExecutor(options: PreviewExecutorOptions = {}) {
  const executor = createExecutor(previewLibrary);
  const workspace = registerPreviewVerbs(executor, new PreviewWorkspace(options));
  const execute = async (action: Action): Promise<ActionResult> => {
    const startedAt = Date.now();
    const def = executor.getVerb(action.verb);
    let result: ActionResult;
    if (def?.requires_confirmation && options.confirm && !(await options.confirm(action))) {
      result = { verb: action.verb, status: "error", error_message: `${action.verb} was not confirmed.`, refused: true };
    } else {
      result = await executor.execute(action);
    }
    options.onReceipt?.({
      verb: action.verb,
      params: receiptParams(action.params),
      status: result.status,
      effects: previewEffects[action.verb],
      ...(result.error_message ? { error: result.error_message } : {}),
      startedAt: new Date(startedAt).toISOString(),
      durationMs: Date.now() - startedAt,
    });
    return result;
  };
  return { ...executor, execute, workspace };
}
