// node strip.mjs url out.json shotdir : strip overlap at many phone widths
import fs from "node:fs";
import { createRequire } from "node:module";
const puppeteer = createRequire("C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/package.json")("puppeteer-core");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const [url, out, shotdir] = process.argv.slice(2);
const W = [320, 340, 360, 375, 380, 384, 390, 393, 400, 412, 414, 428, 430];
const browser = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: "new", args: ["--no-sandbox"] });
const res = [];
try {
  for (const w of W) {
    const h = w <= 375 ? 667 : 844;
    const page = await browser.newPage();
    await page.setViewport({ width: w, height: h, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
    await page.goto(url, { waitUntil: "load" });
    await page.waitForFunction(() => { const f = document.querySelector("iframe"); const d = f ? f.contentDocument.documentElement : document.documentElement; return d && d.dataset.roundState === "idle"; }, { timeout: 45000 });
    await sleep(1500);
    const r = await page.evaluate(() => {
      const f = document.querySelector("iframe"); const doc = f ? f.contentDocument : document;
      const strip = doc.getElementById("v2Strip"); const sr = strip.getBoundingClientRect();
      const kids = [...strip.querySelectorAll("*")].filter((e) => e.children.length === 0 && e.textContent.trim()).map((e) => { const rg = doc.createRange(); rg.selectNodeContents(e); const t = rg.getBoundingClientRect(); return { t: e.textContent.trim(), l: Math.round(t.left), r: Math.round(t.right) }; });
      const cs = getComputedStyle(strip);
      return { strip: [Math.round(sr.left), Math.round(sr.right)], kids, sw: strip.scrollWidth - strip.clientWidth, fs: cs.fontSize };
    });
    res.push({ w, ...r });
    console.log(w, "strip", r.strip.join("-"), "overflowX", r.sw, "fs", r.fs, "kids", r.kids.map((k) => `${k.t}[${k.l},${k.r}]`).join(" "));
    if (shotdir) await page.screenshot({ path: `${shotdir}/strip-${w}.png`, clip: { x: 0, y: h - 90, width: w, height: 90 } });
    await page.close();
  }
} finally { await browser.close(); }
fs.writeFileSync(out, JSON.stringify(res, null, 1));
