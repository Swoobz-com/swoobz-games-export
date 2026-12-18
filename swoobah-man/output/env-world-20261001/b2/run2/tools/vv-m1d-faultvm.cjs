/* verotty M1d line 1: fault-inject every load step in a full-load vm (mock DOM), 1/2/3 zones, target = first / middle / last zone.
 * Terminal invariant per case: load() does not throw; the callback fires EXACTLY once; ready+cb(true) XOR failed+cb(false); no unhandled rejection.
 * Env: VVSRC / VVMD5 select the engine (default v7d bec92b17); VVTAG names the output (../vv-faultvm.<tag>.json). */
const { makeEnv, MD5 } = require('./vv-m1d-env.cjs'); const { zonesN, ALLHOOKS } = require('./vv-m1d-zones.cjs'); const fs = require('fs');
const TAG = process.env.VVTAG || 'v7d';
let unhandled = []; process.on('unhandledRejection', (e) => unhandled.push(String(e && e.message || e).slice(0, 80)));
let root0 = null;
const C = [];
const add = (name, exp, mk) => C.push({ name, exp, mk });
const tgt = (ctx, a) => { const x = a && a[0]; return !!x && (x.id === ctx.tid || (Array.isArray(x) && x.some((z) => z.id === ctx.tid))); };
const hookIf = (nm) => (ctx) => ({ hook: (name, a) => name === nm && tgt(ctx, a) });
const zimg = (ctx, s) => s._src && s._src.indexOf('/' + ctx.tid + '/') >= 0;
const stat = (ctx, s) => !s._src && root0.__where === 'buildStatic' && root0.__wz === ctx.tid;
const nth = (ctx, k) => { let i = 0; return { F: { cib: (n, s) => (zimg(ctx, s) && ++i === k) ? 'throw' : 'ok' } }; };
add('buildStatic throws', 'drop', hookIf('buildStatic'));
add('assembleZone throws', 'drop', hookIf('assembleZone'));
add('waiter go throws (plate late)', 'drop', (ctx) => ({ hook: (name, a) => name === 'go' && tgt(ctx, a), plateLate: true }));
add('waiter go throws (plate early)', 'drop', (ctx) => ({ hook: (name, a) => name === 'go' && tgt(ctx, a) }));
add('assembleZone throws inside a LATE waiter', 'drop', (ctx) => ({ hook: (name, a) => name === 'assembleZone' && tgt(ctx, a), plateLate: true }));
add('buildStatic throws inside a LATE waiter', 'drop', (ctx) => ({ hook: (name, a) => name === 'buildStatic' && tgt(ctx, a), plateLate: true }));
add('buildStatic: getContext null', 'drop', (ctx) => ({ F: { getContext: () => root0.__where === 'buildStatic' && root0.__wz === ctx.tid } }));
add('buildStatic: createImageBitmap throws', 'drop', (ctx) => ({ F: { cib: (n, s) => stat(ctx, s) ? 'throw' : 'ok' } }));
add('buildStatic: createImageBitmap rejects (zone stays ready)', 'ready', (ctx) => ({ F: { cib: (n, s) => stat(ctx, s) ? 'reject' : 'ok' } }));
add('buildStatic: createImageBitmap never settles (INFO)', 'any', (ctx) => ({ F: { cib: (n, s) => stat(ctx, s) ? 'never' : 'ok' } }));
add('zone bitmaps: cib throws on the 1st image', 'drop', (ctx) => nth(ctx, 1));
add('zone bitmaps: cib throws on the 5th image', 'drop', (ctx) => nth(ctx, 5));
add('zone bitmaps: cib throws on the last image', 'drop', (ctx) => nth(ctx, 41));
add('zone bitmaps: cib rejects on one image', 'drop', (ctx) => { let i = 0; return { F: { cib: (n, s) => (zimg(ctx, s) && ++i === 7) ? 'reject' : 'ok' } }; });
add('zone bitmaps: cib rejects on every image of the zone', 'drop', (ctx) => ({ F: { cib: (n, s) => zimg(ctx, s) ? 'reject' : 'ok' } }));
add('zone image 404', 'drop', (ctx) => ({ F: { img: (u) => u.indexOf('/' + ctx.tid + '/layers/') >= 0 ? 'error' : null } }));
add('manifest 404', 'drop', (ctx) => ({ F: { xhr: (u) => u.indexOf('/' + ctx.tid + '/manifest.json') >= 0 ? { status: 404 } : null } }));
add('manifest 500', 'drop', (ctx) => ({ F: { xhr: (u) => u.indexOf('/' + ctx.tid + '/manifest.json') >= 0 ? { status: 500, text: 'x' } : null } }));
add('manifest network error', 'drop', (ctx) => ({ F: { xhr: (u) => u.indexOf('/' + ctx.tid + '/manifest.json') >= 0 ? 'error' : null } }));
add('manifest garbage JSON', 'drop', (ctx) => ({ F: { xhr: (u) => u.indexOf('/' + ctx.tid + '/manifest.json') >= 0 ? { status: 200, text: '{not json' } : null } }));
add('manifest is JSON null', 'drop', (ctx) => ({ F: { xhr: (u) => u.indexOf('/' + ctx.tid + '/manifest.json') >= 0 ? { status: 200, text: 'null' } : null } }));
add('manifest callback throws (frameUrl)', 'drop', (ctx) => ({ hook: (name) => name === 'frameUrl' && root0.__wz === ctx.tid }));
add('validateManifest throws', 'drop', (ctx) => ({ hook: (name, a) => name === 'validateManifest' && a[1] === ctx.tid }));
/* ---- global steps: the result must be failed-closed (or, where noted, ready) whatever the zone count ---- */
const G = (name, exp, mk) => add(name, exp, mk);
const inSp = () => root0.__where === 'buildSprites';
const spN = (k, mode) => () => { let i = 0; return { F: { cib: (n, s) => (!s._src && inSp() && ++i === k) ? mode : 'ok' } }; };
G('buildSprites throws', 'closed', () => ({ hook: (name) => name === 'buildSprites' }));
G('sprites: getContext null', 'closed', () => ({ F: { getContext: () => inSp() } }));
G('sprites: createImageBitmap missing', 'closed', () => ({ hook: (name) => { if (name === 'buildSprites') root0.createImageBitmap = undefined; return false; } }));
[1, 3, 5].forEach((k) => { G('sprites: cib throws on put ' + k, 'closed', spN(k, 'throw')); G('sprites: cib rejects on put ' + k, 'closed', spN(k, 'reject')); });
G('sprites: cib rejects on every put', 'closed', () => ({ F: { cib: (n, s) => (!s._src && inSp()) ? 'reject' : 'ok' } }));
G('sprites: cib never settles (INFO)', 'any', () => ({ F: { cib: (n, s) => (!s._src && inSp()) ? 'never' : 'ok' } }));
G('planAudit always throws', 'closed', () => ({ hook: (name) => name === 'planAudit' }));
add('planAudit throws when the target is present', 'drop', (ctx) => ({ hook: (name, a) => name === 'planAudit' && tgt(ctx, a) }));
G('planZones throws', 'closed', () => ({ hook: (name) => name === 'planZones' }));
G('deriveTransientWindow throws', 'closed', () => ({ hook: (name) => name === 'deriveTransientWindow' }));
add('zoneTransientCheck throws for the target', 'drop', hookIf('zoneTransientCheck'));
G('zoneTransientCheck throws for every zone', 'closed', () => ({ hook: (name) => name === 'zoneTransientCheck' }));
G('lanternAlpha removed (DRIFT, env keeps its copy)', 'ready', () => ({ B: (B) => { delete B.lanternAlpha; } }));
G('lanternAlpha returns NaN', 'ready', () => ({ B: (B) => { B.lanternAlpha = () => NaN; } }));
G('lanternAlpha throws', 'closed', () => ({ B: (B) => { B.lanternAlpha = () => { throw new Error('vv lantern'); }; } }));
G('LANTERN_BREATH_MIN/MAX removed (DRIFT)', 'ready', () => ({ B: (B) => { delete B.LANTERN_BREATH_MIN; delete B.LANTERN_BREATH_MAX; } }));
G('lanternAlpha + MIN/MAX all removed (FATAL)', 'closed', () => ({ B: (B) => { delete B.lanternAlpha; delete B.LANTERN_BREATH_MIN; delete B.LANTERN_BREATH_MAX; } }));
G('lanternAlpha is not a function (string)', 'ready', () => ({ B: (B) => { B.lanternAlpha = 'x'; } }));
G('plate 404', 'closed', () => ({ F: { img: (u) => u === 'plate.png' ? 'error' : null } }));
G('plate 404 (late)', 'closed', () => { let k = 0; return { F: { img: (u) => u === 'plate.png' ? (++k < 5 ? 'hold' : 'error') : null } }; });
G('createImageBitmap missing for the whole page', 'closed', () => ({ F: { noCib: true } }));
const IDX = (o) => ({ F: { xhr: (u) => u === 'assets/env-world/zones.json' ? (typeof o === 'string' ? { status: 200, text: o } : o) : null } });
G('zones.json 404', 'closed', () => IDX({ status: 404 })); G('zones.json 500', 'closed', () => IDX({ status: 500, text: 'x' })); G('zones.json network error', 'closed', () => ({ F: { xhr: (u) => u === 'assets/env-world/zones.json' ? 'error' : null } }));
G('zones.json garbage', 'closed', () => IDX('{oops')); G('zones.json null', 'closed', () => IDX('null')); G('zones.json {}', 'closed', () => IDX('{}')); G('zones.json zones:[]', 'closed', () => IDX('{"zones":[]}'));
G('zones.json zones:"x"', 'closed', () => IDX('{"zones":"x"}')); G('zones.json duplicate id', 'closed', () => IDX('{"zones":[{"id":"zone1","manifest":"zone1/manifest.json"},{"id":"zone1","manifest":"zone1/manifest.json"}]}'));
G('zones.json entry without manifest', 'closed', () => IDX('{"zones":[{"id":"zone1"}]}')); G('zones.json id with colon', 'closed', () => IDX('{"zones":[{"id":"zo:ne","manifest":"zone1/manifest.json"}]}'));
G('zones.json callback throws (dirOf)', 'closed', () => ({ hook: (name) => name === 'dirOf' }));
add('XHR open throws for the target manifest', 'closed', (ctx) => ({ F: { xhrOpenThrow: (u) => u.indexOf('/' + ctx.tid + '/manifest.json') >= 0 } }));
const IDS = ['zone1', 'ztest', 'ztest3'];
const globalNames = new Set(C.filter((c) => c.exp === 'closed' || c.exp === 'ready' || c.exp === 'any').filter((c) => !/target|XHR open/.test(c.name) && !/^(buildStatic|zone bitmaps|zone image|manifest|waiter|assembleZone|validateManifest)/.test(c.name)).map((c) => c.name));
function judge(c, n, t, r) {
  const term = !r.threwOutOfLoad && r.cbs.length === 1 && ((r.ready && r.cbs[0] === true && r.failed == null) || (!r.ready && r.failed != null && r.cbs[0] === false)) && !r.unh.length && !r.uncaught.length;
  let ok = term, why = term ? '' : 'NOT TERMINAL (cbs=' + JSON.stringify(r.cbs) + ' ready=' + r.ready + ' failed=' + (r.failed ? 'set' : 'null') + (r.threwOutOfLoad ? ' THREW:' + r.threwOutOfLoad : '') + (r.unh.length ? ' UNHANDLED:' + r.unh[0] : '') + (r.uncaught.length ? ' UNCAUGHT(' + r.uncaught.length + '):' + r.uncaught[0].slice(0, 60) : '') + ')';
  if (term && c.exp !== 'any') {
    const tz = IDS[t], zs = r.zones;
    if (c.exp === 'closed' || (c.exp === 'drop' && n === 1)) { if (r.ready) { ok = false; why = 'expected fail-closed, env is ready'; } }
    else if (c.exp === 'drop') { if (!r.ready) { ok = false; why = 'expected healthy zones kept, env failed: ' + String(r.failed).slice(0, 80); } else { zs.forEach((z) => { const id = z.split(':')[0], dropped = /DROP/.test(z); if ((id === tz) !== dropped) { ok = false; why = 'wrong zone state ' + z; } }); } }
    else if (c.exp === 'ready') { if (!r.ready || zs.some((z) => /DROP/.test(z))) { ok = false; why = 'expected all ready: ' + zs.join(',') + ' failed=' + r.failed; } }
  }
  return { ok, term, why };
}
(async () => {
  const rows = []; let bad = 0, info = 0;
  for (const n of [1, 2, 3]) for (const c of C) for (let t = 0; t < n; t++) {
    if (globalNames.has(c.name) && t > 0) continue;
    const ctx = { n, t, tid: IDS[t] }; const m = c.mk(ctx); unh0(); const F = Object.assign({}, m.F || {});
    if (m.plateLate) { let k = 0; F.img = (u) => (u === 'plate.png' && ++k < 5) ? 'hold' : null; }
    const e = makeEnv({ zones: zonesN(n), patch: ALLHOOKS, fault: F, B: m.B }); root0 = e.root; root0.__where = ''; root0.__wz = '';
    if (m.hook) e.root.__fault = (name, a) => { try { return m.hook(name, a); } catch (x) { return false; } };
    const r = await e.run(); r.unh = unhandled.slice(); const j = judge(c, n, t, r);
    const row = { n, t: IDS[t], name: c.name, exp: c.exp, ok: j.ok, why: j.why, cbs: r.cbs, ready: r.ready, guard: r.guard, zones: r.zones.map((z) => z.slice(0, 60)), failed: r.failed && String(r.failed).slice(0, 100), errN: r.errs.length, uncaught: r.uncaught.length };
    if (c.exp === 'any') { info++; row.info = true; } else if (!j.ok) bad++;
    rows.push(row);
  }
  fs.writeFileSync(__dirname + '/../vv-faultvm.' + TAG + '.json', JSON.stringify({ md5: MD5, tag: TAG, rows }, null, 1));
  const fails = rows.filter((r) => !r.ok && !r.info);
  console.log('ENGINE ' + MD5.slice(0, 8) + ' rows ' + rows.length + ' fail ' + fails.length + ' info-rows ' + info);
  fails.slice(0, 60).forEach((r) => console.log('FAIL n' + r.n + ' t=' + r.t + ' ' + r.name + ' :: ' + r.why));
  rows.filter((r) => r.info).forEach((r) => { if (r.n === 1 || r.n === 2) console.log('INFO n' + r.n + ' t=' + r.t + ' ' + r.name + ' cbs=' + JSON.stringify(r.cbs) + ' ready=' + r.ready); });
})().catch((e) => { console.error('FATAL', e); process.exit(1); });
function unh0() { unhandled.length = 0; }
