import http from "node:http";
import fs from "node:fs";
import path from "node:path";
const ROOT = "C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoob-keno/output/s17-betui/b1-world/tree";
const PORT = Number(process.argv[2] || 5483);
const T = { ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".html": "text/html; charset=utf-8", ".json": "application/json", ".svg": "image/svg+xml", ".webp": "image/webp", ".png": "image/png", ".jpg": "image/jpeg", ".woff2": "font/woff2", ".wav": "audio/wav", ".opus": "audio/ogg", ".m4a": "audio/mp4" };
http.createServer((req, res) => {
  const u = new URL(req.url, "http://x"); let p = decodeURIComponent(u.pathname); if (p === "/") p = "/index.html";
  const f = path.normalize(path.join(ROOT, p));
  if (!f.startsWith(path.normalize(ROOT))) { res.writeHead(403).end(); return; }
  fs.readFile(f, (e, b) => { if (e) { console.log("404", p); res.writeHead(404).end(); return; } res.writeHead(200, { "content-type": T[path.extname(f).toLowerCase()] || "application/octet-stream", "cache-control": "no-store" }); res.end(b); });
}).listen(PORT, "127.0.0.1", () => console.log("ref on", PORT));
