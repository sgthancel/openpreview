import { readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";
import { toZip, IGNORE_RE } from "@openpreview/importer";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const FIXTURES = path.resolve(process.cwd(), "../../fixtures");

async function walk(dir: string, base = ""): Promise<{ path: string; data: Uint8Array }[]> {
  const out: { path: string; data: Uint8Array }[] = [];
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const rel = base ? `${base}/${e.name}` : e.name;
    if (IGNORE_RE.test(rel + (e.isDirectory() ? "/" : ""))) continue;
    if (e.isDirectory()) out.push(...(await walk(path.join(dir, e.name), rel)));
    else out.push({ path: rel, data: new Uint8Array(await readFile(path.join(dir, e.name))) });
  }
  return out;
}

/** GET /api/fixtures → list; GET /api/fixtures?name=react-vite → zip of that fixture. */
export async function GET(req: Request) {
  const name = new URL(req.url).searchParams.get("name");
  try {
    if (!name) {
      const entries = await readdir(FIXTURES, { withFileTypes: true });
      const list = [];
      for (const e of entries.filter((x) => x.isDirectory())) {
        let meta: any = {};
        try { meta = JSON.parse(await readFile(path.join(FIXTURES, e.name, "openpreview.expect.json"), "utf8")); } catch { /* none */ }
        list.push({ name: e.name, title: meta.title ?? e.name, category: meta.category ?? "" });
      }
      return Response.json(list);
    }
    if (!/^[\w.-]+$/.test(name)) return new Response("bad name", { status: 400 });
    const dir = path.join(FIXTURES, name);
    await stat(dir);
    const files = (await walk(dir)).filter((f) => f.path !== "openpreview.expect.json");
    return new Response(toZip(files) as BodyInit, { headers: { "content-type": "application/zip" } });
  } catch {
    return new Response("not found", { status: 404 });
  }
}
