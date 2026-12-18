import fs from "node:fs";
import { createRequire } from "node:module";
const puppeteer = createRequire("C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/package.json")("puppeteer-core");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const [port, mode, out, demo] = process.argv.slice(2);
const browser = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: "new", args: ["--no-sandbox"] });
function scan() {
  const d = document.querySelector("iframe").contentDocument;
  const hits = { fairCheck: [], demo: [], dash: [], nomoney: [] };
  const seen = new Set();
  const note = (k, where, s) => { const key = k + where + s; if (!seen.has(key)) { seen.add(key); hits[k].push(where + ": " + s.slice(0, 160)); } };
  const test = (where, s) => {
    if (!s) return;
    if (/fair check/i.test(s) && !/Fair Check/.test(s.replace(/Fair Check/g, "OK"))) note("fairCheck", where, s);
    if (/fair check/i.test(s) && /Fair check|fair check/.test(s)) note("fairCheck", where, s);
    if (/\bdemo\b/i.test(s)) note("demo", where, s);
    if (/[\u2013\u2014]|\s-\s/.test(s)) note("dash", where, s);
    if (/no money moves|no real money/i.test(s)) note("nomoney", where, s);
  };
  for (const e of d.querySelectorAll("*")) {
    if (e.tagName === "SCRIPT" || e.tagName === "STYLE") continue;
    const own = [...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join(" ").trim();
    test(e.tagName + "#" + (e.id || e.className || ""), own);
    for (const a of ["aria-label", "title", "alt", "placeholder", "aria-description"]) test(e.tagName + "#" + e.id + "[" + a + "]", e.getAttribute(a));
  }
  return hits;
}
try {
  const page = await browser.newPage();
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await page.goto("http://127.0.0.1:" + port + "/?mode=" + mode + (demo ? "&demo=1" : ""), { waitUntil: "load" });
  await page.waitForFunction(() => { const f = document.querySelector("iframe"); const d = f && f.contentDocument && f.contentDocument.documentElement; return d && d.dataset.roundState === "idle"; }, { timeout: 60000 });
  await sleep(2500);
  const res = await page.evaluate(scan);
  fs.writeFileSync(out, JSON.stringify(res, null, 1));
  console.log(JSON.stringify(res, null, 1));
} finally { await browser.close(); }
