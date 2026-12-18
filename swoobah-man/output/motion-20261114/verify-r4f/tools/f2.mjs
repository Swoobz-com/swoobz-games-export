/* F2: SOUND switch gap, hit target, taps, desktop unchanged. node f2.mjs  -> ../data/f2.json
 * Variant NEW = http://127.0.0.1:5494/boardxl.html, OLD = same tree with the three before-files (/old/ prefix). Real clock, real input. */
import { launch, open, realClick, save, sleep, VPS } from './lib4f.mjs';
const R = {};
const MEAS = () => {
  const sb = document.getElementById('sfxbtn'), A = sb.getBoundingClientRect();
  const gap = (a, b) => { const dx = Math.max(b.left - a.right, a.left - b.right, 0), dy = Math.max(b.top - a.bottom, a.top - b.bottom, 0); const ox = Math.min(a.right, b.right) - Math.max(a.left, b.left), oy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top); return ox > 0.01 && oy > 0.01 ? -Math.min(ox, oy) : Math.hypot(dx, dy); };
  const vis = (e) => { const q = getComputedStyle(e); if (q.display === 'none' || q.visibility === 'hidden' || +q.opacity === 0) return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
  const nm = (e) => e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + (e.className && typeof e.className === 'string' ? '.' + e.className.trim().split(/\s+/).join('.') : '');
  const leaf = [], any = [];
  document.querySelectorAll('body *').forEach((e) => {
    if (e === sb || sb.contains(e) || e.contains(sb) || ['SCRIPT', 'STYLE'].includes(e.tagName) || !vis(e)) return;
    const r = e.getBoundingClientRect();
    if (e.tagName !== 'CANVAS' && !(r.width >= innerWidth * 0.95 && r.height >= innerHeight * 0.95)) any.push([nm(e), Math.round(gap(A, r) * 100) / 100]);
    if (e.tagName === 'CANVAS') return;
    const ownText = [...e.childNodes].filter((n) => n.nodeType === 3 && n.textContent.trim());
    if (e.children.length && !ownText.length && e.tagName !== 'BUTTON') return;
    const rs = [];
    if (e.children.length && e.tagName !== 'BUTTON') ownText.forEach((n) => { const g = document.createRange(); g.selectNodeContents(n); [...g.getClientRects()].forEach((q) => q.width > 0 && rs.push(q)); }); else rs.push(r);
    rs.forEach((q) => leaf.push([nm(e), Math.round(gap(A, q) * 100) / 100, (e.textContent || '').trim().slice(0, 14)]));
  });
  leaf.sort((x, y) => x[1] - y[1]); any.sort((x, y) => x[1] - y[1]);
  const rects = {}; document.querySelectorAll('body *').forEach((e, i) => { if (['SCRIPT', 'STYLE'].includes(e.tagName)) return; const q = e.getBoundingClientRect(); rects[i + ':' + e.tagName + (e.id ? '#' + e.id : '')] = [q.x, q.y, q.width, q.height].map((v) => Math.round(v * 100) / 100).join(','); });
  return { sw: [A.x, A.y, A.width, A.height].map((v) => Math.round(v * 100) / 100), pos: getComputedStyle(sb).position, portrait: document.body.classList.contains('is-portrait'), vw: innerWidth, vh: innerHeight, minLeaf: leaf[0], leaf3: leaf.slice(0, 3), minAny: any[0], any3: any.slice(0, 3), nLeaf: leaf.length, nAny: any.length, rects };
};
const PTS = () => {
  const sb = document.getElementById('sfxbtn'), r = sb.getBoundingClientRect(), i = 1;
  const xs = [r.left + i, (r.left + r.right) / 2, r.right - i], ys = [r.top + i, (r.top + r.bottom) / 2, r.bottom - i];
  const pts = []; for (const y of ys) for (const x of xs) if (!(x === xs[1] && y === ys[1])) pts.push([x, y]);
  return pts.map(([x, y]) => { const t = document.elementFromPoint(x, y); return { x: Math.round(x * 100) / 100, y: Math.round(y * 100) / 100, hit: t === sb || sb.contains(t), top: t ? t.tagName + '#' + t.id + '.' + String(t.className).slice(0, 14) : null }; });
};
const ready = (p) => p.waitForFunction('window.SwoobahXLSfx&&!document.getElementById("sfxbtn").hidden', { timeout: 60000 });
const VPL = ['p390', 'p360', 'p320', 'p375', 'd1024', 'd1280', 'd1920'];
for (const variant of ['new', 'old']) for (const env of [false, true]) for (const vp of VPL) {
  const key = `${variant}_${env ? 'env' : 'def'}_${vp}`;
  const b = await launch(); const p = await open(b, { env, vp, pre: variant === 'old' ? '/old' : '' }); await ready(p); await sleep(500);
  const idle = await p.evaluate(MEAS), pts = await p.evaluate(PTS);
  let taps = null;
  if (vp.startsWith('p') || vp === 'd1280') {   /* real taps on the 8 border points: each must toggle the switch */
    taps = [];
    for (const q of pts) {
      const before = await p.evaluate(() => SwoobahXLSfx.on());
      if (vp.startsWith('p')) await p.touchscreen.tap(q.x, q.y); else await p.mouse.click(q.x, q.y);
      await sleep(120);
      const after = await p.evaluate(() => SwoobahXLSfx.on());
      taps.push({ x: q.x, y: q.y, hitByEFP: q.hit, toggled: before !== after });
    }
  }
  /* round: sound state may be off now; restore to on before the round (does not matter for layout). Start by a real click on PLAY */
  await realClick(p, '#go'); await sleep(1800);
  const round = await p.evaluate(MEAS), ptsR = await p.evaluate(PTS);
  const sh = (m) => ({ sw: m.sw, minLeaf: m.minLeaf, leaf3: m.leaf3, minAny: m.minAny, any3: m.any3, portrait: m.portrait, nLeaf: m.nLeaf, nAny: m.nAny });
  R[key] = { idle: sh(idle), round: sh(round), ptsIdle: pts, ptsRound: ptsR, taps, rectsIdle: idle.rects };
  console.log(key, 'sw', JSON.stringify(idle.sw), 'minLeaf idle/round', JSON.stringify(idle.minLeaf), JSON.stringify(round.minLeaf), 'minAny', JSON.stringify(idle.minAny), JSON.stringify(round.minAny), 'efp', pts.filter((q) => q.hit).length + '/' + pts.length, 'round efp', ptsR.filter((q) => q.hit).length + '/' + ptsR.length, taps ? 'taps toggled ' + taps.filter((t) => t.toggled).length + '/' + taps.length : '');
  await b.close();
}
/* compare idle rects new vs old per cell (all body elements incl. the switch) */
const cmp = {};
for (const env of ['def', 'env']) for (const vp of VPL) {
  const a = R[`new_${env}_${vp}`].rectsIdle, o = R[`old_${env}_${vp}`].rectsIdle;
  const keys = new Set([...Object.keys(a), ...Object.keys(o)]);
  const moved = [...keys].filter((k) => a[k] !== o[k]);
  cmp[`${env}_${vp}`] = { n: keys.size, moved: moved.length, movedKeys: moved.slice(0, 5).map((k) => [k, o[k], a[k]]) };
}
R.cmp = cmp;
for (const k of Object.keys(R)) if (R[k] && R[k].rectsIdle) delete R[k].rectsIdle;
save('f2.json', R);
console.log('CMP', JSON.stringify(cmp));
