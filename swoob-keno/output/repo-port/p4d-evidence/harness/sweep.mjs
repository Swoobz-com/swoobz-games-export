// sweep.mjs: port mode label out.json [wFrom wTo] [heights csv] [fresh]
// Step 1 px across widths; one page per height, resized per width (fresh=1 reloads per viewport).
// Measures the money strip with stress values; exits 1 when practice breaks the 8 px / end cap
// rule anywhere, and ALWAYS asserts 390x667 explicitly (the p4c MAJOR-1 viewport).
import fs from "node:fs";
import { createRequire } from "node:module";
const puppeteer = createRequire("C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/package.json")("puppeteer-core");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const [port, mode, label, out, wFrom = "360", wTo = "430", hcsv = "667,740,764,844", fresh = "0"] = process.argv.slice(2);
const H = hcsv.split(",").map(Number);
const MINUS = String.fromCharCode(0x2212);
const STRESS = [["1000.00", "0.00"], ["99999.99", "+99999.99"], ["99999.99", MINUS + "9999.99"], ["99999.99", "99999.99"], ["0.00", "0.00"]];
function measureIn(bal, win) {
  const f = document.querySelector("iframe"); const doc = f.contentDocument;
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
  let inter = Infinity;
  for (let i = 0; spans.length > i + 1; i++) inter = Math.min(inter, spans[i + 1].l - spans[i].r);
  let intra = Infinity;
  for (const s of spans) { const bs = s.boxes.slice().sort((a, b) => a.l - b.l); for (let i = 0; bs.length > i + 1; i++) { if (Math.min(bs[i].bot, bs[i + 1].bot) - Math.max(bs[i].top, bs[i + 1].top) <= 3) continue; intra = Math.min(intra, bs[i + 1].l - bs[i].r); } }
  const lo = Math.min(...spans.map((s) => s.l)), hi = Math.max(...spans.map((s) => s.r));
  return {
    iframeH: f.contentWindow.innerHeight,
    fs: [getComputedStyle(strip.querySelector("em")).fontSize, getComputedStyle(strip.querySelector("b")).fontSize].join("/"),
    colGap: getComputedStyle(spans.length ? strip.querySelector("span") : strip).columnGap,
    texts: spans.map((s) => s.txt),
    interGap: +(inter === Infinity ? 99 : inter).toFixed(1),
    intraGap: +(intra === Infinity ? 99 : intra).toFixed(1),
    leftSpare: +(lo - inner[0]).toFixed(1), rightSpare: +(inner[1] - hi).toFixed(1),
    stripLR: [+sr.left.toFixed(1), +sr.right.toFixed(1)], sw: strip.scrollWidth - strip.clientWidth,
  };
}
const browser = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: "new", args: ["--no-sandbox"] });
const rows = [];
const vp = (w, h) => ({ width: w, height: h, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
async function open(w, h) {
  const page = await browser.newPage();
  await page.setViewport(vp(w, h));
  await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
  await page.goto(`http://127.0.0.1:${port}/?mode=${mode}`, { waitUntil: "load" });
  await page.waitForFunction(() => { const d = document.querySelector("iframe")?.contentDocument?.documentElement; return d && d.dataset.roundState === "idle"; }, { timeout: 60000 });
  await page.evaluate(() => document.querySelector("iframe").contentDocument.fonts.ready);
  await sleep(1200);
  return page;
}
try {
  for (const h of H) {
    let page = fresh === "1" ? null : await open(Number(wFrom), h);
    for (let w = Number(wFrom); w <= Number(wTo); w++) {
      if (fresh === "1") page = await open(w, h);
      else { await page.setViewport(vp(w, h)); await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))); await sleep(60); }
      for (const [bal, win] of STRESS) rows.push({ label, mode, w, h, bal, win, ...(await page.evaluate(measureIn, bal, win)) });
      if (fresh === "1") await page.close();
    }
    if (fresh !== "1") await page.close();
  }
} finally { await browser.close(); }
const cells = new Map();
for (const r of rows) { const k = `${r.w}x${r.h}`; const c = cells.get(k) ?? { w: r.w, h: r.h, iframeH: r.iframeH, fs: r.fs, colGap: r.colGap, interGap: 99, intraGap: 99, leftSpare: 99, rightSpare: 99, sw: 0 }; for (const f of ["interGap", "intraGap", "leftSpare", "rightSpare"]) c[f] = Math.min(c[f], r[f]); c.sw = Math.max(c.sw, r.sw); cells.set(k, c); }
const summary = [...cells.values()];
const ok = (c) => c.interGap >= 8 && c.intraGap >= 8 && c.leftSpare >= 0 && c.rightSpare >= 0 && c.sw === 0;
const failing = summary.filter((c) => !ok(c));
const worst = (f) => summary.reduce((a, c) => (c[f] < a[f] ? c : a));
const at390 = summary.find((c) => c.w === 390 && c.h === 667);
const assert390 = at390 ? { ...at390, pass: ok(at390) } : { missing: true, pass: false };
const result = { label, mode, widths: [Number(wFrom), Number(wTo)], heights: H, fresh: fresh === "1", stress: STRESS, cells: summary.length, failing: failing.length, failingCells: failing, worstInter: worst("interGap"), worstIntra: worst("intraGap"), worstLeft: worst("leftSpare"), worstRight: worst("rightSpare"), assert390x667: assert390, summary };
fs.writeFileSync(out, JSON.stringify(result, null, 1));
fs.writeFileSync(out.replace(/\.json$/, "-rows.json"), JSON.stringify(rows));
console.log(label, mode, "cells", summary.length, "failing", failing.length, "worstInter", result.worstInter.interGap, `${result.worstInter.w}x${result.worstInter.h}`, "worstIntra", result.worstIntra.intraGap, `${result.worstIntra.w}x${result.worstIntra.h}`, "worstR", result.worstRight.rightSpare, "worstL", result.worstLeft.leftSpare, "390x667", JSON.stringify({ inter: at390?.interGap, intra: at390?.intraGap, sR: at390?.rightSpare, fs: at390?.fs, pass: assert390.pass }));
if (mode === "practice" && (!assert390.pass || failing.length)) process.exitCode = 1;
