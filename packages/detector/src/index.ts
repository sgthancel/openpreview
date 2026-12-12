import type { Command, DetectionResult, Framework, PackageManager } from "@openverb/preview-core";

/** Minimal read-only view of a project for detection. */
export interface FileView {
  paths: string[];
  read(path: string): string | null;
}

const DEFAULT_PORT = 3000;

/** Directories that are never meaningful for detection. */
const IGNORED = /(^|\/)(node_modules|\.git|\.next|dist|build|\.astro|\.svelte-kit|\.vercel|\.turbo|\.cache)\//;

export function findRoot(paths: string[]): string {
  const clean = paths.filter((p) => !IGNORED.test(p));
  const depth = (p: string) => p.split("/").length;
  const pick = (name: string) =>
    clean
      .filter((p) => p === name || p.endsWith("/" + name))
      .sort((a, b) => depth(a) - depth(b))[0];
  const marker = pick("package.json") ?? pick("index.html");
  if (!marker) return "";
  const idx = marker.lastIndexOf("/");
  return idx === -1 ? "" : marker.slice(0, idx + 1);
}

function x(bin: string, ...args: string[]): Command {
  // `npx --no-install` resolves node_modules/.bin regardless of package manager.
  return { cmd: "npx", args: ["--no-install", bin, ...args] };
}

function installFor(pm: PackageManager): Command | null {
  switch (pm) {
    case "pnpm": return { cmd: "pnpm", args: ["install", "--no-frozen-lockfile"] };
    case "yarn": return { cmd: "yarn", args: ["install"] };
    case "bun": return { cmd: "bun", args: ["install"] };
    case "npm": return { cmd: "npm", args: ["install", "--no-audit", "--no-fund", "--loglevel=error"] };
    default: return null;
  }
}

function runScript(pm: PackageManager, script: string): Command {
  const bin = pm === "none" ? "npm" : pm;
  return { cmd: bin, args: ["run", script] };
}

function parseEnvKeys(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith("#") && l.includes("="))
    .map((l) => l.split("=")[0].replace(/^export\s+/, "").trim());
}

export function detect(view: FileView): DetectionResult {
  const root = findRoot(view.paths);
  const rel = (p: string) => root + p;
  const has = (p: string) => view.paths.includes(rel(p));
  const hasAny = (...ps: string[]) => ps.some(has);

  const warnings: string[] = [];
  const blockers: string[] = [];
  const traits = new Set<string>();

  let pkg: any = null;
  const pkgText = view.read(rel("package.json"));
  if (pkgText) {
    try { pkg = JSON.parse(pkgText); } catch { blockers.push("package.json is not valid JSON."); }
  }
  const deps: Record<string, string> = { ...(pkg?.dependencies ?? {}), ...(pkg?.devDependencies ?? {}) };
  const dep = (n: string) => n in deps;
  const scripts: Record<string, string> = pkg?.scripts ?? {};

  let pm: PackageManager = "none";
  if (pkg) {
    pm = has("pnpm-lock.yaml") ? "pnpm"
      : has("yarn.lock") ? "yarn"
      : hasAny("bun.lockb", "bun.lock") ? "bun"
      : "npm";
    const declared = String(pkg.packageManager ?? "");
    if (declared.startsWith("pnpm")) pm = "pnpm";
    else if (declared.startsWith("yarn")) pm = "yarn";
  }

  if (dep("react")) traits.add("react");
  if (dep("vue")) traits.add("vue");
  if (dep("svelte")) traits.add("svelte");
  if (dep("typescript") || has("tsconfig.json")) traits.add("typescript");
  if (dep("tailwindcss") || dep("@tailwindcss/vite") || hasAny("tailwind.config.js", "tailwind.config.ts", "tailwind.config.cjs", "tailwind.config.mjs")) traits.add("tailwind");
  if (dep("express")) traits.add("express");
  if (dep("fastify")) traits.add("fastify");

  const P = "{PORT}";
  let framework: Framework = "unknown";
  let dev: Command | null = null;

  if (dep("next")) {
    framework = "next";
    traits.add(view.paths.some((p) => p.startsWith(rel("app/")) || p.startsWith(rel("src/app/"))) ? "app-router" : "pages-router");
    dev = x("next", "dev", "-H", "0.0.0.0", "-p", P);
  } else if (dep("astro")) {
    framework = "astro";
    dev = x("astro", "dev", "--host", "0.0.0.0", "--port", P);
  } else if (dep("@sveltejs/kit")) {
    framework = "sveltekit";
    dev = x("vite", "dev", "--host", "0.0.0.0", "--port", P, "--strictPort");
  } else if (dep("nuxt")) {
    framework = "nuxt";
    dev = x("nuxi", "dev", "--host", "0.0.0.0", "--port", P);
  } else if (dep("@remix-run/dev") && !dep("vite")) {
    framework = "remix";
    dev = { ...runScript(pm, "dev"), env: { PORT: P } };
  } else if (dep("gatsby")) {
    framework = "gatsby";
    dev = x("gatsby", "develop", "-H", "0.0.0.0", "-p", P);
  } else if (dep("@angular/core") && dep("@angular/cli")) {
    framework = "angular";
    dev = x("ng", "serve", "--host", "0.0.0.0", "--port", P, "--disable-host-check");
  } else if (dep("react-scripts")) {
    framework = "cra";
    dev = { ...x("react-scripts", "start"), env: { PORT: P, HOST: "0.0.0.0", BROWSER: "none", DANGEROUSLY_DISABLE_HOST_CHECK: "true" } };
  } else if (dep("vite")) {
    framework = "vite";
    const fullStack = (traits.has("express") || traits.has("fastify")) && scripts.dev && !/^\s*vite(\s|$)/.test(scripts.dev);
    if (fullStack) {
      framework = "node";
      dev = { ...runScript(pm, "dev"), env: { PORT: P, HOST: "0.0.0.0" } };
    } else {
      dev = x("vite", "--host", "0.0.0.0", "--port", P, "--strictPort");
    }
  } else if (pkg && (scripts.dev || scripts.start)) {
    framework = "node";
    dev = { ...runScript(pm, scripts.dev ? "dev" : "start"), env: { PORT: P, HOST: "0.0.0.0" } };
  } else if (view.paths.some((p) => p.startsWith(root) && /\.html?$/i.test(p))) {
    framework = "static";
    pm = "none";
    dev = { cmd: "node", args: [".openpreview/static-server.mjs", P] };
  }

  if (framework === "unknown") {
    if (hasAny("requirements.txt", "pyproject.toml", "manage.py")) blockers.push("Python projects are not supported yet.");
    else if (hasAny("composer.json", "index.php")) blockers.push("PHP projects are not supported yet.");
    else if (has("Gemfile")) blockers.push("Ruby projects are not supported yet.");
    else blockers.push("No package.json or HTML entry point was found.");
  }

  // Environment requirements.
  const envExample = view.read(rel(".env.example")) ?? view.read(rel(".env.sample")) ?? view.read(rel(".env.local.example"));
  const envKeysRequired = envExample ? parseEnvKeys(envExample) : [];
  if (envKeysRequired.length) warnings.push(`Project expects environment variables: ${envKeysRequired.join(", ")}.`);
  if (dep("prisma") || dep("@prisma/client")) warnings.push("Uses Prisma — a database may be required.");
  if (dep("mongoose") || dep("pg") || dep("mysql2")) warnings.push("Uses a database driver — backend routes may fail without a database.");

  const frameworkLabel: Record<Framework, string> = {
    static: "Static HTML", vite: "Vite", next: "Next.js", astro: "Astro", sveltekit: "SvelteKit",
    nuxt: "Nuxt", cra: "Create React App", angular: "Angular", remix: "Remix", gatsby: "Gatsby",
    node: "Node.js server", unknown: "Unknown",
  };
  const lib = traits.has("react") ? "React" : traits.has("vue") ? "Vue" : traits.has("svelte") ? "Svelte" : "";
  let label = frameworkLabel[framework];
  if (framework === "vite" && lib) label = `${lib} + Vite`;
  if (framework === "node" && lib) label = `${traits.has("express") ? "Express" : "Node"} + ${lib}`;
  if (framework === "next") label += traits.has("app-router") ? " (App Router)" : " (Pages Router)";
  const extras = [traits.has("typescript") && "TypeScript", traits.has("tailwind") && "Tailwind"].filter(Boolean);
  if (extras.length) label += ` · ${extras.join(" · ")}`;

  return {
    framework,
    label,
    traits: [...traits],
    packageManager: pm,
    root,
    install: framework === "static" ? null : installFor(pm),
    dev,
    port: DEFAULT_PORT,
    warnings,
    blockers,
    envKeysRequired,
  };
}

/** Substitute `{PORT}` placeholders. */
export function resolveCommand(c: Command, port: number): Command {
  const sub = (s: string) => s.split("{PORT}").join(String(port));
  return {
    cmd: c.cmd,
    args: c.args.map(sub),
    env: c.env ? Object.fromEntries(Object.entries(c.env).map(([k, v]) => [k, sub(v)])) : undefined,
  };
}
