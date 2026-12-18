// stripshots.mjs port mode height outdir widths-csv : strip crops with worst stress values
import fs from "node:fs";
import { createRequire } from "node:module";
const puppeteer = createRequire("C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/package.json")("puppeteer-core");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const [port, mode, hs, outdir, wcsv] = process.argv.slice(2);
const h = Number(hs);
const MINUS = String.fromCharCode(0x2212);
fs.mkdirSync(outdir, { recursive: true });
const browser = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: "new", args: ["--no-sandbox"] });
try {
  for (const w of wcsv.split(",").map(Number)) {
    const page = await browser.newPage();
    await page.setViewport({ width: w, height: h, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
    await page.goto(`http://127.0.0.1:${port}/?mode=${mode}`, { waitUntil: "load" });
    await page.waitForFunction(() => { const d = document.querySelector("iframe")?.contentDocument?.documentElement; return d && d.dataset.roundState === "idle"; }, { timeout: 60000 });
    await page.evaluate(() => document.querySelector("iframe").contentDocument.fonts.ready);
    await sleep(1200);
    for (const [tag, bal, win] of [["plus", "99999.99", "+99999.99"], ["minus", "99999.99", MINUS + "9999.99"]]) {
      const r = await page.evaluate((bal, win) => {
        const f = document.querySelector("iframe"); const fr = f.getBoundingClientRect(); const strip = f.contentDocument.getElementById("v2Strip");
        for (const n of strip.querySelectorAll(".v2-bal-v")) n.textContent = bal;
        for (const n of strip.querySelectorAll(".v2-win-v")) { n.textContent = win; n.classList.toggle("plus", win.startsWith("+")); }
        const s = strip.getBoundingClientRect(); return { top: fr.top + s.top, bot: fr.top + s.bottom };
      }, bal, win);
      const y = Math.max(0, r.top - 8);
      await page.screenshot({ path: `${outdir}/${mode}-${w}x${h}-${tag}.png`, clip: { x: 0, y, width: w, height: Math.min(h - y, r.bot - r.top + 16) } });
    }
    await page.close();
  }
} finally { await browser.close(); }
console.log("shots", mode, h, wcsv);
