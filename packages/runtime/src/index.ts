import type { Command, DetectionResult, PreviewEvent, Project } from "@openverb/preview-core";
import { detect, resolveCommand } from "@openverb/preview-detector";
import { fileView } from "@openverb/preview-importer";
import { diagnose } from "./diagnostics";
import { STATIC_SERVER_PATH, STATIC_SERVER_SOURCE } from "./static-server";
import type { RuntimeAdapter, RuntimeSession } from "./types";
import { localAdapter } from "./adapters/local";
import { createVercelSandboxAdapter, vercelCredentialsFromEnv, vercelSandboxAdapter } from "./adapters/vercel-sandbox";

export * from "./types";
export { diagnose } from "./diagnostics";
export { localAdapter, vercelSandboxAdapter, createVercelSandboxAdapter, vercelCredentialsFromEnv };
export type { VercelCredentials, VercelSandboxAdapterOptions } from "./adapters/vercel-sandbox";
export { STATIC_SERVER_SOURCE, STATIC_SERVER_PATH };

export const adapters: Record<string, RuntimeAdapter> = {
  "vercel-sandbox": vercelSandboxAdapter,
  local: localAdapter,
};

/** Pick an adapter: an adapter instance → explicit name → env OPENPREVIEW_RUNTIME → first available (sandbox preferred). */
export function selectAdapter(name?: string | RuntimeAdapter): RuntimeAdapter {
  if (name && typeof name === "object") {
    if (!name.available()) throw new Error(`Runtime adapter "${name.name}" is not available in this environment.`);
    return name;
  }
  const wanted = name || process.env.OPENPREVIEW_RUNTIME;
  if (wanted) {
    const a = adapters[wanted];
    if (!a) throw new Error(`Unknown runtime adapter "${wanted}".`);
    if (!a.available()) throw new Error(`Runtime adapter "${wanted}" is not available in this environment.`);
    return a;
  }
  const a = Object.values(adapters).find((x) => x.available());
  if (!a) throw new Error("No runtime adapter available. Configure Vercel Sandbox credentials (see README).");
  return a;
}

export interface RunOptions {
  /** An adapter name from `adapters`, or an adapter instance (e.g. from `createVercelSandboxAdapter`). */
  adapter?: string | RuntimeAdapter;
  env?: Record<string, string>;
  /** Max time a session may live. */
  sessionTimeoutMs?: number;
  installTimeoutMs?: number;
  readyTimeoutMs?: number;
  signal?: AbortSignal;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function waitForHttp(url: string, timeoutMs: number, alive: () => boolean, signal?: AbortSignal) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (signal?.aborted) throw new Error("aborted");
    if (!alive()) return false;
    try {
      const res = await fetch(url, { redirect: "manual", signal: AbortSignal.timeout(8000) });
      // Any HTTP response means the server is listening. 502/503 from the sandbox proxy means "not yet".
      if (res.status !== 502 && res.status !== 503 && res.status !== 504) return true;
    } catch { /* not listening yet */ }
    await sleep(1000);
  }
  return false;
}

/**
 * Full preview pipeline: detect → create sandbox → upload → install → start native dev server → wait for HTTP.
 * Emits progress events; resolves with the session (or throws after emitting an "error" event).
 */
export async function runPreview(
  project: Project,
  hostEmit: (e: PreviewEvent) => void,
  opts: RunOptions = {},
): Promise<{ session: RuntimeSession; url: string; detection: DetectionResult; adapter: string }> {
  // A throwing host callback must not abort the pipeline or skip session cleanup.
  const emit = (e: PreviewEvent) => { try { hostEmit(e); } catch { /* host's problem */ } };
  const t = () => Date.now();
  const logBuf: string[] = [];
  const log = (level: "info" | "success" | "warn" | "error" | "stdout" | "stderr", message: string) => {
    if (level === "stdout" || level === "stderr") logBuf.push(message);
    emit({ type: "log", level, message, at: t() });
  };
  let phase = "detect";
  const checkAborted = () => { if (opts.signal?.aborted) throw new Error("aborted"); };
  const aborted = new Promise<number>((resolve) => {
    if (opts.signal?.aborted) resolve(-2);
    else opts.signal?.addEventListener("abort", () => resolve(-2), { once: true });
  });
  let session: RuntimeSession | null = null;

  try {
    emit({ type: "step", step: "import", status: "done", message: `${project.files.length} files`, at: t() });

    emit({ type: "step", step: "detect", status: "start", at: t() });
    const detection = detect(fileView(project.files));
    emit({ type: "detected", detection, at: t() });
    detection.warnings.forEach((w) => log("warn", w));
    if (detection.blockers.length || !detection.dev) {
      throw Object.assign(new Error(detection.blockers.join(" ") || "No way to run this project."), { unsupported: true });
    }
    emit({ type: "step", step: "detect", status: "done", message: detection.label, at: t() });

    phase = "create_sandbox";
    const adapter = selectAdapter(opts.adapter);
    emit({ type: "step", step: "create_sandbox", status: "start", message: adapter.name, at: t() });
    session = await adapter.create({ timeoutMs: opts.sessionTimeoutMs ?? 30 * 60_000 });
    emit({ type: "step", step: "create_sandbox", status: "done", message: session.id, at: t() });

    checkAborted();
    phase = "upload";
    emit({ type: "step", step: "upload", status: "start", at: t() });
    const rootFiles = project.files
      .filter((f) => f.path.startsWith(detection.root))
      .map((f) => ({ path: f.path.slice(detection.root.length), data: f.data }));
    if (detection.framework === "static") {
      rootFiles.push({ path: STATIC_SERVER_PATH, data: new TextEncoder().encode(STATIC_SERVER_SOURCE) });
    }
    await session.writeFiles(rootFiles);
    emit({ type: "step", step: "upload", status: "done", message: `${rootFiles.length} files`, at: t() });

    checkAborted();
    const onLog = (stream: "stdout" | "stderr", text: string) => log(stream, text);
    const userEnv = opts.env ?? {};

    if (detection.install) {
      phase = "install";
      let install: Command = detection.install;
      emit({ type: "step", step: "install", status: "start", message: `${install.cmd} ${install.args.join(" ")}`, at: t() });
      if (install.cmd !== "npm") {
        const ok = (await session.exec({ cmd: install.cmd, args: ["--version"] })) === 0;
        if (!ok && install.cmd === "pnpm") {
          // Try corepack-free global install of pnpm inside the sandbox, else fall back to npm.
          log("warn", "pnpm not found in runtime; installing it.");
          const got = (await session.exec({ cmd: "npm", args: ["install", "-g", "pnpm@9"] }, { onLog })) === 0;
          if (!got) install = { cmd: "npm", args: ["install", "--no-audit", "--no-fund", "--loglevel=error"] };
        } else if (!ok) {
          log("warn", `${install.cmd} not found in runtime; falling back to npm install (lockfile ignored).`);
          install = { cmd: "npm", args: ["install", "--no-audit", "--no-fund", "--loglevel=error"] };
        }
      }
      const code = await Promise.race([
        session.exec(install, { onLog, env: userEnv }),
        sleep(opts.installTimeoutMs ?? 8 * 60_000).then(() => -1),
        aborted,
      ]);
      if (code === -2) throw new Error("aborted");
      if (code !== 0) throw new Error(code === -1 ? "Dependency installation timed out." : `Dependency installation failed (exit ${code}).`);
      emit({ type: "step", step: "install", status: "done", at: t() });
    }

    checkAborted();
    phase = "start";
    const dev = resolveCommand(detection.dev, session.port);
    emit({ type: "step", step: "start", status: "start", message: `${dev.cmd} ${dev.args.join(" ")}`, at: t() });
    const proc = await session.spawn(dev, { onLog, env: { ...userEnv, PORT: String(session.port) } });
    let alive = true;
    let exitCode: number | null = null;
    proc.exited.then((c) => { alive = false; exitCode = c; });
    const ok = await waitForHttp(session.probeUrl(session.port), opts.readyTimeoutMs ?? 4 * 60_000, () => alive, opts.signal);
    if (!ok) throw new Error(alive ? "Dev server did not respond in time." : `Dev server exited with code ${exitCode}.`);
    emit({ type: "step", step: "start", status: "done", at: t() });

    const url = session.publicUrl(session.port);
    emit({ type: "step", step: "ready", status: "done", message: url, at: t() });
    emit({ type: "ready", sessionId: session.id, adapter: adapter.name, url, at: t() });
    return { session, url, detection, adapter: adapter.name };
  } catch (err) {
    const message = (err as Error).message;
    const diagnosis = (err as any).unsupported
      ? { category: "unsupported" as const, summary: message }
      : diagnose(logBuf.join("") + "\n" + message, phase);
    emit({ type: "step", step: phase as any, status: "fail", message, at: t() });
    emit({ type: "error", message, diagnosis, at: t() });
    await session?.stop().catch(() => {});
    throw err;
  }
}
