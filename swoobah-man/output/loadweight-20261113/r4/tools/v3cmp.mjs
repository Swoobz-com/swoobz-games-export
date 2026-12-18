// v3cmp.mjs (r4 copy: blob names from r4 v3page.js): compare wrap observations with the plain baseline of the same (tier,trigger,action,handlers). node v3cmp.mjs <json...>
import fs from 'node:fs';
const norm = (s) => String(s).split('@t:').join('@p:').split('@blob:').join('@p:');   // r4 copy: a blob is named by its picture
const nsrc = (s) => (s && s.startsWith('t:') ? 'p:' + s.slice(2) : s && s.startsWith('blob:') ? 'p:' + s.slice(5) : s);
const rows = []; for (const f of process.argv.slice(2)) rows.push(...JSON.parse(fs.readFileSync(f, 'utf8')));
const key = (o) => [o.spec.tier, o.spec.trigger, o.spec.action, o.spec.handlers || 'before', o.spec.rep || 0].join('|');
const plain = new Map(); for (const o of rows) if (o.spec.arm === 'plain') plain.set(key(o), o);
let n = 0, bad = 0, info = 0, polledOk = 0, polledMiss = 0; const issues = [];
for (const o of rows) {
  if (o.spec.arm !== 'wrap') continue;
  if (o.spec.trigger === 'flight2' && o.spec.tierState === 'ok') continue;   // harness artifact: no PNG request ever exists in the ok state, so 'during the fallback flight' does not exist
  n++;
  const p = plain.get(key(o)); const tag = [o.spec.tier, o.spec.tierState, o.spec.trigger, o.spec.action, o.spec.handlers || 'before'].join('/');
  if (o.error || !p || p.error) { bad++; issues.push(tag + ' ERROR ' + (o.error || (p && p.error) || 'no baseline')); continue; }
  const d = [];
  if (o.spec.trigger === 'poll') { if (o.info.polled) polledOk++; else polledMiss++; }
  // r4 copy: v3run.mjs pages do not load r4page.js, so a blob there is a bare 'blob'; name it by the final picture's size
  // (power 134x134, dot 55x56) - the r3 comparator called every blob dot, which hid a B blob behind an A label
  const bn = o.fin.nw === 134 ? 'power' : 'dot', bare = (x) => String(x).split('@blob:').join('@BLOBN:').split('@blob').join('@blob:' + bn).split('@BLOBN:').join('@blob:');
  if (o.fin.src === 'blob') { o.fin.src = 'blob:' + bn; } if (o.fin.cur === 'blob') { o.fin.cur = 'blob:' + bn; }
  const cw = o.calls.map(bare).map(norm), cp = p.calls.map(norm);
  if (JSON.stringify(cw) !== JSON.stringify(cp)) d.push('calls wrap=' + JSON.stringify(cw) + ' plain=' + JSON.stringify(cp));
  if (JSON.stringify(o.probes) !== JSON.stringify(p.probes)) d.push('probes ' + JSON.stringify(o.probes) + ' vs ' + JSON.stringify(p.probes));
  if (nsrc(o.fin.src) !== nsrc(p.fin.src) || o.fin.nw !== p.fin.nw || o.fin.nh !== p.fin.nh || o.fin.complete !== p.fin.complete) d.push('fin wrap=' + JSON.stringify(o.fin) + ' plain=' + JSON.stringify(p.fin));
  if (JSON.stringify(o.rb) !== JSON.stringify(p.rb)) d.push('readback wrap=' + JSON.stringify(o.rb) + ' plain=' + JSON.stringify(p.rb));
  if (o.own.onload || o.own.onerror) d.push('own accessor left ' + JSON.stringify(o.own));
  if (o.errs.length) d.push('pageerror ' + o.errs[0]);
  const pngA = o.srv.filter((s) => s.startsWith('p:dot')).length, cancelEarly = ['cancelNull', 'cancelKeep'].includes(o.spec.action) && ['sync', 'micro', 'flight'].includes(o.spec.trigger);
  if (cancelEarly && pngA > 0) d.push('PNG request after cancel: ' + JSON.stringify(o.srv));
  if (!cancelEarly && o.spec.tierState !== 'ok' && o.spec.action === 'none' && pngA !== 1) d.push('fallback count ' + pngA);
  if (o.urls.live > 0) d.push('live blob urls ' + o.urls.live + ' (create ' + o.urls.create + ' revoke ' + o.urls.revoke + ')');
  const pxd = o.px && p.px && o.px.hash !== p.px.hash;
  if (d.length) { bad++; issues.push(tag + ' :: ' + d.join(' ;; ')); } else if (pxd) { info++; }
}
console.log('poll hits (event queued, not yet dispatched):', polledOk, 'missed:', polledMiss);
console.log('wrap scenarios', n, 'DIVERGENT', bad, '(pixel-hash-only differences:', info + ')');
for (const i of issues) console.log(' - ' + i);
