// verotty: slow-network first-action test. node slow.mjs <port> <label>
// Slow 4G (1.6 Mbit/s down, 150 ms RTT), cache off; page ready -> first action is Random 10 then FIRE. When did the late strips arrive vs the first draw events?
import { createRequire } from "node:module";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
const puppeteer = createRequire("C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/package.json")("puppeteer-core");
const [port, label] = process.argv.slice(2);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: "new", protocolTimeout: 600000, userDataDir: await mkdtemp(join(tmpdir(), "vsl-")), args: ["--no-sandbox"] });
try {
  const page = await browser.newPage();
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
  await page.evaluateOnNewDocument(() => { try { localStorage.clear(); } catch { /* none */ } window.__ev = [];
    const f = (t, d) => window.__ev.push([Math.round(performance.now()), t, d]);
    addEventListener("swoob:presentation-trace", e => f("trace", e.detail && (e.detail.type + (e.detail.n !== undefined ? ":" + e.detail.n : ""))));
    addEventListener("swoob:ui", e => f("ui", e.detail && e.detail.type)); });
  const errs = []; page.on("pageerror", e => errs.push(String(e).slice(0, 150)));
  const cdp = await page.createCDPSession(); await cdp.send("Network.enable"); await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
  await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 40, downloadThroughput: 1500000, uploadThroughput: 750000 });
  const t0 = Date.now();
  await page.goto("http://127.0.0.1:" + port + "/?look=n", { waitUntil: "load", timeout: 300000 });
  await page.waitForFunction(() => window.__v2 && window.__lkn && document.fonts.status === "loaded", { timeout: 300000 });
  console.log(label, "ready after", Date.now() - t0, "ms");
  const tap = async sel => { const b = await page.evaluate(s => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, sel); if (!b) throw new Error("no " + sel); await page.touchscreen.tap(b[0], b[1]); };
  const tAct = await page.evaluate(() => Math.round(performance.now()));
  const cs = n => "#board .cell[data-n=" + String.fromCharCode(34) + n + String.fromCharCode(34) + "]";
  await page.waitForSelector(cs(2), { timeout: 200000 }); const tBoard = await page.evaluate(() => Math.round(performance.now())); console.log("board cells present at", tBoard); for (const n of [2, 7, 13, 19, 26, 31, 38, 4, 9, 22]) { await tap(cs(n)); await sleep(200); }
  await sleep(300); await tap("#v2Fire");
  const tFire = await page.evaluate(() => Math.round(performance.now()));
  const w0 = Date.now(); let ok = false;
  while (Date.now() - w0 < 100000) { if (await page.evaluate(() => window.__ev.some(e => e[2] === "rearm" || e[2] === "round-settled" || e[2] === "settled"))) { ok = true; break; } await sleep(300); }
  await sleep(1500);
  const res = await page.evaluate(() => performance.getEntriesByType("resource").filter(r => /(boat_wreck|chest_lid_open|chest_surface_foam|chest_water_shadow|chest_foam)/.test(r.name)).map(r => [r.name.split("/").pop(), Math.round(r.startTime), Math.round(r.responseEnd)]));
  const ev = await page.evaluate(() => window.__ev);
  const first = {}; for (const e of ev) { const k = e[1] + ":" + String(e[2]).replace(/:\d+$/, ""); if (!(k in first)) first[k] = e[0]; }
  console.log(label, "first tap (Random) at", tAct, "FIRE tapped at", tFire, "settled", ok, "errs", errs.length);
  console.log("late strips [name, start, responseEnd]:", JSON.stringify(res));
  console.log("first event times:", JSON.stringify(first));
  const lg = await page.evaluate(() => (window.KenoAudio && window.KenoAudio.log ? window.KenoAudio.log().filter(e => e.cue).slice(0, 14).map(e => e.cue + ":" + (e.status || e.ev || "?")) : null));
  console.log("first cue log:", JSON.stringify(lg));
  const evs = await page.evaluate(() => window.__ev.slice(-14).map(e => e.join(" ")));
  console.log("last events:", JSON.stringify(evs));
  const raw = await page.evaluate(() => (window.KenoAudio && window.KenoAudio.log ? window.KenoAudio.log().slice(0, 30).map(e => JSON.stringify(e).slice(0, 110)) : null));
  console.log("raw audio log:", JSON.stringify(raw));
  const st = await page.evaluate(() => ({ fire: (document.querySelector("#v2Fire") || {}).className, dis: (document.querySelector("#v2Fire") || {}).disabled, body: document.body.className.slice(0, 120), ka: window.KenoAudio && window.KenoAudio.state ? JSON.stringify(window.KenoAudio.state()).slice(0, 300) : null }));
  console.log("state:", JSON.stringify(st));
} finally { await browser.close(); }
