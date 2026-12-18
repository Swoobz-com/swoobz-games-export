// owner4: real rAF, real timers, phone 390x844 touch. Tap the DOWN pad key twice. usage: node owner4.mjs PORT PG TAG
import { launch, open, sleep, OUT } from './lib3.mjs';
import fs from 'node:fs';
const [port, pg, tag] = process.argv.slice(2);
const b = await launch(); const p = await open(b, { w: 390, h: 844, dpr: 2, mobile: true, env: pg === 'env', manual: false, port });
await sleep(2500);
const keys = () => p.evaluate(() => [...document.querySelectorAll('#pad .k')].map((e) => { const r = e.getBoundingClientRect(); return e.dataset.dir + ' [' + Math.round(r.x) + ',' + Math.round(r.y) + ' ' + Math.round(r.width) + 'x' + Math.round(r.height) + '] cls=' + e.className + ' tr=' + getComputedStyle(e).transform; }));
const pb = await (await p.$('#pad')).boundingBox();
const out = { idle: await keys() };
await p.screenshot({ path: OUT + 'frames/owner_' + tag + '_0idle.png', clip: pb });
const dn = await (await p.$('#pad .k[data-dir=down]')).boundingBox(); const x = dn.x + dn.width / 2, y = dn.y + dn.height / 2;
const cdp = await p.createCDPSession();
for (let t = 1; t <= 2; t++) {
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
  await sleep(16); out['t' + t + '_f1'] = (await keys())[3];
  await sleep(90); await p.screenshot({ path: OUT + 'frames/owner_' + tag + '_t' + t + '_down.png', clip: pb });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await sleep(400); out['t' + t + '_rel'] = await keys();
  await p.screenshot({ path: OUT + 'frames/owner_' + tag + '_t' + t + '_rel.png', clip: pb });
}
await p.touchscreen.tap(x, y); await sleep(500); await p.touchscreen.tap(x, y); await sleep(500);
out.after_puppeteer_taps = await keys();
await p.screenshot({ path: OUT + 'frames/owner_' + tag + '_final.png', clip: pb });
out.errs = p.__errs;
fs.writeFileSync(OUT + 'data/owner4_' + tag + '.json', JSON.stringify(out, null, 1));
console.log(tag, 'IDLE', JSON.stringify(out.idle[3])); console.log('t1 first 16ms', out.t1_f1); console.log('t1 rel', out.t1_rel[3]); console.log('t2 first 16ms', out.t2_f1); console.log('t2 rel', out.t2_rel[3]);
console.log('final all keys', JSON.stringify(out.after_puppeteer_taps)); console.log('errs', JSON.stringify(p.__errs));
await b.close();
