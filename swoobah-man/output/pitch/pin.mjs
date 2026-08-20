/* pin.mjs — RUN AN UNMODIFIABLE HARNESS ON THE PINNED INSTRUMENT.
 *
 *   node --import ./output/pitch/pin.mjs output/dots/measure.mjs [port]
 *
 * WHY THIS FILE EXISTS AT ALL, stated so it is not mistaken for cleverness.
 * AMENDMENT 4 §A4-1(a) asks for the pinned launch-flag set to be installed in
 * BOTH output/pitch/grab.mjs and output/dots/measure.mjs. §A4-3 asks, in the
 * same document, for output/dots/measure.mjs to stay BYTE-IDENTICAL, because
 * the colour-law decision is only worth anything if the party the check blocked
 * did not edit the check. Those two instructions cannot both be followed by
 * editing measure.mjs.
 *
 * THE CHECK WINS. measure.mjs is not touched. The flags are installed from the
 * OUTSIDE, in the process that runs it, by rebinding puppeteer-core's `launch`
 * before the harness's own module body runs. `--import` is evaluated before the
 * entry module, and both files resolve 'puppeteer-core' to the same file, so
 * both get the same module instance and the same rebound `launch`.
 *
 * WHAT IT INSTALLS — exactly the two things A4-1(a) names, and nothing else:
 *   1. PIN_ARGS, merged into whatever the harness asked for. grab.mjs is the
 *      single source of the flag set; this file has no list of its own, so the
 *      pinned harness and the pinned IO path cannot drift apart.
 *   2. A DISCARDED WARM-UP PAGE before the first real navigation of every
 *      browser it creates. The warm-up visits the SAME url, waits for the same
 *      ready condition the harness waits for, forces a raster read-back, and is
 *      closed. about:blank navigations are skipped: they are the PNG-writer's
 *      page (output/tilemock2/lib2.mjs openPage), not a measured render.
 *
 * IT CHANGES NO BEHAVIOUR OF THE HARNESS ITSELF. It prints one line to stdout
 * so that a quoted run carries the proof that it was pinned; a run of
 * measure.mjs without that line was not pinned.
 */
import puppeteer from 'puppeteer-core';
import { PIN_ARGS } from './grab.mjs';

const READY = () => {
  const g = window.SwoobahGame;
  return !!(g && g.COIN && g.COIN.ready() && window.SwoobahCast);
};

function installWarmup(browser) {
  let done = false;
  const origNewPage = browser.newPage.bind(browser);
  browser.newPage = async function newPage(...a) {
    const page = await origNewPage(...a);
    if (done) return page;
    const origGoto = page.goto.bind(page);
    page.goto = async function goto(url, opts) {
      if (!done && /^https?:/i.test(String(url))) {
        done = true;
        const w = await origNewPage();
        try {
          await w.goto(url, opts);
          await w.waitForFunction(READY, { timeout: 30000 });
          await w.evaluate(() => {
            const cv = document.querySelector('canvas');
            if (cv && cv.width) cv.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, cv.width, cv.height);
          });
          console.log(`[pin] warm-up page loaded and discarded: ${url}`);
        } catch (e) {
          console.log(`[pin] warm-up page FAILED (${e.message}) — the measured page is NOT warmed`);
        } finally { await w.close().catch(() => {}); }
      }
      return origGoto(url, opts);
    };
    return page;
  };
}

const origLaunch = puppeteer.launch.bind(puppeteer);
puppeteer.launch = async function pinnedLaunch(opts = {}) {
  const args = [...new Set([...(opts.args || []), ...PIN_ARGS])];
  const browser = await origLaunch({ ...opts, args });
  installWarmup(browser);
  return browser;
};

console.log(`[pin] puppeteer.launch is pinned to: ${PIN_ARGS.join(' ')}`);
console.log('[pin] a discarded warm-up page precedes the first http navigation of every browser');
