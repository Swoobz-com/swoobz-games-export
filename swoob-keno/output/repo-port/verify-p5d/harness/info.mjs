import { createRequire } from "node:module";
import { writeFileSync } from "node:fs";
const pp = createRequire("C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/package.json")("puppeteer-core");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const b = await pp.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: "new", args: ["--no-sandbox"] });
const out = {};
try {
  const p = await b.newPage(); await p.setViewport({ width: 390, height: 780, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await p.goto("http://127.0.0.1:5481/?mode=practice", { waitUntil: "load" });
  await p.waitForFunction(() => document.querySelector("iframe")?.contentDocument?.documentElement?.dataset.roundState === "idle", { timeout: 60000 });
  const fh = await p.$("iframe"); const f = await fh.contentFrame(); await sleep(2000);
  for (const risk of ["classic", "low", "medium", "high"]) {
    await (await f.$(`#v2Risk [data-risk="${risk}"]`)).tap(); await sleep(500);
    await (await f.$("#v2Help")).tap(); await sleep(1000);
    out[risk] = await f.evaluate(() => { const n = document.getElementById("payNote"), d = document.getElementById("dInfo"), r = n.getBoundingClientRect(); return { open: d.classList.contains("open"), top: Math.round(r.top), h: Math.round(r.height), vh: innerHeight, fs: getComputedStyle(n).fontSize, text: n.textContent }; });
    await p.screenshot({ path: `../sweep/info-${risk}.png` });
    await (await f.$("#dInfo .close")).tap(); await sleep(600);
  }
} finally { writeFileSync("../sweep/info.json", JSON.stringify(out, null, 1)); await b.close(); }
console.log(JSON.stringify(out).slice(0, 1200));
