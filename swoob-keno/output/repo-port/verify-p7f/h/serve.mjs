// own static server + mini host: "/" = host page with the keno iframe and a practice host; /frame.html = the built KENO_DOCUMENT
import http from "node:http"; import fs from "node:fs"; import path from "node:path"; import { createRequire } from "node:module";
const PLATFORM = "C:/Users/Erstr/swoobz-keno/app/platform";
const ROOT = process.env.ROOT || PLATFORM;
const PUBLIC = ROOT + "/public";
const require = createRequire(PLATFORM + "/package.json");
const fromVite = createRequire(createRequire(require.resolve("vitest/package.json")).resolve("vite/package.json"));
const { transformSync } = fromVite("esbuild");
const ts = fs.readFileSync(ROOT + "/components/casino/keno/keno-document.ts", "utf8");
const js = transformSync(ts, { loader: "ts", format: "cjs" }).code; const m = { exports: {} }; new Function("module", "exports", js)(m, m.exports);
const cj = (file) => { const mm = { exports: {} }; new Function("module", "exports", transformSync(fs.readFileSync(file, "utf8"), { loader: "ts", format: "cjs" }).code)(mm, mm.exports); return mm.exports; };
const BRIDGE = cj(PLATFORM + "/components/casino/keno/keno-host-bridge-source.ts").KENO_HOST_BRIDGE_SOURCE;
const FAIR = m.exports.KENO_FAIR_COPY.USDC;
const DOC = m.exports.KENO_DOCUMENT
	.replace("<script data-keno-host-bridge></script>", () => `<script>${BRIDGE}</script>`)
	.replace('<html lang="en" class="gfx">', () => '<html lang="en" class="gfx" data-keno-currency="USDC">')
	.replace("__KENO_FAIR_LEAD__", () => FAIR.lead).replace("__KENO_FAIR_FOOT__", () => FAIR.foot);
const PORT = Number(process.argv[2] || 5631);
const BALANCE = process.env.BAL || "100000000000"; // 100000 USDC micro
const HOST = `<!doctype html><html><head><meta charset=utf-8><style>html,body{margin:0;height:100%;background:#061d25}iframe{border:0;width:100vw;height:100vh;display:block}</style></head><body><iframe id=kf src="/frame.html"></iframe><script type=module>
import * as M from "/originals/keno/js/math.js";
const kf = document.getElementById("kf"); window.__H = { rounds: [], diag: [], balance: BigInt("${BALANCE}"), msgs: 0 };
const send = (m) => kf.contentWindow.postMessage(m, location.origin);
addEventListener("message", (e) => {
  if (e.source !== kf.contentWindow) return; const d = e.data || {}; window.__H.msgs++;
  if (d.type === "keno:ready") { send({ type: "keno:stake-limits", limits: null }); send({ type: "keno:balance", balanceMicro: String(window.__H.balance) }); }
  else if (d.type === "keno:round") {
    const picks = d.picks.split(",").map(Number), stake = BigInt(d.stakeMicro);
    const pool = [...Array(M.BOARD_SIZE).keys()]; const drawn = []; while (drawn.length < M.DRAW_COUNT) drawn.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
    const hits = M.countHits(picks, drawn), mult = M.multiplierBps(picks.length, hits, d.risk), pay = M.settlePayout(stake, picks.length, hits, d.risk);
    const open = window.__H.balance; window.__H.balance = open - stake + pay; window.__H.rounds.push({ t: performance.now(), id: d.id, stake: d.stakeMicro, picks: d.picks });
    send({ type: "keno:round-result", id: d.id, round: { risk: d.risk, picks, stakeMicro: d.stakeMicro, drawn, hits, multiplierBps: String(mult), payoutMicro: String(pay), openingBalanceMicro: String(open), balanceMicro: String(window.__H.balance), nonce: window.__H.rounds.length } });
  } else if (d.type === "keno:fair") send({ type: "keno:fair-result", id: d.id, error: "not in harness" });
  else if (d.type === "keno:diagnostic") window.__H.diag.push(d.message);
});
</script></body></html>`;
const TYPES = { ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".html": "text/html; charset=utf-8", ".json": "application/json", ".svg": "image/svg+xml", ".webp": "image/webp", ".png": "image/png", ".jpg": "image/jpeg", ".woff2": "font/woff2", ".wav": "audio/wav", ".opus": "audio/ogg", ".m4a": "audio/mp4", ".txt": "text/plain" };
http.createServer((req, res) => {
  const u = new URL(req.url, "http://x");
  if (u.pathname === "/") { res.writeHead(200, { "content-type": "text/html; charset=utf-8" }); return res.end(HOST); }
  if (u.pathname === "/frame.html") { res.writeHead(200, { "content-type": "text/html; charset=utf-8" }); return res.end(DOC); }
  if (u.pathname.startsWith("/originals/keno/")) {
    const f = path.normalize(path.join(PUBLIC, decodeURIComponent(u.pathname)));
    if (!f.startsWith(path.normalize(PUBLIC))) { res.writeHead(403); return res.end(); }
    try { const b = fs.readFileSync(f); res.writeHead(200, { "content-type": TYPES[path.extname(f).toLowerCase()] || "application/octet-stream", "cache-control": "no-store" }); return res.end(b); } catch { res.writeHead(404); return res.end("nf"); }
  }
  res.writeHead(404); res.end();
}).listen(PORT, "127.0.0.1", () => console.log("serving on " + PORT));

