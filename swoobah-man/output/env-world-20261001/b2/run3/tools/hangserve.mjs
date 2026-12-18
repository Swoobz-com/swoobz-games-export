/* B2 run 3 copy of verify-r1/tools/hangserve.mjs: read-only static server for the worktree (same MIME rules as serve.mjs) that NEVER ANSWERS the url prefixes in HANG (comma list) and logs every hit.
 * Run 3 adds: CLOSED lines when the client drops a held socket (a cancelled request closes its connection), and a running count of open held sockets.
 * usage: HANG=/assets/env-world/zone2/manifest.json,... HANGLOG=<file> node hangserve.mjs 5488  (own port, own pid; nothing is written to the worktree) */
import { createServer } from "node:http"; import { readFile, appendFile } from "node:fs/promises"; import { extname, join, normalize } from "node:path";
const ROOT = "C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man", PORT = Number(process.argv[2] || 5488), HANG = (process.env.HANG || "").split(",").filter(Boolean), LOG = process.env.HANGLOG || "";
const TYPES = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript", ".json": "application/json", ".png": "image/png", ".webp": "image/webp", ".svg": "image/svg+xml", ".wav": "audio/wav", ".ogg": "audio/ogg", ".woff2": "font/woff2" };
let held = 0, open = 0;
const log = (s) => { if (LOG) appendFile(LOG, Date.now() + " " + s + "\n").catch(() => {}); };
createServer(async (req, res) => {
  try {
    const url = new URL(req.url, "http://localhost"); let rel = decodeURIComponent(url.pathname); if (rel === "/") rel = "/index.html";
    if (HANG.some((h) => rel.startsWith(h))) { held++; open++; log("HELD " + rel + " total=" + held + " open=" + open); req.socket.once("close", () => { open--; log("CLOSED " + rel + " open=" + open); }); return; }   /* socket stays open, no answer */
    const BS = String.fromCharCode(92), clean = normalize(rel).split(BS).join("/").replace(/^\/+/, ""), file = join(ROOT, clean); if (!file.split(BS).join("/").startsWith(ROOT)) { res.writeHead(403).end("forbidden"); return; }
    const body = await readFile(file); res.writeHead(200, { "content-type": TYPES[extname(file).toLowerCase()] || "application/octet-stream", "cache-control": "no-store" }); res.end(body);
  } catch { res.writeHead(404, { "content-type": "text/plain" }).end("not found"); }
}).listen(PORT, "127.0.0.1", () => console.log("hangserve " + PORT + " pid " + process.pid));
