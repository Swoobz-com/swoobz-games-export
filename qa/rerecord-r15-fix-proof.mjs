// R15-fix re-proof (orchestrator) — verifies the landscape topbar/panel-title collision fix.
// Asserts: landscape-compact hides .topbar while entry is up (and restores it after entry),
// portrait + desktop keep the topbar, CTA still visible+tappable in all four mobile combos.
// Own server :8310 (start qa/serve-r15.mjs first). Frames → qa/frames-r15/ as 10b-*.
// [RERECORD COPY — port-adjusted only to 8393 (my server for the R17 baseline re-record session);
// original qa/r15-fix-proof.mjs is untouched.]
import puppeteer from 'puppeteer-core';
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const URL = 'http://localhost:8393';
const OUT = 'qa/frames-r15';
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const errors = [], reqfails = [];
const b = await puppeteer.launch({ executablePath: CHROME, headless: 'new',
  args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const page = await b.newPage();
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', e => errors.push('PAGEERROR ' + e.message));
page.on('requestfailed', req => reqfails.push(req.url()));
const shot = (n) => page.screenshot({ path: `${OUT}/${n}.png` });

const CASES = [
  { name: 'pixel7-portrait', w: 412, h: 915, dpr: 2.625, land: false, expectTopbar: true },
  { name: 'pixel7-landscape', w: 915, h: 412, dpr: 2.625, land: true, expectTopbar: false },
  { name: 'iphone14pro-portrait', w: 393, h: 852, dpr: 3, land: false, expectTopbar: true },
  { name: 'iphone14pro-landscape', w: 852, h: 393, dpr: 3, land: true, expectTopbar: false },
  { name: 'desktop', w: 1280, h: 900, dpr: 1, land: false, expectTopbar: true },
];
const results = [];
for (const c of CASES) {
  await page.setViewport({ width: c.w, height: c.h, deviceScaleFactor: c.dpr, isMobile: c.dpr > 1, hasTouch: c.dpr > 1, isLandscape: c.land });
  await page.goto(URL, { waitUntil: 'domcontentloaded' });
  await page.evaluate(() => { try { localStorage.clear(); } catch (e) {} });
  await page.goto(URL, { waitUntil: 'load' });
  for (let i = 0; i < 60; i++) { const gone = await page.evaluate(() => { const d = document.getElementById('shoji-doors'); return !d || d.hidden; }); if (gone) break; await sleep(100); }
  await sleep(300);
  const info = await page.evaluate((vh) => {
    const ov = document.getElementById('entry-overlay');
    const tb = document.querySelector('.topbar');
    const cta = document.getElementById('entry-start');
    const tbStyle = tb ? getComputedStyle(tb).display : 'missing';
    const r = cta ? cta.getBoundingClientRect() : null;
    // collision probe: does the topbar box intersect the entry panel heading box?
    const wm = document.querySelector('.entry-panel .entry-wordmark') || document.querySelector('.entry-wordmark');
    let collide = null;
    if (tb && wm && tbStyle !== 'none') {
      const a = tb.getBoundingClientRect(), bb = wm.getBoundingClientRect();
      collide = !(a.right < bb.left || bb.right < a.left || a.bottom < bb.top || bb.bottom < a.top);
    }
    return {
      entryShown: ov && !ov.hidden,
      topbarDisplay: tbStyle,
      topbarWordmarkCollision: collide,
      ctaInViewport: r ? (r.top >= 0 && r.bottom <= vh + 0.5) : false,
    };
  }, c.h);
  await shot(`10b-entry-${c.name}`);
  // tap CTA (scroll fallback if needed), confirm entry clears AND topbar returns
  if (!info.ctaInViewport) { await page.evaluate(() => document.getElementById('entry-start').scrollIntoView({ block: 'center' })); await sleep(250); }
  const bb = await (await page.$('#entry-start')).boundingBox();
  await page.mouse.click(bb.x + bb.width / 2, bb.y + bb.height / 2);
  await sleep(600);
  const after = await page.evaluate(() => {
    const ov = document.getElementById('entry-overlay');
    const tb = document.querySelector('.topbar');
    return { entryHidden: !ov || ov.hidden, topbarAfter: tb ? getComputedStyle(tb).display : 'missing' };
  });
  results.push({ case: c.name, expectTopbar: c.expectTopbar, ...info, ...after,
    PASS: info.entryShown && (info.topbarDisplay === 'none') === !c.expectTopbar &&
          info.topbarWordmarkCollision !== true && after.entryHidden && after.topbarAfter !== 'none' });
}
console.log(JSON.stringify({ results, errors, reqfails }, null, 2));
await b.close();
