/**
 * Zero-dependency static file server written into the sandbox for plain HTML projects.
 * Kept as a string so it can be shipped into any runtime (local, Vercel Sandbox, …).
 */
export const STATIC_SERVER_PATH = ".openpreview/static-server.mjs";

export const STATIC_SERVER_SOURCE = `import http from "node:http";
import fs from "node:fs";
import path from "node:path";
const root = process.cwd();
const port = Number(process.argv[2] || process.env.PORT || 3000);
const types = { ".html":"text/html; charset=utf-8", ".htm":"text/html; charset=utf-8", ".css":"text/css", ".js":"text/javascript", ".mjs":"text/javascript",
  ".json":"application/json", ".svg":"image/svg+xml", ".png":"image/png", ".jpg":"image/jpeg", ".jpeg":"image/jpeg", ".gif":"image/gif",
  ".webp":"image/webp", ".avif":"image/avif", ".ico":"image/x-icon", ".woff":"font/woff", ".woff2":"font/woff2", ".ttf":"font/ttf", ".otf":"font/otf",
  ".mp4":"video/mp4", ".webm":"video/webm", ".mp3":"audio/mpeg", ".wav":"audio/wav", ".txt":"text/plain; charset=utf-8", ".xml":"application/xml", ".wasm":"application/wasm" };
function resolve(urlPath) {
  let p = decodeURIComponent(urlPath.split("?")[0].split("#")[0]).replace(/^\\/+/, "").replace(/^\\\\+/, "");
  let full = path.resolve(root, p);
  const base = path.resolve(root);
  if (full !== base && !full.startsWith(base + path.sep)) return null;
  try {
    const st = fs.statSync(full);
    if (st.isDirectory()) full = path.join(full, "index.html");
  } catch {
    if (!path.extname(full) && fs.existsSync(full + ".html")) full += ".html";
  }
  return fs.existsSync(full) ? full : null;
}
http.createServer((req, res) => {
  const file = resolve(req.url || "/") || (fs.existsSync(path.join(root, "404.html")) ? path.join(root, "404.html") : null);
  if (!file) { res.writeHead(404, { "content-type": "text/plain" }); return res.end("Not found"); }
  res.writeHead(file.endsWith("404.html") && !req.url.includes("404") ? 404 : 200, { "content-type": types[path.extname(file).toLowerCase()] || "application/octet-stream", "cache-control": "no-cache" });
  fs.createReadStream(file).pipe(res);
}).listen(port, "0.0.0.0", () => console.log("Static server ready on port " + port));
`;
