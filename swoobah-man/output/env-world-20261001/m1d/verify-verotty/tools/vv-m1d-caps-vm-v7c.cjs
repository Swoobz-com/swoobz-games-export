/* verotty M1d line 2 (validator level): each new cap exactly at and one over, in the shipped engine (md5 asserted), plus a synthetic zone-2 plan manifest. */
const { makeEnv, MAN1, MD5 } = require('./vv-m1d-env.cjs'); const fs = require('fs');
const e = makeEnv({}); const V = e.V;
const clone = (o) => JSON.parse(JSON.stringify(o));
const stoneId = MAN1.layers.find((l) => (l.kind || 'stone') === 'stone' && !l.sheet).id;
function ext(list, k, mk) { const a = list; const i0 = a.length; for (let i = i0; i < k; i++) a.push(mk(a[0], i)); while (a.length > k) a.pop(); }
const caps = [
  ['MAX_PATCHES 16 (cleanPatches)', 16, (m, k) => ext(m.cleanPatches, k, (p0, i) => Object.assign(clone(p0), { id: p0.id + '_c' + i }))],
  ['MAX_FLOW_EXCLUDE 24 (one mask)', 24, (m, k) => { const mk = m.masks.find((x) => (x.flowExclude || []).length); ext(mk.flowExclude, k, (x0) => clone(x0)); }],
  ['MAX_FLASH_SPOTS 16', 16, (m, k) => ext(m.events[0].flash.spots, k, (s0) => s0.slice())],
  ['MAX_SIGS 32', 32, (m, k) => ext(m.events[0].sigs, k, (g0) => Object.assign({}, g0))],
  ['MAX_REACTS 16', 16, (m, k) => { m.events[0].reactsWith = []; for (let i = 0; i < k; i++) m.events[0].reactsWith.push(stoneId); }]];
const out = { md5: MD5, caps: [], extra: [] };
function tryV(m, id) { try { V.validateManifest(m, id || 'zone1'); return { ok: true }; } catch (x) { return { ok: false, msg: String(x.message).slice(0, 110) }; } }
for (const [name, cap, mut] of caps) for (const k of [cap - 1, cap, cap + 1, cap * 20]) {
  const m = clone(MAN1); mut(m, k); const r = tryV(m); const want = k <= cap;
  const row = { name, k, accepted: r.ok, expected: want, PASS: r.ok === want, msg: r.msg }; out.caps.push(row); console.log((row.PASS ? 'PASS ' : 'FAIL ') + name + ' k=' + k + ' accepted=' + r.ok + (r.msg ? ' :: ' + r.msg : ''));
}
/* flowExclude cap is per mask: two masks at 24 each (48 total) must be accepted */
{ const m = clone(MAN1); const mk0 = m.masks.find((x) => (x.flowExclude || []).length); const mk1 = m.masks.find((x) => x !== mk0); mk1.flowExclude = []; ext(mk0.flowExclude, 24, (x0) => clone(x0)); for (let i = 0; i < 24; i++) mk1.flowExclude.push(clone(mk0.flowExclude[0])); const r = tryV(m);
  out.extra.push({ name: 'flowExclude 24 on EACH of two masks (per-mask cap, 48 total)', accepted: r.ok, msg: r.msg }); console.log('EXTRA per-mask 24+24 accepted=' + r.ok + (r.msg ? ' ' + r.msg : '')); }
/* masks are bounded by pools: 9 lava masks need 9 pools -> over MAX_POOLS; 9 masks with 8 pools -> no pools[] entry */
function nMasks(m, n, nPools) { const m0 = m.masks[0], p0 = m.pools[0]; m.masks = []; m.pools = []; for (let i = 0; i < n; i++) { const k = clone(m0); k.id = 'MK' + i; k.flowExclude = []; m.masks.push(k); } for (let i = 0; i < nPools; i++) { const p = clone(p0); p.id = 'MK' + i; m.pools.push(p); }
  m.layers.forEach((l) => { if (l.pool) delete l.pool; }); }
for (const [n, np] of [[8, 8], [9, 9], [9, 8], [200, 8], [2000, 8]]) { const m = clone(MAN1); nMasks(m, n, np); const r = tryV(m); out.extra.push({ name: 'masks ' + n + ' / pools ' + np, accepted: r.ok, msg: r.msg }); console.log('EXTRA masks ' + n + ' pools ' + np + ' accepted=' + r.ok + (r.msg ? ' :: ' + r.msg : '')); }
/* a synthetic zone-2 plan: 3 masks P02/P04/P05 (+ flowExclude: B07 in P02, S01 in P05), 2 patches, 1 stone S01 reacting, ST1 vent, E3 with 4 spots + 7 sigs */
{ const m = clone(MAN1); const mk = (id, fx) => { const k = clone(m.masks[0]); k.id = id; k.flowExclude = fx ? [clone(m.masks.find((x) => (x.flowExclude || []).length).flowExclude[0])] : []; return k; };
  const pool = (id) => { const p = clone(m.pools[0]); p.id = id; return p; };
  m.masks = [mk('P02', 1), mk('P04', 0), mk('P05', 1)]; m.pools = [pool('P02'), pool('P04'), pool('P05')]; m.cleanPatches = m.cleanPatches.slice(0, 2);
  const S = clone(m.layers.find((l) => l.id === stoneId)); S.id = 'S01'; S.group = 'S01'; m.layers = [S]; m.groups = {}; m.vents[0].id = 'ST1'; m.events[0].id = 'E3'; m.events[0].reactsWith = ['S01'];
  m.zone = 'zone2'; const r = tryV(m, 'zone2'); out.extra.push({ name: 'zone-2 plan (3 masks/pools, 2 patches, 1 stone, 1 vent, E3)', accepted: r.ok, msg: r.msg }); console.log('EXTRA zone-2 plan accepted=' + r.ok + (r.msg ? ' :: ' + r.msg : '')); }
fs.writeFileSync(__dirname + '/../vv-caps-vm.v7c.json', JSON.stringify(out, null, 1));
