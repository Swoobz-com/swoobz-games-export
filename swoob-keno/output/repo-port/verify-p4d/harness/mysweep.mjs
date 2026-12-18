// mysweep.mjs port mode label out wFrom wTo heightsCsv step fresh(0|1)  verotty p4d own sweep
import fs from "node:fs";
import { createRequire } from "node:module";
const puppeteer = createRequire("C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/package.json")("puppeteer-core");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const [port, mode, label, out, wFrom, wTo, hcsv, stepS = "1", fresh = "0"] = process.argv.slice(2);
const H = hcsv.split(",").map(Number); const STEP = Number(stepS);
const MINUS = String.fromCharCode(0x2212);
const STRESS = [["1000.00", "0.00"], ["0.00", "0.00"], ["99999.99", "+99999.99"], ["99999.99", MINUS + "9999.99"], ["99999.99", "99999.99"]];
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
  let inter = 99; for (let i = 0; spans.length > i + 1; i++) inter = Math.min(inter, spans[i + 1].l - spans[i].r);
  let intra = 99;
  for (const s of spans) { const bs = s.boxes.slice().sort((a, b) => a.l - b.l); for (let i = 0; bs.length > i + 1; i++) { if (Math.min(bs[i].bot, bs[i + 1].bot) - Math.max(bs[i].top, bs[i + 1].top) <= 3) continue; intra = Math.min(intra, bs[i + 1].l - bs[i].r); } }
  const lo = Math.min(...spans.map((s) => s.l)), hi = Math.max(...spans.map((s) => s.r));
  const b0 = spans[0].boxes; const stacked = Math.abs(b0[0].top - b0[b0.length - 1].top) > 3;
  const em = strip.querySelector("em"), b = strip.querySelector("b");
  return { iframeH: f.contentWindow.innerHeight, iframeW: f.contentWindow.innerWidth, fs: getComputedStyle(em).fontSize + "/" + getComputedStyle(b).fontSize, colGap: getComputedStyle(strip.querySelector("span")).columnGap, stacked, nSpans: spans.length,
    texts: spans.map((s) => s.txt), interGap: +inter.toFixed(1), intraGap: +intra.toFixed(1), leftSpare: +(lo - inner[0]).toFixed(1), rightSpare: +(inner[1] - hi).toFixed(1), outerL: +(lo - sr.left).toFixed(1), outerR: +(sr.right - hi).toFixed(1), stripH: +sr.height.toFixed(1), sw: strip.scrollWidth - strip.clientWidth, cur: doc.documentElement.dataset.kenoCurrency || null };
}
const browser = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: "new", args: ["--no-sandbox"] });
const vp = (w, h) => ({ width: w, height: h, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
async function open(w, h) {
  const page = await browser.newPage(); await page.setViewport(vp(w, h));
  await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]); await page.setCacheEnabled(false);
  await page.goto("http://127.0.0.1:" + port + "/?mode=" + mode, { waitUntil: "load" });
  await page.waitForFunction(() => { const d = document.querySelector("iframe")?.contentDocument?.documentElement; return d && d.dataset.roundState === "idle"; }, { timeout: 60000 });
  await page.evaluate(() => document.querySelector("iframe").contentDocument.fonts.ready); await sleep(1200); return page;
}
const rows = [];
try {
  for (const h of H) {
    let page = fresh === "1" ? null : await open(Number(wFrom), h);
    for (let w = Number(wFrom); w <= Number(wTo); w += STEP) {
      if (fresh === "1") page = await open(w, h);
      else { await page.setViewport(vp(w, h)); await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))); await sleep(80); }
      for (const [bal, win] of STRESS) rows.push({ label, mode, w, h, bal, win, ...(await page.evaluate(measureIn, bal, win)) });
      if (fresh === "1") await page.close();
    }
    if (fresh !== "1") await page.close();
  }
} finally { await browser.close(); }
const cells = new Map();
for (const r of rows) { const k = r.w + "x" + r.h; const c = cells.get(k) ?? { w: r.w, h: r.h, iframeH: r.iframeH, fs: r.fs, colGap: r.colGap, stacked: r.stacked, nSpans: r.nSpans, cur: r.cur, interGap: 99, intraGap: 99, leftSpare: 99, rightSpare: 99, outerL: 99, outerR: 99, stripH: r.stripH, sw: 0 };
  for (const f of ["interGap", "intraGap", "leftSpare", "rightSpare", "outerL", "outerR"]) c[f] = Math.min(c[f], r[f]); c.sw = Math.max(c.sw, r.sw); cells.set(k, c); }
const summary = [...cells.values()];
fs.writeFileSync(out, JSON.stringify({ label, mode, fresh: fresh === "1", cells: summary }, null, 1));
fs.writeFileSync(out.replace(/\.json$/, "-rows.json"), JSON.stringify(rows));
const bad = summary.filter((c) => c.interGap < 8 || c.intraGap < 8 || c.leftSpare < 0 || c.rightSpare < 0 || c.sw !== 0);
const mn = (f) => Math.min(...summary.map((c) => c[f]));
console.log(label, mode, "fresh", fresh, "cells", summary.length, "rows", rows.length, "BELOW-RULE", bad.length, "minInter", mn("interGap"), "minIntra", mn("intraGap"), "minL", mn("leftSpare"), "minR", mn("rightSpare"));
for (const c of bad.slice(0, 40)) console.log("  below:", c.w + "x" + c.h, "iframeH", c.iframeH, c.fs, "colGap", c.colGap, "inter", c.interGap, "intra", c.intraGap, "L", c.leftSpare, "R", c.rightSpare, "sw", c.sw);
