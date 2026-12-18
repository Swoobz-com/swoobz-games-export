/* B2 watchdog (M1d m-2): the hangs v7d left in limbo, on the shipped engine with LOAD_STALL_MS patched 30000 -> 200 IN MEMORY (the file is untouched; md5 asserted by hang-env).
 * Terminal invariant: the callback fires exactly once, ready XOR failed, no throw / unhandled / uncaught; a per-zone hang drops only that zone; a LATE settle after the timeout is a no-op
 * (no second callback, the zone stays dropped, its late bitmap is closed). */
const { makeEnv, MD5 } = require('./hang-env.cjs'); const { zonesN, ALLHOOKS, compose } = require('./vv-m1d-zones.cjs'); const fs = require('fs');
let unhandled = []; process.on('unhandledRejection', (e) => unhandled.push(String(e && e.message || e).slice(0, 80)));
const STALL = (s) => { const r = s.replace(/LOAD_STALL_MS = \d+;/, 'LOAD_STALL_MS = 200;'); if (r === s) throw new Error('stall const anchor'); return r; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let root0 = null;
const zimg = (tid, s) => s && s._src && s._src.indexOf('/' + tid + '/') >= 0;
const C = [
  ['buildStatic: createImageBitmap never settles', (tid) => ({ cib: (n, s) => (!s._src && root0.__where === 'buildStatic' && root0.__wz === tid) ? 'never' : 'ok' }), 'drop'],
  ['buildStatic: createImageBitmap settles LATE (after the timeout)', (tid) => ({ cib: (n, s) => (!s._src && root0.__where === 'buildStatic' && root0.__wz === tid) ? 'late' : 'ok' }), 'drop'],
  ['zone image bitmap never settles', (tid) => { let k = 0; return { cib: (n, s) => (zimg(tid, s) && ++k === 3) ? 'never' : 'ok' }; }, 'drop'],
  ['zone image bitmap settles LATE', (tid) => { let k = 0; return { cib: (n, s) => (zimg(tid, s) && ++k === 3) ? 'late' : 'ok' }; }, 'drop'],
  ['zone image never answers', (tid) => ({ img: (u) => u.indexOf('/' + tid + '/layers/') >= 0 ? 'noanswer' : null }), 'drop'],
  ['zone manifest XHR never answers', (tid) => ({ xhr: (u) => u.indexOf('/' + tid + '/manifest.json') >= 0 ? 'noanswer' : null }), 'drop'],
  ['sprites: createImageBitmap never settles', () => ({ cib: (n, s) => (!s._src && root0.__where === 'buildSprites') ? 'never' : 'ok' }), 'closed', true],
  ['sprites: createImageBitmap settles LATE', () => ({ cib: (n, s) => (!s._src && root0.__where === 'buildSprites') ? 'late' : 'ok' }), 'closed', true],
  ['plate never answers', () => ({ img: (u) => u === 'plate.png' ? 'noanswer' : null }), 'closed', true],
  ['zones.json never answers', () => ({ xhr: (u) => u === 'assets/env-world/zones.json' ? 'noanswer' : null }), 'closed', true],
  ['control: healthy load', () => ({}), 'ready', true],
];
(async () => {
  const rows = []; let bad = 0;
  for (const n of [1, 2]) for (const [name, mk, exp, global] of C) for (const tid of (global ? ['zone1'] : ['zone1', 'ztest'].slice(0, n))) {
    unhandled.length = 0;
    const e = makeEnv({ zones: zonesN(n), patch: compose(ALLHOOKS, STALL), fault: mk(tid) }); root0 = e.root; root0.__where = ''; root0.__wz = '';
    const r = await e.run(); await sleep(3000); for (let i = 0; i < 20; i++) { e.flush(); await sleep(5); }
    const c = e.E.census(); const cbs = r.cbs;
    const zs = c.zones.map((z) => z.id + ':' + (z.ready ? 'ready' : 'DROP'));
    const term = cbs.length === 1 && ((e.E.ready() && cbs[0] === true && c.failed == null) || (!e.E.ready() && c.failed != null && cbs[0] === false)) && !unhandled.length && !r.uncaught.length && !r.threwOutOfLoad;
    let ok = term, why = term ? '' : 'NOT TERMINAL cbs=' + JSON.stringify(cbs) + ' ready=' + e.E.ready() + ' failed=' + c.failed + ' unh=' + unhandled[0] + ' unc=' + r.uncaught[0];
    if (term) {
      if (exp === 'closed' || (exp === 'drop' && n === 1)) { if (e.E.ready()) { ok = false; why = 'expected fail-closed'; } }
      else if (exp === 'drop') { if (!e.E.ready()) { ok = false; why = 'expected the other zone kept'; } else c.zones.forEach((z) => { if ((z.id === tid) === z.ready) { ok = false; why = 'wrong zone state ' + zs.join(','); } }); }
      else if (exp === 'ready' && !e.E.ready()) { ok = false; why = 'expected ready'; }
    }
    if (/LATE/.test(name) && !(root0.__closed >= 1)) { ok = false; why += ' late bitmap not closed'; }
    if (!ok) bad++;
    rows.push({ n, tid, name, exp, ok, why, cbs, ready: e.E.ready(), failed: c.failed && String(c.failed).slice(0, 110), zones: zs, lateClosed: root0.__closed || 0, readyInCensus: c.zones.filter((z) => z.ready).length });
  }
  fs.writeFileSync(__dirname + '/../../hang-vm' + (process.env.OUTTAG || '') + '.json', JSON.stringify({ md5: MD5, stallPatchedMs: 200, rows }, null, 1));
  console.log('ENGINE ' + MD5.slice(0, 8) + ' rows ' + rows.length + ' fail ' + bad);
  rows.forEach((r) => console.log((r.ok ? 'ok   ' : 'FAIL ') + 'n' + r.n + ' ' + r.tid + ' ' + r.name + ' -> ' + JSON.stringify(r.cbs) + ' ' + r.zones.join(',') + (r.lateClosed ? ' closed=' + r.lateClosed : '') + ' ' + (r.why || '') + ' | ' + (r.failed || '')));
})().catch((e) => { console.error('FATAL', e); process.exit(1); });
