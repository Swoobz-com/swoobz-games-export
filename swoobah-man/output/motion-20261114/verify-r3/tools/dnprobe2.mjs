import { launch, open } from './lib.mjs';
const b = await launch(); const p = await open(b, { w: 390, h: 844, dpr: 2, mobile: true, env: true });
const cdp = await p.createCDPSession();
for (let i = 0; i < 6; i++) await p.evaluate(() => window.__frame());
const pad = await p.$('#pad'); const pb = await pad.boundingBox();
const keys = () => p.evaluate(() => [...document.querySelectorAll('#pad .k')].map((e) => { const r = e.getBoundingClientRect(); return e.dataset.dir + ' [' + Math.round(r.x) + ',' + Math.round(r.y) + ' ' + Math.round(r.width) + 'x' + Math.round(r.height) + '] cls=' + e.className; }));
console.log('BEFORE', JSON.stringify(await keys()));
await p.screenshot({ path: '../frames/dnbug-before.png', clip: pb });
const bb = await (await p.$('#pad .k.lf')).boundingBox(); const x = bb.x + bb.width / 2, y = bb.y + bb.height / 2;
// press any key at all: the capture listener only handles the touched one, so press the DOWN key itself
const dn = await (await p.$('#pad .k[data-dir=down]')).boundingBox();
await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: dn.x + dn.width / 2, y: dn.y + dn.height / 2 }] });
for (let f = 0; f < 4; f++) await p.evaluate(() => window.__adv(1));
await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
for (let f = 0; f < 40; f++) await p.evaluate(() => window.__frame());
console.log('AFTER ', JSON.stringify(await keys()));
await p.screenshot({ path: '../frames/dnbug-after.png', clip: pb });
await b.close();
