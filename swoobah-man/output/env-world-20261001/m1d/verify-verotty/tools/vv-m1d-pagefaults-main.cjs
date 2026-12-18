/* verotty M1d line 1 (real pages): the named steps + more. Baselines: healthy n-zone pages and the old board (default URL). */
const { shot, cfgN } = require('./vv-m1d-pagefaults-run.cjs'); const L = require('./vv-m1d-pagefaults.cjs'); const { H, fs, ROI, TAG, MD5 } = L;
const out = { md5: MD5, tag: TAG, rows: [] };
const tg = (id) => 'var a0=a&&a[0]; return !!a0 && (a0.id==="' + id + '" || (Array.isArray(a0) && a0.some(function(z){return z.id==="' + id + '";})));';
const hookFor = (nm, id) => 'if (name==="' + nm + '") { ' + tg(id) + ' } return false;';
const CASES = [];
const add = (name, n, tid, c, exp) => CASES.push(Object.assign({ name, n, tid, exp }, c));
for (const n of [1, 2, 3]) {
  const ids = ['zone1', 'ztest', 'ztest3'].slice(0, n);
  const targets = n === 1 ? ['zone1'] : [ids[0], ids[n - 1]];
  for (const tid of targets) {
    add('buildStatic throws', n, tid, { fault: hookFor('buildStatic', tid) }, 'drop');
    add('buildStatic: getContext null', n, tid, { fault: 'return false;', extra: { ctxNull: 'if (W.__fired) return false; if (W.__where==="buildStatic" && W.__wz==="' + tid + '") { W.__fired = 1; return true; } return false;' } }, 'drop');
    add('buildStatic: createImageBitmap throws', n, tid, { fault: 'return false;', extra: { cib: 'if (W.__cf) return "ok"; if (!(s instanceof Image) && W.__where==="buildStatic" && W.__wz==="' + tid + '") { W.__cf = 1; return "throw"; } return "ok";' } }, 'drop');
    add('plate waiter throws (plate held 2.5 s)', n, tid, { fault: 'if (name==="go") { ' + tg(tid) + ' } return false;', plateDelay: 2500 }, 'drop');
    add('assembleZone throws inside a held-plate waiter', n, tid, { fault: hookFor('assembleZone', tid), plateDelay: 2500 }, 'drop');
    add('buildStatic throws inside a held-plate waiter', n, tid, { fault: hookFor('buildStatic', tid), plateDelay: 2500 }, 'drop');
  }
  add('control: held plate, no fault', n, ids[n - 1], { fault: 'return false;', plateDelay: 2500 }, 'ready');
  add('buildSprites throws', n, ids[0], { fault: 'return name==="buildSprites";' }, 'closed');
  add('sprites: createImageBitmap rejects', n, ids[0], { fault: 'return false;', extra: { cib: 'if (W.__cf) return "ok"; if (W.__where==="buildSprites" && !(s instanceof Image)) { W.__cf = 1; return "reject"; } return "ok";' } }, 'closed');
  add('sprites: createImageBitmap throws', n, ids[0], { fault: 'return false;', extra: { cib: 'if (W.__cf) return "ok"; if (W.__where==="buildSprites" && !(s instanceof Image)) { W.__cf = 1; return "throw"; } return "ok";' } }, 'closed');
  add('sprites: getContext null', n, ids[0], { fault: 'return false;', extra: { ctxNull: 'if (W.__fired) return false; if (W.__where==="buildSprites") { W.__fired = 1; return true; } return false;' } }, 'closed');
  add('planAudit always throws', n, ids[0], { fault: 'return name==="planAudit";' }, 'closed');
  add('lanternGuard: lanternAlpha removed', n, ids[0], { fault: 'if (name==="lanternGuard") { delete window.SwoobahBoardXL.lanternAlpha; } return false;' }, 'ready');
  add('lanternGuard: lanternAlpha throws', n, ids[0], { fault: 'if (name==="lanternGuard") { window.SwoobahBoardXL.lanternAlpha = function(){ throw new Error("vv"); }; } return false;' }, 'closed');
  add('createImageBitmap missing for the page', n, ids[0], { fault: 'return false;', extra: { noCib: true } }, 'closed');
}
module.exports = { CASES, out, ROI, H, fs, shot, cfgN, TAG };
