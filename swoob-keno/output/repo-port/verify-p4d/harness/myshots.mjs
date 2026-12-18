// myshots.mjs port mode label outdir h widthsCsv : strip crops with worst-case stress values
import fs from "node:fs";
import { createRequire } from "node:module";
const puppeteer = createRequire("C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/package.json")("puppeteer-core");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const [port, mode, label, outdir, hS, wcsv] = process.argv.slice(2);
fs.mkdirSync(outdir, { recursive: true });
const MINUS = String.fromCharCode(0x2212);
const browser = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: "new", args: ["--no-sandbox"] });
const stress = (bal, win) => { const f = document.querySelector("iframe"); const s = f.contentDocument.getElementById("v2Strip");
  for (const n of s.querySelectorAll(".v2-bal-v")) n.textContent = bal; for (const n of s.querySelectorAll(".v2-win-v")) { n.textContent = win; n.classList.toggle("plus", win.startsWith("+")); }
  const b = s.getBoundingClientRect(), fr = f.getBoundingClientRect(); return { y: fr.top + b.top, hh: b.height }; };
try {
  const page = await browser.newPage(); const h = Number(hS);
  await page.setViewport({ width: 360, height: h, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
  await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
  await page.goto("http://127.0.0.1:" + port + "/?mode=" + mode, { waitUntil: "load" });
  await page.waitForFunction(() => { const d = document.querySelector("iframe")?.contentDocument?.documentElement; return d && d.dataset.roundState === "idle"; }, { timeout: 60000 });
  await sleep(1500);
  for (const w of wcsv.split(",").map(Number)) {
    await page.setViewport({ width: w, height: h, deviceScaleFactor: 3, isMobile: true, hasTouch: true }); await sleep(400);
    for (const [bal, win, tag] of [["99999.99", "+99999.99", "plus"], ["99999.99", MINUS + "9999.99", "neg"]]) {
      const r = await page.evaluate(stress, bal, win); await sleep(100);
      await page.screenshot({ path: outdir + "/" + label + "-" + mode + "-" + w + "x" + h + "-" + tag + ".png", clip: { x: 0, y: Math.max(0, r.y - 8), width: w, height: r.hh + 16 } });
    }
  }
} finally { await browser.close(); }
