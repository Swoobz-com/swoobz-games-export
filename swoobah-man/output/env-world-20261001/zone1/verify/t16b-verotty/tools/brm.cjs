const fs = require('fs'); const f = process.argv[2]; const d = JSON.parse(fs.readFileSync(f));
console.log('hold', JSON.stringify(d.holdState), 'afterRelease', JSON.stringify(d.afterRelease), 'nonOk', JSON.stringify(d.nonOk), 'errs', d.errs.length);
const L = d.rows; const idx = (l) => L.findIndex((r) => r.label === l);
const held = L.slice(idx('E1'), idx('UNREDUCE'));
const num = (s) => +(s || '0/0/0').split('/')[0];
let frames = 0, changed = 0, maxAll = 0, firstChange = null; for (const r of held) { frames++; const n = num(r.dPrev.all); const mx = +(r.dPrev.all || '0/0/0').split('/')[1]; maxAll = Math.max(maxAll, mx); if (n > 0 || mx > 0) { changed++; if (!firstChange) firstChange = r.label; } }
console.log('HELD frames E1..R140:', frames, 'frames with ANY change (max>0):', changed, 'max channel step', maxAll, 'first', firstChange);
const poses = new Set(held.map((r) => JSON.stringify([r.pose.amp, r.pose.mt, r.pose.clock, r.pose.lt, r.pose.lw, r.pose.S15dy, r.pose.fnTipMax]))); console.log('distinct pose states during hold:', poses.size, [...poses][0]);
const u = L[idx('UNREDUCE')]; console.log('UNREDUCE repaint vs held: ', JSON.stringify(d.unreduceVsHeld.all), 'zone', JSON.stringify(d.unreduceVsHeld.zone), 'S15', JSON.stringify(d.unreduceVsHeld.S15), 'FN1', JSON.stringify(d.unreduceVsHeld.FN1), 'lantern max', Object.keys(d.unreduceVsHeld).filter((k) => /^lant/.test(k)).map((k) => d.unreduceVsHeld[k].max));
console.log('pose at unreduce', JSON.stringify(u.pose));
const Us = L.slice(idx('UNREDUCE') + 1); let ampPrev = 0, drops = 0; for (const r of Us) { if (r.pose.amp < ampPrev - 1e-9) drops++; ampPrev = r.pose.amp; }
console.log('amp drops after un-reduce:', drops, 'amp at U1/U20/U60/U100:', ['U1', 'U20', 'U60', 'U100'].map((l) => L[idx(l)].pose.amp).join(' '), 'lw', ['U1', 'U20', 'U60', 'U100'].map((l) => L[idx(l)].pose.lw).join(' '));
for (const l of ['E0', 'E0b', 'U1', 'U2', 'U5', 'U20', 'U40', 'U60', 'U100']) { const r = L[idx(l)]; console.log(l.padEnd(5), 'clock', r.pose.clock, 'amp', r.pose.amp, 'mt', r.pose.mt, 'lt', r.pose.lt, 'lw', r.pose.lw, 'S15dy', r.pose.S15dy && +r.pose.S15dy.toFixed(3), '| dPrev all', r.dPrev.all, 'zone', r.dPrev.zone, 'S15', r.dPrev.S15, 'FN1', r.dPrev.FN1, 'steam', r.dPrev.steam, 'P10', r.dPrev.P10); }
