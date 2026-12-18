import { launch, open } from './lib.mjs';
const b = await launch(); const p = await open(b, { w: 390, h: 844, dpr: 2, mobile: true, env: true });
const cdp = await p.createCDPSession();
for (let i = 0; i < 6; i++) await p.evaluate(() => window.__frame());
const info = () => p.evaluate(() => [...document.querySelectorAll('#pad .k')].map((e) => e.className + ' ' + getComputedStyle(e).transform + ' ' + Math.round(e.getBoundingClientRect().width)));
console.log('idle', JSON.stringify(await info()));
const bb = await (await p.$('#pad .k.dn')).boundingBox(); const x = bb.x + bb.width / 2, y = bb.y + bb.height / 2;
await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
for (let f = 1; f <= 3; f++) { await p.evaluate(() => window.__adv(1)); console.log('down', f, JSON.stringify(await info())); }
await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
for (let f = 1; f <= 3; f++) { await p.evaluate(() => window.__frame()); console.log('rel', f, JSON.stringify(await info()), await p.evaluate(() => document.querySelectorAll('#pad .k.dn').length)); }
await b.close();
