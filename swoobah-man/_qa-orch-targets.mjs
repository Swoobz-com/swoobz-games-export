/** Touch-target floor check. AUTOMAT's locked skin spec puts the minimum cap at
 *  44x44; the d-pad is the only control a player uses DURING a run. Also checks
 *  the cap is actually the topmost element at its own centre — a control that
 *  measures 58x44 but sits under an overlay is not a control. */
import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({
  executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  headless: true, args: ['--no-sandbox', '--hide-scrollbars'],
});
for (const p of [{ n: 'pixel7', w: 412, h: 915 }, { n: 'iphone14pro', w: 393, h: 852 }]) {
  const pg = await b.newPage();
  await pg.setViewport({ width: p.w, height: p.h, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
  const cdp = await pg.createCDPSession();
  await cdp.send('Emulation.setEmulatedMedia', {
    features: [{ name: 'hover', value: 'none' }, { name: 'pointer', value: 'coarse' }],
  });
  await pg.goto(`http://127.0.0.1:${process.argv[2] || '5188'}/`, { waitUntil: 'load' });
  const r = await pg.evaluate(() => [...document.querySelectorAll('.dpad [data-dir]')].map((el) => {
    const b2 = el.getBoundingClientRect();
    const cx = b2.left + b2.width / 2, cy = b2.top + b2.height / 2;
    const top = document.elementFromPoint(cx, cy);
    return {
      dir: el.getAttribute('data-dir'), w: Math.round(b2.width), h: Math.round(b2.height),
      meets44: b2.width >= 44 && b2.height >= 44,
      inViewport: b2.top >= 0 && b2.bottom <= innerHeight,
      topmostAtCentre: !!top && (top === el || el.contains(top)),
    };
  }));
  console.log(p.n, JSON.stringify(r));
  await pg.close();
}
await b.close();
