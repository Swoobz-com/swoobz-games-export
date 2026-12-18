/* verotty M1d: the late fail-closed page differs from HEAD's board at the FIRST pin only (108,990 px, level 29; vv-n1noise.json). Is it a transient (HEAD's lazy board caches that never got their frames,
 * because the env's load work ran first and the page is then pinned) or a persistent residue? Per page: pin 1500 three times in a row, then 7000, then 1500 again. Pages: default URL and the REAL late
 * fail-closed page (n=1, buildSprites throws), each with 0 ms and 6000 ms of free-running board time before settle/pin. */
const L = require('./vv-m1d-pagefaults.cjs'); const { H, fs, ROI, ENGINE, setup } = L;
const TERM = '(function(){var E=window.SwoobahEnvWorld;if(!E)return false;var c=E.census();return !!(c.ready||c.failed)&&c.zones.every(function(z){return z.ready||z.failed;});})()';
async function page(br, def, W) {
  const o = await H.open(br, 'desktop', def ? '' : '?env=new', { nowait: true, index: H.INDEX1, engine: ENGINE, onNewDoc: setup(def ? 'return false;' : 'return name==="buildSprites";', {}) });
  const t0 = Date.now(); while (!def && Date.now() - t0 < 20000) { if (await o.page.evaluate(TERM).catch(() => false)) break; await H.sleep(250); }
  await H.sleep(400 + W); await H.settle(o.page, 'desktop'); const g = [];
  for (const T of [1500, 1500, 1500, 7000, 1500]) { await H.pinAt(o.page, T); g.push(await H.grab(o.page, ROI)); }
  const mode = await o.page.evaluate('window.__envMode ? window.__envMode() : "n/a"'); await o.page.close(); return { g, mode };
}
const cmp = (a, b) => a.g.map((p, i) => { const q = H.diff(p.zone1, b.g[i].zone1); return q.px + '/L' + q.max; });
(async () => {
  await H.startServer(); let br; const out = { rows: [] };
  try { br = await H.launch();
    for (const W of [0, 6000]) { const D = await page(br, true, W), G = await page(br, false, W), D2 = await page(br, true, W);
      const within = (X) => X.g.map((p, i) => { const q = H.diff(X.g[1].zone1, p.zone1); return q.px + '/L' + q.max; });      /* run2: each pin vs the SAME page's 2nd pin 1500 (steady) */
      const rows = [['default vs default again', cmp(D, D2)], ['default vs REAL late fail-closed', cmp(D, G)], ['WITHIN default: each pin vs its own 2nd pin', within(D)], ['WITHIN late fail-closed: each pin vs its own 2nd pin', within(G)]];
      for (const [n, v] of rows) { out.rows.push({ W, n, seq: '1500,1500,1500,7000,1500', px: v }); console.log('free-running ' + W + ' ms | ' + n + ' | mode ' + G.mode + ' | ' + JSON.stringify(v)); }
    }
  } finally { if (br) await br.close(); H.stopServer(); fs.writeFileSync(__dirname + '/../g5-n1late' + (process.env.OUTTAG || '') + '.json', JSON.stringify(out, null, 1)); }
})().catch((e) => { console.error('FATAL', e); H.stopServer(); process.exit(1); });
