/**
 * _qa-sweep.mjs — width sweep (gitignored probe).
 * Proving "no overflow" at exactly the two acceptance widths proves nothing
 * about 360 or 640. This walks the whole range, on BOTH pointer types, and
 * reports overflow + who caused it + where the d-pad landed.
 * Usage: node _qa-sweep.mjs [port]
 */
import puppeteer from 'puppeteer-core';

const PORT = process.argv[2] || '5188';
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const WIDTHS = [320, 360, 375, 393, 412, 430, 480, 540, 600, 619, 620, 621, 640,
  700, 768, 820, 900, 901, 1024, 1280, 1440];

const MEASURE = `(() => {
  const d = document.documentElement, vw = d.clientWidth;
  const st = document.getElementById('stage'), dp = document.querySelector('.dpad');
  const dpVis = getComputedStyle(dp).display !== 'none';
  const off = [...document.querySelectorAll('body *')]
    .map((e) => ({ e, b: e.getBoundingClientRect() }))
    .filter(({ b }) => b.width > 0 && b.right > vw + 1)
    .map(({ e, b }) => (e.id ? '#'+e.id : e.tagName.toLowerCase()) + '+' + Math.round(b.right - vw));
  const sb = st.getBoundingClientRect(), db = dp.getBoundingClientRect();
  return {
    ovf: d.scrollWidth > d.clientWidth + 1,
    off: [...new Set(off)].slice(0, 4),
    topbarH: Math.round(document.querySelector('.topbar').getBoundingClientRect().height),
    dpad: dpVis ? 'shown' : 'hidden',
    gap: dpVis ? Math.round(db.top - sb.bottom) : null,
    coVisible: dpVis ? Math.round(sb.top + scrollY + sb.height + (db.top - sb.bottom) + db.height) : null,
    vh: innerHeight,
  };
})()`;

const browser = await puppeteer.launch({
  executablePath: CHROME, headless: true,
  args: ['--no-sandbox', '--force-color-profile=srgb', '--hide-scrollbars'],
});
const rows = [];
for (const coarse of [true, false]) {
  for (const w of WIDTHS) {
    const page = await browser.newPage();
    await page.setViewport({ width: w, height: 900, deviceScaleFactor: 1, isMobile: coarse, hasTouch: coarse });
    const cdp = await page.createCDPSession();
    await cdp.send('Emulation.setEmulatedMedia', {
      features: coarse
        ? [{ name: 'hover', value: 'none' }, { name: 'pointer', value: 'coarse' }]
        : [{ name: 'hover', value: 'hover' }, { name: 'pointer', value: 'fine' }],
    });
    await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'load' });
    await new Promise((r) => setTimeout(r, 260));
    const m = await page.evaluate(MEASURE);
    rows.push({ pointer: coarse ? 'coarse' : 'fine', w, ...m });
    await page.close();
  }
}
await browser.close();

let bad = 0;
for (const r of rows) {
  const flag = r.ovf ? ' <<< OVERFLOW' : '';
  if (r.ovf) bad++;
  console.log(
    r.pointer.padEnd(7), String(r.w).padStart(5),
    'ovf=' + String(r.ovf).padEnd(6),
    'topbarH=' + String(r.topbarH).padStart(3),
    'dpad=' + r.dpad.padEnd(7),
    'gap=' + String(r.gap).padStart(5),
    'stageBottom+dpad=' + String(r.coVisible).padStart(5) + '/' + r.vh,
    r.off.join(',') + flag,
  );
}
console.log('\nwidths with horizontal overflow:', bad, '/', rows.length);
