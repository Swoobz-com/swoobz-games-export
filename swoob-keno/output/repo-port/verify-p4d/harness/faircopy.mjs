// faircopy.mjs port mode out.json shot.png : open the Fair Check sheet, dump all visible text
import fs from "node:fs";
import { createRequire } from "node:module";
const puppeteer = createRequire("C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/package.json")("puppeteer-core");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const [port, mode, out, shot] = process.argv.slice(2);
const browser = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: "new", args: ["--no-sandbox"] });
try {
  const page = await browser.newPage();
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
  await page.goto("http://127.0.0.1:" + port + "/?mode=" + mode, { waitUntil: "load" });
  await page.waitForFunction(() => { const d = document.querySelector("iframe")?.contentDocument?.documentElement; return d && d.dataset.roundState === "idle"; }, { timeout: 45000 });
  await sleep(1500);
  const r = await page.evaluate(async () => {
    const d = document.querySelector("iframe").contentDocument; const el = d.getElementById("lknSeal");
    const b = el.getBoundingClientRect(); el.click(); await new Promise((r) => setTimeout(r, 1200));
    const sheet = d.getElementById("dFair"); const vis = sheet && getComputedStyle(sheet).display !== "none";
    return { chipText: el.textContent.trim(), visible: !!vis, text: sheet ? sheet.innerText : null, all: [...d.querySelectorAll("#dFair *")].map((e) => e.textContent.trim()).filter(Boolean).slice(0, 40) };
  });
  await page.screenshot({ path: shot });
  fs.writeFileSync(out, JSON.stringify(r, null, 1)); console.log(JSON.stringify(r.text));
} finally { await browser.close(); }
