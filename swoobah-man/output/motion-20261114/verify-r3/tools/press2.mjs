// node press.mjs <desktop|phone> [env0]  -> frames/press_<dev>/..., press_<dev>.json
import { launch, open, rect, shot, dir, pad3 } from './lib.mjs';
import fs from 'node:fs';
const dev = process.argv[2] || 'desktop', env = process.argv[3] !== 'env0';
const phone = dev === 'phone';
const vp = phone ? { w: 390, h: 844, dpr: 2, mobile: true } : { w: 1600, h: 900, dpr: 1 };
const b = await launch(); const p = await open(b, { ...vp, env });
const cdp = await p.createCDPSession();
for (let i = 0; i < 6; i++) await p.evaluate(() => window.__frame());
const D = dir('press2_' + dev + (process.env.TAG || ''));
const scale = (sel) => p.evaluate((s) => { const el = document.querySelector(s); if (!el) return -1; const m = getComputedStyle(el).transform; if (m === 'none') return 1; return +m.slice(7).split(',')[0]; }, sel);
async function down(x, y) {
  if (phone) await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
  else { await p.mouse.move(x, y); await p.mouse.down(); }
}
async function up(x, y) {
  if (phone) await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  else await p.mouse.up();
}
const res = { dev, env, controls: {} };
const controls = (process.env.CTRL || '').split(',');
if (controls.some((c) => c.includes('helpclose'))) { await p.evaluate(() => document.getElementById('helpbtn').click()); for (let i = 0; i < 40; i++) await p.evaluate(() => window.__frame()); }
for (const sel of controls) {
  const name = sel.replace(/[^a-z]+/gi, '_');
  const clip = await rect(p, sel, 8);
  const bb = await (await p.$(sel)).boundingBox();
  const cx = bb.x + bb.width / 2, cy = bb.y + bb.height / 2;
  const r = res.controls[sel] = { box: [bb.width, bb.height], scales: [], amt: [] };
  if (!phone) { await p.mouse.move(cx, cy); await p.evaluate(() => window.__adv(1)); }
  await shot(p, D + name + '_f-1_before.png', clip);
  // hover frames (desktop): the hover state is what 'before' shows; record a no-hover reference too
  await down(cx, cy);
  for (let f = 1; f <= 6; f++) {
    await p.evaluate(() => window.__adv(1));
    r.scales.push(['down', f, await scale(sel)]);
    await shot(p, D + name + '_f' + pad3(f) + '_down.png', clip);
  }
  // release; on #bet-up press again 4 frames into the release (interrupt test)
  const leaveOff = sel === '#helpbtn';   // releasing on ? would open the sheet over the HUD
  if (leaveOff && !phone) await p.mouse.move(5, 5);
  if (leaveOff && phone) await cdp.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
  else await up(cx, cy);
  for (let f = 1; f <= 24; f++) {
    if (sel === '#bet-up' && f === 5) { await down(cx, cy); r.scales.push(['re-down', f, null]); }
    if (sel === '#bet-up' && f === 11) { await up(cx, cy); r.scales.push(['re-up', f, null]); }
    await p.evaluate(() => window.__frame());
    r.scales.push(['rel', f, await scale(sel)]);
    r.amt.push(await p.evaluate(() => [document.getElementById('bet-amt').textContent, !!document.querySelector('.bet .ov')]));
    await shot(p, D + name + '_r' + pad3(f) + '_rel.png', clip);
  }
}
// reset the bet back so a following run starts at the same state
res.errs = p.__errs;
fs.writeFileSync(new URL('press2_' + dev + (process.env.TAG || '') + '.json', import.meta.url), JSON.stringify(res, null, 1));
console.log(dev, 'env', env, 'errs', JSON.stringify(p.__errs));
for (const [s, r] of Object.entries(res.controls)) console.log(s, r.box.map(Math.round).join('x'), r.scales.map((x) => x[0][0] + (x[2] == null ? '*' : x[2].toFixed(3))).join(' '));
await b.close();
