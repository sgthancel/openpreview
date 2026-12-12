import { fromZip, ImportError } from "@openverb/preview-importer";
import { runPreview } from "@openverb/preview-runtime";
import type { PreviewEvent } from "@openverb/preview-core";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

/**
 * POST /api/sessions?name=&adapter=   body: application/zip
 * Streams NDJSON PreviewEvents until the preview is ready or fails.
 */
export async function POST(req: Request) {
  const url = new URL(req.url);
  const name = url.searchParams.get("name") ?? "project";
  const adapter = url.searchParams.get("adapter") ?? undefined;
  let env: Record<string, string> | undefined;
  const envHeader = req.headers.get("x-openpreview-env");
  if (envHeader) {
    try { env = JSON.parse(Buffer.from(envHeader, "base64").toString("utf8")); } catch { /* ignore */ }
  }

  let project;
  try {
    project = fromZip(new Uint8Array(await req.arrayBuffer()), name);
  } catch (e) {
    const status = e instanceof ImportError ? 400 : 500;
    return new Response((e as Error).message, { status });
  }

  const enc = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      let closed = false;
      const emit = (e: PreviewEvent) => {
        if (closed) return;
        try { controller.enqueue(enc.encode(JSON.stringify(e) + "\n")); } catch { closed = true; }
      };
      try {
        await runPreview(project, emit, { adapter, env, signal: req.signal });
      } catch { /* error already emitted */ }
      closed = true;
      controller.close();
    },
  });

  return new Response(stream, {
    headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store", "x-accel-buffering": "no" },
  });
}
