/* VEROTTY r3 S9 detail. node s9.cjs  -> ../s9.json. Arms: NEW (b4f4499a worktree), OLD (2ae2f520 snapshot), DEF (default url).
 * Throw injected as first statement of buildSprites, window.__thr = page clock at throw. LOAD_STALL_MS 4000 for both builds. */
const L = require('./vlib.cjs'), { cmpPage } = require('./cmplib.cjs'), fs = require('fs'), path = require('path');
const NEWSRC = fs.readFileSync(path.join(L.WT, 'js/envworld.js'), 'utf8'), OLDSRC = fs.readFileSync(path.join(L.ENV, 'b2/run4/source-snapshot/envworld.2ae2f520.js'), 'utf8');
const mk = (s, w) => { const p = s.replace('var LOAD_STALL_MS = ' + (w || 410000) + ';', 'var LOAD_STALL_MS = 4000;'); if (p === s) throw new Error('stall patch'); const t = p.replace('function buildSprites(done, failed, progress) {', 'function buildSprites(done, failed, progress) { window.__thr = performance.now(); throw new Error("inject-sprites");'); if (t === p) throw new Error('throw patch'); return t; };
const HOOK = () => { let v; window.__cb = []; window.__con = []; ['error', 'warn', 'log'].forEach((k) => { const o = console[k]; console[k] = function () { window.__con.push([Math.round(performance.now()), k, Array.prototype.join.call(arguments, ' ').slice(0, 200)]); return o.apply(console, arguments); }; });
  Object.defineProperty(window, 'SwoobahEnvWorld', { configurable: true, get() { return v; }, set(x) { v = x; if (x && x.load) { const l = x.load; x.load = function (cb) { return l.call(this, function (ok) { window.__cb.push([Math.round(performance.now()), ok]); return cb && cb.apply(this, arguments); }); }; } } });
  window.__tm = { live: new Set(), total: 0 }; const st = window.setTimeout, ct = window.clearTimeout; window.setTimeout = function (fn, ms) { const a = Array.prototype.slice.call(arguments, 2); if (!/envworld\.js/.test(String(new Error().stack))) return st.apply(this, [fn, ms].concat(a)); const id = st.apply(this, [function () { window.__tm.live.delete(id); return fn.apply(this, arguments); }, ms].concat(a)); window.__tm.live.add(id); window.__tm.total++; return id; };
  window.clearTimeout = function (id) { window.__tm.live.delete(id); return ct.call(this, id); }; };
const PINS = [0, 4200, 7000, 24382];
async function arm(browser, cmp, name, src) {
  const o = { name }; const q = src ? '?env=new' : '';
  const { page, errs, reqs } = await L.open(browser, 'desktop', q, src ? { engine: src } : 'v7', { noEnvWait: true, onNewDoc: src ? HOOK : null });
  await L.sleep(2500);
  o.errs = errs.slice(0, 6); o.envReq = reqs.filter((r) => /env-world|envworld/.test(r)).length;
  if (src) o.st = await page.evaluate(() => { const E = window.SwoobahEnvWorld, c = E.census(); return { ready: c.ready, failed: c.failed && String(c.failed).slice(0, 160), settled: c.settled, inflight: c.inflight, zonesReady: c.zones.map((z) => z.ready) }; });
  if (src) o.t = await page.evaluate(() => ({ thr: Math.round(window.__thr), cbs: window.__cb, live: window.__tm.live.size, total: window.__tm.total, con: window.__con.filter((c) => /EnvWorld|inject|sprites/.test(c[2])), mode: window.__envMode() }));
  await L.settle(page, 'desktop'); const F = [];
  for (const T of PINS) { await page.evaluate(() => window.pinDrift(1234)); await L.sleep(150); await L.quiet(page); F.push(await page.evaluate("document.getElementById('screen').toDataURL('image/png')")); }
  o.F = F; o.errsAfter = errs.slice(0, 6); await page.close(); return o;
}
const R911 = fs.readFileSync(path.join(L.ENV, 'b2/run3/source-snapshot/envworld.911f7ebe.js'), 'utf8'); module.exports = { R911, arm, mk, NEWSRC, OLDSRC, PINS };
