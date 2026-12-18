// verotty: portrait load -> rotate to landscape -> a round -> back to portrait. 404s, page errors, screenshots. node rotate.mjs <port> <outDir>
import { createRequire } from "node:module";
import { mkdtemp, mkdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
const puppeteer = createRequire("C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/package.json")("puppeteer-core");
const [port, outDir] = process.argv.slice(2); await mkdir(outDir, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: "new", protocolTimeout: 600000, userDataDir: await mkdtemp(join(tmpdir(), "vro-")), args: ["--no-sandbox"] });
try {
  const page = await browser.newPage(); const P = { width: 390, height: 844, deviceScaleFactor: 3, isMobile: true, hasTouch: true }; await page.setViewport(P);
  const errs = [], bad = [], urls = []; await page.evaluateOnNewDocument(() => { try { localStorage.clear(); } catch { /* none */ } window.__tr = []; addEventListener("swoob:presentation-trace", e => window.__tr.push(e.detail && e.detail.type)); addEventListener("swoob:ui", e => window.__tr.push("ui:" + e.detail.type)); });
  page.on("pageerror", e => errs.push("pageerror " + String(e).slice(0, 150))); page.on("console", m => { if (m.type() === "error") errs.push("console " + m.text().slice(0, 150)); });
  page.on("response", r => { urls.push(r.url().replace("http://127.0.0.1:" + port, "")); if (r.status() >= 400) bad.push(r.status() + " " + r.url()); });
  await page.goto("http://127.0.0.1:" + port + "/?look=n&forceDraw=2,7,13,19,26,31,1,3,4,5", { waitUntil: "networkidle0", timeout: 90000 });
  await page.waitForFunction(() => window.__v2 && window.__lkn && document.fonts.status === "loaded", { timeout: 60000 }); await sleep(2000);
  await page.screenshot({ path: join(outDir, "1-portrait.png") }); const n1 = urls.length;
  await page.setViewport({ width: 844, height: 390, deviceScaleFactor: 3, isMobile: true, hasTouch: true, isLandscape: true }); await sleep(4000);
  await page.screenshot({ path: join(outDir, "2-landscape.png") });
  const q = String.fromCharCode(34); const tap = async sel => { const b = await page.evaluate(s => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, sel); if (b) await page.touchscreen.tap(b[0], b[1]); await sleep(500); };
  for (const n of [2, 7, 13, 19, 26, 31]) await tap("#board .cell[data-n=" + q + n + q + "]");
  await tap("#v2Fire"); await sleep(3500); await page.screenshot({ path: join(outDir, "3-landscape-draw.png") });
  const t0 = Date.now(); while (Date.now() - t0 < 40000) { if (await page.evaluate(() => window.__tr.includes("round-settled") || window.__tr.includes("ui:rearm"))) break; await sleep(300); } await sleep(1500);
  await page.screenshot({ path: join(outDir, "4-landscape-settled.png") });
  await page.setViewport(P); await sleep(3500); await page.screenshot({ path: join(outDir, "5-back-portrait.png") });
  console.log("requests portrait-load", n1, "after rotate+round+back", urls.length, "bad", JSON.stringify(bad), "errs", JSON.stringify(errs.slice(0, 5)));
  console.log("loaded after portrait idle:", JSON.stringify(urls.slice(n1).map(u => u.split("/").slice(-3).join("/"))).slice(0, 700));
} finally { await browser.close(); }
