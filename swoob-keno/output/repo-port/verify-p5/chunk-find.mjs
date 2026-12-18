import { writeFileSync } from "node:fs";
import { createRequire } from "node:module";
const puppeteer = createRequire("C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/package.json")("puppeteer-core");
const H = "sha384-qF+27GmFG2d6yDIW4KJO+vKFsv9hWF73CwQn3pVyTd4hFvxmYuzmMwgGz4mB9DXO";
const b = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true, args: ["--no-first-run", "--mute-audio"] });
const p = await b.newPage(); await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const cdp = await p.createCDPSession(); await cdp.send("Network.enable"); const ids = [];
cdp.on("Network.responseReceived", (e) => { if (/javascript/.test(e.response.mimeType) && e.response.url.startsWith("http://127.0.0.1:5480/_next/")) ids.push([e.requestId, e.response.url]); });
await p.goto("http://127.0.0.1:5480/casino/keno", { waitUntil: "domcontentloaded", timeout: 180000 });
await p.waitForSelector("iframe", { timeout: 120000 }); await new Promise((r) => setTimeout(r, 3000));
const hits = [];
for (const [id, url] of ids) { try { const { body } = await cdp.send("Network.getResponseBody", { requestId: id }); const n = body.split(H).length - 1; if (n) hits.push({ url, n }); } catch {} }
console.log("js chunks", ids.length, "with hash:", JSON.stringify(hits));
writeFileSync(new URL("./chunks.json", import.meta.url), JSON.stringify(hits.map((h) => h.url)));
await b.close();
