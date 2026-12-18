/* F5: only trusted gestures create an AudioContext. Real clock, no virtual time. node f5.mjs -> ../data/f5.json
 * scripted: keydown (window, body, document), pointerup, mousedown, touchend, with bubbles; each dispatched from page script (isTrusted false).
 * then REAL input of each kind on a fresh page: key press, mouse click, touch tap (phone). Variants: new, old, m3 (CA + isTrusted check removed). */
import fs from 'node:fs';
import { launch, open, save, sleep } from './lib4f.mjs';
const SRC = fs.readFileSync('C:/Users/Erstr/swoobz-work/scratch-r4a/swoobah-man/js/xlsfx.js', 'utf8');
const T = '!e.isTrusted || ';
if (!SRC.includes(T)) throw new Error('isTrusted text not found');
const VAR = { new: {}, old: { pre: '/old' }, m3: { mut: SRC.replace(T, '') } };
const made = (p) => p.evaluate(() => ({ made: __ac.n, state: __ac.ctxs[0] ? __ac.ctxs[0].state : null, osc: __ac.osc + __ac.buf }));
const SCRIPTED = () => {
  const out = [];
  const fire = (tgt, ev, name) => { tgt.dispatchEvent(ev); out.push([name, ev.isTrusted]); };
  fire(window, new KeyboardEvent('keydown', { key: 'x', bubbles: true }), 'keydown@window');
  fire(document.body, new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }), 'keydown@body');
  fire(document.body, new PointerEvent('pointerup', { bubbles: true }), 'pointerup@body');
  fire(document.body, new MouseEvent('mousedown', { bubbles: true }), 'mousedown@body');
  let te; try { te = new TouchEvent('touchend', { bubbles: true }); } catch (e) { te = new Event('touchend', { bubbles: true }); }
  fire(document.body, te, 'touchend@body');
  fire(document.getElementById('go'), new PointerEvent('pointerup', { bubbles: true }), 'pointerup@go');
  document.getElementById('bet-up').click();   /* programmatic click: not in the listener list; recorded for completeness */
  return out;
};
const R = {};
for (const v of ['new', 'old', 'm3']) for (const env of [false, true]) {
  const k = `${v}_${env ? 'env' : 'def'}`, c = R[k] = {};
  { const b = await launch(); const p = await open(b, { env, vp: 'd1280', ...VAR[v] }); await sleep(300);
    const before = await made(p); const ev = await p.evaluate(SCRIPTED); await sleep(500); const afterScripted = await made(p);
    await p.keyboard.press('x'); await sleep(500); const afterReal = await made(p);
    c.scripted = { before, ev, afterScripted, afterRealKey: afterReal, pe: p.__errs }; await b.close(); }
  if (v !== 'm3') {
    { const b = await launch(); const p = await open(b, { env, vp: 'd1280' , ...VAR[v] }); await sleep(300); const b0 = await made(p); await p.mouse.click(40, 300); await sleep(400); c.realMouse = { before: b0, after: await made(p) }; await b.close(); }
    { const b = await launch(); const p = await open(b, { env, vp: 'p390', ...VAR[v] }); await sleep(300); const b0 = await made(p); await p.touchscreen.tap(195, 300); await sleep(400); c.realTouch = { before: b0, after: await made(p) }; await b.close(); }
  }
  console.log(k, JSON.stringify({ evTrusted: c.scripted.ev.map((x) => x.join('=')).join(' '), before: c.scripted.before.made, afterScripted: c.scripted.afterScripted.made, afterRealKey: [c.scripted.afterRealKey.made, c.scripted.afterRealKey.state], realMouse: c.realMouse && [c.realMouse.before.made, c.realMouse.after.made, c.realMouse.after.state], realTouch: c.realTouch && [c.realTouch.before.made, c.realTouch.after.made, c.realTouch.after.state] }));
}
save('f5.json', R);
