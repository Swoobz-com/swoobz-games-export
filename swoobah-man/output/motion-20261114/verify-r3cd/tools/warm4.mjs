// warm4: same-load A/B of the GPU warm-up. usage: node warm4.mjs PORT DEV PG TAG
import puppeteer from "puppeteer-core";
import fs from "node:fs";
const [port, dev, pg, tag] = process.argv.slice(2);
const OUT = new URL("..", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
const phone = dev === "phone", env = pg === "env";
const b = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true, protocolTimeout: 600000, args: ["--no-sandbox", "--force-device-scale-factor=1"] });
const p = await b.newPage();
const errs = []; p.on("pageerror", (e) => errs.push("pageerror: " + e)); p.on("console", (m) => { if (m.type() === "error") errs.push(m.text()); });
await p.evaluateOnNewDocument(() => {
  window.__fakeRaf = true; let q = [], id = 0; window.__ts = 1000;
  window.requestAnimationFrame = (cb) => { q.push([++id, cb]); return id; };
  window.cancelAnimationFrame = (i) => { const k = q.findIndex((e) => e[0] === i); if (k >= 0) q.splice(k, 1); };
  window.__runRaf = (dt) => { window.__ts += dt; const cur = q.splice(0, q.length); for (const e of cur) e[1](window.__ts); return cur.length; };
  window.__wd = 0; const C = CanvasRenderingContext2D.prototype;
  for (const op of ["fill", "drawImage", "stroke", "fillRect", "clip"]) { const f = C[op]; C[op] = function () { if ((new Error().stack || "").indexOf("warmSlice") >= 0) window.__wd++; return f.apply(this, arguments); }; }
  let _B; Object.defineProperty(window, "SwoobahBoardXL", { configurable: true, get() { return _B; }, set(v) { _B = v; const o = v.setMarksFx; if (o) v.setMarksFx = function (fx) { window.__fx = fx; return o.call(this, fx); }; } });
});
const vp = phone ? { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : { width: 1600, height: 900, deviceScaleFactor: 1 };
await p.setViewport(vp);
await p.goto("http://127.0.0.1:" + port + "/boardxl.html" + (env ? "?env=new" : ""), { waitUntil: "networkidle0" });
await p.waitForFunction("window.BOARD_XL_READY===true && window.SwoobahXLPlay.__artReady().all === true", { timeout: 90000 });
if (env) await p.waitForFunction("window.__envReady && window.__envReady()", { timeout: 90000 });
const res = await p.evaluate(async () => {
  const P = window.SwoobahXLPlay, fx = window.__fx, orig = fx.warm; const out = { hasFx: !!fx, hasWarm: typeof orig === "function", trials: [] };
  window.__mode = "off"; fx.warm = function (g) { if (window.__mode === "on") return orig(g); };
  P.__setManual(true);
  const cv = document.getElementById("screen"), g = cv.getContext("2d");
  let last = null; const B0 = window.SwoobahBoardXL, pc0 = P.playerCell(), sp = B0.cellToScreen(pc0[0], pc0[1]), rad = 4 * P.__cellPx(pc0[0], pc0[1]); out.spawn = { at: sp, rad };
  const rdiff = (a, b) => { let n = 0, mx = 0; const w = cv.width, hh = cv.height; const x0 = Math.max(0, Math.floor(sp[0] - rad)), x1 = Math.min(w - 1, Math.ceil(sp[0] + rad)), y0 = Math.max(0, Math.floor(sp[1] - rad)), y1 = Math.min(hh - 1, Math.ceil(sp[1] + rad)); for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const i = y * w + x; if (a[i] !== b[i]) { n++; for (let sh = 0; sh < 24; sh += 8) { const d = Math.abs(((a[i] >> sh) & 255) - ((b[i] >> sh) & 255)); if (d > mx) mx = d; } } } return { n, mx }; }; const dstat = (a, b) => { let n = 0, mx = 0, x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1; const w = cv.width; for (let i = 0; i < a.length; i++) { if (a[i] !== b[i]) { n++; const x = i % w, y = (i / w) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; for (let sh = 0; sh < 24; sh += 8) { const d = Math.abs(((a[i] >> sh) & 255) - ((b[i] >> sh) & 255)); if (d > mx) mx = d; } } } return { n, mx, bbox: n ? [x0, y0, x1, y1] : null }; };
  const hash = () => { const u = new Uint32Array(g.getImageData(0, 0, cv.width, cv.height).data.buffer); let h = 2166136261; for (let i = 0; i < u.length; i++) h = Math.imul(h ^ u[i], 16777619) >>> 0; last = u.slice(); return h.toString(16); };
  const st = () => { const pl = P.__play(); const o = {}; for (const k of Object.keys(pl)) { const v = pl[k]; if (v === null || ["number", "string", "boolean"].includes(typeof v)) o[k] = v; else if (Array.isArray(v) && v.length < 40) o[k] = v.slice(); else if (ArrayBuffer.isView(v)) { let s = 0; for (let i = 0; i < v.length; i++) s = (s * 31 + (v[i] | 0)) | 0; o[k] = "ta" + v.length + ":" + s; } } return JSON.stringify(o); };
  const paint = (mode, clk) => { window.__mode = mode; window.__wd = 0; P.__pinClock(clk); window.pinDrift(0); if (window.__envPin) window.__envPin(0); window.__runRaf(16.667); const h = hash(), wd = window.__wd; window.__mode = "off"; return { h, wd }; };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  P.__pinClock(5000); window.pinDrift(0); if (window.__envPin) window.__envPin(0);
  out.firstOn = paint("on", 5000);
  await sleep(1800);
  const settle = []; for (let i = 0; i < 6; i++) settle.push(paint("off", 5000).h); out.settle = settle;
  let slices = 0, aEqB = 0, bEqC = 0, aEqC = 0, wdTot = 0, wdMin = 1e9, stateSame = 0;
  for (let k = 0; k < 50; k++) {
    const clk = k < 25 ? 5000 : 7300;
    const a = paint("off", clk), la = last, s0 = st(), bb = paint("on", clk), lb = last, s1 = st(), c = paint("off", clk); const lc = last; const ds = bb.wd > 0 && a.h !== bb.h ? dstat(la, lb) : null; const rg = bb.wd > 0 ? { ab: rdiff(la, lb), ac: rdiff(la, lc) } : null;
    out.trials.push({ k, clk, a: a.h, b: bb.h, c: c.h, wd: bb.wd, ds, rg });
    if (bb.wd > 0) { slices++; wdTot += bb.wd; wdMin = Math.min(wdMin, bb.wd); }
    if (bb.wd > 0 && a.h === bb.h) aEqB++; if (bb.wd > 0 && bb.h === c.h) bEqC++; if (bb.wd > 0 && a.h === c.h) aEqC++; if (bb.wd > 0 && s0 === s1) stateSame++;
  }
  const rs = out.trials.filter((t) => t.rg); out.region = { slices: rs.length, abPxMax: Math.max(...rs.map((t) => t.rg.ab.n)), abDeltaMax: Math.max(...rs.map((t) => t.rg.ab.mx)), acPxMax: Math.max(...rs.map((t) => t.rg.ac.n)), acDeltaMax: Math.max(...rs.map((t) => t.rg.ac.mx)), abNonzero: rs.filter((t) => t.rg.ab.n > 0).length };
  out.sum = { slicesDrawn: slices, drawOps: wdTot, minOpsPerSlice: wdMin, offBefore_eq_on: aEqB, on_eq_offAfter: bEqC, offBefore_eq_offAfter: aEqC, playStateUnchanged: stateSame, w: cv.width, h: cv.height };
  return out;
});
fs.writeFileSync(OUT + "data/warm4_" + tag + ".json", JSON.stringify({ res, errs }, null, 1));
console.log(tag, "firstOn", JSON.stringify(res.firstOn), "settle", JSON.stringify([...new Set(res.settle)]), "sum", JSON.stringify(res.sum), "errs", JSON.stringify(errs));
const bad = res.trials.filter((t) => t.wd > 0 && (t.a !== t.b || t.b !== t.c));
console.log(tag, "REGION (spawn +-4 cells)", JSON.stringify(res.region), JSON.stringify(res.spawn));
console.log(tag, "slices with any pixel difference ON vs OFF:", bad.length, JSON.stringify(bad.slice(0, 4).map((t) => ({ k: t.k, wd: t.wd, ds: t.ds }))));
await b.close();
