import { adapters } from "@openverb/preview-runtime";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** POST /api/sessions/stop { sessionId, adapter } — tear down the sandbox and free resources. */
export async function POST(req: Request) {
  const { sessionId, adapter } = (await req.json().catch(() => ({}))) as { sessionId?: string; adapter?: string };
  if (!sessionId || !adapter || !adapters[adapter]) return Response.json({ ok: false, error: "sessionId and adapter required" }, { status: 400 });
  try {
    await adapters[adapter].stopById(sessionId);
    return Response.json({ ok: true });
  } catch (e) {
    return Response.json({ ok: false, error: (e as Error).message }, { status: 500 });
  }
}
