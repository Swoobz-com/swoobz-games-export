import { createRequire } from "node:module";
const puppeteer = createRequire("C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/package.json")("puppeteer-core");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const [vp, url, out, rm = "1"] = process.argv.slice(2);
const VW = { p375: { width: 375, height: 667, deviceScaleFactor: 3, isMobile: true, hasTouch: true }, p320: { width: 320, height: 568, deviceScaleFactor: 3, isMobile: true, hasTouch: true } };
const V = VW[vp] ? VW[vp] : vp === "phone" ? { width: 390, height: 844, deviceScaleFactor: 3, isMobile: true, hasTouch: true } : { width: 1440, height: 900, deviceScaleFactor: 1 };
const browser = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: "new", args: ["--no-sandbox"] });
try {
  const page = await browser.newPage();
  await page.setViewport(V); await page.setCacheEnabled(false);
  await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: rm === "1" ? "reduce" : "no-preference" }]);
  await page.goto(url, { waitUntil: "load" });
  await page.waitForFunction(() => { const f = document.querySelector("iframe"); const d = f ? f.contentDocument.documentElement : document.documentElement; return d && d.dataset.roundState === "idle" && /^(spine|procedural|procedural-fallback)$/.test(d.dataset.rig || ""); }, { timeout: 45000 });
  await sleep(3500);
  await page.screenshot({ path: out });
  console.log("shot", out);
} finally { await browser.close(); }
