/**
 * Parses fixtures/community/AGENT_PROMPT.md, the one place the agent prompt is written,
 * so the Studio's "Test prompt" dialog and the markdown file can never drift apart.
 */
export interface MenuItem { name: string; note: string }
export interface AgentPrompt {
  /** Full prompt with test hooks; contains the STACK / APP IDEA placeholder lines. */
  prompt: string;
  /** Same prompt without the test-hooks section ("natural" variant, smoke test only). */
  naturalPrompt: string;
  stacks: MenuItem[];
  ideas: MenuItem[];
}

function section(md: string, heading: string): string {
  const start = md.indexOf(`## ${heading}`);
  if (start === -1) return "";
  const rest = md.slice(start + heading.length + 3);
  const end = rest.search(/\n## /);
  return end === -1 ? rest : rest.slice(0, end);
}

/** First two columns of every markdown table body row in the text. */
function tableRows(text: string): MenuItem[] {
  return text
    .split(/\r?\n/)
    .filter((l) => /^\|/.test(l.trim()) && !/^\|\s*-/.test(l.trim()))
    .slice(1) // header row
    .map((l) => l.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim()))
    .filter((c) => c[0])
    .map(([name, note = ""]) => ({ name, note }));
}

export function parseAgentPrompt(md: string): AgentPrompt {
  const m = md.match(/````text\r?\n([\s\S]*?)\r?\n````/);
  if (!m) throw new Error("AGENT_PROMPT.md has no ````text block.");
  const prompt = m[1].replace(/\r\n/g, "\n");
  const hooksAt = prompt.indexOf("Test hooks.");
  const finishAt = prompt.indexOf("When you finish,");
  const naturalPrompt = hooksAt !== -1 && finishAt > hooksAt
    ? prompt.slice(0, hooksAt) + prompt.slice(finishAt)
    : prompt;
  return {
    prompt,
    naturalPrompt,
    stacks: tableRows(section(md, "STACK menu")),
    ideas: tableRows(section(md, "APP IDEA menu")),
  };
}

/** Put the chosen stack and idea into the placeholder lines. Empty values keep the placeholder. */
export function fillPrompt(template: string, stack: string, idea: string): string {
  let out = template;
  if (stack.trim()) out = out.replace(/^STACK: .*$/m, `STACK: ${stack.trim()}`);
  if (idea.trim()) out = out.replace(/^APP IDEA: .*$/m, `APP IDEA: ${idea.trim()}`);
  return out;
}
