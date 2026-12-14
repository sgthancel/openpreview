import type { Command, ProjectFile } from "@openverb/preview-core";
import type { ExecOptions, RunningProcess, RuntimeAdapter, RuntimeSession } from "../types";

/**
 * VERCEL SANDBOX adapter — each project runs in its own Firecracker microVM.
 *
 * Credentials, in order:
 *  1. a `credentials` resolver passed to `createVercelSandboxAdapter()` (called per sandbox call), else
 *  2. VERCEL_TOKEN + VERCEL_TEAM_ID + VERCEL_PROJECT_ID, else
 *  3. the deployment's OIDC token: VERCEL_OIDC_TOKEN, or — inside a Vercel Function, where the token
 *     is not in process.env — `getVercelOidcToken()` from @vercel/functions (an optional peer).
 *     Its owner_id / project_id claims name the team and project the sandbox is billed to.
 *
 * Supports @vercel/sandbox 1.x.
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

export interface VercelCredentials {
  token: string;
  teamId: string;
  projectId: string;
}

export interface VercelSandboxAdapterOptions {
  /** Registry name. Default "vercel-sandbox". */
  name?: string;
  /** Resolve credentials per call (e.g. from a request-scoped OIDC token). Overrides the env lookup. */
  credentials?: () => VercelCredentials | Promise<VercelCredentials>;
  /** Override `available()`. Default: true when credentials can come from the env or Vercel's runtime. */
  available?: () => boolean;
  /** Sandbox vCPUs. Default 2. */
  vcpus?: number;
  /** Sandbox runtime image. Default "node22". */
  runtime?: string;
}

async function sdk() {
  // Dynamic import keeps the SDK optional for local-only usage.
  const mod = await import("@vercel/sandbox");
  return mod.Sandbox;
}

function claims(jwt: string): Record<string, unknown> {
  const payload = jwt.split(".")[1];
  if (!payload) throw new Error("Malformed Vercel OIDC token.");
  return JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
}

async function oidcToken(): Promise<string> {
  if (process.env.VERCEL_OIDC_TOKEN) return process.env.VERCEL_OIDC_TOKEN;
  // Not a literal specifier, so bundlers leave it alone and it stays an optional peer.
  const spec = "@vercel/functions/oidc";
  let mod: { getVercelOidcToken?: () => Promise<string> };
  try {
    mod = await import(spec);
  } catch {
    throw new Error(
      "No Vercel credentials: set VERCEL_TOKEN + VERCEL_TEAM_ID + VERCEL_PROJECT_ID, or install @vercel/functions to use the deployment's OIDC token.",
    );
  }
  if (!mod.getVercelOidcToken) throw new Error("@vercel/functions has no getVercelOidcToken().");
  return mod.getVercelOidcToken();
}

/** The default credential lookup: explicit env credentials, else the OIDC token and its claims. */
export async function vercelCredentialsFromEnv(): Promise<VercelCredentials> {
  const { VERCEL_TOKEN, VERCEL_TEAM_ID, VERCEL_PROJECT_ID } = process.env;
  if (VERCEL_TOKEN && VERCEL_TEAM_ID && VERCEL_PROJECT_ID) {
    return { token: VERCEL_TOKEN, teamId: VERCEL_TEAM_ID, projectId: VERCEL_PROJECT_ID };
  }
  const token = await oidcToken();
  const c = claims(token);
  const teamId = typeof c.owner_id === "string" ? c.owner_id : "";
  const projectId = typeof c.project_id === "string" ? c.project_id : "";
  if (!teamId || !projectId) throw new Error("The Vercel OIDC token has no owner_id/project_id claims.");
  return { token, teamId, projectId };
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
    const exited: Promise<number> = c.wait().then((r: any) => r.exitCode ?? 0).catch(() => 1);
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

/** Build a Vercel Sandbox adapter, optionally with its own credential resolver and name. */
export function createVercelSandboxAdapter(options: VercelSandboxAdapterOptions = {}): RuntimeAdapter {
  const resolve = options.credentials ?? vercelCredentialsFromEnv;
  return {
    name: options.name ?? "vercel-sandbox",
    available() {
      if (options.available) return options.available();
      if (options.credentials) return true;
      const e = process.env;
      return Boolean(e.VERCEL || e.VERCEL_OIDC_TOKEN || (e.VERCEL_TOKEN && e.VERCEL_TEAM_ID && e.VERCEL_PROJECT_ID));
    },
    async create({ timeoutMs }) {
      const [Sandbox, credentials] = await Promise.all([sdk(), resolve()]);
      const sb = await Sandbox.create({
        ...credentials,
        runtime: options.runtime ?? "node22",
        ports: [PORT],
        timeout: timeoutMs,
        resources: { vcpus: options.vcpus ?? 2 },
      } as any);
      return new VercelSession(sb.sandboxId, sb);
    },
    async stopById(id) {
      const [Sandbox, credentials] = await Promise.all([sdk(), resolve()]);
      const sb = await Sandbox.get({ sandboxId: id, ...credentials } as any);
      await sb.stop();
    },
  };
}

/** Default adapter: env credentials, or the deployment's OIDC token. */
export const vercelSandboxAdapter: RuntimeAdapter = createVercelSandboxAdapter();
