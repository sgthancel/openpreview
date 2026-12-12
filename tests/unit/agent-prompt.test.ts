import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { fillPrompt, parseAgentPrompt } from "../../apps/studio/lib/agent-prompt";

const md = readFileSync(path.resolve(__dirname, "../../fixtures/community/AGENT_PROMPT.md"), "utf8");

describe("agent prompt (fixtures/community/AGENT_PROMPT.md)", () => {
  const p = parseAgentPrompt(md);

  it("extracts the prompt with both placeholders and the expect-file instructions", () => {
    expect(p.prompt).toMatch(/^Build a small but complete website/);
    expect(p.prompt).toMatch(/^STACK: /m);
    expect(p.prompt).toMatch(/^APP IDEA: /m);
    expect(p.prompt).toContain("openpreview.expect.json");
    expect(p.prompt).not.toContain("````");
  });

  it("natural variant drops the test hooks but keeps the requirements and hand-off", () => {
    expect(p.naturalPrompt).not.toContain("op-marker");
    expect(p.naturalPrompt).not.toContain("openpreview.expect.json");
    expect(p.naturalPrompt).toContain("Requirements:");
    expect(p.naturalPrompt).toContain("When you finish,");
  });

  it("parses the stack and idea menus", () => {
    expect(p.stacks.length).toBeGreaterThanOrEqual(10);
    expect(p.ideas.length).toBeGreaterThanOrEqual(8);
    expect(p.stacks.map((s) => s.name)).toContain("Express backend + React frontend");
    expect(p.stacks.every((s) => s.name && !s.name.includes("|"))).toBe(true);
  });

  it("fills placeholders", () => {
    const out = fillPrompt(p.prompt, "Svelte 5 + Vite", "Todo list with filters");
    expect(out).toMatch(/^STACK: Svelte 5 \+ Vite$/m);
    expect(out).toMatch(/^APP IDEA: Todo list with filters$/m);
    expect(fillPrompt(p.prompt, "", "")).toBe(p.prompt);
  });
});
