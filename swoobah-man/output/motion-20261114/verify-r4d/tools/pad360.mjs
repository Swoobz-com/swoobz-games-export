/* rects of the SOUND switch vs the pad keys at 390x844 and 360x640, both pages, plus hit-test at the overlap */
import { launch, open, save } from './lib4d.mjs';
const R = {};
for (const env of [false, true]) for (const vp of ['p390', 'p360']) {
  const b = await launch(); const p = await open(b, { env, vp });
  await p.waitForFunction('window.SwoobahXLSfx&&!document.getElementById("sfxbtn").hidden', { timeout: 60000 });
  R[(env ? 'env' : 'def') + '_' + vp] = await p.evaluate(() => {
    const r = (e) => { const q = e.getBoundingClientRect(); return [q.left, q.top, q.right, q.bottom].map((v) => Math.round(v * 100) / 100); };
    const sb = document.getElementById('sfxbtn'), A = r(sb);
    const keys = [...document.querySelectorAll('#pad button, #pad *')].filter((e) => e.getBoundingClientRect().width > 0).map((e) => [e.tagName + '#' + e.id + '.' + e.className, r(e), getComputedStyle(e).pointerEvents]);
    const ov = keys.filter(([, b]) => Math.min(A[2], b[2]) - Math.max(A[0], b[0]) > 0 && Math.min(A[3], b[3]) - Math.max(A[1], b[1]) > 0).map(([n, b]) => [n, b, 'dx', Math.round((Math.min(A[2], b[2]) - Math.max(A[0], b[0])) * 100) / 100, 'dy', Math.round((Math.min(A[3], b[3]) - Math.max(A[1], b[1])) * 100) / 100]);
    const probe = (x, y) => { const t = document.elementFromPoint(x, y); return t ? t.tagName + '#' + t.id + '.' + t.className : null; };
    const lf = document.querySelector('button.k.lf'); const L = r(lf);
    const mid = [Math.max(A[0], L[0]) + 0.3, Math.max(A[1], L[1]) + 0.3];
    return { vw: innerWidth, vh: innerHeight, sw: A, lf: L, padRect: r(document.getElementById('pad')), overlaps: ov, hitAtCorner: probe(mid[0], mid[1]), hitSwCentre: probe((A[0] + A[2]) / 2, (A[1] + A[3]) / 2), hitLfCentre: probe((L[0] + L[2]) / 2, (L[1] + L[3]) / 2), allKeys: keys.map(([n, b]) => [n.slice(0, 30), b]) };
  });
  await b.close();
}
save('d3_pad360.json', R);
for (const [k, v] of Object.entries(R)) console.log(k, JSON.stringify({ vw: v.vw, vh: v.vh, sw: v.sw, lf: v.lf, overlaps: v.overlaps, hitAtCorner: v.hitAtCorner, hitSwCentre: v.hitSwCentre, hitLfCentre: v.hitLfCentre }));
