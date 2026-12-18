import { createRequire } from "node:module";
const puppeteer = createRequire("C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/package.json")("puppeteer-core");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const port = process.argv[2];
const browser = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: "new", args: ["--no-sandbox"] });
try {
  const page = await browser.newPage();
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  await page.setCacheEnabled(false);
  const logs = []; page.on("console", (m) => logs.push(m.type() + ": " + m.text().slice(0, 260)));
  page.on("pageerror", (e) => logs.push("PAGEERR " + String(e).slice(0, 200)));
  await page.goto("http://127.0.0.1:" + port + "/?mode=practice&demo=1", { waitUntil: "load" });
  await sleep(9000);
  const st = await page.evaluate(() => { const f = document.querySelector("iframe"); const d = f.contentDocument.documentElement; return { roundState: d.dataset.roundState || null, rig: d.dataset.rig || null, href: f.contentWindow.location.href, search: f.contentWindow.location.search }; });
  console.log("state", JSON.stringify(st)); console.log(logs.filter((l) => /integrity|blocked|Failed|SRI|error/i.test(l)).slice(0, 5).join("\n"));
} finally { await browser.close(); }
