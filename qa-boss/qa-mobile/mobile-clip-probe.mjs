// Supplementary mobile probe: WHAT gets clipped out of the letterboxed .fr-stage at mobile portrait,
// per screen. The stage is `overflow:hidden` with a fixed 1.8333 aspect, so at 412x915 it is only
// 412x224.7 CSS px and any overlay content taller than that is silently cut — including controls.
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

const clipProbe = (page, name) => page.evaluate((name) => {
  const stage = document.querySelector('.fr-stage');
  const sr = stage.getBoundingClientRect();
  const desc = (el) => {
    const cls = typeof el.className === 'string' && el.className ? '.' + el.className.trim().split(/\s+/).join('.') : '';
    const al = el.getAttribute('aria-label');
    const txt = (el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 28);
    return el.tagName.toLowerCase() + cls + (al ? `[aria-label="${al}"]` : '') + (txt ? ` <<${txt}>>` : '');
  };
  const rows = [];
  for (const el of stage.querySelectorAll('*')) {
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) === 0) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 4 || r.height < 4) continue;
    const above = Math.max(0, sr.top - r.top), below = Math.max(0, r.bottom - sr.bottom);
    const leftOut = Math.max(0, sr.left - r.left), rightOut = Math.max(0, r.right - sr.right);
    if (above + below + leftOut + rightOut < 1) continue;
    const interactive = el.matches('button, [role="button"], input, select, textarea, a[href]');
    const fullyOut = r.bottom <= sr.top || r.top >= sr.bottom || r.right <= sr.left || r.left >= sr.right;
    rows.push({ sel: desc(el), box: [+r.left.toFixed(1), +r.top.toFixed(1), +r.width.toFixed(1), +r.height.toFixed(1)],
      cutTop: +above.toFixed(1), cutBottom: +below.toFixed(1), cutLeft: +leftOut.toFixed(1), cutRight: +rightOut.toFixed(1),
      interactive, fullyOut });
  }
  // overlay content total height vs stage height
  const oc = document.querySelector('.fr-overlay-content, .fr-stake-inner, .fr-select-bottom');
  return { screen: name, stage: [+sr.left.toFixed(1), +sr.top.toFixed(1), +sr.width.toFixed(1), +sr.height.toFixed(1)],
    overlayContent: oc ? { sel: oc.className, h: +oc.getBoundingClientRect().height.toFixed(1) } : null,
    clipped: rows.filter((r) => r.interactive || r.fullyOut), clippedTotal: rows.length };
}, name);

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
    console.log(`\n#### ${d.key} ${d.w}x${d.h}`);
    console.log('TITLE   ', JSON.stringify(await clipProbe(page, 'title')));
    await tapText(page, '.fr-overlay', 'PRESS TO BEGIN'); await sleep(900);
    console.log('MODE    ', JSON.stringify(await clipProbe(page, 'mode')));
    await tapText(page, 'button.fr-plaque', 'BRUTE'); await sleep(1500);
    console.log('SELECT  ', JSON.stringify(await clipProbe(page, 'charSelect')));
    await tapText(page, 'button.fr-select-confirm', 'CONFIRM'); await sleep(1200);
    console.log('STAKE   ', JSON.stringify(await clipProbe(page, 'stake')));
    await tapText(page, 'button', '+ FIGHT'); await sleep(6000);
    console.log('FIGHT   ', JSON.stringify(await clipProbe(page, 'fight')));
    await page.screenshot({ path: join(HERE, `${d.key}-clip-fight.png`) });
    await page.close();
  }
  await browser.close();
})();
