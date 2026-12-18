/* verotty M1c (copy of M1b): leaf fuzz of validateManifest over EVERY leaf of the shipped zone-1 manifest.
 * Mutations go through real JSON text (so 1e999 becomes Infinity via JSON.parse), then validateManifest, then (vents/events/pools) the parse* functions the loader runs after the images. */
const fs = require('fs'); const { make, WT, MD5 } = require('./vv-vm.cjs');
const V = make();
const base = JSON.parse(fs.readFileSync(WT + '/assets/env-world/zone1/manifest.json', 'utf8'));
const clone = (o) => JSON.parse(JSON.stringify(o));
function leaves(o, p, out) { if (o !== null && typeof o === 'object') { Object.keys(o).forEach((k) => leaves(o[k], p.concat([k]), out)); } else out.push(p); return out; }
const NUMM = [['str', '"7"'], ['strnum_of_orig', null], ['abc', '"abc"'], ['null', 'null'], ['true', 'true'], ['arr', '[]'], ['obj', '{}'], ['neg1', '-1'], ['zero', '0'], ['half', '0.5'], ['one', '1'], ['two', '2'], ['big', '1e9'], ['negbig', '-1e9'], ['inf', '1e999'], ['neginf', '-1e999'], ['tiny', '1e-320'], ['huge', '1.7976931348623157e308'], ['nan_s', '"NaN"'], ['missing', 'DEL']];
const STRM = [['num', '123'], ['null', 'null'], ['empty', '""'], ['colon', '"a:b"'], ['dots', '"../../x.png"'], ['proto', '"__proto__"'], ['ctor', '"constructor"'], ['toString', '"toString"'], ['obj', '{}'], ['arr', '[]'], ['missing', 'DEL']];
const OTHM = [['null', 'null'], ['num', '5'], ['str', '"x"'], ['arr', '[]'], ['obj', '{}'], ['missing', 'DEL'], ['true', 'true']];
function mutate(path, text) {
  const o = clone(base); let cur = o; for (let i = 0; i < path.length - 1; i++) cur = cur[path[i]]; const k = path[path.length - 1];
  if (text === 'DEL') { if (Array.isArray(cur)) cur.splice(+k, 1); else delete cur[k]; return JSON.stringify(o); }
  cur[k] = '@@M@@'; return JSON.stringify(o).replace('"@@M@@"', text);
}
function run(txt) {
  const r = { stage: null, msg: null };
  let man; try { man = JSON.parse(txt); } catch (e) { return { stage: 'json', msg: e.message }; }
  try { V.validateManifest(man, 'zone1'); } catch (e) { return { stage: 'validate', msg: String(e.message).slice(0, 120) }; }
  try {
    (man.vents || []).forEach((v) => V.parseVent({ idx: 0 }, v)); (man.events || []).forEach((e) => V.parseEvent({ idx: 0 }, e));
    (man.masks || []).filter((m) => m.kind === 'lava').forEach((m) => V.parsePool(man, m.id));
  } catch (e) { return { stage: 'parse', msg: String(e.message).slice(0, 120) }; }
  return { stage: 'ACCEPT', msg: null };
}
const L = leaves(base, [], []); const res = { md5: MD5, leafCount: L.length, mutationsRun: 0, byStage: {}, accepted: [] };
L.forEach((path) => {
  const v = path.reduce((a, k) => a[k], base); const ms = typeof v === 'number' ? NUMM : typeof v === 'string' ? STRM : OTHM;
  ms.forEach(([name, text]) => { if (name === 'strnum_of_orig') text = JSON.stringify(String(v));
    if (typeof v === 'number' && text === JSON.stringify(v)) return;
    const r = run(mutate(path, text)); res.mutationsRun++; res.byStage[r.stage] = (res.byStage[r.stage] || 0) + 1;
    if (r.stage === 'ACCEPT') res.accepted.push({ path: path.join('.'), mut: name, text }); });
});
/* structural mutations on whole sections */
const STRUCT = [];
['cleanPatches', 'masks', 'layers', 'vents', 'events', 'pools', 'groups', 'box'].forEach((k) => ['null', '"x"', '5', '{}', '[]', 'true', 'DEL'].forEach((t) => STRUCT.push([k + '=' + t, (o) => { if (t === 'DEL') delete o[k]; else o[k] = '@@M@@'; }, t])));
const structOut = [];
STRUCT.forEach(([name, fn, t]) => { const o = clone(base); fn(o); let txt = JSON.stringify(o); if (t !== 'DEL') txt = txt.replace('"@@M@@"', t); const r = run(txt); structOut.push({ name, stage: r.stage, msg: r.msg }); });
res.structural = structOut;
res.acceptedByField = {}; res.accepted.forEach((a) => { const f = a.path.replace(/\.\d+/g, '.#').replace(/\.(FN1|FB|S1|SN1|P0|P1)[^.]*/g, ''); (res.acceptedByField[f] = res.acceptedByField[f] || new Set()).add(a.mut); });
Object.keys(res.acceptedByField).forEach((f) => res.acceptedByField[f] = Array.from(res.acceptedByField[f]));
fs.writeFileSync(__dirname + '/../vv-fuzz-leaves.json', JSON.stringify(res, null, 1));
console.log('md5', MD5, 'leaves', res.leafCount, 'mutations', res.mutationsRun, JSON.stringify(res.byStage));
console.log('structural accepted:', structOut.filter(s => s.stage === 'ACCEPT').map(s => s.name).join(' ') || 'none');
console.log('accepted fields:'); Object.keys(res.acceptedByField).forEach((f) => console.log(' ', f, '<-', res.acceptedByField[f].join(',')));
