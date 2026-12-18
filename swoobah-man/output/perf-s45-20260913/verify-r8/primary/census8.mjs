import { readFileSync, existsSync, writeFileSync, readdirSync } from 'node:fs';
const loops = { nvh: 17, nvh2: 3, idNEW: 17, cell010: 1, smoke: 1 };
const out = { note: 'verify-r8 PRIMARY per-frame census. A rep = 4 fresh Chrome launches (2 builds x 2 casts) replaying the 90-frame live trace frame-exact = 6 frames x 2 camera clocks x 2 casts = 24 whole-canvas comparisons.', loops: {}, nonZeroFrames: [], pin: { law: '3162599807729f39773c3412faac84f4', checks: 0, match: 0 } };
for (const [name, n] of Object.entries(loops)) {
  const L = { reps: 0, missing: [], comparisons: 0, nonZero: 0, pageerrors: 0 };
  for (let i = 1; i <= n; i++) {
    const f = name + '-' + i + '/live.json';
    if (!existsSync(f)) { L.missing.push(i); continue; }
    const j = JSON.parse(readFileSync(f, 'utf8'));
    L.reps += 1; L.comparisons += j.total || 0; L.nonZero += j.nonZero || 0;
    for (const key of Object.keys(j.frames || {})) { const fr = j.frames[key];
      if (fr.differing) out.nonZeroFrames.push({ loop: name, rep: i, key, px: fr.differing, max: fr.maxAny, bbox: fr.box }); }
    L.pageerrors = L.pageerrors - (j.pageerrors || []).length + Object.values(j.pageerrors || {}).reduce((a, v) => a + v, 0);
    for (const k of Object.keys(j.pin || {})) { out.pin.checks += 1; if (j.pin[k].match) out.pin.match += 1; }
  }
  out.loops[name] = L;
}
out.totals = { reps: Object.values(out.loops).reduce((a, l) => a + l.reps, 0),
  comparisons: Object.values(out.loops).reduce((a, l) => a + l.comparisons, 0),
  nonZero: Object.values(out.loops).reduce((a, l) => a + l.nonZero, 0),
  pageerrors: Object.values(out.loops).reduce((a, l) => a + l.pageerrors, 0) };
/* the two instrumented multi-load runs, where every difference carries px/max/bbox */
for (const t of ['ghostpath-new-s41', 'ghostpath-head-s41', 'ghostpath-new-s38', 'ghostpath-nowarm6x', 'paintshift-new', 'paintshift-new-live']) {
  const f = t + '.json'; if (!existsSync(f)) continue;
  const j = JSON.parse(readFileSync(f, 'utf8'));
  out[t] = { loads: (j.loads || j.runs || []).length, diffs: (j.diffs || []).map((d) => ({ at: d.load !== undefined ? 'load ' + d.load : 'K=' + d.K, key: d.key, px: d.px, max: d.max, bbox: d.bbox, dispIdentical: d.dispSameAsLoad0 !== undefined ? d.dispSameAsLoad0 : null })) };
}
writeFileSync('frame-census.json', JSON.stringify(out, null, 1));
console.log(JSON.stringify({ totals: out.totals, pin: out.pin, loops: out.loops }, null, 1));
console.log('nonZeroFrames from the pixel loops:', out.nonZeroFrames.length);
for (const t of ['paintshift-new', 'ghostpath-new-s41', 'ghostpath-head-s41', 'ghostpath-new-s38', 'ghostpath-nowarm6x', 'paintshift-new-live']) if (out[t]) console.log(' ', t, out[t].loads, 'loads,', out[t].diffs.length, 'classified diffs', JSON.stringify(out[t].diffs));
