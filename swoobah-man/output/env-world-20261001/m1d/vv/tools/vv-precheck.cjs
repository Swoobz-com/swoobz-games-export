/* classify every browser case at validator level first (fast); mismatches to my expectation are listed */
const C = require('./vv-cases2.cjs'); const { make } = require('./vv-vm.cjs'); const V = make(); const fs = require('fs');
const rows = []; let mism = 0;
C.cases.forEach((c) => { let txt; try { txt = c.build(); } catch (e) { rows.push({ n: c.n, err: 'build ' + e.message }); return; }
  let st = 'validated', msg = '';
  try { const man = JSON.parse(txt); try { V.validateManifest(man, 'ztest'); (man.vents || []).forEach((v) => V.parseVent({ idx: 1 }, v)); (man.events || []).forEach((e) => V.parseEvent({ idx: 1 }, e)); (man.masks || []).filter((m) => m.kind === 'lava').forEach((m) => V.parsePool(man, m.id)); } catch (e) { st = 'REJECT'; msg = String(e.message).slice(0, 90); } } catch (e) { st = 'JSONERR'; msg = e.message.slice(0, 60); }
  const got = st === 'validated' ? 'accept' : 'drop'; const ok = got === c.e; if (!ok) mism++; rows.push({ n: c.n, exp: c.e, vm: got, msg, ok }); });
rows.filter((r) => !r.ok).forEach((r) => console.log('VM-MISMATCH', JSON.stringify(r)));
console.log('cases', rows.length, 'vm mismatches vs my expectation', mism); fs.writeFileSync(__dirname + '/../vv-precheck.json', JSON.stringify(rows, null, 1));
