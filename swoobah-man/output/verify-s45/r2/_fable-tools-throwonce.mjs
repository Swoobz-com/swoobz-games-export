/* fable TOOLS verifier: THROW-ONCE in P.update during a LIVE round on boardxl.html (item 2).
 * Wraps window.SwoobahXLPlay.update at runtime (same reference tick() reads via `P`) to throw exactly once
 * once the round is running; counts rAF callbacks + update calls BEFORE and AFTER the throw.
 * Expect: exactly 1 pageerror, update calls continue after the throw (>= 3 within 2 s), rAF chain alive. */
import puppeteer from "puppeteer-core";
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const PORT = Number(process.argv[2] || 5198), CAST = process.argv[3] || "s41";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: CHROME, headless: false, defaultViewport: { width: 1600, height: 900, deviceScaleFactor: 1 }, args: ["--window-size=1620,980"] });
try {
  const page = await browser.newPage(); const errs = [];
  page.on("pageerror", (e) => errs.push(e.message));
  await page.evaluateOnNewDocument(() => {
    const o = window.requestAnimationFrame.bind(window);
    window.__tk = { raf: 0, upd: 0, updAfter: 0, rafAfter: 0, thrown: 0, armed: false, tThrow: 0 };
    window.requestAnimationFrame = (cb) => o((ts) => { window.__tk.raf++; if (window.__tk.thrown) window.__tk.rafAfter++; return cb(ts); });
  });
  await page.goto(`http://127.0.0.1:${PORT}/boardxl.html?cast=${CAST}`, { waitUntil: "load" });
  await page.waitForFunction("window.BOARD_XL_READY === true", { timeout: 30000 });
  await page.waitForFunction("window.SwoobahXLPlay.__artReady().all", { timeout: 60000 });
  await page.waitForFunction("window.SwoobahXLPlay.__warmReady().ghosts > 0", { timeout: 30000 });
  const wrapped = await page.evaluate(() => {
    const P = window.SwoobahXLPlay, orig = P.update;
    try {
      P.update = function (dt) {
        const T = window.__tk; T.upd++; if (T.thrown) T.updAfter++;
        if (T.armed && !T.thrown) { T.thrown = 1; T.armed = false; T.tThrow = performance.now(); throw new Error("fable throw-once in P.update"); }
        return orig.apply(this, arguments);
      };
      return P.update !== orig;
    } catch (e) { return "wrap failed: " + e.message; }
  });
  console.log("update wrapped:", wrapped);
  await page.evaluate(() => window.SwoobahXLPlay.startRound());
  await page.waitForFunction("window.SwoobahXLPlay.roundRunning()", { timeout: 15000 });
  await page.evaluate(() => { const P = window.SwoobahXLPlay, seq = ["right","down","right","up","left","down","right","right","up"]; let k = 0;
    window.__steer = setInterval(() => { if (!P.roundRunning()) return; const pl = P.__play(); if (pl.stalled || !pl.dir) P.setWant(seq[k++ % seq.length]); }, 150); });
  await sleep(1500);
  const before = await page.evaluate("({raf: window.__tk.raf, upd: window.__tk.upd, running: window.SwoobahXLPlay.roundRunning()})");
  await page.evaluate("window.__tk.armed = true");
  await page.waitForFunction("window.__tk.thrown === 1", { timeout: 5000 });
  await sleep(2000);
  const after = await page.evaluate("({raf: window.__tk.raf, rafAfter: window.__tk.rafAfter, upd: window.__tk.upd, updAfter: window.__tk.updAfter, running: window.SwoobahXLPlay.roundRunning(), dots: window.SwoobahXLPlay.roundState().dotsEaten, sinceThrowMs: Math.round(performance.now() - window.__tk.tThrow)})");
  await page.evaluate("clearInterval(window.__steer)");
  console.log("before throw:", JSON.stringify(before));
  console.log("after throw :", JSON.stringify(after));
  console.log("pageerrors  :", errs.length, JSON.stringify(errs));
  const ok = errs.length === 1 && /fable throw-once/.test(errs[0]) && after.updAfter >= 3 && after.rafAfter >= 3;
  console.log(ok ? "THROW-ONCE CONTROL: PASS (rAF chain resumed after the throw)" : "THROW-ONCE CONTROL: FAIL");
  process.exitCode = ok ? 0 : 1;
} finally { await browser.close(); }
