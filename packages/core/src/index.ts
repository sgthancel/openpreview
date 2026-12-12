/**
 * @openverb/preview-core — shared, dependency-free types used by every OpenPreview package.
 */

/** A single file of an imported project. Paths are POSIX, relative to the project root. */
export interface ProjectFile {
  path: string;
  /** Raw bytes. Text files are UTF-8 encoded. */
  data: Uint8Array;
}

export interface Project {
  name: string;
  source: "folder" | "zip" | "github" | "api";
  files: ProjectFile[];
}

export type Framework =
  | "static"
  | "vite"
  | "next"
  | "astro"
  | "sveltekit"
  | "nuxt"
  | "cra"
  | "angular"
  | "remix"
  | "gatsby"
  | "node"
  | "unknown";

export type PackageManager = "npm" | "pnpm" | "yarn" | "bun" | "none";

export interface Command {
  cmd: string;
  args: string[];
  env?: Record<string, string>;
}

export interface DetectionResult {
  framework: Framework;
  /** Human readable label, e.g. "React + Vite (TypeScript)". */
  label: string;
  /** Extra traits found: react, vue, svelte, typescript, tailwind, express… */
  traits: string[];
  packageManager: PackageManager;
  /** Path prefix of the real project root inside the imported files ("" = top level). */
  root: string;
  install: Command | null;
  /** Native dev server command. `{PORT}` placeholders are substituted by the runtime. */
  dev: Command | null;
  /** Port the dev server should listen on. */
  port: number;
  /** Things that may prevent a correct preview (missing env vars, databases…). */
  warnings: string[];
  /** Hard blockers. If non-empty the runtime refuses to start. */
  blockers: string[];
  envKeysRequired: string[];
}

export type LogLevel = "info" | "success" | "warn" | "error" | "stdout" | "stderr";

export type PreviewEvent =
  | { type: "step"; step: PreviewStep; status: "start" | "done" | "fail"; message?: string; at: number }
  | { type: "log"; level: LogLevel; message: string; at: number }
  | { type: "detected"; detection: DetectionResult; at: number }
  | { type: "ready"; sessionId: string; adapter: string; url: string; at: number }
  | { type: "error"; message: string; diagnosis?: Diagnosis; at: number }
  | { type: "stopped"; sessionId: string; at: number };

export type PreviewStep =
  | "import"
  | "detect"
  | "create_sandbox"
  | "upload"
  | "install"
  | "start"
  | "ready";

export interface Diagnosis {
  category:
    | "dependency_install"
    | "missing_env"
    | "port_timeout"
    | "compile_error"
    | "unsupported"
    | "network"
    | "unknown";
  summary: string;
  hint?: string;
}

export interface SessionInfo {
  id: string;
  adapter: string;
  url: string;
  createdAt: number;
}

export const now = () => Date.now();
