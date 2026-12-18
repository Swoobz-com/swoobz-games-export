// warmround4: does a round that starts while the warm-up is running change any logic frame? usage: node warmround4.mjs PORT PG SEED MODE TAG   (MODE off, fresh or natural)
import puppeteer from "puppeteer-core";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
const HERE = dirname(fileURLToPath(import.meta.url));
const DATA = join(HERE, "..", "data");
const LIB = readFileSync(join(HERE, "vlib.js"), "utf8");
const [port, pg, seedS, mode, tag] = process.argv.slice(2);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const b = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true, protocolTimeout: 900000, args: ["--no-sandbox", "--force-device-scale-factor=1", "--disable-background-timer-throttling", "--disable-renderer-backgrounding"] });
const p = await b.newPage();
const errs = []; p.on("pageerror", (e) => errs.push("pageerror: " + e)); p.on("console", (m) => { if (m.type() === "error") errs.push(m.text()); });
await p.evaluateOnNewDocument(LIB);
await p.evaluateOnNewDocument(() => {
  window.__wd = 0; const C = CanvasRenderingContext2D.prototype;
  for (const op of ["fill", "drawImage", "stroke", "fillRect", "clip"]) { const f = C[op]; C[op] = function () { if ((new Error().stack || "").indexOf("warmSlice") >= 0) window.__wd++; return f.apply(this, arguments); }; }
  let _B; Object.defineProperty(window, "SwoobahBoardXL", { configurable: true, get() { return _B; }, set(v) { _B = v; const o = v.setMarksFx; if (o) v.setMarksFx = function (fx) { window.__fx = fx; Object.defineProperty(fx, "warm", { configurable: true, get() { return window.__wrapWarm || function () {}; }, set(f) { window.__origWarm = f; } }); return o.call(this, fx); }; } });
});
await p.setViewport({ width: 1600, height: 900, deviceScaleFactor: 1 });
await p.goto("http://127.0.0.1:" + port + "/boardxl.html" + (pg === "env" ? "?env=new" : ""), { waitUntil: "networkidle0" });
await p.waitForFunction("window.BOARD_XL_READY===true", { timeout: 90000 });
await p.waitForFunction("window.SwoobahXLPlay && window.SwoobahXLPlay.__artReady && window.SwoobahXLPlay.__artReady().all === true", { timeout: 90000 });
if (pg === "env") await p.waitForFunction("window.__envReady && window.__envReady()", { timeout: 90000 });
await p.evaluate(() => { window.__V.install(); window.__V.loopMode = true; });
await p.evaluate(() => {
  const orig = window.__origWarm; window.__fwd = 0; window.__wmode = "off";
  window.__wrapWarm = function (g) { if (window.__wmode === "on") { window.__fwd++; return orig(g); } };
  try { orig(null); } catch (e) {}
  const V = window.__V, s0 = V.sample; window.__wdf = [];
  V.sample = function (c) { window.__wdf.push(window.__wd); window.__wd = 0; return s0.call(this, c); };
});
await sleep(1800);
let pre = 0;
if (mode === "natural") { await p.evaluate(() => { window.__wmode = "on"; }); await sleep(1300); pre = await p.evaluate(() => { const n = window.__wd; window.__wd = 0; return n; }); }
if (mode === "fresh") { await p.evaluate(() => { window.__wmode = "on"; window.__wd = 0; }); }
const seed = +seedS;
const r = await p.evaluate((s) => window.__V.runSynthetic(s, 16.667, 16000, 400), seed);
const out = await p.evaluate(() => ({ hashes: window.__V.hashes.slice(), wdf: window.__wdf.slice(), fwd: window.__fwd, errs: window.__V.errs.slice(0, 5) }));
const wf = out.wdf.map((v, i) => [i, v]).filter((x) => x[1] > 0);
const sum = { tag, pg, seed, mode, frames: r.frames, settledAt: r.settledAt, preOps: pre, framesWithWarm: wf.length, firstWarmFrame: wf.length ? wf[0][0] : null, lastWarmFrame: wf.length ? wf[wf.length - 1][0] : null, ops: out.wdf.reduce((a, v) => a + v, 0), fwdCalls: out.fwd, errs };
writeFileSync(join(DATA, "warmround_" + tag + ".json"), JSON.stringify({ sum, hashes: out.hashes }));
console.log(JSON.stringify(sum));
await b.close();
