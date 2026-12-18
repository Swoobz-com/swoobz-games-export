import { createRequire } from "node:module";
const puppeteer = createRequire("C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/package.json")("puppeteer-core");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const vp = process.argv[2];
const OUT = "C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoob-keno/output/repo-port/verify-p4/ssim";
const V = vp === "phone" ? { width: 390, height: 844, deviceScaleFactor: 3, isMobile: true, hasTouch: true } : { width: 1440, height: 900, deviceScaleFactor: 1 };
const browser = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: "new", args: ["--no-sandbox"] });
try {
  for (let i = 0; i < 5; i++) {
    const page = await browser.newPage();
    await page.setViewport(V); await page.setCacheEnabled(false);
    await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
    let bad = 0; page.on("response", (r) => { if (r.status() === 404 && /s11/.test(r.url())) bad++; });
    await page.goto("http://127.0.0.1:5481/?mode=practice&demo=1", { waitUntil: "load" });
    await page.waitForFunction(() => { const f = document.querySelector("iframe"); const d = f.contentDocument.documentElement; return d.dataset.roundState === "idle" && /^(spine|procedural)/.test(d.dataset.rig || ""); }, { timeout: 45000 });
    await sleep(3500);
    if (bad > 0) { await page.screenshot({ path: OUT + "/mount-" + vp + "-rm-bad404.png" }); console.log(vp, "iter", i, "404 seen, screenshot saved"); await page.close(); break; }
    console.log(vp, "iter", i, "no 404"); await page.close();
  }
} finally { await browser.close(); }
