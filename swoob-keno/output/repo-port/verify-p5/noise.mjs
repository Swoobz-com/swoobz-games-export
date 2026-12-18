// noise floor: two fresh HEAD pages at 1440x900 under reduced motion, idle screenshots -> shots/noiseA-1440x900-idle.png / noiseB-...
import { createRequire } from "node:module";
const puppeteer = createRequire("C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/package.json")("puppeteer-core");
const b = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true, args: ["--no-first-run", "--mute-audio"] });
for (const tag of ["noiseA", "noiseB"]) {
  const p = await b.newPage(); await p.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });
  await p.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
  await p.goto("http://127.0.0.1:5480/casino/keno", { waitUntil: "domcontentloaded", timeout: 180000 });
  await p.waitForSelector("iframe", { timeout: 120000 }); const f = await (await p.$("iframe")).contentFrame();
  await f.waitForFunction(() => window.__lkn && document.querySelector("#v2Fire") && document.querySelectorAll("#board .cell").length >= 40, { timeout: 120000 });
  await new Promise((r) => setTimeout(r, 3000));
  await p.screenshot({ path: new URL(`./shots/${tag}-1440x900-idle.png`, import.meta.url).pathname.slice(1) });
  console.log(tag, "ok"); await p.close();
}
await b.close();
