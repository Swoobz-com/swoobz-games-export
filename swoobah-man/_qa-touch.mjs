/**
 * _qa-touch.mjs — does the moved d-pad actually STEER, and are the caps still
 * >= 44x44? (gitignored probe). A d-pad that is visible but no longer wired,
 * or one shrunk under the AUTOMAT 44px floor, would pass a layout metric and
 * fail a player.
 * Usage: node _qa-touch.mjs [port]
 */
import puppeteer from 'puppeteer-core';

const PORT = process.argv[2] || '5188';
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

const browser = await puppeteer.launch({
  executablePath: CHROME, headless: true,
  args: ['--no-sandbox', '--force-color-profile=srgb', '--hide-scrollbars'],
});
const page = await browser.newPage();
await page.setViewport({ width: 412, height: 915, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
const cdp = await page.createCDPSession();
await cdp.send('Emulation.setEmulatedMedia', {
  features: [{ name: 'hover', value: 'none' }, { name: 'pointer', value: 'coarse' }],
});
await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'load' });
await new Promise((r) => setTimeout(r, 700));

const out = await page.evaluate(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  // 1. touch-target geometry + is anything covering the caps?
  const caps = [...document.querySelectorAll('.dpad [data-dir]')].map((b) => {
    const r = b.getBoundingClientRect();
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    const hit = document.elementFromPoint(cx, cy);
    return {
      dir: b.getAttribute('data-dir'),
      w: Math.round(r.width), h: Math.round(r.height),
      meets44: r.width >= 44 && r.height >= 44,
      inViewport: r.top >= 0 && r.bottom <= innerHeight,
      topmostAtCentre: hit === b || b.contains(hit),
    };
  });

  // 2. is the maze co-visible with the pad, no scrolling?
  const sb = document.getElementById('stage').getBoundingClientRect();
  const db = document.querySelector('.dpad').getBoundingClientRect();
  const bothInView = sb.top >= 0 && db.bottom <= innerHeight;

  // 3. does a REAL tap on the pad change the player's intent + actual heading?
  document.getElementById('cta').click();
  await sleep(700);
  const S = SwoobahGame.state();
  const drives = [];
  for (const dir of ['left', 'up', 'right', 'down']) {
    const btn = document.querySelector('.dpad [data-dir="' + dir + '"]');
    const r = btn.getBoundingClientRect();
    const t = new Touch({ identifier: 1, target: btn, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 });
    btn.dispatchEvent(new TouchEvent('touchstart', { touches: [t], targetTouches: [t], changedTouches: [t], bubbles: true, cancelable: true }));
    const want = S.player.wantDir;
    await sleep(500);                       // let the real loop turn him
    drives.push({ tapped: dir, wantDirAfterTap: want, headingAfter500ms: S.player.dir });
    if (S.round.phase.kind !== 'active') break;
  }
  return { caps, bothInView, stageTop: Math.round(sb.top), dpadBottom: Math.round(db.bottom), vh: innerHeight, drives,
    mainRole: (() => { const m = document.querySelector('main'); return getComputedStyle(m).display; })() };
});

console.log(JSON.stringify(out, null, 2));
await browser.close();
