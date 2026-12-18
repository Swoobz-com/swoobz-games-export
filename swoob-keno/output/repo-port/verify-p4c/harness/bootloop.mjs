// verotty round 2 boot loop. node bootloop.mjs port phone|desktop boots practice|usdc out.json [demo]
import fs from "node:fs";
import { createRequire } from "node:module";
const puppeteer = createRequire("C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/package.json")("puppeteer-core");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const [port, vp, n, mode, out, demo] = process.argv.slice(2);
const V = vp === "phone"
  ? { width: 390, height: 844, deviceScaleFactor: 3, isMobile: true, hasTouch: true }
  : { width: 1440, height: 900, deviceScaleFactor: 1 };
const browser = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: "new", args: ["--no-sandbox"] });
const boots = [];
try {
  for (let i = 0; i < Number(n); i++) {
    const page = await browser.newPage();
    await page.setViewport(V); await page.setCacheEnabled(false);
    const cdp = await page.createCDPSession(); await cdp.send("Network.enable"); let wire = 0; const wireBy = {};
    cdp.on("Network.loadingFinished", (e) => { wire += e.encodedDataLength; wireBy[e.requestId] = e.encodedDataLength; });
    const responses = [], failed = [], cerr = [], perr = [];
    page.on("response", (r) => responses.push([r.status(), r.url().replace(/^https?:\/\/[^/]+/, ""), Number(r.headers()["content-length"] || 0), r.headers()["content-type"] || ""]));
    page.on("requestfailed", (r) => failed.push([r.url(), r.failure()?.errorText ?? "?"]));
    page.on("console", (m) => { if (m.type() === "error") cerr.push(m.text().slice(0, 300)); });
    page.on("pageerror", (e) => perr.push(String(e).slice(0, 300)));
    await page.goto(`http://127.0.0.1:${port}/?mode=${mode}${demo ? "&demo=1" : ""}`, { waitUntil: "load" });
    await page.waitForFunction(() => { const d = document.querySelector("iframe")?.contentDocument?.documentElement; return d && d.dataset.roundState === "idle"; }, { timeout: 45000 });
    await page.waitForFunction(() => { const d = document.querySelector("iframe").contentDocument.documentElement; return ["spine", "procedural", "procedural-fallback"].includes(d.dataset.rig); }, { timeout: 20000 }).catch(() => {});
    await sleep(1500);
    const info = await page.evaluate(() => { const f = document.querySelector("iframe"); const d = f.contentDocument.documentElement; const q = (s) => f.contentDocument.querySelector(s)?.textContent ?? null; return { rig: d.dataset.rig ?? null, cur: d.dataset.kenoCurrency ?? null, loc: f.contentWindow.location.href, chip: q("#lknSeal .lkn-cap"), lead: q("#dFair .lead"), foot: q("#dFair .footnote") }; });
    const audio = responses.filter(([, u, , t]) => /\.(wav|opus|m4a|mp3|ogg)(\?|$)/.test(u) || /^audio/.test(t));
    const non200 = responses.filter(([s]) => s !== 200 && s !== 204);
    boots.push({ boot: i, wire, responses: responses.length, non200, failed, cerr, perr, audio: audio.length, ...info });
    console.log(vp, mode, "boot", i, "resp", responses.length, "non200", non200.length, "failed", failed.length, "cerr", cerr.length, "perr", perr.length, "audio", audio.length, "wireB", wire, "rig", info.rig, "cur", info.cur);
    await page.close();
  }
} finally { await browser.close(); }
const bad = boots.filter((b) => b.non200.length || b.failed.length || b.cerr.length || b.perr.length || b.rig !== "spine" || b.audio);
const result = { port, viewport: vp, mode, viewportSpec: V, boots: boots.length, badBoots: bad.length, pass: bad.length === 0, perBoot: boots };
fs.writeFileSync(out, JSON.stringify(result, null, 1));
console.log(vp, mode, "RESULT boots", boots.length, "bad", bad.length, result.pass ? "PASS" : "FAIL");
