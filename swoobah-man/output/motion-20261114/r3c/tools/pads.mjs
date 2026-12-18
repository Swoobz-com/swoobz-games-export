// r3c pad/control probe: node pads.mjs <phone|desktop> <port> <tag>
// per visible button: idle crop png, first-frame press crop, box before/after 10 taps.
import { launch, open } from '../../verify-r3/tools/lib3.mjs';
import fs from 'node:fs';
const [dev, port, tag] = [process.argv[2], +process.argv[3], process.argv[4]];
const phone = dev === 'phone';
const vp = phone ? { w: 390, h: 844, dpr: 2, mobile: true } : { w: 1600, h: 900, dpr: 1, mobile: false };
const OUTD = new URL('../frames/' + tag + '_' + dev + '/', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
fs.mkdirSync(OUTD, { recursive: true });
const b = await launch(); const p = await open(b, { ...vp, env: true, port });
const cdp = await p.createCDPSession();
for (let i = 0; i < 6; i++) await p.evaluate(() => window.__frame2());
const sels = await p.evaluate(() => [...document.querySelectorAll('button')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; })
  .map((e) => e.id ? '#' + e.id : (e.dataset.dir ? '#pad .k[data-dir=' + e.dataset.dir + ']' : null)).filter(Boolean));
const box = (s) => p.evaluate((s) => { const e = document.querySelector(s), r = e.getBoundingClientRect(); return [Math.round(r.x * 10) / 10, Math.round(r.y * 10) / 10, Math.round(r.width * 10) / 10, Math.round(r.height * 10) / 10, e.className]; }, s);
const scale = (s) => p.evaluate((s) => { const m = getComputedStyle(document.querySelector(s)).transform; return m === 'none' ? 1 : +m.slice(7).split(',')[0]; }, s);
async function down(x, y) { if (phone) await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }); else { await p.mouse.move(x, y); await p.mouse.down(); } }
async function up() { if (phone) await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); else await p.mouse.up(); }
async function cancel() { if (phone) await cdp.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] }); else { await p.mouse.move(2, 2); await p.mouse.up(); } }
const shot = async (clip) => p.screenshot({ clip, encoding: 'binary' });
const res = { dev, port, tag, controls: {} };
// pass 1: idle crops of every control, nothing touched yet
for (const s of sels) {
  const bb = await (await p.$(s)).boundingBox();
  const clip = { x: Math.max(0, Math.floor(bb.x - 4)), y: Math.max(0, Math.floor(bb.y - 4)), width: Math.ceil(bb.width + 8), height: Math.ceil(bb.height + 8) };
  fs.writeFileSync(OUTD + s.replace(/[^a-z0-9]+/gi, '_') + '_idle.png', await shot(clip));
  res.controls[s] = { box0: await box(s), clip, scale0: await scale(s) };
}
fs.writeFileSync(OUTD + 'page_idle.png', await p.screenshot({ encoding: 'binary' }));
// pass 2: first-frame press, then 9 more taps (help/go: cancel instead of a click, so no sheet / no round)
for (const s of sels) {
  const r = res.controls[s];
  const bb = await (await p.$(s)).boundingBox(); const cx = bb.x + bb.width / 2, cy = bb.y + bb.height / 2;
  if (!phone) { await p.mouse.move(cx, cy); await p.evaluate(() => window.__adv(1)); }
  const n = s.replace(/[^a-z0-9]+/gi, '_');
  fs.writeFileSync(OUTD + n + '_pre.png', await shot(r.clip));
  await down(cx, cy); await p.evaluate(() => window.__adv(1));
  fs.writeFileSync(OUTD + n + '_f1.png', await shot(r.clip));
  r.scaleF1 = await scale(s); r.clsDown = (await box(s))[4];
  const lift = (s === '#helpbtn' || s === '#go') ? cancel : up;
  await lift();
  for (let f = 0; f < 30; f++) await p.evaluate(() => window.__frame2());
  for (let t = 1; t < 10; t++) {
    await down(cx, cy); for (let f = 0; f < 4; f++) await p.evaluate(() => window.__adv(1));
    await lift();
    for (let f = 0; f < 30; f++) await p.evaluate(() => window.__frame2());
  }
  r.box10 = await box(s); r.scale10 = await scale(s);
  r.moved = JSON.stringify(r.box0.slice(0, 4)) !== JSON.stringify(r.box10.slice(0, 4));
  fs.writeFileSync(OUTD + n + '_after10.png', await shot(r.clip));
}
res.errs = p.__errs;
fs.writeFileSync(OUTD + 'res.json', JSON.stringify(res, null, 1));
for (const [s, r] of Object.entries(res.controls)) console.log(s.padEnd(26), JSON.stringify(r.box0.slice(0, 4)), '->', JSON.stringify(r.box10.slice(0, 4)), 'moved', r.moved, 'cls0', JSON.stringify(r.box0[4]), 'sc0', r.scale0.toFixed(3), 'f1', r.scaleF1.toFixed(3), JSON.stringify(r.clsDown), 'sc10', r.scale10.toFixed(3));
console.log('errs', JSON.stringify(p.__errs));
await b.close();
