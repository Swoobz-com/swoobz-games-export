/* G1: SOUND switch gap to every other visible leaf box (d3 BOXES method, verify-r4d/tools/d3.mjs:14), hit target, and the rects of
 * every other element (to prove nothing else moved). Real clock, real input. TAG=new|old node g1.mjs -> ../data/<TAG>/g1.json + shots */
import { launch, open, realClick, save, sleep, VPS, DATA } from './lib4d.mjs';
const BOXES = () => {
  const sb = document.getElementById('sfxbtn'), A = sb.getBoundingClientRect();
  const gap = (a, b) => { const dx = Math.max(b.left - a.right, a.left - b.right, 0), dy = Math.max(b.top - a.bottom, a.top - b.bottom, 0); const ov = Math.min(a.right, b.right) - Math.max(a.left, b.left) > 0.01 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 0.01; return ov ? -Math.min(Math.min(a.right, b.right) - Math.max(a.left, b.left), Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)) : Math.hypot(dx, dy); };
  const vis = (e) => { const q = getComputedStyle(e); if (q.display === 'none' || q.visibility === 'hidden' || +q.opacity === 0) return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
  const nm = (e) => e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + (e.className && typeof e.className === 'string' ? '.' + e.className.trim().split(/\s+/).join('.') : '');
  const out = [];
  document.querySelectorAll('body *').forEach((e) => {
    if (e === sb || sb.contains(e) || ['SCRIPT', 'STYLE', 'CANVAS'].includes(e.tagName) || !vis(e)) return;
    const ownText = [...e.childNodes].filter((n) => n.nodeType === 3 && n.textContent.trim());
    if (e.contains(sb) || (e.children.length && !ownText.length)) return;
    const rs = [];
    if (e.children.length) ownText.forEach((n) => { const g = document.createRange(); g.selectNodeContents(n); [...g.getClientRects()].forEach((r) => r.width > 0 && rs.push(r)); }); else rs.push(e.getBoundingClientRect());
    rs.forEach((r) => out.push([nm(e), Math.round(gap(A, r) * 100) / 100, (e.textContent || '').trim().slice(0, 18)]));
  });
  out.sort((x, y) => x[1] - y[1]);
  const pts = [[.5, .5], [.1, .15], [.9, .15], [.1, .85], [.9, .85]].map(([a, c]) => { const t = document.elementFromPoint(A.x + A.width * a, A.y + A.height * c); return t === sb || sb.contains(t) ? 'self' : (t ? t.tagName + '#' + t.id + '.' + t.className : 'null'); });
  return { sw: [A.x, A.y, A.width, A.height].map((v) => Math.round(v * 100) / 100), portrait: document.body.classList.contains('is-portrait'), min: out.length ? out[0][1] : null, nearest: out.slice(0, 3), overlaps: out.filter((o) => o[1] < 0).length, n: out.length, hit: pts };
};
const RECTS = () => { const o = {}; document.querySelectorAll('body *').forEach((e, i) => { if (e.id === 'sfxbtn' || ['SCRIPT', 'STYLE'].includes(e.tagName)) return; const r = e.getBoundingClientRect(); o[i + ':' + e.tagName + (e.id ? '#' + e.id : '')] = [r.x, r.y, r.width, r.height].map((v) => Math.round(v * 100) / 100).join(','); }); return o; };
const R = {};
for (const env of [false, true]) for (const vp of Object.keys(VPS)) {
  const b = await launch(); const p = await open(b, { env, vp });
  await p.waitForFunction('window.SwoobahXLSfx&&!document.getElementById("sfxbtn").hidden', { timeout: 60000 }); await sleep(500);
  const idle = await p.evaluate(BOXES), rects = await p.evaluate(RECTS);
  if (vp === 'p360') await p.screenshot({ path: DATA + `g1_${env ? 'env' : 'def'}_p360_pad.png`, clip: { x: 0, y: 470, width: 360, height: 170 } });
  await realClick(p, '#go'); await sleep(1800); const inRound = await p.evaluate(BOXES);
  R[(env ? 'env' : 'def') + '_' + vp] = { idle, inRound, rects };
  console.log((env ? 'env' : 'def') + '_' + vp, 'sw', idle.sw.join(','), 'minIdle', idle.min, 'minRound', inRound.min, 'overlaps', idle.overlaps, inRound.overlaps, 'hit', idle.hit.filter((h) => h === 'self').length + '/5', 'nearest', JSON.stringify(idle.nearest[0]));
  await b.close();
}
save('g1.json', R);
