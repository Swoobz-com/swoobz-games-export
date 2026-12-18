// press4: lockstep press/idle/position probe, every visible button. usage: node press4.mjs DEV PORT PG TAG
import { launch, open, rect, OUT } from './lib3.mjs';
import fs from 'node:fs';
const [dev, port, pg, tag] = process.argv.slice(2);
const phone = dev === 'phone';
const vp = phone ? { w: 390, h: 844, dpr: 2, mobile: true } : { w: 1600, h: 900, dpr: 1, mobile: false };
const b = await launch(); const p = await open(b, { ...vp, env: pg === 'env', port });
const cdp = await p.createCDPSession();
const D = OUT + 'frames/press_' + tag + '/'; fs.mkdirSync(D, { recursive: true });
const fr = (n = 1) => p.evaluate((n) => { let s; for (let i = 0; i < n; i++) s = window.__frame2(); return s; }, n);
await fr(8);
const all = await p.evaluate(() => [...document.querySelectorAll('button')].map((e) => { const r = e.getBoundingClientRect(), cs = getComputedStyle(e); return { id: e.id, cls: e.className, dir: e.dataset.dir || '', vis: cs.display !== 'none' && cs.visibility !== 'hidden' && r.width > 0, dis: e.disabled, box: [r.x, r.y, r.width, r.height].map((v) => +v.toFixed(2)) }; }));
const info = (sel) => p.evaluate((s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); const m = getComputedStyle(e).transform; return { box: [r.x, r.y, r.width, r.height].map((v) => +v.toFixed(2)), cls: e.className, tr: m, dis: e.disabled, txt: e.textContent.slice(0, 12) }; }, sel);
const down = async (x, y) => { if (phone) await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }); else { await p.mouse.move(x, y); await p.mouse.down(); } };
const up = async () => { if (phone) await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); else await p.mouse.up(); };
const sh = (clip, f) => p.screenshot({ path: D + f, clip });
const SEL = { 'bet-down': '#bet-down', 'bet-up': '#bet-up', help: '#helpbtn', 'pad-up': '#pad .k[data-dir=up]', 'pad-left': '#pad .k[data-dir=left]', 'pad-right': '#pad .k[data-dir=right]', 'pad-down': '#pad .k[data-dir=down]', go: '#go' };
const order = ['bet-down', 'bet-up', 'help', 'helpclose', 'pad-up', 'pad-left', 'pad-right', 'pad-down', 'go'];
const res = { dev, port, pg, all, controls: {}, errs: null };
const closeSheet = async () => { await p.evaluate(() => { const c = document.getElementById('helpclose'); if (c && c.offsetParent) c.click(); }); await fr(30); };
for (const name of order) {
  const sel = name === 'helpclose' ? '#helpclose' : SEL[name];
  if (name === 'helpclose') { await p.evaluate(() => document.getElementById('helpbtn').click()); await fr(40); }
  const i0 = await info(sel);
  const shown = name === 'helpclose' ? await p.evaluate(() => !!document.getElementById('helpclose').offsetParent) : true;
  if (!i0 || i0.box[2] === 0 || !shown) { res.controls[name] = { visible: false }; continue; }
  const clip = await rect(p, sel, 8); const cx = i0.box[0] + i0.box[2] / 2, cy = i0.box[1] + i0.box[3] / 2;
  if (!phone) { await p.mouse.move(5, 5); await fr(20); }
  await sh(clip, name + '_idle.png');
  const r = res.controls[name] = { i0 };
  await down(cx, cy);
  r.syncCls = (await info(sel)).cls;
  await fr(1); r.f1 = await info(sel); await sh(clip, name + '_f1.png');
  await fr(2); r.f3 = await info(sel);
  await up(); await fr(14);
  for (let t = 2; t <= 10; t++) {
    if (name === 'helpclose') { await p.evaluate(() => document.getElementById('helpbtn').click()); await fr(40); }
    if (name === 'help') await closeSheet();
    await down(cx, cy); await fr(3); await up(); await fr(14);
    if (name === 'bet-down') await p.evaluate(() => document.getElementById('bet-up').click());
    if (name === 'bet-up') await p.evaluate(() => document.getElementById('bet-down').click());
    await fr(4);
  }
  if (name === 'bet-down') await p.evaluate(() => document.getElementById('bet-up').click());
  if (name === 'bet-up') await p.evaluate(() => document.getElementById('bet-down').click());
  if (name === 'help' || name === 'helpclose') await closeSheet();
  if (!phone) await p.mouse.move(5, 5);
  await fr(40);
  r.iN = await info(sel);
  if (name === 'helpclose') { await p.evaluate(() => document.getElementById('helpbtn').click()); await fr(40); }
  await sh(clip, name + '_after10.png');
  if (name === 'helpclose') await closeSheet();
  r.moved = JSON.stringify(r.i0.box) !== JSON.stringify(r.iN.box);
  r.clsChanged = r.i0.cls !== r.iN.cls;
}
res.errs = p.__errs;
fs.writeFileSync(OUT + 'data/press4_' + tag + '.json', JSON.stringify(res, null, 1));
for (const [n, r] of Object.entries(res.controls)) console.log(tag, n, r.visible === false ? 'NOT VISIBLE' : 'box ' + JSON.stringify(r.i0.box) + ' -> ' + JSON.stringify(r.iN.box) + ' moved=' + r.moved + ' cls0="' + r.i0.cls + '" clsN="' + r.iN.cls + '" syncCls="' + r.syncCls + '" f1tr=' + r.f1.tr + ' dis0=' + r.i0.dis);
console.log('errs', JSON.stringify(p.__errs));
await b.close();
