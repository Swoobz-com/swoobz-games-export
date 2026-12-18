import { createRequire } from "node:module";
const puppeteer = createRequire("C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/package.json")("puppeteer-core");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const [vp = "phone", n = "8", mode = "practice"] = process.argv.slice(2);
const V = vp === "phone" ? { width: 390, height: 844, deviceScaleFactor: 3, isMobile: true, hasTouch: true } : { width: 1440, height: 900, deviceScaleFactor: 1 };
const browser = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: "new", args: ["--no-sandbox"] });
try {
  for (let i = 0; i < Number(n); i++) {
    const page = await browser.newPage();
    await page.setViewport(V); await page.setCacheEnabled(false);
    const seen = []; const cdp = await page.createCDPSession(); await cdp.send("Network.enable");
    cdp.on("Network.requestWillBeSent", (e) => { if (/s11-half.png/.test(e.request.url)) seen.push(["REQ", JSON.stringify({ i: e.initiator.type, u: (e.initiator.url || "").split("/").pop(), l: e.initiator.lineNumber, col: e.initiator.columnNumber })]); });
    cdp.on("Network.responseReceived", (e) => { if (/s11[/]backdrop[/]desktop-s11/.test(e.response.url)) seen.push([e.response.status, e.response.url.split("5482")[1] || e.response.url.split("5481")[1]]); });
    await page.goto(process.env.BOOT_URL || ("http://127.0.0.1:5481/?mode=" + mode + "&demo=1"), { waitUntil: "load" });
    await page.waitForFunction(() => { const f = document.querySelector("iframe"); const d = f ? f.contentDocument.documentElement : document.documentElement; return d && d.dataset.roundState === "idle"; }, { timeout: 45000 });
    await sleep(2500);
    const bad = seen.filter((s) => s[0] !== 200 || /s11-half\.png/.test(s[1]));
    console.log(vp, "iter", i, "responses", seen.length, "bad", JSON.stringify(bad));
    await page.close();
  }
} finally { await browser.close(); }
