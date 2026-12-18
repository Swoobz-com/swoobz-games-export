/* verotty M1c (d) in the vm: planAudit forced to throw (hook injected in an in-memory copy of the shipped engine, md5 asserted on the file read), 1 / 2 / 3 zones; plus (f) planWarn once per starved event. */
const fs = require('fs'), vm = require('vm'), crypto = require('crypto');
const WT = 'C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man';
const SRC = fs.readFileSync(WT + '/js/envworld.js', 'utf8'), MD5 = crypto.createHash('md5').update(SRC).digest('hex');
if (MD5 !== (process.env.M1D_MD5 || '2779e7d626fb8c09b074161b9c5362b2')) throw new Error('md5 ' + MD5);
function make() {
  const tail = 'root.SwoobahEnvWorld = api;';
  let p = SRC.replace('function planAudit(okZ) {', 'function planAudit(okZ) { if (root.__auditHook) root.__auditHook(okZ.map(function (q) { return q.id; }));');
  if (p === SRC) throw new Error('anchor');
  p = p.replace(tail, tail + ' root.__vv = { planZones: planZones, parseEvent: parseEvent, S: S };');
  const B = { view: { x: 0, y: 0, scale: 1, baseW: 1600, baseH: 900 }, PLATE_W: 2752, PLATE_H: 1536, LANTERN_BREATH_MIN: 0.04, LANTERN_BREATH_MAX: 0.16, MOVE: { cols: 57, rows: 29 }, lanternAlpha: () => 0.1, laneAt: () => false, moveToCanvas: (i, j) => [i, j] };
  const warns = [], errs = [];
  const con = { log() {}, warn: (m) => warns.push(String(m)), error: (m) => errs.push(String(m)) };
  const win = { SwoobahBoardXL: B, performance: { now: () => 0 }, console: con }; win.window = win;
  vm.runInContext(p, vm.createContext(win)); return { V: win.__vv, win, warns, errs };
}
const man = JSON.parse(fs.readFileSync(WT + '/assets/env-world/zone1/manifest.json', 'utf8'));
function zones(V, ids, evMut) { return ids.map((id, idx) => { const Z = { id, idx, ready: true, failed: null, layers: [], pools: {}, vents: [], events: [], flowExclude: {}, patches: [], bitmaps: [], layerById: {}, groups: {}, evs: [] };
  (evMut ? evMut(idx) : man.events).forEach((e) => Z.events.push(V.parseEvent(Z, e))); return Z; }); }
const out = { md5: MD5, guard: [], starve: [] };
function guard(name, ids, hook) {
  const E = make(); E.win.__auditHook = hook; const Zs = zones(E.V, ids); let ret, thrown = null;
  try { ret = E.V.planZones(Zs); } catch (e) { thrown = e.message; }
  const r = { name, ids, kept: ret ? ret.map((z) => z.id) : null, dropped: Zs.filter((z) => !z.ready).map((z) => z.id + ': ' + String(z.failed).slice(0, 60)), thrown, errs: E.errs.length };
  out.guard.push(r); console.log('GUARD', JSON.stringify(r));
}
const has = (x) => (ids) => { if (ids.indexOf(x) >= 0) throw new Error('vv audit fault ' + x); };
guard('1 zone, always throws', ['zone1'], () => { throw new Error('vv always'); });
guard('1 zone, no throw (control)', ['zone1'], null);
guard('2 zones, throws when ztest present', ['zone1', 'ztest'], has('ztest'));
guard('2 zones, throws when zone1 present', ['zone1', 'ztest'], has('zone1'));
guard('2 zones, always throws', ['zone1', 'ztest'], () => { throw new Error('vv always'); });
guard('2 zones, throws only for the combination', ['zone1', 'ztest'], (ids) => { if (ids.length >= 2) throw new Error('vv combo'); });
guard('3 zones, throws when middle present', ['zone1', 'ztest', 'ztest3'], has('ztest'));
guard('3 zones, throws when first present', ['zone1', 'ztest', 'ztest3'], has('zone1'));
guard('3 zones, always throws', ['zone1', 'ztest', 'ztest3'], () => { throw new Error('vv always'); });
guard('3 zones, combination of the last two', ['zone1', 'ztest', 'ztest3'], (ids) => { if (ids.indexOf('ztest') >= 0 && ids.indexOf('ztest3') >= 0) throw new Error('vv pair'); });
guard('3 zones, throws once then never (transient)', ['zone1', 'ztest', 'ztest3'], (() => { let n = 0; return () => { if (n++ === 0) throw new Error('vv once'); }; })());
/* (f) starvation: N zones x events with the zone-1 schedule; count warnings, notes, census */
function starve(name, ids, evMut, repeat) {
  const E = make(); const Zs = zones(E.V, ids, evMut); const ret = E.V.planZones(Zs);
  const w1 = E.warns.length; for (let i = 0; i < (repeat || 0); i++) {} /* planZones is called once per load (js/envworld.js:481); no per-frame path calls planWarn */
  const r = { name, kept: ret.map((z) => z.id), warns: w1, warnSamples: E.warns.slice(0, 3).map((s) => s.slice(0, 140)), starved: (E.V.S.planner || {}).starved, notesStarve: E.V.S.notes.filter((n) => /loses/.test(n)).length };
  out.starve.push(r); console.log('STARVE', JSON.stringify(r).slice(0, 700));
}
starve('zone 1 alone (expect 0)', ['zone1']);
starve('3 zones, same schedule (lockstep)', ['zone1', 'z2', 'z3']);
const many = (n) => () => { const a = []; for (let i = 0; i < n; i++) { const e = JSON.parse(JSON.stringify(man.events[0])); e.id = 'E' + i; e.offsetMs = 977 * i; a.push(e); } return a; };
starve('1 zone, 12 events (cap)', ['zone1'], many(12));
fs.writeFileSync(__dirname + '/../vv-guard-vm.json', JSON.stringify(out, null, 1));
