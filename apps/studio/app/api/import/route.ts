import { fromGitHub, toZip, ImportError } from "@openverb/preview-importer";
import { adapters } from "@openverb/preview-runtime";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** GET /api/import?github=owner/repo → project zip (server-side download avoids browser CORS limits). */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const gh = url.searchParams.get("github");
  if (!gh) {
    return Response.json({
      adapters: Object.values(adapters).map((a) => ({ name: a.name, available: a.available() })),
    });
  }
  try {
    const project = await fromGitHub(gh, { token: process.env.GITHUB_TOKEN });
    return new Response(toZip(project.files) as BodyInit, {
      headers: { "content-type": "application/zip", "x-project-name": project.name },
    });
  } catch (e) {
    return new Response((e as Error).message, { status: e instanceof ImportError ? 400 : 500 });
  }
}
