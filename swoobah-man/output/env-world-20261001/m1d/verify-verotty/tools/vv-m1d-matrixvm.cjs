/* verotty M1d line 6: my 169-case matrix (+ the 30 c4 cases) through the full-load vm, once per engine (VVSRC/VVMD5/VVTAG), for a v7c-vs-v7d differential on accept/drop.
 * Browser pixel checks of the same lists run separately in vv-faults.cjs; this one is the fast differential. NODE_PATH must reach puppeteer-core (the case lists import the page lib). */
const { makeEnv, MAN1, MD5 } = require('./vv-m1d-env.cjs'); const fs = require('fs'); const TAG = process.env.VVTAG || 'v7d';
const lists = [[process.env.VVLISTTAG || 'm', process.env.VVLIST || './vv-cases2.cjs']];
const rows = []; let unh = []; process.on('unhandledRejection', (e) => unh.push(String(e && e.message || e).slice(0, 60)));
(async () => {
  for (const [tag, mod] of lists) {
    const C = require(mod); delete require.cache[require.resolve(mod)];
    const cases = C.cases; for (let i = 0; i < cases.length; i++) {
      const c = cases[i]; let txt; try { txt = c.build(); } catch (e) { rows.push({ list: tag, i, n: c.n, e: c.e, outcome: 'buildfail ' + e.message.slice(0, 60) }); continue; }
      unh = []; const e = makeEnv({ zones: [{ id: 'zone1', man: MAN1 }, { id: 'ztest', man: txt }] }); const r = await e.run();
      const zt = r.zones.find((z) => z.startsWith('ztest:')) || '', z1 = r.zones.find((z) => z.startsWith('zone1:')) || '';
      rows.push({ list: tag, i, n: c.n, e: c.e, outcome: /ready/.test(zt) ? 'accepted' : 'dropped', reason: /DROP/.test(zt) ? zt.slice(12, 100) : '', z1ok: /ready/.test(z1), term: r.cbs.length === 1 && r.uncaught.length === 0 && !unh.length, cbs: r.cbs });
    }
    console.log('list', tag, cases.length, 'done');
  }
  fs.writeFileSync(__dirname + '/../vv-matrixvm.' + TAG + '.' + lists[0][0] + '.json', JSON.stringify({ md5: MD5, tag: TAG, rows }, null, 1));
  const bad = rows.filter((r) => !r.term || !r.z1ok); console.log(TAG, MD5.slice(0, 8), 'rows', rows.length, 'accepted', rows.filter((r) => r.outcome === 'accepted').length, 'dropped', rows.filter((r) => r.outcome === 'dropped').length, 'non-terminal or zone1 lost', bad.length);
})().catch((e) => { console.error('FATAL', e); process.exit(1); });
