// Boot loop: N fresh boots of the KenoScene harness per viewport, cache off, new page each boot.
// Asserts 0 non-200 responses, 0 failed requests, 0 console errors and 0 page errors on every boot.
//   node boot-loop.mjs <port> <phone|desktop> <boots> <practice|usdc> <out.json>
import fs from "node:fs";
import { createRequire } from "node:module";
const puppeteer = createRequire("C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/package.json")("puppeteer-core");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const [port, vp = "phone", n = "8", mode = "practice", out] = process.argv.slice(2);
const V = vp === "phone"
  ? { width: 390, height: 844, deviceScaleFactor: 3, isMobile: true, hasTouch: true }
  : { width: 1440, height: 900, deviceScaleFactor: 1 };
const browser = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: "new", args: ["--no-sandbox"] });
const boots = [];
try {
  for (let i = 0; i < Number(n); i++) {
    const page = await browser.newPage();
    await page.setViewport(V);
    await page.setCacheEnabled(false);
    const responses = [], failed = [], consoleErrors = [], pageErrors = [];
    page.on("response", (r) => responses.push([r.status(), r.url().replace(/^https?:\/\/[^/]+/, "")]));
    page.on("requestfailed", (r) => failed.push([r.url(), r.failure()?.errorText ?? "?"]));
    page.on("console", (m) => { if (m.type() === "error") consoleErrors.push(m.text().slice(0, 300)); });
    page.on("pageerror", (e) => pageErrors.push(String(e).slice(0, 300)));
    await page.goto(`http://127.0.0.1:${port}/?mode=${mode}`, { waitUntil: "load" });
    await page.waitForFunction(() => { const f = document.querySelector("iframe"); const d = f?.contentDocument?.documentElement; return d && d.dataset.roundState === "idle"; }, { timeout: 45000 });
    await page.waitForFunction(() => { const d = document.querySelector("iframe").contentDocument.documentElement; return ["spine", "procedural", "procedural-fallback"].includes(d.dataset.rig); }, { timeout: 20000 }).catch(() => {});
    await sleep(2500);
    const rig = await page.evaluate(() => document.querySelector("iframe").contentDocument.documentElement.dataset.rig ?? null);
    const non200 = responses.filter(([s]) => s !== 200 && s !== 204);
    boots.push({ boot: i, responses: responses.length, non200, failed, consoleErrors, pageErrors, rig });
    console.log(vp, mode, "boot", i, "responses", responses.length, "non200", non200.length, "failed", failed.length, "consoleErrors", consoleErrors.length, "pageErrors", pageErrors.length, "rig", rig);
    await page.close();
  }
} finally { await browser.close(); }
const bad = boots.filter((b) => b.non200.length || b.failed.length || b.consoleErrors.length || b.pageErrors.length);
const result = { viewport: vp, mode, viewportSpec: V, boots: boots.length, badBoots: bad.length, pass: bad.length === 0 && boots.length >= 8, perBoot: boots };
if (out) fs.writeFileSync(out, JSON.stringify(result, null, 1));
console.log(vp, mode, "RESULT boots", boots.length, "badBoots", bad.length, result.pass ? "PASS" : "FAIL");
process.exit(result.pass ? 0 : 1);
