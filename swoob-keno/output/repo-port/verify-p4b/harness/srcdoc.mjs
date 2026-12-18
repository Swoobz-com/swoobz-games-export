import { createRequire } from "node:module";
const puppeteer = createRequire("C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/package.json")("puppeteer-core");
const browser = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: "new", args: ["--no-sandbox"] });
try {
  for (const mode of ["practice", "usdc"]) {
    const page = await browser.newPage(); await page.setCacheEnabled(false);
    await page.goto(`http://127.0.0.1:5480/?mode=${mode}&demo=1`, { waitUntil: "domcontentloaded" });
    await page.waitForSelector("iframe");
    const s = await page.evaluate(() => document.querySelector("iframe").srcdoc);
    const lead = /<p class="lead">([^<]*)<\/p>/.exec(s)?.[1]; const foot = /<p class="footnote">([^<]*)<\/p>/.exec(s)?.[1];
    console.log(mode, "tokenLeft:", /__KENO_FAIR_/.test(s), "currency:", /data-keno-currency="(\w+)"/.exec(s)?.[1]); console.log("  lead:", lead); console.log("  foot:", foot);
    await page.close();
  }
} finally { await browser.close(); }
