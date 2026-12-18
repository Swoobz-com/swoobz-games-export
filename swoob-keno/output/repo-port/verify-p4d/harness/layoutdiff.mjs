// layoutdiff.mjs port mode label outdir : screenshots + full geometry dump per viewport
import fs from "node:fs";
import { createRequire } from "node:module";
const puppeteer = createRequire("C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/package.json")("puppeteer-core");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const [port, mode, label, outdir] = process.argv.slice(2);
fs.mkdirSync(outdir, { recursive: true });
const VPS = [[768,1024,2,1],[820,1180,2,1],[1024,768,2,1],[1440,900,1,0],[1280,720,1,0],[844,390,3,1],[600,700,2,1],[700,750,2,1],[760,764,2,1],[760,800,2,1]];
function dump() {
  const f = document.querySelector("iframe"); const d = f.contentDocument; const out = [];
  const key = ["fontSize","columnGap","display","paddingLeft","paddingRight","letterSpacing","gridTemplateColumns"];
  for (const e of d.querySelectorAll("#v2, #v2 *")) {
    const r = e.getBoundingClientRect(); const cs = getComputedStyle(e);
    const cn = String(e.className && e.className.baseVal !== undefined ? e.className.baseVal : e.className).split(" ").join(".");
    out.push([e.tagName + (e.id ? "#" + e.id : "") + "." + cn, +r.left.toFixed(1), +r.top.toFixed(1), +r.width.toFixed(1), +r.height.toFixed(1), key.map((k) => cs[k]).join("|")]);
  }
  return { iframeH: f.contentWindow.innerHeight, iframeW: f.contentWindow.innerWidth, n: out.length, els: out };
}
const browser = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: "new", args: ["--no-sandbox"] });
try {
  for (const [w, h, dpr, mob] of VPS) {
    const page = await browser.newPage();
    await page.setViewport({ width: w, height: h, deviceScaleFactor: dpr, isMobile: !!mob, hasTouch: !!mob });
    await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]); await page.setCacheEnabled(false);
    await page.goto("http://127.0.0.1:" + port + "/?mode=" + mode, { waitUntil: "load" });
    await page.waitForFunction(() => { const d = document.querySelector("iframe")?.contentDocument?.documentElement; return d && d.dataset.roundState === "idle"; }, { timeout: 60000 });
    await page.evaluate(() => document.querySelector("iframe").contentDocument.fonts.ready); await sleep(1500);
    const g = await page.evaluate(dump);
    const base = outdir + "/" + label + "-" + mode + "-" + w + "x" + h;
    fs.writeFileSync(base + ".json", JSON.stringify(g));
    await page.screenshot({ path: base + ".png" });
    console.log(label, mode, w + "x" + h, "iframe", g.iframeW + "x" + g.iframeH, "els", g.n);
    await page.close();
  }
} finally { await browser.close(); }
