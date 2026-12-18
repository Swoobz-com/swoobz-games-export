/* fable r2b verifier: THROW-ONCE inside s41DispDrawCopy on an uncached size.
 * CanvasRenderingContext2D.prototype.drawImage is patched to throw exactly once when the call
 * stack contains s41DispDrawCopy (the one-shot copy) while window.__fableThrowArmed is set.
 * Census is captured AT the throw (inside the drain), right after (setTimeout 0), then after
 * 25 paints. Expect: at throw draining true / paintDepth 1; after: paintDepth 0, draining false,
 * building restored (not double-decremented), queued +1 (restored pair); after 25 paints all 0,
 * exactly one pageerror (the thrown one), syncBuilds 0, built grew. */
import puppeteer from "puppeteer-core";
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const PORT = 5198;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: CHROME, headless: false, defaultViewport: { width: 1600, height: 900, deviceScaleFactor: 1 }, args: ["--window-size=1620,980"] });
const CENSUS = "(function(){var c=window.SwoobahXLPlay.__castS41().dispCache;return {depth:c.paintDepth,draining:c.draining,building:c.building,queued:c.oneShotQueued,built:c.built,sync:c.syncBuilds,oneShotSync:c.oneShotSync,sliceMax:c.shotSliceMsMax}})()";
async function run(pinned) {
  const page = await browser.newPage(); const errs = [];
  page.on("pageerror", (e) => errs.push(e.message));
  await page.evaluateOnNewDocument(() => {
    const orig = CanvasRenderingContext2D.prototype.drawImage;
    window.__fableThrowArmed = false; window.__fableThrown = 0; window.__fableAtThrow = null;
    CanvasRenderingContext2D.prototype.drawImage = function () {
      if (window.__fableThrowArmed && /s41DispDrawCopy/.test(new Error().stack)) {
        window.__fableThrowArmed = false; window.__fableThrown += 1;
        const c = window.SwoobahXLPlay.__castS41().dispCache;
        window.__fableAtThrow = { depth: c.paintDepth, draining: c.draining, building: c.building, queued: c.oneShotQueued, built: c.built };
        throw new Error("fable throw-once inside s41DispDrawCopy");
      }
      return orig.apply(this, arguments);
    };
  });
  await page.goto(`http://127.0.0.1:${PORT}/boardxl.html?cast=s41`, { waitUntil: "load" });
  await page.waitForFunction("window.BOARD_XL_READY === true", { timeout: 30000 });
  await page.waitForFunction("window.SwoobahXLPlay.__artReady().all", { timeout: 60000 });
  await page.waitForFunction("window.SwoobahXLPlay.__warmReady().ghosts > 0", { timeout: 30000 });
  if (pinned) await page.evaluate(() => { const P = window.SwoobahXLPlay; P.__setManual(true); P.__ghostsVisible(true); P.__pinClock(8000); window.pinDrift(0); });
  await sleep(1500);
  const c0 = await page.evaluate(CENSUS);
  /* arm, then force an uncached size so a one-shot is queued and drained on the next paints */
  await page.evaluate("window.__fableThrowArmed = true");
  await page.setViewport({ width: 1450, height: 900, deviceScaleFactor: 1 });
  if (pinned) { for (let i = 0; i < 40 && !(await page.evaluate("window.__fableThrown")); i++) { try { await page.evaluate("window.pinDrift(0)"); } catch (e) { console.log("  (pinDrift threw into evaluate: " + String(e.message).slice(0, 60) + ")"); } await sleep(60); } }
  else await page.waitForFunction("window.__fableThrown === 1", { timeout: 20000 }).catch(() => {});
  const thrown = await page.evaluate("window.__fableThrown");
  const atThrow = await page.evaluate("window.__fableAtThrow");
  const afterThrow = await page.evaluate("new Promise(r => setTimeout(() => r(" + CENSUS + "), 0))");
  const errsAtThrow = errs.length;
  /* 25 more paints */
  if (pinned) { for (let i = 0; i < 25; i++) { await page.evaluate("window.pinDrift(0)"); await sleep(40); } }
  else { await page.evaluate("new Promise(r => { let n = 0; const f = () => { if (++n >= 25) r(); else requestAnimationFrame(f); }; requestAnimationFrame(f); })"); }
  await sleep(1500);
  const c1 = await page.evaluate(CENSUS);
  console.log(`[${pinned ? "pinned+manual sync() paints" : "live rAF"}] before ${JSON.stringify(c0)}`);
  console.log(`  thrown ${thrown} atThrow ${JSON.stringify(atThrow)} afterThrow(setTimeout0) ${JSON.stringify(afterThrow)} pageerrors at that point ${errsAtThrow}`);
  console.log(`  after 25 paints ${JSON.stringify(c1)} pageerrors total ${errs.length} [${errs.join(" | ")}]`);
  await page.close();
}
try { await run(true); } finally { await browser.close(); }
