// measure.mjs: port, mode, label, out, shotdir, widths csv, heights csv
import fs from "node:fs";
import { createRequire } from "node:module";
const puppeteer = createRequire("C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/package.json")("puppeteer-core");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const [port, mode, label, out, shotdir, wcsv, hcsv] = process.argv.slice(2);
const W = (wcsv || "320,340,360,375,390,414,430").split(",").map(Number);
const H = (hcsv || "667,764,765,844").split(",").map(Number);
const MINUS = String.fromCharCode(0x2212);
const BAL = ["0.00", "1000.00", "99999.99"];
const WIN = ["0.00", MINUS + "9999.99", "99999.99", "+99999.99"];
fs.mkdirSync(shotdir, { recursive: true });
const browser = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: "new", args: ["--no-sandbox"] });
const res = [];
function measureIn(bal, win) {
  const f = document.querySelector("iframe"); const doc = f.contentDocument; const fr = f.getBoundingClientRect();
  const strip = doc.getElementById("v2Strip");
  for (const n of strip.querySelectorAll(".v2-bal-v")) n.textContent = bal;
  for (const n of strip.querySelectorAll(".v2-win-v")) { n.textContent = win; n.classList.toggle("plus", win.startsWith("+")); }
  const sr = strip.getBoundingClientRect(); const cs = getComputedStyle(strip);
  const inner = [sr.left + parseFloat(cs.paddingLeft), sr.right - parseFloat(cs.paddingRight)];
  const rect = (e) => { const rg = doc.createRange(); rg.selectNodeContents(e); const t = rg.getBoundingClientRect(); return { t: e.textContent.trim(), l: t.left, r: t.right, top: t.top, bot: t.bottom }; };
  const spans = [...strip.children].filter((s) => s.tagName === "SPAN" && getComputedStyle(s).display !== "none").map((s) => {
    const boxes = [...s.querySelectorAll("em, b")].map(rect).filter((b) => b.r - b.l > 0);
    return { boxes, l: Math.min(...boxes.map((b) => b.l)), r: Math.max(...boxes.map((b) => b.r)), txt: boxes.map((b) => b.t).join(" ") };
  }).filter((s) => s.boxes.length);
  let inter = Infinity, interPair = null;
  for (let i = 0; spans.length > i + 1; i++) { const g = spans[i + 1].l - spans[i].r; if (inter > g) { inter = g; interPair = spans[i].txt + " | " + spans[i + 1].txt; } }
  let intra = Infinity, intraPair = null;
  for (const s of spans) { const bs = s.boxes.slice().sort((a, b) => a.l - b.l); for (let i = 0; bs.length > i + 1; i++) { const sameRow = Math.min(bs[i].bot, bs[i + 1].bot) - Math.max(bs[i].top, bs[i + 1].top) > 3; if (!sameRow) continue; const g = bs[i + 1].l - bs[i].r; if (intra > g) { intra = g; intraPair = bs[i].t + " " + bs[i + 1].t; } } }
  const lo = Math.min(...spans.map((s) => s.l)), hi = Math.max(...spans.map((s) => s.r));
  const b0 = spans[0].boxes;
  const layout = Math.abs(b0[0].top - b0[b0.length - 1].top) > 3 ? "stacked" : "inline";
  const base = { strip: [+sr.left.toFixed(1), +sr.right.toFixed(1), +sr.top.toFixed(1), +sr.bottom.toFixed(1)], frameTop: fr.top, inner: inner.map((x) => +x.toFixed(1)), pad: [cs.paddingLeft, cs.paddingRight] };
  const ex = { fs: [getComputedStyle(strip.querySelector("em")).fontSize, getComputedStyle(strip.querySelector("b")).fontSize], texts: spans.map((s) => s.txt), interGap: +inter.toFixed(1), interPair };
  const ey = { intraGap: +(intra === Infinity ? 99 : intra).toFixed(1), intraPair, leftSpare: +(lo - inner[0]).toFixed(1), rightSpare: +(inner[1] - hi).toFixed(1) };
  const ez = { outerRightSpare: +(sr.right - hi).toFixed(1), outerLeftSpare: +(lo - sr.left).toFixed(1), sw: strip.scrollWidth - strip.clientWidth };
  return { ...base, layout, ...ex, ...ey, ...ez };
}
try {
  for (const w of W) for (const h of H) {
    const page = await browser.newPage();
    await page.setViewport({ width: w, height: h, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
    await page.setCacheEnabled(false);
    await page.goto("http://127.0.0.1:" + port + "/?mode=" + mode, { waitUntil: "load" });
    await page.waitForFunction(() => { const f = document.querySelector("iframe"); const d = f && f.contentDocument && f.contentDocument.documentElement; return d && d.dataset.roundState === "idle"; }, { timeout: 60000 });
    await page.evaluate(() => document.querySelector("iframe").contentDocument.fonts.ready);
    await sleep(1500);
    for (const bal of BAL) for (const win of WIN) {
      const r = await page.evaluate(measureIn, bal, win);
      res.push({ label, w, h, bal, win, ...r });
      const shoot = (bal === "1000.00" && win === "0.00") || (bal === "99999.99" && win === "+99999.99");
      if (!shoot) continue;
      const y = Math.max(0, r.frameTop + r.strip[2] - 14);
      const hh = Math.min(h - y, r.strip[3] - r.strip[2] + 28);
      const tag = bal === "1000.00" ? "default" : "worst";
      await page.screenshot({ path: shotdir + "/" + label + "-" + w + "x" + h + "-" + tag + ".png", clip: { x: 0, y, width: w, height: hh } });
    }
    const mine = res.filter((x) => x.w === w && x.h === h);
    const mn = (k) => Math.min(...mine.map((x) => x[k]));
    console.log(label, w + "x" + h, mine[0].layout, mine[0].fs.join("/"), "interGap", mn("interGap"), "intraGap", mn("intraGap"), "spareL", mn("leftSpare"), "spareR", mn("rightSpare"), "sw", Math.max(...mine.map((x) => x.sw)));
    await page.close();
  }
} finally { await browser.close(); fs.writeFileSync(out, JSON.stringify(res, null, 1)); }
