// verotty: walk every sheet + 3 rounds (normal, turbo, forced big win), list every request after ready, flag non-200 and png/jpg. node walk.mjs <port> <vp>
import { createRequire } from "node:module";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
const puppeteer = createRequire("C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/package.json")("puppeteer-core");
const [port, vpn] = process.argv.slice(2);
const VPS = { iphone: { width: 390, height: 844, deviceScaleFactor: 3, isMobile: true, hasTouch: true }, d1440: { width: 1440, height: 900, deviceScaleFactor: 1 }, ipad: { width: 820, height: 1180, deviceScaleFactor: 2, isMobile: true, hasTouch: true } };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: "new", protocolTimeout: 600000, userDataDir: await mkdtemp(join(tmpdir(), "vwk-")), args: ["--no-sandbox"] });
const q34 = String.fromCharCode(34);
const cell = n => "#board .cell[data-n=" + q34 + n + q34 + "]";
try {
  const page = await browser.newPage(); const v = VPS[vpn]; await page.setViewport(v);
  await page.evaluateOnNewDocument(() => { try { localStorage.clear(); } catch { /* none */ } window.__tr = []; addEventListener("swoob:presentation-trace", e => window.__tr.push(e.detail && e.detail.type)); addEventListener("swoob:ui", e => window.__tr.push("ui:" + e.detail.type)); });
  const errs = []; page.on("pageerror", e => errs.push("pageerror " + String(e).slice(0, 150))); page.on("console", m => { if (m.type() === "error") errs.push("console " + m.text().slice(0, 150)); });
  const cdp = await page.createCDPSession(); await cdp.send("Network.enable"); await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
  const reqs = new Map(); let phase = "load";
  cdp.on("Network.requestWillBeSent", e => { if (!reqs.has(e.requestId)) reqs.set(e.requestId, { url: e.request.url.replace("http://127.0.0.1:" + port, ""), phase }); });
  cdp.on("Network.responseReceived", e => { const r = reqs.get(e.requestId); if (r) r.status = e.response.status; });
  cdp.on("Network.loadingFinished", e => { const r = reqs.get(e.requestId); if (r) r.bytes = e.encodedDataLength; });
  cdp.on("Network.loadingFailed", e => { const r = reqs.get(e.requestId); if (r) r.failed = e.errorText; });
  await page.goto("http://127.0.0.1:" + port + "/?forceDraw=2,7,13,19,26,31,1,3,4,5", { waitUntil: "networkidle0", timeout: 90000 });
  await page.waitForFunction(() => window.__v2 && window.__lkn && document.fonts.status === "loaded", { timeout: 60000 }); await sleep(2500);
  const tap = async sel => { const b = await page.evaluate(s => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, sel); if (!b) { errs.push("no " + sel); return; } if (v.hasTouch) await page.touchscreen.tap(b[0], b[1]); else await page.mouse.click(b[0], b[1]); await sleep(900); };
  const settle = async () => { const t0 = Date.now(); while (Date.now() - t0 < 60000) { if (await page.evaluate(() => window.__tr.includes("round-settled") || window.__tr.includes("ui:rearm"))) break; await sleep(250); } await sleep(1200); await page.evaluate(() => { window.__tr = []; }); };
  phase = "walk";
  for (const [name, open, close] of [["menu", "#v2Menu", "#lknDrawerX"], ["fair", "#lknSeal", "#dFair .close"], ["rules", "#v2Help", "ESC"], ["playsafe", "#lknSafe", "ESC"], ["autoplay", "#v2Auto", "#lknAutoClose"]]) {
    phase = name; await tap(open); await sleep(600);
    if (close === "ESC") await page.keyboard.press("Escape"); else await tap(close); await sleep(500);
  }
  phase = "round-normal"; for (const n of [2, 7, 13, 19, 26, 31, 38, 40, 11, 22]) await tap(cell(n)); await tap("#v2Fire"); await settle();
  phase = "round-turbo"; await tap("#v2Turbo"); await tap("#v2Random"); await tap("#v2Fire"); await settle();
  phase = "round-rm-calm"; await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]); await tap("#v2Random"); await tap("#v2Fire"); await settle();
  const all = [...reqs.values()].filter(r => r.phase !== "load");
  const bad = all.filter(r => r.failed || (r.status && r.status >= 400));
  const byPhase = {}; for (const r of all) { (byPhase[r.phase] = byPhase[r.phase] || []).push(r.url.split("/").slice(-2).join("/") + ":" + (r.bytes || 0)); }
  console.log(vpn, "requests after ready:", all.length, "bad:", JSON.stringify(bad), "errs:", JSON.stringify(errs.slice(0, 5)));
  console.log("png/jpg after ready:", JSON.stringify(all.filter(r => /[.](png|jpg)/.test(r.url)).map(r => r.phase + ":" + r.url)));
  for (const [p, l] of Object.entries(byPhase)) console.log(" ", p, l.length, l.slice(0, 14).join(" "));
} finally { await browser.close(); }
