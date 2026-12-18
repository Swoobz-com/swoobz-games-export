const L = require('./vv-m1d-pagefaults.cjs'); const { H, fs, MD5, TAG, ROI, INDEX3, router3, ENGINE, setup } = L;
const TERM = '(function(){var E=window.SwoobahEnvWorld;if(!E)return false;var c=E.census();return !!(c.ready||c.failed)&&c.zones.every(function(z){return z.ready||z.failed;});})()';
const cfgN = (n) => n === 1 ? { index: H.INDEX1 } : n === 2 ? { index: H.INDEX2, man: JSON.stringify(H.shifted()) } : { index: INDEX3, man: JSON.stringify(H.shifted()), router: router3 };
async function shot(br, n, c, rm) {
  const base = cfgN(n); const wrapRouter = base.router; const delayPlate = c.plateDelay;
  let manX = base.man, routerX = wrapRouter, z1manX;
  if (c.refDrop === 'zone1') z1manX = null; else if (c.refDrop === 'ztest') manX = undefined; else if (c.refDrop === 'ztest3') routerX = async (u, r) => (u === 'assets/env-world/ztest3/manifest.json' ? { status: 404, body: 'no' } : wrapRouter(u, r));
  const o = await H.open(br, 'desktop', c.query === undefined ? '?env=new' : c.query, { nowait: true, rm, index: c.indexNull ? null : base.index, man: manX, z1man: z1manX, router: routerX, engine: c.noEngine ? undefined : ENGINE,
    onNewDoc: setup(c.fault || 'return false;', Object.assign({}, c.extra || {})) + (delayPlate ? ';window.__plateDelay=' + delayPlate : '') });
  const t0 = Date.now(); let term = false;
  while (Date.now() - t0 < (c.waitMs || 15000)) { term = await o.page.evaluate(TERM).catch(() => false); if (term) break; await H.sleep(250); }
  await H.sleep(400);
  const st = await o.page.evaluate(() => { const E = window.SwoobahEnvWorld, cn = E ? E.census() : null; return { cbs: window.__cbs, ready: cn && cn.ready, failed: cn && cn.failed && String(cn.failed).slice(0, 110), guard: cn && cn.lantern.guard, zones: cn ? cn.zones.map((z) => z.id + ':' + (z.ready ? 'ready' : 'DROP(' + String(z.failed).slice(0, 50) + ')')) : null, mode: window.__envMode && window.__envMode(), waiters: window.__waitersQueued || 0 }; });
  let pics = [], sn = null;
  if (c.pix !== false && (st.ready || st.mode === 'old' || !st.ready)) { try { await H.settle(o.page, 'desktop'); await H.sniffReset(o.page); for (const T of [1500, 7000]) { await H.pinAt(o.page, T); pics.push(await H.grab(o.page, ROI)); } sn = await H.sniff(o.page); } catch (e) { st.pixErr = e.message.slice(0, 80); } }
  await o.page.close();
  return Object.assign(st, { term, pics, sn, errs: o.errs.filter((e) => !/Failed to load resource/.test(e)).map((e) => e.slice(0, 110)).slice(0, 6) });
}
module.exports = { shot, cfgN };
