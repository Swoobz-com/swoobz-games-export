/* F2d: does the narrower switch clip its text? scrollWidth vs clientWidth, on and off state, 360x640 new; screenshot of the pad corner. */
import { launch, open, save, sleep } from './lib4f.mjs';
const R = {};
for (const [vp, pre] of [['p360', ''], ['p320', ''], ['p360', '/old']]) {
  const b = await launch(); const p = await open(b, { env: false, vp, pre }); await p.waitForFunction('!document.getElementById("sfxbtn").hidden'); await sleep(400);
  const m = () => p.evaluate(() => { const e = document.getElementById('sfxbtn'), q = getComputedStyle(e), r = document.createRange(); r.selectNodeContents(e); const t = r.getBoundingClientRect(), bb = e.getBoundingClientRect();
    return { client: e.clientWidth, scroll: e.scrollWidth, textW: +t.width.toFixed(2), btnW: +bb.width.toFixed(2), padL: q.paddingLeft, padR: q.paddingRight, font: q.fontSize + ' ' + q.fontFamily.slice(0, 20), textInside: t.left >= bb.left && t.right <= bb.right, aria: e.getAttribute('aria-pressed') }; });
  const on = await m();
  const clip = await p.evaluate(() => { const r = document.getElementById('sfxbtn').getBoundingClientRect(); return { x: Math.max(0, r.left - 10), y: Math.max(0, r.top - 70), width: 200, height: r.height + 80 }; });
  await p.screenshot({ path: `../data/f2d_${vp}${pre ? '_old' : ''}_on.png`, clip });
  await p.click('#sfxbtn'); await sleep(200); const off = await m();
  await p.screenshot({ path: `../data/f2d_${vp}${pre ? '_old' : ''}_off.png`, clip });
  R[vp + pre] = { on, off }; console.log(vp + pre, JSON.stringify({ on, off }));
  await b.close();
}
save('f2d.json', R);
