import type { Command, ProjectFile } from "@openverb/preview-core";
import type { ExecOptions, RunningProcess, RuntimeAdapter, RuntimeSession } from "../types";

/**
 * VERCEL SANDBOX adapter — each project runs in its own Firecracker microVM.
 * Auth: VERCEL_OIDC_TOKEN (automatic on Vercel / `vercel env pull`) or
 * VERCEL_TOKEN + VERCEL_TEAM_ID + VERCEL_PROJECT_ID.
 */

const PORT = 3000;
const SANDBOX_ENV = {
  CI: "1",
  NO_COLOR: "1",
  NEXT_TELEMETRY_DISABLED: "1",
  ASTRO_TELEMETRY_DISABLED: "1",
  BROWSER: "none",
  // Vite >=6 rejects unknown Host headers; allow the sandbox preview domain without editing the project.
  __VITE_ADDITIONAL_SERVER_ALLOWED_HOSTS: ".vercel.run",
};

async function sdk() {
  // Dynamic import keeps the SDK optional for local-only usage.
  const mod = await import("@vercel/sandbox");
  return mod.Sandbox;
}

function credentials() {
  const { VERCEL_TOKEN, VERCEL_TEAM_ID, VERCEL_PROJECT_ID } = process.env;
  return VERCEL_TOKEN && VERCEL_TEAM_ID && VERCEL_PROJECT_ID
    ? { token: VERCEL_TOKEN, teamId: VERCEL_TEAM_ID, projectId: VERCEL_PROJECT_ID }
    : {};
}

class VercelSession implements RuntimeSession {
  port = PORT;
  constructor(public id: string, private sb: any) {}

  async writeFiles(files: ProjectFile[]) {
    const CHUNK = 100;
    for (let i = 0; i < files.length; i += CHUNK) {
      await this.sb.writeFiles(files.slice(i, i + CHUNK).map((f) => ({ path: f.path, content: Buffer.from(f.data) })));
    }
  }

  private async run(cmd: Command, opts: ExecOptions = {}) {
    const c = await this.sb.runCommand({
      cmd: cmd.cmd,
      args: cmd.args,
      env: { ...SANDBOX_ENV, ...cmd.env, ...opts.env },
      detached: true,
    });
    const pump = (async () => {
      try {
        for await (const log of c.logs()) opts.onLog?.(log.stream === "stderr" ? "stderr" : "stdout", log.data);
      } catch { /* stream closed */ }
    })();
    const exited = c.wait().then((r: any) => r.exitCode ?? 0).catch(() => 1);
    return { c, exited, pump };
  }

  async exec(cmd: Command, opts?: ExecOptions) {
    const { exited, pump } = await this.run(cmd, opts);
    const code = await exited;
    await Promise.race([pump, new Promise((r) => setTimeout(r, 500))]);
    return code;
  }

  async spawn(cmd: Command, opts?: ExecOptions): Promise<RunningProcess> {
    const { c, exited } = await this.run(cmd, opts);
    return { exited, kill: async () => { try { await c.kill(); } catch { /* ignore */ } } };
  }

  publicUrl(port: number) { return this.sb.domain(port); }
  probeUrl(port: number) { return this.sb.domain(port); }
  async stop() { try { await this.sb.stop(); } catch { /* already stopped */ } }
}

export const vercelSandboxAdapter: RuntimeAdapter = {
  name: "vercel-sandbox",
  available() {
    return Boolean(process.env.VERCEL_OIDC_TOKEN || (process.env.VERCEL_TOKEN && process.env.VERCEL_TEAM_ID && process.env.VERCEL_PROJECT_ID));
  },
  async create({ timeoutMs }) {
    const Sandbox = await sdk();
    const sb = await Sandbox.create({
      ...credentials(),
      runtime: "node22",
      ports: [PORT],
      timeout: timeoutMs,
      resources: { vcpus: 2 },
    } as any);
    return new VercelSession(sb.sandboxId, sb);
  },
  async stopById(id) {
    const Sandbox = await sdk();
    const sb = await Sandbox.get({ sandboxId: id, ...credentials() } as any);
    await sb.stop();
  },
};
