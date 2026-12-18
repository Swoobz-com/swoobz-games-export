// node sweep.mjs port mode out.json  : many viewports, open drawers, collect non-200 + errors
import fs from "node:fs";
import { createRequire } from "node:module";
const puppeteer = createRequire("C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/package.json")("puppeteer-core");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const [port, mode, out] = process.argv.slice(2);
const VPS = [[320,568,3,1],[360,640,3,1],[375,667,3,1],[390,844,3,1],[430,932,3,1],[768,1024,2,1],[1024,768,2,1],[844,390,3,1],[667,375,3,1],[1280,720,1,0],[1440,900,1,0],[1920,1080,1,0],[2560,1440,1,0]];
const browser = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: "new", args: ["--no-sandbox"] });
const res = [];
try {
  for (const [w, h, dpr, touch] of VPS) {
    const page = await browser.newPage();
    await page.setViewport({ width: w, height: h, deviceScaleFactor: dpr, isMobile: !!touch, hasTouch: !!touch });
    await page.setCacheEnabled(false);
    const non200 = [], cerr = [], failed = [];
    page.on("response", (r) => { if (r.status() !== 200 && r.status() !== 204) non200.push(r.status() + " " + r.url().replace(/^https?:\/\/[^/]+/, "")); });
    page.on("requestfailed", (r) => failed.push(r.url()));
    page.on("console", (m) => { if (m.type() === "error") cerr.push(m.text().slice(0, 200)); });
    page.on("pageerror", (e) => cerr.push("PAGEERR " + String(e).slice(0, 200)));
    await page.goto(`http://127.0.0.1:${port}/?mode=${mode}&demo=1`, { waitUntil: "load" });
    await page.waitForFunction(() => { const d = document.querySelector("iframe")?.contentDocument?.documentElement; return d && d.dataset.roundState === "idle"; }, { timeout: 45000 });
    await sleep(1500);
    const frame = page.frames().find((f) => f !== page.mainFrame());
    const ids = await frame.evaluate(() => [...document.querySelectorAll("button[id]")].map((b) => b.id));
    const opened = [];
    for (const id of ["lknSeal", "v2Help"]) {
      const ok = await frame.evaluate((i) => { const b = document.getElementById(i); if (!b) return false; b.click(); return true; }, id);
      await sleep(900); opened.push([id, ok]);
      await frame.evaluate(() => { for (const b of document.querySelectorAll("section.drawer .close")) b.click(); });
      await sleep(400);
    }
    const rig = await frame.evaluate(() => document.documentElement.dataset.rig);
    res.push({ vp: `${w}x${h}`, ids: ids.join(","), opened, rig, non200, failed, cerr });
    console.log(`${w}x${h}`, "non200", non200.length, "failed", failed.length, "cerr", cerr.length, "rig", rig, JSON.stringify(opened));
    await page.close();
  }
} finally { await browser.close(); }
fs.writeFileSync(out, JSON.stringify(res, null, 1));
