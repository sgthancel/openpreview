import { describe, expect, it, vi } from "vitest";
import { createVercelSandboxAdapter, runPreview, selectAdapter, type RuntimeAdapter } from "../../packages/runtime/src";

const project = {
  files: [{ path: "index.html", data: new TextEncoder().encode("<h1>hi</h1>") }],
} as any;

function fakeAdapter(overrides: { writeFiles?: () => Promise<void> } = {}) {
  const stop = vi.fn(async () => {});
  const adapter: RuntimeAdapter = {
    name: "fake",
    available: () => true,
    create: async () => ({
      id: "s1",
      port: 3000,
      writeFiles: overrides.writeFiles ?? (async () => {}),
      exec: async () => 0,
      spawn: async () => ({ exited: new Promise<number>(() => {}), kill: async () => {} }),
      publicUrl: () => "http://fake",
      probeUrl: () => "http://fake",
      stop,
    }),
    stopById: async () => {},
  };
  return { adapter, stop };
}

describe("runtime", () => {
  it("accepts an adapter instance", () => {
    const { adapter } = fakeAdapter();
    expect(selectAdapter(adapter)).toBe(adapter);
  });

  it("stops the session even when the host's emit throws", async () => {
    const { adapter, stop } = fakeAdapter({ writeFiles: async () => { throw new Error("upload broke"); } });
    const emit = () => { throw new Error("host bug"); };
    await expect(runPreview(project, emit, { adapter })).rejects.toThrow("upload broke");
    expect(stop).toHaveBeenCalledOnce();
  });

  it("stops the session when the client aborts", async () => {
    const { adapter, stop } = fakeAdapter();
    const controller = new AbortController();
    controller.abort();
    await expect(runPreview(project, () => {}, { adapter, signal: controller.signal })).rejects.toThrow("aborted");
    expect(stop).toHaveBeenCalledOnce();
  });

  it("vercel adapter with a credentials resolver is available and named", () => {
    const a = createVercelSandboxAdapter({ name: "custom", credentials: () => ({ token: "t", teamId: "team", projectId: "p" }) });
    expect(a.name).toBe("custom");
    expect(a.available()).toBe(true);
  });
});
