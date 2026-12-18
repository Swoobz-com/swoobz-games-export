// v4cmp.mjs (verotty r4): verdict(wrapObs, plainObs) -> list of divergences. Blobs are named by CONTENT (v4page.js), never by the final picture.
const FAILING = ['404', 'corrupt', 'zero'];
const nm = (s) => String(s).split('@t:').join('@p:').split('@blob:').join('@p:');
const nsrc = (s) => (s && s.startsWith('t:') ? 'p:' + s.slice(2) : s && s.startsWith('blob:') ? 'p:' + s.slice(5) : s);
const png = (srv) => { const m = {}; for (const x of srv) { const mm = /^p:([a-z]+):/.exec(x); if (mm) m[mm[1]] = (m[mm[1]] || 0) + 1; } return m; };
const NCALLS = (a) => (a.startsWith('triple') ? 2 : (a.startsWith('double') || a.startsWith('removeThenSet') || a === 'cancelThenB') ? 1 : 0) + 1;
const BYPASS = ['removeProto', 'removeNS', 'removeNode'];
export function verdict(o, p) {
  const s = o.spec, d = [];
  if (o.error || !p || p.error) return ['ERROR ' + (o.error || (p && p.error) || 'no plain baseline')];
  const cw = o.calls.map(nm), cp = p.calls.map(nm);
  if (JSON.stringify(cw) !== JSON.stringify(cp)) d.push('calls wrap=' + JSON.stringify(cw) + ' plain=' + JSON.stringify(cp));
  if (o.calls.some((c) => c.indexOf('!') >= 0)) d.push('handler without Event/this');
  if (JSON.stringify(o.probes) !== JSON.stringify(p.probes)) d.push('probes ' + JSON.stringify(o.probes) + ' vs ' + JSON.stringify(p.probes));
  if (JSON.stringify(o.rb) !== JSON.stringify(p.rb)) d.push('readback ' + JSON.stringify(o.rb) + ' vs ' + JSON.stringify(p.rb));
  if (nsrc(o.fin.src) !== nsrc(p.fin.src) || o.fin.nw !== p.fin.nw || o.fin.nh !== p.fin.nh || o.fin.complete !== p.fin.complete) d.push('fin wrap=' + JSON.stringify(o.fin) + ' plain=' + JSON.stringify(p.fin));
  if (o.px && p.px && o.px.mean && p.px.mean) {
    if (String(o.fin.src).startsWith('p:') && o.px.hash !== p.px.hash) d.push('PNG pixels differ');
    if (o.px.mean.some((a, i) => Math.abs(a - p.px.mean[i]) > Math.max(3, (i === 3 ? 0.06 : 0.5) * p.px.mean[i]))) d.push('picture differs: mean ' + o.px.mean.map((x) => x.toFixed(1)) + ' vs ' + p.px.mean.map((x) => x.toFixed(1)));
  } else if (!!o.px !== !!p.px) d.push('drawable wrap=' + !!o.px + ' plain=' + !!p.px);
  const left = [o.own.onload && 'onload', o.own.onerror && 'onerror', o.own.removeAttribute && 'removeAttribute'].filter(Boolean);
  if (left.length) d.push((BYPASS.includes(s.action) ? 'BYPASS ' : '') + 'own property left ' + left.join(','));
  if (!o.altGone) d.push('removeAttribute(alt) broken'); if (!o.rmIsProto) d.push('removeAttribute not the prototype one');
  if (o.errs.length) d.push('pageerror ' + o.errs[0]);
  if (o.urls.live > 0 || o.urls.create !== o.urls.revoke) d.push('blob create ' + o.urls.create + ' revoke ' + o.urls.revoke + ' live ' + o.urls.live);
  if (o.mo.live !== 0 || o.mo.late !== 0) d.push('MutationObserver live ' + o.mo.live + ' late ' + o.mo.late + ' created ' + o.mo.created);
  const fb = o.stats.fallback.length; if (fb !== o.warns) d.push('fallbacks ' + fb + ' but console.warn ' + o.warns);
  const pw = png(o.srv), pp = png(p.srv), extra = {}; for (const f of o.stats.fallback) { const m = /pellets\/([a-z]+)\.png/.exec(f); if (m) extra[m[1]] = (extra[m[1]] || 0) + 1; }
  for (const k of Object.keys(pw)) if (pw[k] > (pp[k] || 0) + (extra[k] || 0)) d.push('PNG request ' + k + ' wrap ' + pw[k] + ' > plain ' + (pp[k] || 0) + ' + fallbacks ' + (extra[k] || 0));
  if (!FAILING.includes(s.tierState) && fb) d.push('fallback with a good tier file: ' + fb);
  if (FAILING.includes(s.tierState) && s.action === 'none' && fb !== 1) d.push('expected exactly one fallback, got ' + fb);
  if (fb > NCALLS(s.action)) d.push('fallbacks ' + fb + ' > setSrc calls ' + NCALLS(s.action));
  return d;
}
