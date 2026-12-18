/* F1 / F2 / F3 on my own paint recorder (B.draw = paint boundary; every 'lighter' drawImage on #screen recorded with alpha + dest rect).
 * Arms v6 (positive control) and v7; viewports desktop, phone. Output v-lantern-<vp>.json */
const L = require('./vlib.cjs');
const REC = () => {
  window.__paints = []; window.__E0 = null; window.__firstEnv = null;
  const di = CanvasRenderingContext2D.prototype.drawImage;
  CanvasRenderingContext2D.prototype.drawImage = function (src) {
    const P = window.__paints[window.__paints.length - 1];
    if (P && this.canvas && this.canvas.id === 'screen' && this.globalCompositeOperation === 'lighter') {
      const a = arguments, m = this.getTransform(); let x, y, w, h;
      if (a.length === 3) { x = a[1]; y = a[2]; w = src.width; h = src.height; } else if (a.length === 5) { x = a[1]; y = a[2]; w = a[3]; h = a[4]; } else { x = a[5]; y = a[6]; w = a[7]; h = a[8]; }
      P.d.push({ k: src.constructor.name, al: this.globalAlpha, x: m.a * x + m.e, y: m.d * y + m.f, w: m.a * w, h: m.d * h });
    }
    return di.apply(this, arguments);
  };
  let wrapped = false;
  const iv = setInterval(() => {
    const B = window.SwoobahBoardXL;
    if (B && !wrapped) { wrapped = true; const d = B.draw; B.draw = function (ctx, cw, ch, o) { window.__paints.push({ env: !!(o && o.lanterns === false), d: [], at: performance.now() }); if (window.__paints.length > 40) window.__paints.shift(); return d.apply(this, arguments); }; }
    const E = window.SwoobahEnvWorld;
    if (E && !E.__w) { E.__w = true; const f = E.drawFront; E.drawFront = function () { const r = f.apply(this, arguments);
      if (!window.__firstEnv) { window.__firstEnv = { now: E.now(), paint: window.__paints[window.__paints.length - 1], stale: E.staleFrame ? E.staleFrame() : null }; queueMicrotask(() => { window.__E0 = document.getElementById('screen').toDataURL('image/png'); }); }
      return r; }; }
    if (wrapped && E && E.__w) clearInterval(iv);
  }, 2);
};
const lanterns = (p) => p.d.filter(q => q.w < 400).map(q => ({ k: q.k, al: +q.al.toFixed(5), cx: Math.round(q.x + q.w / 2), cy: Math.round(q.y + q.h / 2), w: Math.round(q.w) }));
function match(a, b) {
  let worst = 0, n = 0; const un = [];
  for (const q of b) { const m = a.find(r => Math.abs(r.cx - q.cx) <= 1 && Math.abs(r.cy - q.cy) <= 1 && Math.abs(r.w - q.w) <= 1); if (!m) { un.push(q); continue; } n++; worst = Math.max(worst, Math.abs(m.al - q.al) * 255); }
  return { matched: n, unmatched: un.length, worstLevels: +worst.toFixed(3) };
}
module.exports = { REC, lanterns, match };
