// One phone boot against a server that may append bytes to one file (serve2.mjs TAMPER).
// Records the rig state and every console error.   node tamper.mjs <port> <label> <out.json> [desktopShot.png]
import fs from "node:fs";
import { createRequire } from "node:module";
const puppeteer = createRequire("C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/package.json")("puppeteer-core");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const [port, label, out, shot] = process.argv.slice(2);
const browser = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: "new", args: ["--no-sandbox"] });
try {
  const page = await browser.newPage();
  await page.setViewport(shot ? { width: 1440, height: 900, deviceScaleFactor: 1 } : { width: 390, height: 844, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  await page.setCacheEnabled(false);
  const errors = [];
  page.on("console", (m) => { if (m.type() === "error" || m.type() === "warn") errors.push(`${m.type()}: ${m.text().slice(0, 300)}`); });
  page.on("pageerror", (e) => errors.push(`pageerror: ${String(e).slice(0, 300)}`));
  await page.goto(`http://127.0.0.1:${port}/?mode=practice`, { waitUntil: "load" });
  await sleep(9000);
  const state = await page.evaluate(() => { const d = document.querySelector("iframe").contentDocument.documentElement; return { roundState: d.dataset.roundState ?? null, rig: d.dataset.rig ?? null, spineLoaded: typeof document.querySelector("iframe").contentWindow.spine !== "undefined", rigDataLoaded: typeof document.querySelector("iframe").contentWindow.SWOOB_KENO_RIG_DATA !== "undefined" }; });
  if (shot) await page.screenshot({ path: shot });
  const result = { label, tamper: process.env.TAMPER ?? null, state, errors };
  fs.writeFileSync(out, JSON.stringify(result, null, 1));
  console.log(JSON.stringify(result));
} finally { await browser.close(); }
