/* M1d (maker) MAJOR 1 in a node vm: the SHIPPED js/envworld.js (md5 asserted, env M1D_MD5) runs load() end to end against stubbed browser globals (XMLHttpRequest from disk, Image,
 * OffscreenCanvas, createImageBitmap). Only assembleZone is stubbed (a hook at its first line: it registers the zone's box, no pools / events) - the faults under test are AFTER assembly.
 * Faults are injected by in-memory hooks at the first line of buildStatic / buildSprites and at the plate-waiter push; the lantern cases change only the stub board.
 * Every case runs to "terminated" (cb fired, or 3 s pass = LIMBO). The same harness on v7c (VVCTL=1, its own anchors) is the must-fail control.
 * node m1d-fault-vm.cjs  ->  ../m1d-fault-vm.json */
const fs = require('fs'), vm = require('vm'), crypto = require('crypto'), path = require('path');
const WT = 'C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man';
const V7C = path.join(__dirname, '..', '..', '..', 'm1c', 'source-snapshot');
const CTL = process.env.VVCTL === '1';
let SRC, MD5;
if (CTL) { const f = fs.readdirSync(V7C).find((x) => /^envworld\.v7c.*\.js$/.test(x)); SRC = fs.readFileSync(path.join(V7C, f), 'utf8'); }
else SRC = fs.readFileSync(WT + '/js/envworld.js', 'utf8');
MD5 = crypto.createHash('md5').update(SRC).digest('hex');
const WANT = CTL ? '2779e7d626fb8c09b074161b9c5362b2' : process.env.M1D_MD5;
if (!WANT || MD5 !== WANT) throw new Error('md5 ' + MD5 + ' != ' + WANT);
const man1 = JSON.parse(fs.readFileSync(WT + '/assets/env-world/zone1/manifest.json', 'utf8'));
/* zone B = zone 1 shifted (the verifier's ztest), only its manifest text matters here */
function shifted(dx, dy, id) { const m = JSON.parse(JSON.stringify(man1)); m.zone = id; m.box = [m.box[0] + dx, m.box[1] + dy, m.box[2] + dx, m.box[3] + dy]; const xy = (o) => { o.x += dx; o.y += dy; };
  m.cleanPatches.forEach(xy); m.masks.forEach((k) => { xy(k); (k.flowExclude || []).forEach(xy); }); m.layers.forEach((l) => { xy(l); if (l.pivot) { l.pivot[0] += dx; l.pivot[1] += dy; } if (l.ring) xy(l.ring); });
  m.vents.forEach((v) => { xy(v); if (v.clampX) v.clampX = [v.clampX[0] + dx, v.clampX[1] + dx]; }); m.events.forEach((e) => { xy(e); if (e.flash) e.flash.spots.forEach((s) => { s[0] += dx; s[1] += dy; }); }); m.pools.forEach((p) => (p.bubbles || []).forEach(xy)); return m; }
const FILES = { 'assets/env-world/zones.json': JSON.stringify({ version: 1, zones: [{ id: 'zA', manifest: 'zA/manifest.json' }, { id: 'zB', manifest: 'zB/manifest.json' }] }),
  'assets/env-world/zA/manifest.json': JSON.stringify(Object.assign(JSON.parse(JSON.stringify(man1)), { zone: 'zA' })), 'assets/env-world/zB/manifest.json': JSON.stringify(shifted(-1450, 450, 'zB')) };

function hookSrc(h) {
  let p = SRC;
  const sub = (a, b) => { if (p.split(a).length !== 2) throw new Error('anchor ' + a.slice(0, 50)); p = p.replace(a, b); };
  sub('function assembleZone(Z, jobs, plateImg) {', 'function assembleZone(Z, jobs, plateImg) { if (root.__asm) return root.__asm(Z);');
  sub('function buildStatic(Z, then) {', 'function buildStatic(Z, then) { if (root.__bs) root.__bs(Z);');
  sub(CTL ? 'function buildSprites(done) {' : 'function buildSprites(done, failed) {', (CTL ? 'function buildSprites(done) {' : 'function buildSprites(done, failed) {') + ' if (root.__sp) root.__sp();');
  if (!CTL) sub('plate.waiters.push({ go: go, fail: fail });', 'plate.waiters.push({ go: root.__wh ? root.__wh(Z, go) : go, fail: fail });');
  else sub('plate.waiters.push(go);', 'plate.waiters.push(root.__wh ? root.__wh(Z, go) : go);');
  return p;
}
function makeWin(opt) {
  const errs = [], timers = [];
  const ctx2d = new Proxy({}, { get: (t, k) => { if (k === 'createRadialGradient' || k === 'createLinearGradient') return () => ({ addColorStop() {} }); if (k === 'getImageData') return (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }); if (k in t) return t[k]; return () => {}; }, set: (t, k, v) => { t[k] = v; return true; } });
  class OC { constructor(w, h) { this.width = w; this.height = h; } getContext() { return opt.nullCtx ? null : ctx2d; } transferToImageBitmap() { return { width: this.width, height: this.height, close() {} }; } }
  class Img { set src(u) { this._src = u; const d = /assets\/board/.test(u) || u === 'PLATE' ? (opt.plateDelay || 0) : 0; setTimeout(() => { this.naturalWidth = 64; this.naturalHeight = 64; this.width = 64; this.height = 64; this.onload && this.onload(); }, d); } get src() { return this._src; } }
  class XHR { open(m, u) { this.u = u; } send() { setTimeout(() => { const b = FILES[this.u]; this.status = b === undefined ? 404 : 200; this.responseText = b || ''; this.onload && this.onload(); }, 1); } }
  const B = { view: { x: 0, y: 0, scale: 0.5, baseW: 1376, baseH: 768 }, PLATE_W: 2752, PLATE_H: 1536, PLATE_SRC: 'PLATE', MOVE: { cols: 57, rows: 29 }, LANTERN_BREATH_MIN: 0.05, LANTERN_BREATH_MAX: 0.15,
    lanternAlpha: (t, p) => { const a = 0.5 - 0.5 * Math.cos((t / 2600 + p) * 6.2832), b = 0.5 - 0.5 * Math.cos((t / 1300 + p * 1.618034) * 6.2832); return 0.05 + 0.1 * (0.62 * a + 0.38 * b); },
    laneAt: () => false, moveToCanvas: (i, j) => [i, j], ready: () => true, LANTERNS: [], LAVA: { rows: 1, cols: 1 }, MAP: { grid_rows: ['1'] }, unitToCanvas: (u, v) => [u, v] };
  if (opt.board) opt.board(B);
  const con = { log() {}, warn() {}, error: (...a) => errs.push(a.map(String).join(' ').slice(0, 200)) };
  const win = { SwoobahBoardXL: B, performance: { now: () => Date.now() }, console: con, OffscreenCanvas: OC, Image: Img, XMLHttpRequest: XHR, setTimeout, clearTimeout, Promise, Uint8ClampedArray, ImageData: class { constructor(d, w, h) { this.data = d; this.width = w; this.height = h; } },
    createImageBitmap: opt.noCIB ? undefined : (src) => (opt.rejectCanvasCIB && src instanceof OC ? Promise.reject(new Error('m1d reject')) : Promise.resolve({ width: src.width || 64, height: src.height || 64, close() {} })) };
  win.window = win; win.document = { createElement: () => new OC(1, 1) };
  return { win, errs };
}
function run(name, opt, expect) {
  return new Promise((resolve) => {
    const { win, errs } = makeWin(opt);
    win.__asm = (Z) => { const m = Z.man; Z.box = m.box.slice(); Z.reach = 0; Z.buildMargin = 160; Z.keepMargin = 640; };
    if (opt.bs) win.__bs = opt.bs; if (opt.sp) win.__sp = opt.sp; if (opt.wh) win.__wh = opt.wh;
    let thrownLoad = null, cbCalls = [], done = false;
    try { vm.runInContext(hookSrc(), vm.createContext(win), { filename: 'envworld.m1d-hooked.js' }); } catch (e) { resolve({ name, crash: 'module: ' + e.message }); return; }
    const E = win.SwoobahEnvWorld;
    const finish = (why) => { if (done) return; done = true; const c = E.census();
      const r = { name, why, cbCalls, thrownOutOfLoad: thrownLoad, ready: c.ready, failed: c.failed && String(c.failed).slice(0, 120), zones: c.zones.map((z) => z.id + ':' + (z.ready ? 'ready' : 'DROPPED ' + String(z.failed).slice(0, 70))),
        lantern: c.lantern.guard, lanternDrift: c.lantern.drift, errs: errs.slice(0, 4), escaped: ESC.splice(0) };
      r.terminated = cbCalls.length === 1 && (c.ready || !!c.failed) && !r.escaped.length; r.limbo = !r.terminated;
      r.pass = expect(r); resolve(r); };
    try { E.load((ok) => { cbCalls.push(ok); setTimeout(() => finish('cb'), 50); }); } catch (e) { thrownLoad = e.message.slice(0, 120); }
    setTimeout(() => finish('3 s timeout'), 3000);
  });
}
const ESC = []; process.on('unhandledRejection', (e) => ESC.push('unhandledRejection: ' + String(e && e.message).slice(0, 90))); process.on('uncaughtException', (e) => ESC.push('uncaught: ' + String(e && e.message).slice(0, 90)));
const throwFor = (id) => (Z) => { if (Z.id === id) throw new Error('m1d buildStatic fault ' + id); };
(async () => {
  const out = { md5: MD5, engine: CTL ? 'v7c (control)' : 'v7d', cases: [] };
  const C = [
    ['control: no fault', {}, (r) => r.terminated && r.ready && r.cbCalls[0] === true && r.zones.every((z) => /ready/.test(z)) && r.lantern === 'ok'],
    ['buildStatic throws in zone A of 2 (zB still renders, cb fires)', { bs: throwFor('zA') }, (r) => r.terminated && r.ready && r.cbCalls[0] === true && /zA:DROPPED static layer/.test(r.zones[0]) && /zB:ready/.test(r.zones[1])],
    ['buildStatic throws in zone B of 2', { bs: throwFor('zB') }, (r) => r.terminated && r.ready && /zA:ready/.test(r.zones[0]) && /zB:DROPPED static layer/.test(r.zones[1])],
    ['buildStatic: getContext null in every zone (the Safari canvas-memory case)', { nullCtx: true, bs: (Z) => { Z.patches.push({ x: 0, y: 0, w: 4, h: 4, bm: {} }); } }, (r) => r.terminated && !r.ready && r.cbCalls[0] === false && !!r.failed],
    ['plate waiter throws for zone A (plate late; the others still run)', { plateDelay: 400, wh: (Z, go) => (Z.id === 'zA' ? () => { throw new Error('m1d waiter fault'); } : go) }, (r) => r.terminated && r.ready && /zA:DROPPED plate waiter/.test(r.zones[0]) && /zB:ready/.test(r.zones[1])],
    ['plate late, no fault (the waiter path itself)', { plateDelay: 400 }, (r) => r.terminated && r.ready && r.zones.every((z) => /ready/.test(z))],
    ['buildSprites throws (fail closed, cb fires, S.failed set)', { sp: () => { throw new Error('m1d sprites fault'); } }, (r) => r.terminated && !r.ready && r.cbCalls[0] === false && /global load steps/.test(r.failed)],
    ['sprite bitmap rejected (fail closed)', { rejectCanvasCIB: true }, (r) => r.terminated && !r.ready && r.cbCalls[0] === false && /sprites/.test(r.failed)],
    ['no createImageBitmap at all (fail closed)', { noCIB: true }, (r) => r.terminated && !r.ready && r.cbCalls[0] === false && !!r.failed],
    ['lanternAlpha missing (fail loudly, no throw out of load, env runs on its copy)', { board: (B) => { delete B.lanternAlpha; } }, (r) => !r.thrownOutOfLoad && r.terminated && r.ready && r.lantern === 'DRIFT' && r.lanternDrift === false && r.errs.some((e) => /LANTERN GUARD/.test(e))],
    ['lanternAlpha and MIN / MAX missing (FATAL, fail closed)', { board: (B) => { delete B.lanternAlpha; delete B.LANTERN_BREATH_MIN; delete B.LANTERN_BREATH_MAX; } }, (r) => !r.thrownOutOfLoad && r.terminated && !r.ready && r.lantern === 'FATAL' && r.cbCalls[0] === false],
    ['lanternAlpha throws (ERROR, fail closed)', { board: (B) => { B.lanternAlpha = () => { throw new Error('m1d lantern'); }; } }, (r) => !r.thrownOutOfLoad && r.terminated && !r.ready && r.lantern === 'ERROR'],
    ['MIN / MAX missing, lanternAlpha present (DRIFT, draw through the board)', { board: (B) => { delete B.LANTERN_BREATH_MIN; } }, (r) => !r.thrownOutOfLoad && r.terminated && r.ready && r.lantern === 'DRIFT' && r.lanternDrift === true],
    ['board reduced (lanternAlpha answers the mean): pending, not ok', { board: (B) => { B.lanternAlpha = () => 0.1; } }, (r) => r.terminated && r.ready && /pending/.test(r.lantern)]];
  for (const [n, o, e] of C) { const r = await run(n, o, e); out.cases.push(r); console.log((r.pass ? 'PASS ' : 'FAIL ') + JSON.stringify(r).slice(0, 420)); }
  out.passed = out.cases.filter((r) => r.pass).length; out.of = out.cases.length;
  console.log(out.engine, 'passed', out.passed, 'of', out.of);
  fs.writeFileSync(path.join(__dirname, '..', CTL ? 'm1d-fault-vm.v7c-control.json' : 'm1d-fault-vm.json'), JSON.stringify(out, null, 1));
})();
