/* verotty M1c: leaf fuzz, finite-huge + denormal + boundary values on EVERY numeric leaf of the shipped zone-1 manifest, plus the original M1b mutation set.
 * VVSRC/VVMD5 select the engine (default v7c 2779e7d6). Output ../vv-fuzz2.<tag>.json with the accepted list. */
const fs = require('fs'); const { make, WT, MD5 } = require('./vv-vm.cjs');
const V = make(); const TAG = process.env.VVTAG || 'v7c';
const base = JSON.parse(fs.readFileSync(WT + '/assets/env-world/zone2/manifest.json', 'utf8'));
const clone = (o) => JSON.parse(JSON.stringify(o));
function leaves(o, p, out) { if (o !== null && typeof o === 'object') { Object.keys(o).forEach((k) => leaves(o[k], p.concat([k]), out)); } else out.push(p); return out; }
const HUGE = [['p1e300', '1e300'], ['n1e300', '-1e300'], ['p1.06e308', '1.06e308'], ['n1.06e308', '-1.06e308'], ['pmax', '1.7976931348623157e308'], ['nmax', '-1.7976931348623157e308'], ['den', '5e-324'], ['nden', '-5e-324'], ['negz', '-0'], ['p1e6', '1000000'], ['p1e6+1', '1000001'], ['n1e6', '-1000000'], ['n1e6-1', '-1000001'], ['p1e20', '1e20'], ['n1e20', '-1e20'], ['p2^53', '9007199254740993'], ['frac', '0.1']];
const NUMM = [['str', '"7"'], ['abc', '"abc"'], ['null', 'null'], ['true', 'true'], ['arr', '[]'], ['obj', '{}'], ['neg1', '-1'], ['zero', '0'], ['half', '0.5'], ['one', '1'], ['two', '2'], ['big', '1e9'], ['negbig', '-1e9'], ['inf', '1e999'], ['neginf', '-1e999'], ['tiny', '1e-320'], ['missing', 'DEL']].concat(HUGE);
function mutate(path, text) { const o = clone(base); let cur = o; for (let i = 0; i < path.length - 1; i++) cur = cur[path[i]]; const k = path[path.length - 1];
  if (text === 'DEL') { if (Array.isArray(cur)) cur.splice(+k, 1); else delete cur[k]; return JSON.stringify(o); } cur[k] = '@@M@@'; return JSON.stringify(o).replace('"@@M@@"', text); }
function run(txt) { let man; try { man = JSON.parse(txt); } catch (e) { return { stage: 'json' }; }
  try { V.validateManifest(man, 'zone2'); } catch (e) { return { stage: 'validate', msg: String(e.message).slice(0, 100) }; }
  try { (man.vents || []).forEach((v) => V.parseVent({ idx: 0 }, v)); (man.events || []).forEach((e) => V.parseEvent({ idx: 0 }, e)); (man.masks || []).filter((m) => m.kind === 'lava').forEach((m) => V.parsePool(man, m.id)); }
  catch (e) { return { stage: 'parse', msg: String(e.message).slice(0, 100) }; }
  return { stage: 'ACCEPT' }; }
const L = leaves(base, [], []).filter((p) => typeof p.reduce((a, k) => a[k], base) === 'number');
const res = { md5: MD5, tag: TAG, numericLeaves: L.length, mutationsRun: 0, byStage: {}, accepted: [] };
L.forEach((path) => { const v = path.reduce((a, k) => a[k], base);
  NUMM.forEach(([name, text]) => { if (text === JSON.stringify(v)) return; const r = run(mutate(path, text)); res.mutationsRun++; res.byStage[r.stage] = (res.byStage[r.stage] || 0) + 1;
    if (r.stage === 'ACCEPT') res.accepted.push({ path: path.join('.'), mut: name, text, orig: v }); }); });
res.acceptedHuge = res.accepted.filter((a) => /^(p|n)(1e300|1\.06e308|max|1e20|2\^53)$/.test(a.mut));
res.acceptedByField = {}; res.accepted.forEach((a) => { const f = a.path.replace(/\.\d+/g, '.#'); (res.acceptedByField[f] = res.acceptedByField[f] || new Set()).add(a.mut); });
Object.keys(res.acceptedByField).forEach((f) => res.acceptedByField[f] = Array.from(res.acceptedByField[f]).join(','));
fs.writeFileSync(__dirname + '/../vv-fuzz2z2.' + TAG + '.json', JSON.stringify(res, null, 1));
console.log(TAG, 'md5', MD5, 'numeric leaves', L.length, 'mutations', res.mutationsRun, JSON.stringify(res.byStage), 'acceptedHuge', res.acceptedHuge.length);
const hf = {}; res.acceptedHuge.forEach((a) => { const f = a.path.replace(/\.\d+/g, '.#'); hf[f] = (hf[f] || '') + a.mut + ' '; }); Object.keys(hf).forEach((f) => console.log('  HUGE-ACCEPT', f, '<-', hf[f]));
