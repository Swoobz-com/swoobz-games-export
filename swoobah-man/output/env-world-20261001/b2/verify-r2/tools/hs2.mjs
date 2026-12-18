/* verify-r2: read-only static server for the worktree (own port, own pid). HANG = comma list of url prefixes that are held open and never answered; DELAY = comma list prefix=ms (answer after ms);
 * TRICKLE = prefix=bytes_per_s (answer slowly); LOG = file (HELD / CLOSED / DELAYED lines, ms epoch); LOGALL=1 logs every request line. Nothing is written to the worktree. */
import { createServer } from "node:http"; import { readFile, appendFile } from "node:fs/promises"; import { extname, join, normalize } from "node:path";
const ROOT = "C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man", PORT = Number(process.argv[2] || 5491);
const HANG = (process.env.HANG || "").split(",").filter(Boolean), LOG = process.env.LOG || "", LOGALL = process.env.LOGALL === "1";
const DELAY = (process.env.DELAY || "").split(",").filter(Boolean).map((s) => { const i = s.lastIndexOf("="); return [s.slice(0, i), Number(s.slice(i + 1))]; });
const TRICKLE = (process.env.TRICKLE || "").split(",").filter(Boolean).map((s) => { const i = s.lastIndexOf("="); return [s.slice(0, i), Number(s.slice(i + 1))]; });
const TYPES = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript", ".json": "application/json", ".png": "image/png", ".webp": "image/webp", ".svg": "image/svg+xml", ".wav": "audio/wav", ".ogg": "audio/ogg", ".woff2": "font/woff2" };
let held = 0, open = 0;
const log = (s) => { if (LOG) appendFile(LOG, Date.now() + " " + s + "\n").catch(() => {}); };
createServer(async (req, res) => {
  try {
    const url = new URL(req.url, "http://localhost"); let rel = decodeURIComponent(url.pathname); if (rel === "/") rel = "/index.html";
    if (LOGALL) log("REQ " + rel);
    if (HANG.some((h) => rel.startsWith(h))) { held++; open++; log("HELD " + rel + " total=" + held + " open=" + open); req.socket.once("close", () => { open--; log("CLOSED " + rel + " open=" + open); }); return; }
    const dl = DELAY.find((d) => rel.startsWith(d[0])); if (dl) { log("DELAYED " + rel + " " + dl[1]); await new Promise((r) => setTimeout(r, dl[1])); }
    const BS = String.fromCharCode(92), clean = normalize(rel).split(BS).join("/").replace(/^\/+/, ""), file = join(ROOT, clean); if (!file.split(BS).join("/").startsWith(ROOT)) { res.writeHead(403).end("forbidden"); return; }
    const body = await readFile(file), hd = { "content-type": TYPES[extname(file).toLowerCase()] || "application/octet-stream", "cache-control": "no-store" };
    const tk = TRICKLE.find((d) => rel.startsWith(d[0]));
    if (tk) { res.writeHead(200, hd); const n = Math.max(1, Math.floor(tk[1] / 4)); for (let i = 0; i < body.length; i += n) { if (res.destroyed) return; res.write(body.subarray(i, i + n)); await new Promise((r) => setTimeout(r, 250)); } res.end(); return; }
    res.writeHead(200, hd); res.end(body);
  } catch { res.writeHead(404, { "content-type": "text/plain" }).end("not found"); }
}).listen(PORT, "127.0.0.1", () => console.log("hs2 " + PORT + " pid " + process.pid));
