// payload.mjs port mode out : one cold phone boot, keno wire bytes per CDP + gz of the iframe srcdoc
import fs from "node:fs";
import zlib from "node:zlib";
import { createRequire } from "node:module";
const puppeteer = createRequire("C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/package.json")("puppeteer-core");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const [port, mode, out] = process.argv.slice(2);
const browser = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: "new", args: ["--no-sandbox"] });
try {
  const page = await browser.newPage();
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 3, isMobile: true, hasTouch: true }); await page.setCacheEnabled(false);
  const cdp = await page.createCDPSession(); await cdp.send("Network.enable");
  const urls = {}; const wire = {};
  cdp.on("Network.requestWillBeSent", (e) => { urls[e.requestId] = e.request.url; });
  cdp.on("Network.loadingFinished", (e) => { wire[e.requestId] = e.encodedDataLength; });
  await page.goto("http://127.0.0.1:" + port + "/?mode=" + mode, { waitUntil: "load" });
  await page.waitForFunction(() => { const d = document.querySelector("iframe")?.contentDocument?.documentElement; return d && d.dataset.roundState === "idle"; }, { timeout: 45000 });
  await sleep(3000);
  const srcdoc = await page.evaluate(() => document.querySelector("iframe").srcdoc);
  const rows = Object.keys(urls).map((id) => [urls[id].replace(/^https?:..[^/]+/, ""), wire[id] || 0]);
  const keno = rows.filter(([u]) => u.startsWith("/originals/keno/"));
  const audio = keno.filter(([u]) => /\.(wav|opus|m4a|mp3|ogg)/.test(u));
  const kenoSum = keno.reduce((a, [, b]) => a + b, 0);
  const gz6 = zlib.gzipSync(Buffer.from(srcdoc), { level: 6 }).length, gz9 = zlib.gzipSync(Buffer.from(srcdoc), { level: 9 }).length;
  const res = { mode, kenoRequests: keno.length, kenoWire: kenoSum, docRaw: Buffer.byteLength(srcdoc), docGz6: gz6, docGz9: gz9, totalGz6: kenoSum + gz6, totalGz9: kenoSum + gz9, audio: audio.length, nonKeno: rows.filter(([u]) => !u.startsWith("/originals/keno/")).map(([u, b]) => u + " " + b) };
  fs.writeFileSync(out, JSON.stringify(res, null, 1)); console.log(JSON.stringify(res));
} finally { await browser.close(); }
