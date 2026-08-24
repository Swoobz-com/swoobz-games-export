/** _qa-path.mjs — where does the mote actually FLY on the new mobile stack?
 *  (gitignored probe) */
import puppeteer from 'puppeteer-core';

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const b = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox', '--hide-scrollbars'] });
const p = await b.newPage();
await p.setViewport({ width: 412, height: 915, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
const c = await p.createCDPSession();
await c.send('Emulation.setEmulatedMedia', { features: [{ name: 'hover', value: 'none' }, { name: 'pointer', value: 'coarse' }] });
await p.goto('http://127.0.0.1:5188/', { waitUntil: 'load' });
await new Promise((r) => setTimeout(r, 600));

console.log(JSON.stringify(await p.evaluate(() => {
  const R = (s) => {
    const e = document.querySelector(s);
    if (!e) return null;
    const r = e.getBoundingClientRect();
    return { top: Math.round(r.top + scrollY), bottom: Math.round(r.bottom + scrollY) };
  };
  const w = document.getElementById('gauge-well').getBoundingClientRect();
  return {
    stage: R('#stage'), dpad: R('.dpad'), gaugeWell: R('#gauge-well'),
    risk: R('.risk'), commitCta: R('.commit'),
    moteSinkY: Math.round(w.top + scrollY + w.height * 0.72),
    viewportH: innerHeight,
  };
}), null, 2));
await b.close();
