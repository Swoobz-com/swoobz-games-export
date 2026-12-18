// r3b probes: same driving method as ../alive/lib.mjs (fake rAF queue, BFS bot), plus a paused-animation
// clock so CSS transitions and WAAPI animations advance in exact 16.667 ms frames in lockstep with the game.
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import { INSTALL } from 'file:///C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/motion-20261114/alive/lib.mjs';
export const PORT = process.env.PORT || 5881;
export const OUT = new URL('.', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
export const PRE = fs.readFileSync(OUT + 'boardxl.pre-r3b.html', 'utf8');
export async function launch() {
  return puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true,
    protocolTimeout: 600000, args: ['--no-sandbox', '--force-device-scale-factor=1'] });
}
export const STUB = () => {
  const P = window.SwoobahXLPlay;
  P.hunterBusy = () => { const h = P.__play().hunter; return !!(h && h.stage !== 'caught'); };
  P.breathBusy = () => !!window.__breath;
};
// opts: env (bool), stub (bool), pre (serve the pre-r3b page), reduced (bool), manual
export async function open(browser, { w = 1600, h = 900, dpr = 1, mobile = false, manual = true, env = true, stub = true, pre = false, reduced = false } = {}) {
  const page = await browser.newPage();
  page.__errs = [];
  if (pre) {
    await page.setRequestInterception(true);
    page.on('request', (r) => { if (/\/boardxl\.html/.test(r.url())) r.respond({ status: 200, contentType: 'text/html; charset=utf-8', body: PRE }); else r.continue(); });
  }
  if (manual) await page.evaluateOnNewDocument(() => {
    window.__fakeRaf = true; let q = [], id = 0; window.__rafQ = q; window.__ts = 1000;
    window.requestAnimationFrame = (cb) => { q.push([++id, cb]); return id; };
    window.cancelAnimationFrame = (i) => { const k = q.findIndex((e) => e[0] === i); if (k >= 0) q.splice(k, 1); };
    window.__runRaf = (dt) => { window.__ts += dt; const cur = q.splice(0, q.length); for (const e of cur) e[1](window.__ts); return cur.length; };
  });
  page.on('pageerror', (e) => page.__errs.push('pageerror: ' + e));
  page.on('console', (m) => { if (m.type() === 'error' && !/favicon/.test(m.location().url || '')) page.__errs.push('console: ' + m.text()); });
  if (reduced) await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  await page.setViewport({ width: w, height: h, deviceScaleFactor: dpr, isMobile: mobile, hasTouch: mobile });
  await page.goto(`http://127.0.0.1:${PORT}/boardxl.html${env ? '?env=new' : ''}`, { waitUntil: 'networkidle0' });
  await page.waitForFunction('window.BOARD_XL_READY===true', { timeout: 60000 });
  await page.waitForFunction('window.SwoobahXLPlay && window.SwoobahXLPlay.__artReady && window.SwoobahXLPlay.__artReady().all === true', { timeout: 60000 });
  if (env) await page.waitForFunction('window.__envReady && window.__envReady()', { timeout: 60000 });
  await page.evaluate(INSTALL);
  if (stub) await page.evaluate(STUB);
  await page.evaluate(CLOCK);
  return page;
}
// the paused animation clock
export const CLOCK = () => {
  const A = window.__A = { list: [], f: 0 };
  window.__grab = () => {
    for (const a of document.getAnimations()) if (!a.__g) { a.__g = 1; a.pause(); a.__b = A.f; a.currentTime = 0; A.list.push(a); }
  };
  window.__adv = (n = 1) => {
    window.__grab();
    A.f += n;
    for (const a of A.list) {
      if (a.__done || a.playState === 'idle') continue;
      const t = (A.f - a.__b) * 16.667, end = a.effect ? a.effect.getComputedTiming().endTime : 0;
      if (t >= end) { a.__done = 1; a.finish(); } else a.currentTime = t;
    }
    A.list = A.list.filter((a) => !a.__done && a.playState !== 'idle');
  };
  // one game frame and one animation frame together
  window.__frame = () => { window.__bot.decide(); window.__runRaf(16.667); window.__grab(); window.__adv(1); return window.__snap(); };
};
export async function rect(page, sel, pad = 6) {
  const b = await (await page.$(sel)).boundingBox();
  return { x: Math.max(0, Math.floor(b.x - pad)), y: Math.max(0, Math.floor(b.y - pad)), width: Math.ceil(b.width + 2 * pad), height: Math.ceil(b.height + 2 * pad) };
}
export async function shot(page, file, clip) { await page.screenshot({ path: file, clip, captureBeyondViewport: false }); }
export function dir(name) { const d = OUT + 'frames/' + name + '/'; fs.mkdirSync(d, { recursive: true }); return d; }
export const pad3 = (n) => String(n).padStart(3, '0');
