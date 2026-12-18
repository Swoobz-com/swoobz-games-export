// Copy shots at 390x844 DPR3 touch: play one round, shoot the settled board and the Fair Check sheet,
// and record the words the player sees.   node copy-shot.mjs <port> <practice|usdc> <before|after> <outDir>
import fs from "node:fs";
import { createRequire } from "node:module";
const puppeteer = createRequire("C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/package.json")("puppeteer-core");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const [port, mode, phase, outDir] = process.argv.slice(2);
const browser = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: "new", args: ["--no-sandbox"] });
try {
  const page = await browser.newPage();
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
  await page.goto(`http://127.0.0.1:${port}/?mode=${mode}`, { waitUntil: "load" });
  await page.waitForFunction(() => { const d = document.querySelector("iframe")?.contentDocument?.documentElement; return d && d.dataset.roundState === "idle"; }, { timeout: 45000 });
  await sleep(2500);
  const frame = page.frames().find((f) => f !== page.mainFrame());
  const text = (sel) => frame.$eval(sel, (e) => e.textContent.trim()).catch(() => null);
  const words = async () => ({
    sealCaption: await text("#lknSeal .lkn-cap"),
    sealAria: await frame.$eval("#lknSeal", (e) => e.getAttribute("aria-label")).catch(() => null),
    stripLabel: await text("#v2Strip > span:first-child em"),
    unitChip: await text("#v2 .lkn-unit"),
    unitChipTitle: await frame.$eval("#v2 .lkn-unit", (e) => e.title).catch(() => null),
    hostOutsideFrame: await page.evaluate(() => { const c = document.body.cloneNode(true); c.querySelectorAll("iframe").forEach((f) => f.remove()); return c.textContent.replace(/\s+/g, " ").trim(); }),
  });
  const idle = await words();
  for (const n of [2, 7, 13, 19, 26, 31, 38]) { const h = await frame.$(`#board .cell[data-index="${n}"]`); await h.tap(); await sleep(120); }
  await sleep(500);
  await (await frame.$("#v2Fire")).tap();
  await frame.waitForFunction(() => document.documentElement.dataset.roundState === "settled", { timeout: 90000 });
  await sleep(1200);
  const settled = await words();
  await page.screenshot({ path: `${outDir}/${phase}-${mode}-390-settled.png` });
  await (await frame.$("#lknSeal")).tap();
  await sleep(1400);
  const fair = { lead: await text("#dFair .lead"), footnote: await text("#dFair .footnote"), receipt: await text("#receipt") };
  await page.screenshot({ path: `${outDir}/${phase}-${mode}-390-fair.png` });
  const out = { mode, phase, viewport: "390x844 DPR3 touch", idle, settled, fair };
  fs.writeFileSync(`${outDir}/${phase}-${mode}-copy.json`, JSON.stringify(out, null, 1));
  console.log(JSON.stringify(out, null, 1));
} finally { await browser.close(); }
