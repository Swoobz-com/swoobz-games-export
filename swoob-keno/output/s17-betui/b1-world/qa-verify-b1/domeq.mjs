// verotty B1 DOM/computed-style equivalence dump per state (same harness as shots-v.mjs)
// node shots-v.mjs <port> <outDir> <vp> [extraQuery]
import { createRequire } from "node:module";
import { mkdtemp, mkdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { VCLOCK, VCLOCK_TL, DT } from "../../n3-world/tree/_s10-vclock.mjs";
const puppeteer = createRequire("C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/package.json")("puppeteer-core");
const [port, outDir, vp, extraQ = ""] = process.argv.slice(2);
const VPS = {
  iphone: { width: 390, height: 844, deviceScaleFactor: 3, isMobile: true, hasTouch: true },
  "iphone-small": { width: 375, height: 664, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  pixel7: { width: 412, height: 915, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true },
  d1440: { width: 1440, height: 900, deviceScaleFactor: 1 },
};
const PICKS = [2, 7, 13, 19, 26, 31, 38, 40, 11, 22];
const FORCE_BIG = [2, 7, 13, 19, 26, 31, 1, 3, 4, 5];
const T0 = 9000;
const q34 = String.fromCharCode(34);
const cellSel = n => "#board .cell[data-n=" + q34 + n + q34 + "]";
const browser = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: "new", protocolTimeout: 600000,
  userDataDir: await mkdtemp(join(tmpdir(), "vsh-")), args: ["--no-sandbox"] });
const dir = join(outDir, vp); await mkdir(dir, { recursive: true });
const fontsRep = {}; const log = {};
async function open(q) {
  const v = VPS[vp], page = await browser.newPage(); await page.setViewport(v);
  await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "no-preference" }]);
  await page.evaluateOnNewDocument(() => { try { localStorage.clear(); } catch { /* none */ } });
  await page.evaluateOnNewDocument(() => { let s = 0x5eedb1; const r = () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    Math.random = r; crypto.getRandomValues = a => { const u = new Uint8Array(a.buffer, a.byteOffset, a.byteLength); for (let i = 0; i < u.length; i++) u[i] = Math.floor(r() * 256); return a; }; });
  await page.evaluateOnNewDocument(VCLOCK); await page.evaluateOnNewDocument(VCLOCK_TL);
  await page.evaluateOnNewDocument(() => { window.__V.go(); window.__V.vt = 40;
    window.__trace = []; addEventListener("swoob:presentation-trace", e => window.__trace.push(e.detail && e.detail.type)); addEventListener("swoob:ui", e => window.__trace.push("ui:" + e.detail.type)); });
  const errs = []; page.on("pageerror", e => errs.push(String(e).slice(0, 200))); page.on("console", m => { if (m.type() === "error") errs.push("console " + m.text().slice(0, 200)); });
  await page.goto(`http://127.0.0.1:${port}/?look=n${q || ""}${extraQ}`, { waitUntil: "domcontentloaded", timeout: 90000 });
  const step = (n = 1) => page.evaluate(async (n, dt) => { let t; for (let i = 0; i < n; i++) t = await window.__V.step(dt); return t; }, n, DT);
  let quiet = 0, last = -1, vt = 0;
  for (let i = 0; i < 2000; i++) {
    vt = await step(3);
    const st = await page.evaluate(() => ({ ok: !!(window.__lkn && window.__v2) && document.fonts.status === "loaded" && document.readyState === "complete" && document.documentElement.dataset.roundState === "idle", n: performance.getEntriesByType("resource").length }));
    if (st.ok && st.n === last) quiet++; else quiet = 0; last = st.n;
    if (quiet >= 20) break;
  }
  while (vt < T0) vt = await step(1);
  return { page, v, step, errs };
}
async function tap(o, sel) {
  const b = await o.page.evaluate(s => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, sel);
  if (!b) throw new Error("no " + sel);
  if (o.v.hasTouch) await o.page.touchscreen.tap(b[0], b[1]); else await o.page.mouse.click(b[0], b[1]);
  await o.step(6);
}
const PROPS = ["display", "position", "visibility", "opacity", "color", "backgroundColor", "fontFamily", "fontSize", "fontWeight", "lineHeight", "letterSpacing", "textAlign", "zIndex", "overflow", "transform", "filter", "mixBlendMode", "borderTopWidth", "borderTopColor", "boxShadow", "backgroundSize", "backgroundPosition", "backgroundRepeat", "animationName", "animationDuration", "transitionDuration", "content"];
async function dump(o) {
  return o.page.evaluate(PROPS => {
    const out = {}; const all = document.body.querySelectorAll("*"); const path = e => { const a = []; for (let x = e; x && x !== document.body; x = x.parentElement) { const p = x.parentElement; a.unshift(x.tagName + (x.id ? "#" + x.id : "") + ":" + (p ? Array.prototype.indexOf.call(p.children, x) : 0)); } return a.join(">"); };
    for (const e of all) { if (e.tagName === "SCRIPT" || e.tagName === "STYLE") continue; const cs = getComputedStyle(e); const r = e.getBoundingClientRect(); const p = {}; for (const k of PROPS) p[k] = cs[k];
      p.rect = [Math.round(r.left * 10) / 10, Math.round(r.top * 10) / 10, Math.round(r.width * 10) / 10, Math.round(r.height * 10) / 10]; p.hasBg = cs.backgroundImage !== "none"; p.cls = String(e.className && e.className.baseVal !== undefined ? e.className.baseVal : e.className).slice(0, 60); p.txt = e.childNodes.length === 1 && e.firstChild.nodeType === 3 ? e.firstChild.nodeValue.trim().slice(0, 40) : ""; out[path(e)] = p; }
    return out; }, PROPS);
}
const res = {};
let o = await open("&forceDraw=" + FORCE_BIG.join(","));
res["01-pre"] = await dump(o);
for (const n of PICKS) await tap(o, cellSel(n));
await o.step(60); res["03-ten"] = await dump(o);
await tap(o, "#v2Turbo"); await o.step(30); await tap(o, "#v2Fire");
let k = 0; while (k++ < 6000 && !(await o.page.evaluate(() => window.__trace.includes("round-settled") || window.__trace.includes("ui:rearm")))) await o.step(1);
await o.step(90); res["05-settle"] = await dump(o); await o.page.close();
o = await open(""); await tap(o, "#v2Auto"); await o.step(54); res["06-auto"] = await dump(o); await o.page.close();
o = await open(""); await tap(o, "#v2Menu"); await o.step(48); res["07-menu"] = await dump(o);
await o.page.evaluate(() => document.getElementById("lknDrawerX").click()); await o.step(40);
await tap(o, "#lknSeal"); await o.step(48); res["08-fair"] = await dump(o);
await o.page.evaluate(() => { const c = document.querySelector("#dFair .close"); if (c) c.click(); }); await o.step(40);
await tap(o, "#v2Help"); await o.step(48); res["09-rules"] = await dump(o);
await browser.close();
await mkdir(outDir, { recursive: true }); await writeFile(join(outDir, "domeq-" + vp + ".json"), JSON.stringify(res));
console.log(vp, Object.entries(res).map(([k2, v]) => k2 + ":" + Object.keys(v).length).join(" "));
