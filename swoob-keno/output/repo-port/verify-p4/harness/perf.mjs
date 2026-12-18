import { createRequire } from "node:module";
const puppeteer = createRequire("C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/package.json")("puppeteer-core");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const [vp, url] = process.argv.slice(2);
const V = vp === "phone" ? { width: 390, height: 844, deviceScaleFactor: 3, isMobile: true, hasTouch: true } : { width: 1440, height: 900, deviceScaleFactor: 1 };
const browser = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: "new", args: ["--no-sandbox"] });
try {
  const page = await browser.newPage();
  await page.setViewport(V); await page.setCacheEnabled(false);
  await page.goto(url, { waitUntil: "load" });
  await page.waitForFunction(() => { const f = document.querySelector("iframe"); const d = f ? f.contentDocument.documentElement : document.documentElement; return d && d.dataset.roundState === "idle"; }, { timeout: 45000 });
  await sleep(2500);
  const frame = page.frames().find((f) => f !== page.mainFrame()) || page.mainFrame();
  const r = await frame.evaluate(() => new Promise((res) => {
    const t = [], lt = [];
    try { new PerformanceObserver((l) => l.getEntries().forEach((e) => lt.push(e.duration))).observe({ entryTypes: ["longtask"] }); } catch (e) {}
    let last = performance.now(); const t0 = last;
    const step = (now) => {
      t.push(now - last); last = now;
      if (now - t0 < 5000) { requestAnimationFrame(step); return; }
      t.shift(); t.sort((a, b) => a - b);
      const mean = t.reduce((s, x) => s + x, 0) / t.length;
      res({ frames: t.length, meanMs: +mean.toFixed(2), p95Ms: +t[Math.floor(t.length * 0.95)].toFixed(2), maxMs: +t[t.length - 1].toFixed(2), longTasks: lt.length });
    };
    requestAnimationFrame(step);
  }));
  console.log(vp, url.includes("5482") ? "reference" : "mount", JSON.stringify(r));
} finally { await browser.close(); }
