/* M1d (maker): the new caps at-cap / over-cap and the event-box check, as real-page cases for vv-faults.cjs (VVCASES=./vv-cases-m1d.cjs). Expectations written before the run.
 * Caps (js/envworld.js v7d): MAX_PATCHES 16, MAX_FLOW_EXCLUDE 24 (per mask), MAX_FLASH_SPOTS 16, MAX_SIGS 32, MAX_REACTS 16. Duplicates reuse the shipped files, so only the length changes. */
const C = require('./vv-cases.cjs'); const { cases, add, M, H } = C; cases.length = 0;
const dupPatches = (n) => (m) => { const p0 = m.cleanPatches[0]; let i = 0; while (m.cleanPatches.length < n) { const p = JSON.parse(JSON.stringify(p0)); p.id = p0.id + '_m1d' + (i++); m.cleanPatches.push(p); } };
const dupFlowEx = (n) => (m) => { const k = m.masks.find((x) => (x.flowExclude || []).length); const e0 = k.flowExclude[0]; while (k.flowExclude.length < n) k.flowExclude.push(JSON.parse(JSON.stringify(e0))); };
const dupSpots = (n) => (m) => { const s = m.events[0].flash.spots; const s0 = s[0]; while (s.length < n) s.push(s0.slice()); };
const dupSigs = (n) => (m) => { const g = m.events[0].sigs; const g0 = g[0]; while (g.length < n) g.push(Object.assign({}, g0)); };
const dupReacts = (n) => (m) => { const r = m.events[0].reactsWith; const r0 = r[0]; while (r.length < n) r.push(r0); };
add('cleanPatches = 16 (at MAX_PATCHES)', 'accept', M(dupPatches(16)));
add('cleanPatches = 17 (over)', 'drop', M(dupPatches(17)));
add('flowExclude = 24 on one mask (at MAX_FLOW_EXCLUDE)', 'accept', M(dupFlowEx(24)));
add('flowExclude = 25 on one mask (over)', 'drop', M(dupFlowEx(25)));
add('flash spots = 16 (at MAX_FLASH_SPOTS)', 'accept', M(dupSpots(16)));
add('flash spots = 17 (over)', 'drop', M(dupSpots(17)));
add('sigs = 32 (at MAX_SIGS)', 'accept', M(dupSigs(32)));
add('sigs = 33 (over)', 'drop', M(dupSigs(33)));
add('reactsWith = 16 (at MAX_REACTS)', 'accept', M(dupReacts(16)));
add('reactsWith = 17 (over)', 'drop', M(dupReacts(17)));
add('event on the box corner (inside, inclusive)', 'accept', M((m) => { m.events[0].x = m.box[2]; m.events[0].y = m.box[3]; }));
add('event 1 px left of the box', 'drop', M((m) => { m.events[0].x = m.box[0] - 1; }));
add('event 1 px below the box', 'drop', M((m) => { m.events[0].y = m.box[3] + 1; }));
module.exports = C;
