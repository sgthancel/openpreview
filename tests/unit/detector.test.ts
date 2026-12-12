import { describe, it, expect } from "vitest";
import { detect, findRoot, resolveCommand } from "../../packages/detector/src/index";

const view = (files: Record<string, string>) => ({
  paths: Object.keys(files),
  read: (p: string) => files[p] ?? null,
});
const pkg = (deps: Record<string, string>, scripts: Record<string, string> = { dev: "x" }) =>
  JSON.stringify({ dependencies: deps, scripts });

describe("detector", () => {
  it("static html", () => {
    const d = detect(view({ "index.html": "<h1>x</h1>", "styles.css": "" }));
    expect(d.framework).toBe("static");
    expect(d.install).toBeNull();
  });
  it("react + vite with pnpm", () => {
    const d = detect(view({ "package.json": pkg({ react: "19", vite: "6" }), "pnpm-lock.yaml": "" }));
    expect(d.framework).toBe("vite");
    expect(d.label).toContain("React + Vite");
    expect(d.packageManager).toBe("pnpm");
    expect(resolveCommand(d.dev!, 5555).args).toContain("5555");
  });
  it("next app router", () => {
    const d = detect(view({ "package.json": pkg({ next: "15", react: "19" }), "app/page.tsx": "", "tsconfig.json": "{}" }));
    expect(d.framework).toBe("next");
    expect(d.traits).toContain("app-router");
    expect(d.label).toContain("TypeScript");
  });
  it("next pages router", () => {
    const d = detect(view({ "package.json": pkg({ next: "15" }), "pages/index.js": "" }));
    expect(d.traits).toContain("pages-router");
  });
  it("astro, vue, svelte, tailwind", () => {
    expect(detect(view({ "package.json": pkg({ astro: "5" }) })).framework).toBe("astro");
    expect(detect(view({ "package.json": pkg({ vue: "3", vite: "6" }) })).label).toContain("Vue");
    expect(detect(view({ "package.json": pkg({ svelte: "5", vite: "6" }) })).label).toContain("Svelte");
    expect(detect(view({ "package.json": pkg({ react: "19", vite: "6", tailwindcss: "3" }) })).traits).toContain("tailwind");
  });
  it("express + vite full stack uses project dev script", () => {
    const d = detect(view({ "package.json": pkg({ express: "4", vite: "6", react: "19" }, { dev: "node server.js" }) }));
    expect(d.framework).toBe("node");
    expect(d.dev!.args).toEqual(["run", "dev"]);
  });
  it("nested root (zip wrapper / monorepo-ish)", () => {
    expect(findRoot(["my-site/package.json", "my-site/src/main.js"])).toBe("my-site/");
    const d = detect(view({ "site/package.json": pkg({ vite: "6" }) }));
    expect(d.root).toBe("site/");
  });
  it("reports unsupported runtimes and env requirements", () => {
    expect(detect(view({ "requirements.txt": "flask" })).blockers[0]).toMatch(/Python/);
    const d = detect(view({ "package.json": pkg({ next: "15" }), ".env.example": "DATABASE_URL=\nAPI_KEY=" }));
    expect(d.envKeysRequired).toEqual(["DATABASE_URL", "API_KEY"]);
  });
});
