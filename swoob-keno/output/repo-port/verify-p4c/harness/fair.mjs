import fs from "node:fs";
import { createRequire } from "node:module";
const puppeteer = createRequire("C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/package.json")("puppeteer-core");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const [port, mode, out, shot, demo] = process.argv.slice(2);
const browser = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: "new", args: ["--no-sandbox"] });
const result = {};
function grab() {
  const d = document.querySelector("iframe").contentDocument;
  const q = (s) => d.querySelector(s);
  const t = (s) => (q(s) ? q(s).textContent.trim() : null);
  const fair = q("#dFair");
  const pairs = [...fair.querySelectorAll("dt")].map((dt) => dt.textContent.trim() + " => " + (dt.nextElementSibling ? dt.nextElementSibling.textContent.trim() : ""));
  const lbl = q("#dFair [aria-label]");
  const a = { chip: t("#lknSeal .lkn-cap"), chipAria: q("#lknSeal").getAttribute("aria-label"), menuEntry: t("#openFair"), h3: t("#dFair h3") };
  const b = { lead: t("#dFair .lead"), pill: t("#dFair .lkn-fairdemo"), foot: t("#dFair .footnote"), pairs };
  const c = { sheetText: fair.innerText, open: fair.classList.contains("open"), listAria: lbl ? lbl.getAttribute("aria-label") : null };
  return { ...a, ...b, ...c };
}
try {
  const page = await browser.newPage();
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
  await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
  await page.goto("http://127.0.0.1:" + port + "/?mode=" + mode + (demo ? "&demo=1" : ""), { waitUntil: "load" });
  await page.waitForFunction(() => { const f = document.querySelector("iframe"); const d = f && f.contentDocument && f.contentDocument.documentElement; return d && d.dataset.roundState === "idle"; }, { timeout: 60000 });
  await sleep(2000);
  await page.evaluate(() => document.querySelector("iframe").contentDocument.querySelector("#lknSeal").click());
  await sleep(1500);
  result.sheet = await page.evaluate(grab);
  await page.screenshot({ path: shot });
} finally { await browser.close(); fs.writeFileSync(out, JSON.stringify(result, null, 1)); }
console.log(JSON.stringify(result.sheet, null, 1));
