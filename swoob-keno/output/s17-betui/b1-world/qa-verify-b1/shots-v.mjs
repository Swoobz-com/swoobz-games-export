// verotty B1 own state screenshots on the repo virtual clock (tree/_s10-vclock.mjs) + platform-font report per state.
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
  "iphone-max": { width: 430, height: 932, deviceScaleFactor: 3, isMobile: true, hasTouch: true },
  d1440x2: { width: 1440, height: 900, deviceScaleFactor: 2 },
  ipad: { width: 820, height: 1180, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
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
async function fontReport(o, name) {
  const n = await o.page.evaluate(() => { let k = 0; document.querySelectorAll("[data-vq]").forEach(e => e.removeAttribute("data-vq"));
    const vis = e => { for (let x = e; x && x.nodeType === 1; x = x.parentElement) { const s = getComputedStyle(x); if (s.display === "none" || s.visibility === "hidden" || +s.opacity === 0) return false; } const q = e.getBoundingClientRect(); return q.width > 0 && q.height > 0; };
    for (const e of document.body.querySelectorAll("*")) { let has = false; for (const c of e.childNodes) if (c.nodeType === 3 && c.nodeValue.trim()) has = true; if (!has || !vis(e)) continue; e.setAttribute("data-vq", String(k++)); }
    return k; });
  const cdp = await o.page.createCDPSession(); await cdp.send("DOM.enable"); await cdp.send("CSS.enable");
  const doc = await cdp.send("DOM.getDocument", { depth: 0 }); const ns = await cdp.send("DOM.querySelectorAll", { nodeId: doc.root.nodeId, selector: "[data-vq]" });
  const agg = {};
  for (const nodeId of ns.nodeIds) { try { const r = await cdp.send("CSS.getPlatformFontsForNode", { nodeId }); for (const f of r.fonts) { const k = f.familyName + " | custom=" + f.isCustomFont; agg[k] = (agg[k] || 0) + f.glyphCount; } } catch { /* node gone */ } }
  await cdp.detach(); fontsRep[name] = { nodes: n, fonts: agg };
}
const shot = async (o, name) => { await o.page.screenshot({ path: join(dir, name + ".png") }); };
let o = await open("&forceDraw=" + FORCE_BIG.join(","));
await shot(o, "01-pre-empty"); await fontReport(o, "01-pre-empty");
for (const n of PICKS.slice(0, 3)) await tap(o, cellSel(n));
await o.step(60); await shot(o, "02-picks");
for (const n of PICKS.slice(3)) await tap(o, cellSel(n));
await o.step(60); await shot(o, "03-ten-picks"); await fontReport(o, "03-ten-picks");
await tap(o, "#v2Turbo"); await o.step(30); await tap(o, "#v2Fire");
let k = 0; while (k++ < 3000 && !(await o.page.evaluate(() => (window.__v2.landed || 0) >= 5))) await o.step(1);
log.midSteps = k; await shot(o, "04-turbo-draw-mid");
k = 0; while (k++ < 6000 && !(await o.page.evaluate(() => window.__trace.includes("round-settled") || window.__trace.includes("ui:rearm")))) await o.step(1);
log.settleSteps = k; await o.step(90); await shot(o, "05-big-settle"); await fontReport(o, "05-big-settle");
log.hits = await o.page.evaluate(() => [...document.querySelectorAll("#board .cell.hit")].map(c => +c.dataset.n)); log.errsA = o.errs; await o.page.close();
o = await open("");
await tap(o, "#v2Auto"); await o.step(54); await shot(o, "06-autoplay"); await fontReport(o, "06-autoplay");
log.autoOpen = await o.page.evaluate(() => !document.getElementById("autoConfig").hidden); log.errsB = o.errs; await o.page.close();
o = await open("");
await tap(o, "#v2Menu"); await o.step(48); await shot(o, "07-menu"); await fontReport(o, "07-menu");
log.menu = await o.page.evaluate(() => document.getElementById("sideDrawer").classList.contains("open"));
await o.page.evaluate(() => document.getElementById("lknDrawerX").click()); await o.step(40);
await tap(o, "#lknSeal"); await o.step(48); await shot(o, "08-fair"); await fontReport(o, "08-fair");
log.fair = await o.page.evaluate(() => document.getElementById("dFair").classList.contains("open"));
await o.page.evaluate(() => { const c = document.querySelector("#dFair .close"); if (c) c.click(); }); await o.step(40);
await tap(o, "#v2Help"); await o.step(48); await shot(o, "09-rules"); await fontReport(o, "09-rules");
log.rules = await o.page.evaluate(() => document.getElementById("dInfo").classList.contains("open"));
await o.page.keyboard.press("Escape"); await o.step(30);
await tap(o, "#lknSafe"); await o.step(48); await shot(o, "10-playsafe"); await fontReport(o, "10-playsafe");
log.errsC = o.errs; await o.page.close();
await browser.close();
await writeFile(join(dir, "fonts.json"), JSON.stringify(fontsRep, null, 1)); await writeFile(join(dir, "log.json"), JSON.stringify(log, null, 1));
console.log(vp, JSON.stringify(log));
