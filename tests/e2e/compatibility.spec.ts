import { test, expect, type APIRequestContext } from "@playwright/test";
import { readdirSync, readFileSync, existsSync, statSync } from "node:fs";
import path from "node:path";
import { zipSync } from "fflate";

/**
 * Compatibility suite: every folder in fixtures/ (and fixtures/community/*) is imported
 * through the public API exactly as a user would, then the real running site is verified.
 */
const ROOT = path.resolve(__dirname, "../../fixtures");
const IGNORE = /(^|\/)(node_modules|\.git|\.next|dist|\.astro)(\/|$)/;

interface Expect {
  title?: string;
  /** Absent for community smoke tests: then any visible page content counts. */
  marker?: string;
  markerColor?: string;
  click?: { expect: string };
  navigate?: { path: string; expect: string };
  api?: { path: string; contains: string };
  asset?: string;
}

/** Curated fixtures need an expect file; community sites (fixtures/community/*) are included either way. */
function collect(dir: string): string[] {
  if (!existsSync(dir)) return [];
  const sub = (d: string) => readdirSync(d).filter((n) => !n.startsWith(".") && statSync(path.join(d, n)).isDirectory());
  const curated = sub(dir)
    .filter((n) => n !== "community" && existsSync(path.join(dir, n, "openpreview.expect.json")))
    .map((n) => path.join(dir, n));
  const communityDir = path.join(dir, "community");
  const community = existsSync(communityDir) ? sub(communityDir).map((n) => path.join(communityDir, n)) : [];
  return [...curated, ...community];
}

function zipDir(dir: string) {
  const out: Record<string, Uint8Array> = {};
  const walk = (d: string, rel: string) => {
    for (const n of readdirSync(d)) {
      const r = rel ? `${rel}/${n}` : n;
      if (IGNORE.test(r) || n === "openpreview.expect.json") continue;
      const full = path.join(d, n);
      if (statSync(full).isDirectory()) walk(full, r);
      else out[r] = new Uint8Array(readFileSync(full));
    }
  };
  walk(dir, "");
  return Buffer.from(zipSync(out));
}

async function startSession(request: APIRequestContext, name: string, zip: Buffer) {
  const res = await request.post(`/api/sessions?name=${encodeURIComponent(name)}`, {
    data: zip,
    headers: { "content-type": "application/zip" },
    timeout: 9 * 60_000,
  });
  expect(res.ok(), await res.text().catch(() => "")).toBeTruthy();
  const events = (await res.text()).split("\n").filter(Boolean).map((l) => JSON.parse(l));
  const ready = events.find((e) => e.type === "ready");
  const error = events.find((e) => e.type === "error");
  const logTail = events.filter((e) => e.type === "log").map((e) => e.message).join("").slice(-3000);
  return { ready, error, logTail, detected: events.find((e) => e.type === "detected")?.detection };
}

for (const dir of collect(ROOT)) {
  const name = path.basename(dir);
  const expectFile = path.join(dir, "openpreview.expect.json");
  const exp: Expect = existsSync(expectFile) ? JSON.parse(readFileSync(expectFile, "utf8")) : { title: `Community: ${name}` };

  test(`${exp.title ?? name} [${name}]`, async ({ page, request }) => {
    const { ready, error, logTail, detected } = await startSession(request, name, zipDir(dir));
    test.info().annotations.push({ type: "framework", description: detected?.label ?? "?" });
    expect(ready, `Preview failed: ${error?.message}\n${error?.diagnosis?.summary ?? ""}\n--- log tail ---\n${logTail}`).toBeTruthy();
    const base: string = ready.url.replace(/\/$/, "");

    const consoleErrors: string[] = [];
    page.on("pageerror", (e) => consoleErrors.push(e.message));

    try {
      // Rendering + JS execution (marker is rendered by the framework for SPA fixtures).
      await page.goto(base + "/", { waitUntil: "domcontentloaded", timeout: 180_000 });
      const marker = page.locator("#op-marker");
      if (exp.marker) {
        await expect(marker).toHaveText(exp.marker, { timeout: 120_000 });
      } else {
        // Smoke test for sites without an expect file: something real must render.
        await page.waitForLoadState("load");
        await expect
          .poll(() => page.evaluate(() => document.body?.innerText.trim().length ?? 0), { timeout: 120_000, message: "page rendered no visible text" })
          .toBeGreaterThan(0);
      }

      // Stylesheets actually applied.
      if (exp.markerColor) {
        await expect.poll(() => marker.evaluate((el) => getComputedStyle(el).color), { timeout: 30_000 }).toBe(exp.markerColor);
      }

      // Interactivity. SSR frameworks (Next, Astro, Nuxt…) paint server HTML before the client
      // bundle hydrates; a click before hydration is silently lost, so wait for the page to settle.
      if (exp.click) {
        await page.waitForLoadState("load");
        await page.waitForLoadState("networkidle", { timeout: 60_000 }).catch(() => {});
        await page.locator("#op-button").click();
        await expect(page.locator("#op-result")).toHaveText(exp.click.expect, { timeout: 15_000 });
      }

      // Assets.
      if (exp.asset) {
        const r = await page.request.get(base + exp.asset);
        expect(r.status(), `asset ${exp.asset}`).toBe(200);
      }

      // Backend endpoints.
      if (exp.api) {
        const r = await page.request.get(base + exp.api.path, { timeout: 120_000 });
        expect(r.ok(), `api ${exp.api.path}`).toBeTruthy();
        expect(await r.text()).toContain(exp.api.contains);
      }

      // Navigation (full load of a second route).
      if (exp.navigate) {
        await page.goto(base + exp.navigate.path, { waitUntil: "domcontentloaded", timeout: 180_000 });
        await expect(page.locator("#op-page")).toHaveText(exp.navigate.expect, { timeout: 120_000 });
      }

      await page.screenshot({ path: test.info().outputPath(`${name}.png`) });
      expect(consoleErrors, "uncaught page errors").toEqual([]);
    } finally {
      // Runtime cleanup.
      const stop = await request.post("/api/sessions/stop", { data: { sessionId: ready.sessionId, adapter: ready.adapter } });
      expect(stop.ok()).toBeTruthy();
    }
  });
}
