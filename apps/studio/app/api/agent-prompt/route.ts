import { readFile } from "node:fs/promises";
import path from "node:path";
import { parseAgentPrompt } from "../../../lib/agent-prompt";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const FILE = path.resolve(process.cwd(), "../../fixtures/community/AGENT_PROMPT.md");

/** GET /api/agent-prompt → { prompt, naturalPrompt, stacks, ideas } parsed from AGENT_PROMPT.md. */
export async function GET() {
  try {
    return Response.json(parseAgentPrompt(await readFile(FILE, "utf8")));
  } catch (e) {
    return new Response((e as Error).message, { status: 500 });
  }
}
