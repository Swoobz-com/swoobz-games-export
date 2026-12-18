// Supplementary mobile probe #2: CROSS-GROUP overlap on the character-select screen and the fight
// HUD. The first pass only compared like-with-like (.fr-select-tile vs .fr-select-tile), which cannot
// see CONFIRM sitting on top of a roster tile, or the ARENA row sitting on top of the previews.
import { createRequire } from 'module';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
const HERE = dirname(fileURLToPath(import.meta.url));
const require = createRequire(join(HERE, '..', '..', 'noop.js'));
const puppeteer = require('puppeteer-core');
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const URL = 'http://localhost:5361/?dev=1';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const DEVICES = [
  { key: 'pixel7', w: 412, h: 915, dsf: 2.625 },
  { key: 'iphone14pro', w: 393, h: 852, dsf: 3 },
];

const cross = (page, sel, name) => page.evaluate((sel, name) => {
  const desc = (el) => {
    const cls = typeof el.className === 'string' && el.className ? '.' + el.className.trim().split(/\s+/).join('.') : el.tagName;
    const al = el.getAttribute('aria-label') || (el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 16);
    return cls + (al ? `«${al}»` : '');
  };
  const items = [...document.querySelectorAll(sel)].map((el) => {
    const r = el.getBoundingClientRect();
    return { tag: desc(el), l: r.left, t: r.top, rt: r.right, b: r.bottom, w: +r.width.toFixed(1), h: +r.height.toFixed(1),
      interactive: el.matches('button, [role="button"], input, a[href]'),
      z: getComputedStyle(el).zIndex };
  });
  const pairs = [];
  for (let a = 0; a < items.length; a++) for (let b = a + 1; b < items.length; b++) {
    const A = items[a], B = items[b];
    const ox = Math.min(A.rt, B.rt) - Math.max(A.l, B.l);
    const oy = Math.min(A.b, B.b) - Math.max(A.t, B.t);
    if (ox > 0.5 && oy > 0.5) {
      const areaOv = ox * oy;
      pairs.push({ a: A.tag, b: B.tag, ow: +ox.toFixed(1), oh: +oy.toFixed(1),
        pctOfSmaller: +((areaOv / Math.min(A.w * A.h, B.w * B.h)) * 100).toFixed(1),
        bothInteractive: A.interactive && B.interactive });
    }
  }
  // who actually WINS the hit test at each interactive element's centre
  const stolen = [];
  for (const el of document.querySelectorAll(sel)) {
    if (!el.matches('button, [role="button"], input, a[href]')) continue;
    const r = el.getBoundingClientRect();
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    if (cx < 0 || cy < 0 || cx > innerWidth || cy > innerHeight) { stolen.push({ el: desc(el), centre: [+cx.toFixed(1), +cy.toFixed(1)], winner: 'OFF-VIEWPORT' }); continue; }
    const t = document.elementFromPoint(cx, cy);
    if (!t || (t !== el && !el.contains(t))) stolen.push({ el: desc(el), centre: [+cx.toFixed(1), +cy.toFixed(1)], winner: t ? desc(t) : 'none' });
  }
  return { name, count: items.length, overlaps: pairs, hitTestLost: stolen };
}, sel, name);

const tapText = async (page, sel, text) => {
  const i = await page.evaluate((sel, text) => {
    const el = [...document.querySelectorAll(sel)].find((e) => (e.textContent || '').toUpperCase().includes(text.toUpperCase()));
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }, sel, text);
  if (!i) throw new Error('no ' + sel + '/' + text);
  await page.touchscreen.tap(i.x, i.y);
};

(async () => {
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ['--mute-audio', '--autoplay-policy=no-user-gesture-required'] });
  for (const d of DEVICES) {
    const page = await browser.newPage();
    await page.setViewport({ width: d.w, height: d.h, deviceScaleFactor: d.dsf, isMobile: true, hasTouch: true });
    await page.goto(URL, { waitUntil: 'networkidle2' });
    await page.evaluate(() => localStorage.clear());
    await page.goto(URL, { waitUntil: 'networkidle2' });
    await sleep(1500);
    await tapText(page, '.fr-overlay', 'PRESS TO BEGIN'); await sleep(900);
    await tapText(page, 'button.fr-plaque', 'BRUTE'); await sleep(1600);
    console.log(`\n#### ${d.key} ${d.w}x${d.h}  CHAR SELECT`);
    console.log(JSON.stringify(await cross(page, '.fr-select-tile, .fr-select-confirm, .fr-back, .fr-arena-tile, .fr-select-title, .fr-select-name, .fr-select-preview, .fr-arena-heading', 'charSelect-all'), null, 1));
    await tapText(page, 'button.fr-select-confirm', 'CONFIRM'); await sleep(1300);
    await tapText(page, 'button', '+ FIGHT'); await sleep(7000);
    console.log(`\n#### ${d.key} ${d.w}x${d.h}  FIGHT`);
    console.log(JSON.stringify(await cross(page, '.fr-pick, .fr-nameplate, .fr-portrait-frame, .fr-timer, .fr-health, .fr-healthbar, .fr-legend, .fr-playsafe, .fr-round-pips', 'fight-all'), null, 1));
    await page.screenshot({ path: join(HERE, `${d.key}-overlap-fight.png`) });
    await page.close();
  }
  await browser.close();
})();
