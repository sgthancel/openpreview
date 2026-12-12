import type { Diagnosis } from "@openverb/preview-core";

/** Classify a failure from collected log output so users get an actionable message, not a blank iframe. */
export function diagnose(log: string, phase: string): Diagnosis {
  const l = log.slice(-20000);
  if (/ERESOLVE|ETARGET|404 Not Found.*registry|No matching version|ERR_PNPM_/i.test(l))
    return { category: "dependency_install", summary: "Dependency installation failed.", hint: "Check package.json versions or the lockfile. The log above contains the package manager error." };
  if (/ENOTFOUND|ECONNREFUSED|ETIMEDOUT|getaddrinfo/i.test(l) && phase === "install")
    return { category: "network", summary: "Network error while installing dependencies." };
  const env = l.match(/(?:Missing|missing|undefined)[^\n]*?\b([A-Z][A-Z0-9_]{3,})\b[^\n]*(?:env|environment)/);
  if (env || /process\.env\.[A-Z_]+ is (?:undefined|not set)/.test(l))
    return { category: "missing_env", summary: `A required environment variable appears to be missing${env ? `: ${env[1]}` : ""}.`, hint: "Provide the variable in the preview environment settings." };
  if (/SyntaxError|Failed to compile|Module not found|Cannot find module|error TS\d+|\[vite\].*error|Build error/i.test(l))
    return { category: "compile_error", summary: "The project failed to compile.", hint: "This is an error inside the imported project, reported by its own toolchain." };
  if (phase === "start")
    return { category: "port_timeout", summary: "The dev server did not become reachable in time.", hint: "The server may listen on a hard-coded port/host, or crash on startup. See the log." };
  return { category: "unknown", summary: `Preview failed during "${phase}".` };
}

/** OpenPreview never injects scripts into imported sites; diagnostics come from runtime logs only. */
export const DIAGNOSTICS_VERSION = "0.1.0";
