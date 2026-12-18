/* 7a: mechanical diff of the v6 hard-coded tables (evaluated from the v6 source, lines 44-131) vs the v7 zone-1 manifest fields.
 * Also: v6 manifest (git a03c4249) vs v7 manifest minus the added keys must be deep-equal. Writes v7a-constdiff.json */
const fs = require('fs'), path = require('path');
const ENV = path.join(__dirname, '..', '..', '..');
const v6src = fs.readFileSync(path.join(ENV, 'zone1/engine/source-snapshot/envworld.v6-9ddd9ab0.js'), 'utf8').split('\n');
const WT = 'C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man/';
const m7 = JSON.parse(fs.readFileSync(WT + 'assets/env-world/zone1/manifest.json', 'utf8'));
const m6 = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'baseline/manifest.v6.json'), 'utf8'));
const body = v6src.slice(43, 131).join('\n');
const names = ['TAU','BASE','POOLS','E1_X','E1_Y','EV_FIRST_MS','EV_PERIOD_MS','EV_JITTER_MS','E1_SIGS','SPARK_RISE_MIN','SPARK_RISE_MAX','SPARK_DX_MIN','SPARK_DX_MAX','CAP_GLOW_GROUP_SCALE','CAP_GLOW_RADIUS','PLANT_AMP_SCALE','VENT_X','VENT_Y','TRANSIENT_MAX_MS'];
const C = new Function(body + '\nreturn {' + names.map(n => n + ':' + n).join(',') + '};')();
/* literals that lived inline in v6 functions (line numbers in v6) */
const L = (n) => v6src[n - 1];
const inl = {
  flashSpots: JSON.parse(L(897).match(/spots = (\[\[.*?\]\])/)[1].replace(/(\d)\.0\b/g, '$1')),
  laneRect: (() => { const m = L(914).match(/r <= (\d+); r\+\+\) for \(var c = (\d+); c <= (\d+)/); return [+m[2], 0, +m[3], +m[1]]; })(),
  laneRowStart: +L(914).match(/var r = (\d+);/)[1],
  t2MulFN1: +L(983).match(/'F-N1' \? ([\d.]+)/)[1],
  periodMulFN1: +L(985).match(/'F-N1' \? ([\d.]+)/)[1],
  steamClamp: L(1106).match(/max\((\d+), Math\.min\((\d+)/).slice(1).map(Number),
  steamGlowAlpha: +L(1136).match(/globalAlpha = ([\d.]+)/)[1],
  steamPassV6: L(663).match(/'steam', 'steam', '(\w+)'/)[1],
  steamClockOffset: +L(1124).match(/STEAM_STEP_MS, (\d+)/)[1],
};
const rows = [];
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const chk = (name, v6, v7) => rows.push({ name, v6, v7, equal: eq(v6, v7) });
for (const id of Object.keys(C.POOLS)) {
  const a = C.POOLS[id], b = (m7.pools || []).find(p => p.id === id) || {};
  for (const k of ['rows', 'cols', 'bubbles', 'bubblePeriod', 'bubbleMaxR']) chk(`POOLS.${id}.${k}`, a[k], b[k]);
  chk(`POOLS.${id}.phaseMs`, a.phaseMs || 0, b.phaseMs || 0);
  chk(`POOLS.${id}.box (v6 table) vs v7 manifest masks/box`, a.box, (m7.masks && m7.masks[id] && m7.masks[id].box) || b.box || '(not in v7 pool entry)');
}
chk('pool id set', Object.keys(C.POOLS).sort(), (m7.pools || []).map(p => p.id).sort());
const e = m7.events[0], v = m7.vents[0];
chk('E1.x', C.E1_X, e.x); chk('E1.y', C.E1_Y, e.y);
chk('E1.firstMs', C.EV_FIRST_MS, e.firstMs); chk('E1.periodMs', C.EV_PERIOD_MS, e.periodMs); chk('E1.jitterMs', C.EV_JITTER_MS, e.jitterMs);
chk('E1.sigs', C.E1_SIGS, e.sigs); chk('E1.riseMin', C.SPARK_RISE_MIN, e.riseMin); chk('E1.riseMax', C.SPARK_RISE_MAX, e.riseMax);
chk('E1.dxMin', C.SPARK_DX_MIN, e.dxMin); chk('E1.dxMax', C.SPARK_DX_MAX, e.dxMax);
chk('E1.reactsWith (v6 manifest)', m6.events[0].reactsWith, e.reactsWith);
chk('E1.flash.spots', inl.flashSpots, e.flash.spots); chk('E1.flash.laneRect', inl.laneRect, e.flash.laneRect);
chk('F-N1.capGlowScale', C.CAP_GLOW_GROUP_SCALE['F-N1'], m7.groups['F-N1'].capGlowScale);
chk('F-N1.capGlowRadius', C.CAP_GLOW_RADIUS['F-N1'], m7.groups['F-N1'].capGlowRadius);
chk('F-N1.t2Mul', inl.t2MulFN1, m7.groups['F-N1'].t2Mul); chk('F-N1.periodMul', inl.periodMulFN1, m7.groups['F-N1'].periodMul);
chk('group keys (v6 tables) vs v7 groups', Object.keys(C.CAP_GLOW_GROUP_SCALE).sort(), Object.keys(m7.groups).sort());
const st = m7.layers.find(l => l.id === 'FN1-stem1');
chk('FN1-stem1.ampScale', C.PLANT_AMP_SCALE['FN1-stem1'], st && st.ampScale);
chk('layers with ampScale', Object.keys(C.PLANT_AMP_SCALE), m7.layers.filter(l => l.ampScale !== undefined).map(l => l.id));
chk('ST2.x', C.VENT_X, v.x); chk('ST2.y', C.VENT_Y, v.y); chk('ST2.clampX', inl.steamClamp, v.clampX);
chk('ST2.glowAlpha', inl.steamGlowAlpha, v.glowAlpha); chk('ST2.pass', inl.steamPassV6, v.pass); chk('ST2.phaseMs (v6 had none -> 0)', 0, v.phaseMs);
/* v6 manifest vs v7 manifest with the added keys removed: everything that existed must be untouched */
const strip = JSON.parse(JSON.stringify(m7)); delete strip.pools; delete strip.groups;
const ADDED_EVENT = ['firstMs','periodMs','jitterMs','sigs','riseMin','riseMax','dxMin','dxMax','flash'], ADDED_VENT = ['clampX','pass','glowAlpha','phaseMs'];
strip.events.forEach(x => ADDED_EVENT.forEach(k => delete x[k])); strip.vents.forEach(x => ADDED_VENT.forEach(k => delete x[k]));
strip.layers.forEach(x => { delete x.ampScale; });
chk('v6 manifest == v7 manifest minus added keys (deep)', true, eq(m6, strip));
/* find where they differ, if anywhere */
const diffs = []; (function walk(a, b, p) { if (typeof a !== 'object' || a === null || typeof b !== 'object' || b === null) { if (a !== b) diffs.push(p); return; } const ks = new Set([...Object.keys(a), ...Object.keys(b)]); for (const k of ks) walk(a[k], b[k], p + '.' + k); })(m6, strip, '$');
const out = { v6src: 'zone1/engine/source-snapshot/envworld.v6-9ddd9ab0.js', v7manifestMd5: require('crypto').createHash('md5').update(fs.readFileSync(WT + 'assets/env-world/zone1/manifest.json')).digest('hex'),
  inlineV6: inl, checked: rows.length, unequal: rows.filter(r => !r.equal).map(r => r.name), structuralDiffPaths: diffs.slice(0, 40), rows };
fs.writeFileSync(path.join(__dirname, '..', 'v7a-constdiff.json'), JSON.stringify(out, null, 1));
console.log('checked', rows.length, 'unequal', out.unequal, 'diffPaths', diffs.length, diffs.slice(0, 10));
