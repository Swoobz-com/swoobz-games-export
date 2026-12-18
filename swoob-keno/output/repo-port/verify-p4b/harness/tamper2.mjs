import fs from "node:fs";
import { createRequire } from "node:module";
const puppeteer = createRequire("C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/package.json")("puppeteer-core");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const [port, label, out] = process.argv.slice(2);
const browser = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: "new", args: ["--no-sandbox"] });
try {
  const page = await browser.newPage();
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  await page.setCacheEnabled(false);
  const logs = []; page.on("console", (m) => logs.push(m.type() + ": " + m.text().slice(0, 330)));
  page.on("pageerror", (e) => logs.push("PAGEERR " + String(e).slice(0, 200)));
  await page.goto("http://127.0.0.1:" + port + "/?mode=practice&demo=1", { waitUntil: "load" });
  await page.waitForFunction(() => { const d = document.querySelector("iframe")?.contentDocument?.documentElement; return d && d.dataset.roundState === "idle"; }, { timeout: 45000 });
  await sleep(6000);
  const st = await page.evaluate(() => { const f = document.querySelector("iframe"); const w = f.contentWindow; const d = f.contentDocument.documentElement; return { roundState: d.dataset.roundState || null, rig: d.dataset.rig || null, spineGlobal: typeof w.spine, rigData: typeof w.SWOOB_KENO_RIG_DATA, marker: w.__KENO_TAMPER ?? null, href: w.location.href }; });
  const res = { label, port, state: st, logs: logs.filter((l) => /integrity|blocked|rig|Failed|PAGEERR/i.test(l)) };
  console.log(JSON.stringify(res, null, 1)); fs.writeFileSync(out, JSON.stringify(res, null, 1));
} finally { await browser.close(); }
