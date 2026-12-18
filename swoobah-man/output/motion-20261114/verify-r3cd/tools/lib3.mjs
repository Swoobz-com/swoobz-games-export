// verify-r3 harness (derived from r3b/lib.mjs): fake rAF queue + paused animation clock, REAL exports (no STUB).
import puppeteer from 'puppeteer-core';
import { INSTALL } from 'file:///C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/motion-20261114/alive/lib.mjs';
export const PORT = process.env.PORT || 5891;
export const OUT = new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export async function launch(extra = []) {
  return puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true,
    protocolTimeout: 900000, args: ['--no-sandbox', '--force-device-scale-factor=1', ...extra] });
}
export const VP = { desktop: { w: 1600, h: 900, dpr: 1, mobile: false }, phone: { w: 390, h: 844, dpr: 2, mobile: true } };
export async function open(browser, { w = 1600, h = 900, dpr = 1, mobile = false, manual = true, env = true, reduced = false, port = PORT } = {}) {
  const page = await browser.newPage();
  page.__errs = []; page.__reqs = [];
  if (manual) await page.evaluateOnNewDocument(() => {
    window.__fakeRaf = true; let q = [], id = 0; window.__rafQ = q; window.__ts = 1000;
    window.requestAnimationFrame = (cb) => { q.push([++id, cb]); return id; };
    window.cancelAnimationFrame = (i) => { const k = q.findIndex((e) => e[0] === i); if (k >= 0) q.splice(k, 1); };
    window.__runRaf = (dt) => { window.__ts += dt; const cur = q.splice(0, q.length); for (const e of cur) e[1](window.__ts); return cur.length; };
  });
  page.on('pageerror', (e) => page.__errs.push('pageerror: ' + e));
  page.on('console', (m) => { if (m.type() === 'error') page.__errs.push('console: ' + m.text() + ' @' + (m.location().url || '')); });
  page.on('request', (r) => page.__reqs.push(r.url()));
  if (reduced) await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  await page.setViewport({ width: w, height: h, deviceScaleFactor: dpr, isMobile: mobile, hasTouch: mobile });
  await page.goto('http://127.0.0.1:' + port + '/boardxl.html' + (env ? '?env=new' : ''), { waitUntil: 'networkidle0' });
  await page.waitForFunction('window.BOARD_XL_READY===true', { timeout: 90000 });
  await page.waitForFunction('window.SwoobahXLPlay && window.SwoobahXLPlay.__artReady && window.SwoobahXLPlay.__artReady().all === true', { timeout: 90000 });
  if (env) await page.waitForFunction('window.__envReady && window.__envReady()', { timeout: 90000 });
  await page.evaluate(INSTALL); if (manual) await page.evaluate(CLOCK);
  return page;
}
export const CLOCK = () => {
  const A = window.__A = { list: [], f: 0 };
  window.__grab = () => { for (const a of document.getAnimations()) if (!a.__g) { a.__g = 1; a.pause(); a.__b = A.f; a.currentTime = 0; A.list.push(a); } };
  window.__adv = (n = 1) => {
    window.__grab(); A.f += n;
    for (const a of A.list) {
      if (a.__done || a.playState === 'idle') continue;
      const t = (A.f - a.__b) * 16.667, end = a.effect ? a.effect.getComputedTiming().endTime : 0;
      if (t >= end) { a.__done = 1; a.finish(); } else a.currentTime = t;
    }
    A.list = A.list.filter((a) => !a.__done && a.playState !== 'idle');
  };
  const P = window.SwoobahXLPlay;
  window.__s2 = () => {
    const pl = P.__play(), go = document.getElementById('go'), g = (id) => document.getElementById(id);
    const hb = typeof P.hunterBusy === 'function' ? P.hunterBusy() : null, bb = typeof P.breathBusy === 'function' ? P.breathBusy() : null;
    return { c: Math.round(pl.clockMs), ph: P.roundState().phase.kind, hs: pl.hunter ? pl.hunter.stage : '', hb: hb,
      bb: bb, t: go.textContent, d: go.disabled, cl: go.className, ban: g('banner').textContent,
      m: g('hud-meter').textContent, up: g('bet-up').disabled, dn: g('bet-down').disabled, run: P.roundRunning(), bc: pl.boardGen };
  };
  window.__frame2 = () => { window.__bot.decide(); window.__runRaf(16.667); window.__grab(); window.__adv(1); return window.__s2(); };
};
export async function rect(page, sel, pad = 6) {
  const b = await (await page.$(sel)).boundingBox();
  return { x: Math.max(0, Math.floor(b.x - pad)), y: Math.max(0, Math.floor(b.y - pad)), width: Math.ceil(b.width + 2 * pad), height: Math.ceil(b.height + 2 * pad) };
}
export const pad3 = (n) => String(n).padStart(3, '0');
