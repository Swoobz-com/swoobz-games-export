/* verotty M1d: is the pin-1 difference of a LATE fail-closed page a residue of the engine, or board wall-clock state? Reference = zones.json 404 at once.
 * Controls: the same early page again (self noise) and zones.json 404 DELAYED by D ms (the engine does nothing in between). If the delayed 404 reproduces the difference, no engine code is involved. */
const L = require('./vv-m1d-pagefaults.cjs'); const { H, fs, ROI, ENGINE, setup, TAG } = L;
const TERM = '(function(){var E=window.SwoobahEnvWorld;if(!E)return false;var c=E.census();return !!(c.ready||c.failed);})()';
async function one(br, D, Q) {
  const router = D ? async (u) => { if (u === 'assets/env-world/zones.json') { await H.sleep(D); return { status: 404, body: 'no' }; } } : undefined;
  const o = await H.open(br, 'desktop', Q === undefined ? '?env=new' : Q, { nowait: true, index: null, router, engine: ENGINE, onNewDoc: setup('return false;', {}) });
  const t0 = Date.now(); while (Q !== "" && Date.now() - t0 < 20000) { if (await o.page.evaluate(TERM).catch(() => false)) break; await H.sleep(250); }
  await H.sleep(400); await H.settle(o.page, 'desktop'); const pics = [];
  for (const T of [1500, 7000]) { await H.pinAt(o.page, T); pics.push(await H.grab(o.page, ROI)); }
  const mode = await o.page.evaluate('window.__envMode ? window.__envMode() : "n/a"'); await o.page.close(); return { pics, mode };
}
const d = (a, b) => a.pics.map((p, i) => (function(q){return q.px+"/L"+q.max;})(H.diff(p.zone1, b.pics[i].zone1)));
(async () => {
  await H.startServer(); let br; const out = { rows: [] };
  try { br = await H.launch(); const Rdef = await one(br, 0, ""), R0 = await one(br, 0), R0b = await one(br, 0), R1 = await one(br, 1500), R2 = await one(br, 3000), R2b = await one(br, 3000);
    const rows = [['early vs early (self noise)', d(R0, R0b)], ['early vs 404 delayed 1500 ms', d(R0, R1)], ['early vs 404 delayed 3000 ms', d(R0, R2)], ['delayed 3000 vs delayed 3000', d(R2, R2b)]];
    const M = require('./vv-m1d-pagefaults-main.cjs'); const bs = M.CASES.find((q) => q.n === 1 && q.name === 'buildSprites throws'); const RS = await M.shot(br, 1, bs); rows.push(['DEFAULT URL (env off) vs early fail-closed', d(Rdef, R0)], ['DEFAULT URL vs REAL late fail-closed', d(Rdef, RS)], ['early vs REAL late fail-closed (n=1 buildSprites throws, mode ' + RS.mode + ')', d(R0, RS)], ['delayed 1500 vs REAL late fail-closed', d(R1, RS)]);
    for (const [n, v] of rows) { out.rows.push({ n, px: v }); console.log(n, JSON.stringify(v), 'modes', R0.mode, R1.mode, R2.mode); }
  } finally { if (br) await br.close(); H.stopServer(); fs.writeFileSync(__dirname + '/../vv-n1noise.json', JSON.stringify(out, null, 1)); }
})().catch((e) => { console.error('FATAL', e); H.stopServer(); process.exit(1); });
