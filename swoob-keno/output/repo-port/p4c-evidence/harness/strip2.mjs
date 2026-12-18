// node strip2.mjs <url> <label> <out.json> <shotdir>
// Measures the money strip at 320/340/360/375/390 for several balance and this-round strings.
// Values are written into the strip's own <b> nodes (layout test of the strings, not a played round).
import fs from "node:fs";
import { createRequire } from "node:module";
const puppeteer = createRequire("C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/package.json")("puppeteer-core");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const [url, label, out, shotdir, css] = process.argv.slice(2);
const W = [320, 340, 360, 375, 390];
const BAL = ["0.00", "1000.00", "99999.99"];
const WIN = ["0.00", "−9999.99", "99999.99", "+99999.99"];
fs.mkdirSync(shotdir, { recursive: true });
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
    if (css) await page.evaluate((css) => { const f = document.querySelector("iframe"); const doc = f ? f.contentDocument : document; const st = doc.createElement("style"); st.textContent = css; doc.head.append(st); }, css);
    for (const bal of BAL) for (const win of WIN) {
      const r = await page.evaluate((bal, win) => {
        const f = document.querySelector("iframe"); const doc = f ? f.contentDocument : document;
        const strip = doc.getElementById("v2Strip");
        strip.querySelector(".v2-bal-v").textContent = bal;
        strip.querySelector(".v2-win-v").textContent = win;
        const sr = strip.getBoundingClientRect(); const cs = getComputedStyle(strip);
        const inner = [sr.left + parseFloat(cs.paddingLeft), sr.right - parseFloat(cs.paddingRight)];
        const boxes = [...strip.querySelectorAll("em, b")].map((e) => { const rg = doc.createRange(); rg.selectNodeContents(e); const t = rg.getBoundingClientRect(); return { t: e.textContent.trim(), l: +t.left.toFixed(1), r: +t.right.toFixed(1), top: +t.top.toFixed(1), bot: +t.bottom.toFixed(1) }; }).filter((b) => b.r - b.l > 0);
        let minGap = Infinity, pair = null;
        for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
          const a = boxes[i], b = boxes[j];
          if (Math.min(a.bot, b.bot) - Math.max(a.top, b.top) <= 3) continue; // stacked label over value is not a row neighbour
          const g = Math.max(b.l - a.r, a.l - b.r);
          if (g < minGap) { minGap = g; pair = `${a.t}|${b.t}`; }
        }
        const lo = Math.min(...boxes.map((b) => b.l)), hi = Math.max(...boxes.map((b) => b.r));
        return { strip: [sr.left, sr.right], inner, boxes, minGap: +minGap.toFixed(1), pair, leftSpare: +(lo - inner[0]).toFixed(1), rightSpare: +(inner[1] - hi).toFixed(1), outerSpare: +(sr.right - hi).toFixed(1) };
      }, bal, win);
      const inside = r.leftSpare >= -0.5 && r.rightSpare >= -0.5;
      res.push({ label, w, bal, win, ...r, gapOk: r.minGap >= 8, inside });
      if ((bal === "1000.00" && win === "0.00") || (bal === "99999.99" && win === "+99999.99"))
        await page.screenshot({ path: `${shotdir}/${label}-${w}-${bal === "1000.00" ? "default" : "worst"}.png`, clip: { x: 0, y: h - 70, width: w, height: 70 } });
    }
    const mine = res.filter((x) => x.w === w);
    console.log(label, w, "minGap", Math.min(...mine.map((x) => x.minGap)), "minRightSpare", Math.min(...mine.map((x) => x.rightSpare)), "minOuterSpare", Math.min(...mine.map((x) => x.outerSpare)), "gapOk", mine.every((x) => x.gapOk), "inside", mine.every((x) => x.inside));
    await page.close();
  }
} finally { await browser.close(); }
fs.writeFileSync(out, JSON.stringify(res, null, 1));
