import { createRequire } from "node:module";
const puppeteer = createRequire("C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/package.json")("puppeteer-core");
const b = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true, args: ["--no-first-run", "--mute-audio"] });
const p = await b.newPage(); await p.setViewport({ width: 360, height: 780, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
const cdp = await p.createCDPSession(); await cdp.send("Network.enable"); await cdp.send("Network.clearBrowserCache"); const inflight = new Map(), out = [];
cdp.on("Network.responseReceived", (e) => inflight.set(e.requestId, { url: e.response.url, mime: e.response.mimeType, enc: e.response.headers["content-encoding"] || e.response.headers["Content-Encoding"] || "-", type: e.type }));
cdp.on("Network.loadingFinished", (e) => { const r = inflight.get(e.requestId); if (r) { r.bytes = e.encodedDataLength; out.push(r); } });
await p.goto("http://127.0.0.1:5480/casino/keno", { waitUntil: "domcontentloaded", timeout: 180000 });
await p.waitForSelector("iframe"); const f = await (await p.$("iframe")).contentFrame(); await f.waitForFunction(() => window.__lkn && document.querySelector("#v2Fire"), { timeout: 120000 }); await new Promise((r) => setTimeout(r, 4000));
const k = out.filter((r) => r.url.includes("/originals/keno")); const sum = (a) => a.reduce((s, r) => s + (r.bytes || 0), 0);
const by = {}; for (const r of k) { const g = /\.(webp|png|jpg|svg)(\?|$)/i.test(r.url) ? "art" : /\.(wav|opus|m4a|mp3|ogg)(\?|$)/i.test(r.url) ? "audio" : /\.css/.test(r.url) ? "css" : /\.(js|mjs)/.test(r.url) ? "js" : /woff/.test(r.url) ? "font" : "other"; by[g] = (by[g] || 0) + (r.bytes || 0); }
console.log("keno cold total", sum(k), "n", k.length, "by type", JSON.stringify(by)); console.log("encodings:", JSON.stringify([...new Set(k.map((r) => r.enc))]));
console.log("audio media requests:", k.filter((r) => /audio-b1|\.(wav|opus|m4a|mp3|ogg)/i.test(r.url)).map((r) => r.url.split("/keno/")[1]));
k.sort((a, b) => b.bytes - a.bytes); for (const r of k.slice(0, 12)) console.log(String(r.bytes).padStart(8), r.enc.padEnd(5), r.mime.slice(0, 20).padEnd(20), r.url.split("/originals/keno/")[1]);
console.log("page total (all origins)", sum(out), "n", out.length); await b.close();
