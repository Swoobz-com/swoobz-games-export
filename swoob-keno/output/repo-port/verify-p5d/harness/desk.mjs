// node desk.mjs <port> <label>: desktop 1440x900 and 1280x720 geometry of every id'd element + cells + pennants, reduced motion
import { createRequire } from "node:module";
import { writeFileSync } from "node:fs";
const puppeteer = createRequire("C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/package.json")("puppeteer-core");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const [port, label] = process.argv.slice(2);
const b = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: "new", args: ["--no-sandbox"] });
const res = {};
function geo() {
  const o = {};
  for (const e of document.querySelectorAll("[id], #board .cell, .lkn-flag")) {
    const r = e.getBoundingClientRect(); if (!(r.width > 0 && r.height > 0)) continue;
    const k = e.id ? "#" + e.id : e.className.toString().split(" ")[0] + "@" + [...e.parentElement.children].indexOf(e);
    o[k] = [r.left, r.top, r.width, r.height].map((v) => +v.toFixed(2));
  }
  const b2 = document.getElementById("board");
  return { rects: o, rowGap: b2?.style.rowGap || "", translate: document.querySelector(".stage-wrap")?.style.translate || "", flagPx: [...document.querySelectorAll(".lkn-flag b")].map((e) => parseFloat(getComputedStyle(e).fontSize)) };
}
try {
  for (const [w, h] of [[1440, 900], [1280, 720]]) {
    const p = await b.newPage(); await p.setViewport({ width: w, height: h, deviceScaleFactor: 1 });
    await p.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
    await p.goto(`http://127.0.0.1:${port}/?mode=practice`, { waitUntil: "load" });
    await p.waitForFunction(() => document.querySelector("iframe")?.contentDocument?.documentElement?.dataset.roundState === "idle", { timeout: 60000 });
    const f = await (await p.$("iframe")).contentFrame();
    await f.waitForFunction(() => window.__lkn && document.querySelector("#v2Fire"), { timeout: 60000 }); await sleep(2500);
    res[`${w}x${h}`] = await f.evaluate(geo);
    await p.screenshot({ path: `../sweep/desk-${label}-${w}x${h}.png` });
    await p.close();
  }
} finally { writeFileSync(`../sweep/desk-${label}.json`, JSON.stringify(res)); await b.close(); }
console.log("done", label);
