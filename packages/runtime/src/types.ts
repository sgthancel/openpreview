import type { Command, ProjectFile } from "@openverb/preview-core";

export interface ExecOptions {
  env?: Record<string, string>;
  onLog?: (stream: "stdout" | "stderr", text: string) => void;
}

export interface RunningProcess {
  /** Resolves with the exit code when the process ends. */
  exited: Promise<number>;
  kill(): Promise<void>;
}

/** One isolated execution environment for one imported project. */
export interface RuntimeSession {
  id: string;
  writeFiles(files: ProjectFile[]): Promise<void>;
  /** Run to completion. */
  exec(cmd: Command, opts?: ExecOptions): Promise<number>;
  /** Start a long-running process (dev server). */
  spawn(cmd: Command, opts?: ExecOptions): Promise<RunningProcess>;
  /** Public URL the browser iframe should load for a port. */
  publicUrl(port: number): string;
  /** URL the server can probe to check readiness (may differ from publicUrl). */
  probeUrl(port: number): string;
  /** Port the project should listen on in this environment. */
  port: number;
  stop(): Promise<void>;
}

export interface RuntimeAdapter {
  name: string;
  /** Whether this adapter can run in the current environment. */
  available(): boolean;
  create(opts: { timeoutMs: number }): Promise<RuntimeSession>;
  /** Stop a session by id (may be called from a different serverless invocation). */
  stopById(id: string): Promise<void>;
}
