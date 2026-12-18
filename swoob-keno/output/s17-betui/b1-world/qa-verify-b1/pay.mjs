// verotty B1 own payload meter. node pay.mjs <port> <treeDir> <vp> <outJson> [query]
// CDP Network, cache off, fresh profile; phases: first (no gesture, networkidle0 + 3 s), gesture (one tap, +4 s), round (pick 10 + FIRE + settle + 2 s)
// raw = encodedDataLength (wire, incl headers); body = file size on disk; gz6 = gzip level 6 of the file body for text types, else body
import { createRequire } from "node:module";
import { mkdtemp, writeFile, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { gzipSync, brotliCompressSync, constants } from "node:zlib";
const puppeteer = createRequire("C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/package.json")("puppeteer-core");
const [port, treeDir, vpName, outFile, query = ""] = process.argv.slice(2);
const BASE = `http://127.0.0.1:${port}/`;
const VPS = {
  iphone: { width: 390, height: 844, deviceScaleFactor: 3, isMobile: true, hasTouch: true },
  pixel7: { width: 412, height: 915, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true },
  d1440: { width: 1440, height: 900, deviceScaleFactor: 1 },
};
const sleep = ms => new Promise(r => setTimeout(r, ms));
const TEXT = /\.(js|mjs|css|html?|json|svg|atlas|txt)$/i;
function kind(url) {
  const u = new URL(url); if (u.protocol === "data:") return "data"; const p = u.pathname.toLowerCase();
  if (/\.(wav|opus|m4a|ogg|mp3|aac|webm)$/.test(p)) return "audio-file";
  if (/\.(png|webp|jpg|jpeg|gif|avif)$/.test(p)) return "image";
  if (/\.(woff2?|ttf|otf)$/.test(p)) return "font";
  if (/\.css$/.test(p)) return "css";
  if (/\.m?js$/.test(p)) return /keno-audio/.test(p) ? "js(keno-audio)" : "js";
  if (/\.json$/.test(p)) return "json";
  if (/\.html?$/.test(p) || p.endsWith("/")) return "html";
  return "other:" + p.split(".").pop();
}
const diskCache = new Map();
async function sizes(url) {
  const u = new URL(url); if (u.host !== `127.0.0.1:${port}`) return { body: 0, gz6: 0, gz9: 0, br: 0, ext: true };
  let p = decodeURIComponent(u.pathname); if (p.endsWith("/")) p += "index.html";
  if (diskCache.has(p)) return diskCache.get(p);
  let r; try { const b = await readFile(join(treeDir, p)); const t = TEXT.test(p);
    r = { body: b.length, gz6: t ? gzipSync(b, { level: 6 }).length : b.length, gz9: t ? gzipSync(b, { level: 9 }).length : b.length,
      br: t ? brotliCompressSync(b, { params: { [constants.BROTLI_PARAM_QUALITY]: 9 } }).length : b.length }; } catch { r = { body: 0, gz6: 0, gz9: 0, br: 0, missing: true }; }
  diskCache.set(p, r); return r;
}
const browser = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: "new", protocolTimeout: 300000,
  userDataDir: await mkdtemp(join(tmpdir(), "vb1pay-")), args: ["--no-sandbox"] });
const errors = []; const consoleAll = [];
try {
  const page = await browser.newPage(); const v = VPS[vpName];
  await page.setViewport(v);
  await page.evaluateOnNewDocument(() => { try { localStorage.clear(); } catch { /* none */ }
    window.__trace = []; addEventListener("swoob:presentation-trace", e => window.__trace.push(e.detail)); addEventListener("swoob:ui", e => window.__trace.push({ ui: e.detail.type })); });
  page.on("pageerror", e => errors.push("pageerror " + String(e).slice(0, 200)));
  page.on("console", m => { consoleAll.push(m.type() + ": " + m.text().slice(0, 160)); if (m.type() === "error") errors.push("console " + m.text().slice(0, 200)); });
  const cdp = await page.createCDPSession();
  await cdp.send("Network.enable"); await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
  const reqs = new Map(); let phase = "first";
  cdp.on("Network.requestWillBeSent", e => { if (!reqs.has(e.requestId)) reqs.set(e.requestId, { url: e.request.url, type: e.type, phase, t: Date.now() }); });
  cdp.on("Network.responseReceived", e => { const r = reqs.get(e.requestId); if (r) { r.status = e.response.status; r.mime = e.response.mimeType; r.enc = e.response.headers["content-encoding"] || null; } });
  cdp.on("Network.loadingFinished", e => { const r = reqs.get(e.requestId); if (r) { r.bytes = e.encodedDataLength; r.donePhase = phase; } });
  cdp.on("Network.loadingFailed", e => { const r = reqs.get(e.requestId); if (r) { r.failed = e.errorText; r.bytes = 0; r.donePhase = phase; } });
  await page.goto(BASE + query, { waitUntil: "networkidle0", timeout: 90000 });
  await page.waitForFunction(() => window.__v2 && window.__lkn && document.fonts.status === "loaded", { timeout: 45000 });
  await sleep(3000);
  const aud = () => { const K = window.KenoAudio; if (!K || !K.state) return null; const s = K.state(); return { dataState: s.dataState, files: s.files, ready: s.ready }; };
  const stFirst = await page.evaluate(aud); const look = await page.evaluate(() => document.documentElement.dataset.look);
  const tap = async sel => { const b = await page.evaluate(s => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, sel);
    if (!b) throw new Error("no " + sel); if (v.hasTouch) await page.touchscreen.tap(b.x, b.y); else await page.mouse.click(b.x, b.y); await sleep(160); };
  const cellSel = n => "#board .cell[data-n=" + String.fromCharCode(34) + n + String.fromCharCode(34) + "]";
  phase = "gesture";
  await tap(cellSel(2)); await sleep(4000);
  const stGesture = await page.evaluate(aud);
  phase = "round";
  for (const n of [7, 13, 19, 26, 31, 38, 4, 9, 22]) await tap(cellSel(n));
  await tap("#v2Fire");
  const t0 = Date.now(); let settled = false;
  while (Date.now() - t0 < 45000) { if (await page.evaluate(() => window.__trace.some(t => t.type === "round-settled" || t.ui === "rearm"))) { settled = true; break; } await sleep(200); }
  await sleep(2500);
  const all = [...reqs.values()].filter(r => r.bytes != null);
  for (const r of all) { Object.assign(r, await sizes(r.url)); r.kind = kind(r.url); }
  const block = list => {
    const byKind = {}; let raw = 0, body = 0, gz6 = 0, gz9 = 0, br = 0;
    for (const r of list) { const k = byKind[r.kind] = byKind[r.kind] || { n: 0, raw: 0, body: 0, gz6: 0 }; k.n++; k.raw += r.bytes; k.body += r.body; k.gz6 += r.gz6; raw += r.bytes; body += r.body; gz6 += r.gz6; gz9 += r.gz9; br += r.br; }
    return { requests: list.length, raw, body, gz6, gz9, br, byKind };
  };
  const first = all.filter(r => r.phase === "first"), gest = all.filter(r => r.phase === "gesture"), rnd = all.filter(r => r.phase === "round");
  const bad = all.filter(r => r.failed || (r.status && r.status !== 200)).map(r => ({ url: r.url.replace(BASE, "/"), status: r.status, failed: r.failed }));
  const res = { vp: vpName, query, look, base: BASE, tree: treeDir, at: new Date().toISOString(), settled, errors, consoleAll: consoleAll.slice(0, 20), bad, stFirst, stGesture,
    first: block(first), gesture: block(gest), round: block(rnd), cumFirstGesture: block([...first, ...gest]), cumAll: block(all),
    audioFiles: { first: first.filter(r => r.kind === "audio-file").map(r => r.url.replace(BASE, "/")), after: [...gest, ...rnd].filter(r => r.kind === "audio-file").map(r => ({ url: r.url.replace(BASE, "/"), body: r.body, phase: r.phase })) },
    urls: all.map(r => ({ u: r.url.replace(BASE, "/"), p: r.phase, k: r.kind, raw: r.bytes, body: r.body, gz6: r.gz6, st: r.status })).sort((a, b) => b.raw - a.raw) };
  await writeFile(outFile, JSON.stringify(res, null, 1));
  const f = res.first, a = res.cumAll;
  const nonAud = k => Object.entries(k.byKind).filter(([n]) => n !== "audio-file" && n !== "js(keno-audio)").reduce((s, [, x]) => s + x.gz6, 0);
  console.log(`${vpName} q=${query} look=${look}: FIRST ${f.requests} req wire ${f.raw} body ${f.body} gz6 ${f.gz6} gz9 ${f.gz9} br ${f.br} | non-audio(gz6, excl keno-audio.js + audio files) ${nonAud(f)} | audio-file bytes first ${f.byKind["audio-file"] ? f.byKind["audio-file"].body : 0}`);
  console.log(" first byKind", JSON.stringify(f.byKind));
  console.log(` after gesture: +${res.gesture.requests} req; audio files after`, JSON.stringify(res.audioFiles.after.map(x => x.url.split("/").pop() + ":" + x.body)));
  console.log(` cum after round: ${a.requests} req wire ${a.raw} body ${a.body} gz6 ${a.gz6} gz9 ${a.gz9} br ${a.br}; settled ${settled}; bad ${bad.length}; errors ${errors.length}`);
  console.log(" stFirst", JSON.stringify(stFirst), "stGesture", JSON.stringify(stGesture).slice(0, 300));
  if (errors.length) console.log(" ERRORS", JSON.stringify(errors.slice(0, 6)));
  if (bad.length) console.log(" BAD", JSON.stringify(bad.slice(0, 6)));
} finally { await browser.close(); }
