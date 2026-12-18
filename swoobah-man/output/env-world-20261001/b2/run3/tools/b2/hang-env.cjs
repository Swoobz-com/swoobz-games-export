/* B2 run 3 copy (mock Image counts a cleared src, mock XHR has abort()); verotty M1d: a full-load vm environment. The SHIPPED envworld.js (md5 asserted) runs against a mock DOM (Image, XHR, OffscreenCanvas,
 * createImageBitmap) that I control per call; private functions are exposed through an in-memory patch. The artifact is never written. */
const fs = require('fs'), vm = require('vm'), crypto = require('crypto');
const WT = 'C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man';
const SRCPATH = process.env.VVSRC || (WT + '/js/envworld.js');
const SRC = fs.readFileSync(SRCPATH, 'utf8');
const MD5 = crypto.createHash('md5').update(SRC).digest('hex');
const WANT = process.env.VVMD5 || 'bec92b17259922372bfab3151071be05';
if (MD5 !== WANT) throw new Error('artifact md5 ' + MD5 + ' != ' + WANT);
const MAN1 = JSON.parse(fs.readFileSync(WT + '/assets/env-world/zone1/manifest.json', 'utf8'));
const tail = 'root.SwoobahEnvWorld = api;';
if (SRC.split(tail).length !== 2) throw new Error('tail anchor');
const EXPOSE = tail + ' root.__vv = { validateManifest: validateManifest, loadZone: loadZone, buildSprites: buildSprites, buildStatic: buildStatic, assembleZone: assembleZone, planAudit: planAudit, planZones: planZones, lanternGuard: lanternGuard, S: S, zoneRelease: zoneRelease, zoneReach: zoneReach, parseEvent: parseEvent, getActive: function () { return active; }, drawBack: drawBack, drawMid: drawMid, drawFront: drawFront };';
function dimsOf(man, rel) { let r = null; const f = (a) => (a || []).forEach((e) => { if (e.file === rel) r = e; (e.flowExclude || []).forEach((x) => { if (x.file === rel) r = x; }); }); f(man.cleanPatches); f(man.masks); f(man.layers); return r; }
function mkCtxFactory() {
  return (cv) => { const st = { canvas: cv, globalAlpha: 1 }; return new Proxy(st, { get(t, k) { if (k in t) return t[k];
    if (k === 'getImageData') return (x, y, w, h) => ({ data: new Uint8ClampedArray(Math.max(1, w * h * 4)).fill(255), width: w, height: h });
    if (k === 'createImageData') return (w, h) => ({ data: new Uint8ClampedArray(Math.max(1, w * h * 4)), width: w, height: h });
    if (/^create(Radial|Linear|Conic)Gradient$/.test(String(k))) return () => ({ addColorStop() {} });
    if (k === 'createPattern') return () => ({}); if (k === 'measureText') return () => ({ width: 1 }); return function () {}; }, set(t, k, v) { t[k] = v; return true; } }); };
}
function makeEnv(cfg) {
  cfg = cfg || {};
  const logs = { err: [], warn: [], log: [] };
  const con = { log: (...a) => logs.log.push(a.join(' ')), warn: (...a) => logs.warn.push(a.join(' ')), error: (...a) => logs.err.push(a.map(String).join(' ')) };
  const pending = { img: [], xhr: [] }; const uncaught = [];
  const F = cfg.fault || {};
  const zones = cfg.zones || [{ id: 'zone1', man: MAN1 }];
  const files = { 'assets/env-world/zones.json': cfg.indexText || JSON.stringify({ version: 1, zones: zones.map((z) => ({ id: z.id, manifest: z.id + '/manifest.json' })) }) };
  zones.forEach((z) => { files['assets/env-world/' + z.id + '/manifest.json'] = typeof z.man === 'string' ? z.man : JSON.stringify(z.man); });
  let cibN = 0; const cibLog = []; const mkCtx = mkCtxFactory();
  class OffscreenCanvas { constructor(w, h) { this.width = w; this.height = h; } transferToImageBitmap() { return { width: this.width, height: this.height, close() {} }; } getContext() { if (F.getContext && F.getContext(this)) return null; if (F.getContextThrow && F.getContextThrow(this)) throw new Error('vv getContext boom'); return mkCtx(this); } }
  class Image { set src(u) { if (u === '' && this._src) { root.__imgCancel = (root.__imgCancel || 0) + 1; this._src = u; return; } this._src = u; pending.img.push(this); } get src() { return this._src; } }   /* run 3: a cleared src (cancel) is counted, never answered */
  class XMLHttpRequest { abort() { this._aborted = true; root.__xab = (root.__xab || 0) + 1; const i = pending.xhr.indexOf(this); if (i >= 0) pending.xhr.splice(i, 1); } open(m, u) { if (F.xhrOpenThrow && F.xhrOpenThrow(u)) throw new Error('vv open boom'); this.u = u; } send() { pending.xhr.push(this); } }
  const root = { console: con, performance: { now: () => 0 }, OffscreenCanvas, Image, XMLHttpRequest, ImageData: class { constructor(d, w, h) { this.data = d; this.width = w; this.height = h; } },
    matchMedia: () => ({ matches: !!cfg.reduced, addEventListener() {} }), setTimeout, setImmediate };
  const LMIN = 0.05, LMAX = 0.15, MUL = 1.618034;
  const B = { view: { x: 0, y: 0, scale: 1, baseW: 1600, baseH: 900 }, PLATE_SRC: 'plate.png', PLATE_W: 2752, PLATE_H: 1536, LANTERN_BREATH_MIN: LMIN, LANTERN_BREATH_MAX: LMAX, MOVE: { cols: 57, rows: 29 }, LANTERNS: [], MAP: [], LAVA: [],
    lanternAlpha: function (t, p) { if (cfg.reduced) return (LMIN + LMAX) / 2; const a = 0.5 - 0.5 * Math.cos((t / 2600 + p) * 6.2832), b = 0.5 - 0.5 * Math.cos((t / 1300 + p * MUL) * 6.2832); const k = 0.62 * a + 0.38 * b; return LMIN + (LMAX - LMIN) * k; },
    laneAt: () => false, moveToCanvas: (i, j) => [i, j], ready: () => true, screenToCell: () => [0, 0], draw() {}, drawBoardMarks() {}, unitToCanvas: (x, y) => [x, y] };
  if (cfg.B) cfg.B(B);
  root.SwoobahBoardXL = B; root.window = root;
  root.createImageBitmap = F.noCib ? undefined : function (src) { const n = ++cibN; const mode = F.cib ? F.cib(n, src) : 'ok'; cibLog.push([n, src && (src.width || src.naturalWidth), mode]);
    if (mode === 'throw') throw new Error('vv cib throw ' + n); if (mode === 'reject') return Promise.reject(new Error('vv cib reject ' + n));
    if (mode === 'never') return new Promise(() => {}); if (mode === 'late') return new Promise((r) => setTimeout(() => r({ width: 1, height: 1, close() { root.__closed = (root.__closed || 0) + 1; }, _n: n, late: true }), 1500)); return Promise.resolve({ width: src.width || src.naturalWidth || 1, height: src.height || src.naturalHeight || 1, close() {}, _n: n }); };
  let src = SRC.replace(tail, EXPOSE);
  if (cfg.patch) { const p = cfg.patch(src); if (p === src) throw new Error('vv patch did not change the source'); src = p; }
  vm.runInContext(src, vm.createContext(root), { filename: 'envworld.v7d.vv.js' });
  const E = root.SwoobahEnvWorld, V = root.__vv;
  function flush() {
    const xs = pending.xhr.splice(0), ims = pending.img.splice(0);
    xs.forEach((x) => { const u = x.u; const f = F.xhr ? F.xhr(u) : null;
      if (f === 'noanswer') return;
      if (f === 'error') { x.onerror && x.onerror(); return; }
      x.status = f && f.status !== undefined ? f.status : (files[u] !== undefined ? 200 : 404); x.responseText = f && f.text !== undefined ? f.text : (files[u] || '');
      try { x.onload && x.onload(); } catch (e) { uncaught.push('xhr onload: ' + e.message); } });
    ims.forEach((im) => { const u = im._src; const f = F.img ? F.img(u) : null; if (f === 'noanswer') return; if (f === 'hold') { pending.img.push(im); return; }
      if (f === 'error') { im.onerror && im.onerror(); return; }
      let d = null; zones.forEach((z) => { const pre = 'assets/env-world/' + z.id + '/'; if (u.indexOf(pre) === 0) d = dimsOf(typeof z.man === 'string' ? JSON.parse(z.man) : z.man, u.slice(pre.length)) || d; });
      if (u === 'plate.png') { im.naturalWidth = 2752; im.naturalHeight = 1536; } else { im.naturalWidth = (d && d.w) || 16; im.naturalHeight = (d && d.h) || 16; }
      im.width = im.naturalWidth; im.height = im.naturalHeight; try { im.onload && im.onload(); } catch (e) { uncaught.push('img onload: ' + e.message); } });
    return xs.length + ims.length;
  }
  const tick = () => new Promise((r) => setImmediate(r));
  async function run(maxRounds) {
    const cbs = []; let sync = null;
    try { E.load((ok) => cbs.push(ok)); } catch (e) { sync = e.message; }
    for (let i = 0; i < (maxRounds || 40); i++) { const n = flush(); await tick(); await tick(); await tick(); if (!n && !pending.xhr.length && !pending.img.length) break; }
    await tick(); await tick();
    const c = E.census();
    return { cbs, threwOutOfLoad: sync, ready: E.ready(), failed: c.failed, guard: c.lantern.guard, zones: c.zones.map((z) => z.id + ':' + (z.ready ? 'ready' : 'DROP(' + String(z.failed).slice(0, 80) + ')')), errs: logs.err.slice(), cib: cibLog.slice(), uncaught: uncaught.slice(), V, E, logs };
  }
  return { run, flush, V, E, B, root, logs, pending, files };
}
module.exports = { makeEnv, MAN1, MD5, SRC, WT };
