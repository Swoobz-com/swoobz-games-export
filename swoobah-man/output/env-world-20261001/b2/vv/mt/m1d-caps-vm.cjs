/* M1d (maker) caps + event box in the vm: validateManifest of the SHIPPED engine (md5 VVMD5) on the shipped zone-1 manifest with one list grown to exactly the cap (accept) and to cap + 1 (reject, and
 * the message names the list). Also the v7c engine on the same inputs (VVSRC unset here, so it is loaded directly) to show which over-cap inputs v7c accepted. node m1d-caps-vm.cjs -> ../m1d-caps-vm.json */
const fs = require('fs'), path = require('path'), vm = require('vm');
const { make, MD5, WT } = require('./vv-vm.cjs');
const V = make();
const V7CSRC = fs.readFileSync(path.join(__dirname, '..', '..', '..', 'm1c', 'source-snapshot', 'envworld.v7c-2779e7d6.js'), 'utf8');
function makeOld() { const tail = 'root.SwoobahEnvWorld = api;'; const p = V7CSRC.replace(tail, tail + ' root.__vv = { validateManifest: validateManifest };');
  const B = { view: { x: 0, y: 0, scale: 1, baseW: 1600, baseH: 900 }, PLATE_W: 2752, PLATE_H: 1536, LANTERN_BREATH_MIN: 0.04, LANTERN_BREATH_MAX: 0.16, MOVE: { cols: 57, rows: 29 }, lanternAlpha: () => 0.1, laneAt: () => false, moveToCanvas: (i, j) => [i, j] };
  const win = { SwoobahBoardXL: B, performance: { now: () => 0 }, console }; win.window = win; vm.runInContext(p, vm.createContext(win)); return win.__vv; }
const OLD = makeOld();
const base = JSON.parse(fs.readFileSync(WT + '/assets/env-world/zone1/manifest.json', 'utf8'));
const clone = (o) => JSON.parse(JSON.stringify(o));
const SRC = fs.readFileSync(WT + '/js/envworld.js', 'utf8');
const capOf = (name) => +SRC.match(new RegExp('var ' + name + ' = (\\d+)'))[1];
const L = {
  cleanPatches: [capOf('MAX_PATCHES'), (m, n) => { const p0 = m.cleanPatches[0]; let i = 0; while (m.cleanPatches.length < n) { const p = clone(p0); p.id = p0.id + '_c' + (i++); m.cleanPatches.push(p); } }],
  flowExclude: [capOf('MAX_FLOW_EXCLUDE'), (m, n) => { const k = m.masks.find((x) => (x.flowExclude || []).length); while (k.flowExclude.length < n) k.flowExclude.push(clone(k.flowExclude[0])); }],
  'flash.spots': [capOf('MAX_FLASH_SPOTS'), (m, n) => { const s = m.events[0].flash.spots; while (s.length < n) s.push(s[0].slice()); }],
  sigs: [capOf('MAX_SIGS'), (m, n) => { const g = m.events[0].sigs; while (g.length < n) g.push(Object.assign({}, g[0])); }],
  reactsWith: [capOf('MAX_REACTS'), (m, n) => { const r = m.events[0].reactsWith; while (r.length < n) r.push(r[0]); }] };
const zone1 = { cleanPatches: base.cleanPatches.length, flowExclude: Math.max.apply(null, base.masks.map((k) => (k.flowExclude || []).length)), 'flash.spots': base.events[0].flash.spots.length, sigs: base.events[0].sigs.length, reactsWith: base.events[0].reactsWith.length };
const val = (VV, m) => { try { VV.validateManifest(JSON.parse(JSON.stringify(m)), 'zone1'); return 'ACCEPT'; } catch (e) { return 'REJECT: ' + e.message.slice(0, 90); } };
const out = { md5: MD5, rows: [] };
for (const k of Object.keys(L)) {
  const [cap, grow] = L[k]; const at = clone(base); grow(at, cap); const over = clone(base); grow(over, cap + 1);
  const r = { list: k, cap, zone1: zone1[k], ratio: +(cap / zone1[k]).toFixed(2), atCap: val(V, at), overCap: val(V, over), v7cOverCap: val(OLD, over) };
  r.pass = r.atCap === 'ACCEPT' && /^REJECT: .*\(max \d+\)/.test(r.overCap) && r.overCap.indexOf(String(cap)) > 0 && r.ratio >= 4;
  out.rows.push(r); console.log((r.pass ? 'PASS ' : 'FAIL ') + JSON.stringify(r));
}
/* the event box */
const E = [['event on the box corner (inclusive)', (m) => { m.events[0].x = m.box[2]; m.events[0].y = m.box[3]; }, 'ACCEPT'], ['event 1 px left of the box', (m) => { m.events[0].x = m.box[0] - 1; }, 'REJECT'],
  ['event 1 px above the box', (m) => { m.events[0].y = m.box[1] - 1; }, 'REJECT'], ['no box, event anywhere (checked after assembly, against the derived box, which contains every event)', (m) => { delete m.box; m.events[0].x = 100; }, 'ACCEPT']];
for (const [n, f, e] of E) { const m = clone(base); f(m); const got = val(V, m); const r = { list: 'event box', case: n, got, v7c: val(OLD, m) }; r.pass = got.indexOf(e) === 0; out.rows.push(r); console.log((r.pass ? 'PASS ' : 'FAIL ') + JSON.stringify(r)); }
out.passed = out.rows.filter((r) => r.pass).length; out.of = out.rows.length; console.log('passed', out.passed, 'of', out.of);
fs.writeFileSync(path.join(__dirname, '..', 'm1d-caps-vm.json'), JSON.stringify(out, null, 1));
