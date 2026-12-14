import { describe, expect, it } from "vitest";
import path from "node:path";
import {
  PREVIEW_NAMESPACE,
  createPreviewExecutor,
  previewEffects,
  previewLibrary,
  type PreviewReceipt,
} from "../../packages/openverb-preview/src";

const fixtures = path.resolve(__dirname, "../../fixtures");
const site = {
  "index.html": "<!doctype html><html><head><title>Hello site</title></head><body><h1>Hello from the preview</h1><a href=\"/about.html\">About</a></body></html>",
  "about.html": "<!doctype html><title>About</title><p>About page</p>",
};

describe("@openverb/preview library", () => {
  it("is a valid OpenVerb library where every verb says what it touches", () => {
    expect(previewLibrary.namespace).toBe(PREVIEW_NAMESPACE);
    expect(previewLibrary.verbs.map((v) => v.name)).toEqual([
      "preview.import", "preview.detect", "preview.start", "preview.inspect", "preview.test",
      "preview.logs", "preview.update", "preview.stop", "preview.list",
    ]);
    for (const v of previewLibrary.verbs) {
      expect(v.description.length, v.name).toBeGreaterThan(20);
      expect(["read", "external"], v.name).toContain(previewEffects[v.name]);
    }
    expect(previewLibrary.verbs.find((v) => v.name === "preview.start")?.requires_confirmation).toBe(true);
  });

  it("has a handler for every verb", async () => {
    const ex = createPreviewExecutor();
    for (const v of previewLibrary.verbs) {
      const params = Object.fromEntries(Object.entries(v.params).filter(([, p]) => p.required).map(([k]) => [k, "x"]));
      const r = await ex.execute({ verb: v.name, params });
      expect(r.error_message ?? "", v.name).not.toMatch(/No handler registered/);
    }
  });
});

describe("importing and detecting", () => {
  it("imports inline files and detects a static site", async () => {
    const ex = createPreviewExecutor();
    const imp = await ex.execute({ verb: "preview.import", params: { source: "files", files: site, name: "hello" } });
    expect(imp.status).toBe("success");
    expect(imp.data.file_count).toBe(2);
    const det = await ex.execute({ verb: "preview.detect", params: { project_id: imp.data.project_id } });
    expect(det.data.framework).toBe("static");
    expect(det.data.runnable).toBe(true);
  });

  it("imports a folder inside the allowed roots and detects its framework", async () => {
    const ex = createPreviewExecutor({ policy: { roots: [fixtures] } });
    const imp = await ex.execute({ verb: "preview.import", params: { source: "folder", path: path.join(fixtures, "react-vite") } });
    expect(imp.status).toBe("success");
    const det = await ex.execute({ verb: "preview.detect", params: { project_id: imp.data.project_id } });
    expect(det.data.framework).toBe("vite");
    expect(det.data.dev).toMatch(/vite/);
  });

  it("rejects bad file paths and unknown projects as error results", async () => {
    const ex = createPreviewExecutor();
    const bad = await ex.execute({ verb: "preview.import", params: { source: "files", files: { "../etc/passwd": "x" } } });
    expect(bad.status).toBe("error");
    const missing = await ex.execute({ verb: "preview.detect", params: { project_id: "prj_nope" } });
    expect(missing.error_message).toMatch(/preview\.import/);
  });
});

describe("policy", () => {
  it("refuses folders outside the allowed roots", async () => {
    const ex = createPreviewExecutor({ policy: { roots: [path.join(fixtures, "react-vite")] } });
    const r = await ex.execute({ verb: "preview.import", params: { source: "folder", path: path.join(fixtures, "vue-vite") } });
    expect(r.status).toBe("error");
    expect(r.refused).toBe(true);
  });

  it("refuses env unless allowed, and runtimes outside the allowed list", async () => {
    const ex = createPreviewExecutor({ policy: { adapters: ["vercel-sandbox"] } });
    const imp = await ex.execute({ verb: "preview.import", params: { source: "files", files: site } });
    const env = await ex.execute({ verb: "preview.start", params: { project_id: imp.data.project_id, adapter: "vercel-sandbox", env: { SECRET: "x" } } });
    expect(env.refused).toBe(true);
    expect(env.error_message).toMatch(/environment/);
    const local = await ex.execute({ verb: "preview.start", params: { project_id: imp.data.project_id, adapter: "local" } });
    expect(local.refused).toBe(true);
    expect(local.error_message).toMatch(/vercel-sandbox/);
  });

  it("asks before preview.start and writes a receipt for every action", async () => {
    const receipts: PreviewReceipt[] = [];
    const asked: string[] = [];
    const ex = createPreviewExecutor({
      confirm: (a) => { asked.push(a.verb); return false; },
      onReceipt: (r) => receipts.push(r),
    });
    const imp = await ex.execute({ verb: "preview.import", params: { source: "files", files: site } });
    const start = await ex.execute({ verb: "preview.start", params: { project_id: imp.data.project_id } });
    expect(asked).toEqual(["preview.start"]);
    expect(start.status).toBe("error");
    expect(start.error_message).toMatch(/not confirmed/);
    expect(receipts.map((r) => [r.verb, r.status, r.effects])).toEqual([
      ["preview.import", "success", "read"],
      ["preview.start", "error", "external"],
    ]);
    expect(receipts[0].params.files).toBe("2 files");
  });
});

describe("a real preview on the local runtime", () => {
  it("starts, inspects, tests, updates and stops a static site", async () => {
    const ex = createPreviewExecutor({ adapter: "local" });
    const imp = await ex.execute({ verb: "preview.import", params: { source: "files", files: site } });
    const start = await ex.execute({ verb: "preview.start", params: { project_id: imp.data.project_id } });
    expect(start.status, start.error_message).toBe("success");
    const id = start.data.session_id;
    try {
      expect(start.data.url).toMatch(/^http:\/\/localhost:\d+/);

      const page = await ex.execute({ verb: "preview.inspect", params: { session_id: id } });
      expect(page.data.status).toBe(200);
      expect(page.data.title).toBe("Hello site");
      expect(page.data.text).toContain("Hello from the preview");
      expect(page.data.has_error).toBe(false);

      const test = await ex.execute({ verb: "preview.test", params: { session_id: id, paths: ["/", "/about.html", "/missing.html"] } });
      expect(test.data.passed).toBe(2);
      expect(test.data.failed).toBe(1);
      expect(test.data.results[2]).toMatchObject({ path: "/missing.html", ok: false, status: 404 });

      const upd = await ex.execute({ verb: "preview.update", params: { session_id: id, files: { "index.html": "<title>Changed</title><h1>Changed text</h1>" } } });
      expect(upd.data).toEqual({ written: 1, needs_restart: false });
      const after = await ex.execute({ verb: "preview.inspect", params: { session_id: id } });
      expect(after.data.text).toContain("Changed text");

      const logs = await ex.execute({ verb: "preview.logs", params: { session_id: id } });
      expect(logs.data.status).toBe("ready");
      expect(logs.data.lines.join("\n")).toMatch(/\[ready\] done/);

      const list = await ex.execute({ verb: "preview.list" });
      expect(list.data.sessions[0]).toMatchObject({ session_id: id, status: "ready" });
    } finally {
      const stop = await ex.execute({ verb: "preview.stop", params: { session_id: id } });
      expect(stop.data.stopped).toBe(true);
    }
    const gone = await ex.execute({ verb: "preview.inspect", params: { session_id: id } });
    expect(gone.error_message).toMatch(/stopped/);
  }, 60_000);

  it("caps how many previews run at once", async () => {
    const ex = createPreviewExecutor({ adapter: "local", policy: { maxSessions: 1 } });
    const imp = await ex.execute({ verb: "preview.import", params: { source: "files", files: site } });
    const first = await ex.execute({ verb: "preview.start", params: { project_id: imp.data.project_id } });
    try {
      const second = await ex.execute({ verb: "preview.start", params: { project_id: imp.data.project_id } });
      expect(second.refused).toBe(true);
    } finally {
      await ex.workspace.stopAll();
    }
  }, 60_000);
});
