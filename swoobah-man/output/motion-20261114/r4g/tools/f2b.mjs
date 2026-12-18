/* F2b: why does the bottom-right corner point (inset 1 px) miss the switch? border-radius probe + hit grid. node f2b.mjs */
import { launch, open, save, sleep } from './lib4f.mjs';
const R = {};
for (const [vp, pre] of [['p360', ''], ['p360', '/old'], ['d1280', '']]) {
  const b = await launch(); const p = await open(b, { env: false, vp, pre }); await p.waitForFunction('!document.getElementById("sfxbtn").hidden'); await sleep(400);
  R[vp + pre] = await p.evaluate(() => {
    const sb = document.getElementById('sfxbtn'), r = sb.getBoundingClientRect(), q = getComputedStyle(sb);
    const probe = (x, y) => { const t = document.elementFromPoint(x, y); return t === sb ? 'S' : (t ? (t.id || t.className || t.tagName).toString().slice(0, 6) : 'null'); };
    const rows = [];
    for (const dy of [0.5, 1, 2, 3, 5, 8, 12]) { const row = []; for (const dx of [0.5, 1, 2, 3, 5, 8, 12]) row.push(probe(r.right - dx, r.bottom - dy)); rows.push(row.join(' ')); }
    const rowsTL = [];
    for (const dy of [0.5, 1, 2, 3, 5, 8, 12]) { const row = []; for (const dx of [0.5, 1, 2, 3, 5, 8, 12]) row.push(probe(r.left + dx, r.top + dy)); rowsTL.push(row.join(' ')); }
    const pad = document.getElementById('pad'), hud = document.querySelector('.hud');
    return { rect: [r.left, r.top, r.right, r.bottom], radius: q.borderRadius, border: q.borderWidth + ' ' + q.borderStyle, bg: q.backgroundColor, z: q.zIndex, brGrid_rowsDyDx: rows, tlGrid: rowsTL, padPE: pad ? getComputedStyle(pad).pointerEvents : null, padRect: pad ? [pad.getBoundingClientRect().left, pad.getBoundingClientRect().top, pad.getBoundingClientRect().right, pad.getBoundingClientRect().bottom] : null, hudPE: hud ? getComputedStyle(hud).pointerEvents : null };
  });
  await b.close();
}
save('f2b.json', R);
for (const [k, v] of Object.entries(R)) console.log(k, JSON.stringify(v));
