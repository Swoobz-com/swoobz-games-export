/* verify-r4 static server (mine). node vserve4.mjs <port> <root>   env BLOCK=/js/xlsfx.js,/x  -> 404
 * Read-only. GET /__stats -> {bytes,reqs,urls}. Listens on 127.0.0.1 only; exits if the port is taken (no fallback). */
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
const PORT = Number(process.argv[2]), ROOT = process.argv[3];
const BLOCK = (process.env.BLOCK || "").split(",").filter(Boolean);
const TYPES = { ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".json": "application/json", ".png": "image/png", ".webp": "image/webp", ".svg": "image/svg+xml", ".wav": "audio/wav", ".ogg": "audio/ogg", ".woff2": "font/woff2", ".webm": "video/webm", ".jpg": "image/jpeg" };
let bytes = 0, reqs = 0; const urls = [];
const srv = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, "http://localhost");
    if (url.pathname === "/__stats") { res.writeHead(200, { "content-type": "application/json" }); res.end(JSON.stringify({ bytes, reqs, urls })); return; }
    if (url.pathname === "/__reset") { bytes = 0; reqs = 0; urls.length = 0; res.writeHead(200).end("ok"); return; }
    let rel = decodeURIComponent(url.pathname); if (rel === "/") rel = "/index.html";
    if (BLOCK.includes(rel)) { urls.push(["BLOCKED", rel]); res.writeHead(404, { "content-type": "text/plain" }).end("blocked"); return; }
    const file = join(ROOT, normalize(rel.split("/").filter(Boolean).join("/")));
    const body = await readFile(file);
    bytes += body.length; reqs++; urls.push([body.length, rel]);
    res.writeHead(200, { "content-type": TYPES[extname(file).toLowerCase()] || "application/octet-stream", "cache-control": "no-store", "content-length": body.length });
    res.end(body);
  } catch (e) { res.writeHead(404, { "content-type": "text/plain" }).end("not found"); }
});
srv.on("error", (e) => { console.error("listen error", e.code); process.exit(3); });
srv.listen(PORT, "127.0.0.1", () => console.log("vserve4 port " + PORT + " root " + ROOT + " block=" + BLOCK + " pid " + process.pid));
