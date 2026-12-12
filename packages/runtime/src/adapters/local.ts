import { spawn as nodeSpawn } from "node:child_process";
import { mkdir, rm, writeFile } from "node:fs/promises";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { randomUUID } from "node:crypto";
import type { Command, ProjectFile } from "@openverb/preview-core";
import type { ExecOptions, RunningProcess, RuntimeAdapter, RuntimeSession } from "../types";

/**
 * LOCAL adapter — runs projects as child processes in a temp directory on THIS machine.
 * Development only: it provides no isolation. Disabled when NODE_ENV=production unless
 * OPENPREVIEW_ALLOW_LOCAL=1 is set explicitly.
 */

type Registry = Map<string, LocalSession>;
const g = globalThis as unknown as { __openpreviewLocal?: Registry };
const registry: Registry = (g.__openpreviewLocal ??= new Map());

const isWin = process.platform === "win32";
const SAFE_ENV_KEYS = ["PATH", "Path", "PATHEXT", "SystemRoot", "ComSpec", "TEMP", "TMP", "HOME", "USERPROFILE", "APPDATA", "LOCALAPPDATA", "ProgramFiles", "ProgramFiles(x86)", "SystemDrive", "windir", "NVM_HOME", "NVM_SYMLINK", "npm_config_cache"];

/** Only pass through non-secret env vars so imported code can't read host credentials. */
function baseEnv(): Record<string, string> {
  const env: Record<string, string> = {};
  for (const k of SAFE_ENV_KEYS) if (process.env[k]) env[k] = process.env[k]!;
  return { ...env, CI: "1", FORCE_COLOR: "0", NO_COLOR: "1", NEXT_TELEMETRY_DISABLED: "1", ASTRO_TELEMETRY_DISABLED: "1", BROWSER: "none" };
}

function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.on("error", reject);
    srv.listen(0, () => {
      const { port } = srv.address() as net.AddressInfo;
      srv.close(() => resolve(port));
    });
  });
}

function killTree(pid: number | undefined) {
  if (!pid) return Promise.resolve();
  return new Promise<void>((resolve) => {
    if (isWin) {
      nodeSpawn("taskkill", ["/pid", String(pid), "/T", "/F"], { stdio: "ignore" }).on("close", () => resolve());
    } else {
      try { process.kill(-pid, "SIGKILL"); } catch { try { process.kill(pid, "SIGKILL"); } catch { /* gone */ } }
      resolve();
    }
  });
}

class LocalSession implements RuntimeSession {
  procs = new Set<number>();
  timer: NodeJS.Timeout;
  constructor(public id: string, public dir: string, public port: number, timeoutMs: number) {
    this.timer = setTimeout(() => void this.stop(), timeoutMs);
    this.timer.unref?.();
  }

  async writeFiles(files: ProjectFile[]) {
    for (const f of files) {
      const full = path.join(this.dir, f.path);
      if (!full.startsWith(this.dir)) throw new Error(`Refusing to write outside sandbox: ${f.path}`);
      await mkdir(path.dirname(full), { recursive: true });
      await writeFile(full, f.data);
    }
  }

  private start(cmd: Command, opts: ExecOptions = {}) {
    const child = nodeSpawn(cmd.cmd, cmd.args, {
      cwd: this.dir,
      env: { ...baseEnv(), ...cmd.env, ...opts.env },
      shell: isWin, // resolves npm.cmd / npx.cmd on Windows
      detached: !isWin,
      windowsHide: true,
    });
    if (child.pid) this.procs.add(child.pid);
    child.stdout?.on("data", (d) => opts.onLog?.("stdout", d.toString()));
    child.stderr?.on("data", (d) => opts.onLog?.("stderr", d.toString()));
    const exited = new Promise<number>((resolve) => {
      child.on("error", (e) => { opts.onLog?.("stderr", String(e.message) + "\n"); resolve(127); });
      child.on("close", (code) => { if (child.pid) this.procs.delete(child.pid); resolve(code ?? 1); });
    });
    return { child, exited };
  }

  exec(cmd: Command, opts?: ExecOptions) {
    return this.start(cmd, opts).exited;
  }

  async spawn(cmd: Command, opts?: ExecOptions): Promise<RunningProcess> {
    const { child, exited } = this.start(cmd, opts);
    return { exited, kill: () => killTree(child.pid) };
  }

  publicUrl(port: number) { return `http://localhost:${port}`; }
  probeUrl(port: number) { return `http://127.0.0.1:${port}`; }

  async stop() {
    clearTimeout(this.timer);
    registry.delete(this.id);
    await Promise.all([...this.procs].map(killTree));
    this.procs.clear();
    await rm(this.dir, { recursive: true, force: true, maxRetries: 3 }).catch(() => {});
  }
}

export const localAdapter: RuntimeAdapter = {
  name: "local",
  available() {
    return process.env.NODE_ENV !== "production" || process.env.OPENPREVIEW_ALLOW_LOCAL === "1";
  },
  async create({ timeoutMs }) {
    const id = "loc_" + randomUUID().slice(0, 12);
    const dir = path.join(os.tmpdir(), "openpreview", id);
    await mkdir(dir, { recursive: true });
    const s = new LocalSession(id, dir, await freePort(), timeoutMs);
    registry.set(id, s);
    return s;
  },
  async stopById(id) {
    await registry.get(id)?.stop();
  },
};

export function listLocalSessions() {
  return [...registry.keys()];
}
