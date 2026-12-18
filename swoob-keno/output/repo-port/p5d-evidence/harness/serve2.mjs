import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";
const PUBLIC = process.env.PUBLIC_DIR || "C:/Users/Erstr/swoobz-keno/app/platform/public";
const HERE = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.argv[2] || 5481);
const LOG = path.join(HERE, "server-requests-" + PORT + ".jsonl");
fs.writeFileSync(LOG, "");
const TYPES = { ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".html": "text/html; charset=utf-8", ".json": "application/json", ".txt": "text/plain; charset=utf-8", ".svg": "image/svg+xml", ".webp": "image/webp", ".png": "image/png", ".jpg": "image/jpeg", ".woff2": "font/woff2", ".wav": "audio/wav", ".opus": "audio/ogg", ".m4a": "audio/mp4" };
const COMPRESS = new Set([".js", ".css", ".html", ".json", ".txt", ".svg"]);
const PAGE = "<!doctype html><html lang=en><head><meta charset=utf-8><meta name=viewport content=width=device-width,initial-scale=1,viewport-fit=cover><title>keno harness</title><style>html,body{margin:0;height:100%;background:#061d25}*{box-sizing:border-box}body{font-family:ui-sans-serif,system-ui,sans-serif}.relative{position:relative}.flex{display:flex}.flex-col{flex-direction:column}.h-full{height:100%}.min-h-0{min-height:0}.w-full{width:100%}.flex-1{flex:1 1 0%}.border-0{border:0}.z-10{z-index:10}.min-h-10{min-height:2.5rem}.items-center{align-items:center}.px-3{padding-left:.75rem;padding-right:.75rem}.py-1{padding-top:.25rem;padding-bottom:.25rem}.text-xs{font-size:.75rem;line-height:1rem}.text-amber-100{color:#fef3c7}.sr-only{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}.bg-[#061d25]{background:#061d25}</style></head><body><div id=root></div><script type=module src=/harness.js></script></body></html>";
http.createServer((req, res) => {
  const url = new URL(req.url, "http://x");
  let file = null, body = null, ext = ".html";
  if (url.pathname === "/favicon.ico") { res.writeHead(204).end(); return; }
  if (url.pathname === "/") { body = Buffer.from(PAGE); }
  else if (url.pathname === "/harness.js") { file = path.join(HERE, process.env.HARNESS || "out/harness.js"); ext = ".js"; }
  else if (url.pathname.startsWith("/originals/keno/")) {
    file = path.normalize(path.join(PUBLIC, decodeURIComponent(url.pathname)));
    if (!file.startsWith(path.normalize(PUBLIC))) { res.writeHead(403).end(); return; }
    ext = path.extname(file).toLowerCase();
  }
  if (file) { try { body = fs.readFileSync(file); } catch { body = null; } }
  if (body === null) { fs.appendFileSync(LOG, JSON.stringify({ url: req.url, status: 404 }) + "\n"); res.writeHead(404).end("nf"); return; }
  if (process.env.TAMPER && url.pathname.endsWith(process.env.TAMPER)) body = Buffer.concat([body, Buffer.from(" /*x*/")]);
  const headers = { "content-type": TYPES[ext] || "application/octet-stream", "cache-control": "no-store" };
  let out = body;
  if (COMPRESS.has(ext) && /gzip/.test(req.headers["accept-encoding"] || "")) { out = zlib.gzipSync(body, { level: 6 }); headers["content-encoding"] = "gzip"; }
  headers["content-length"] = out.length;
  res.writeHead(200, headers); res.end(out);
  fs.appendFileSync(LOG, JSON.stringify({ url: req.url, status: 200, raw: body.length, wire: out.length, t: Date.now() }) + "\n");
}).listen(PORT, "127.0.0.1", () => console.log("harness server on " + PORT));
