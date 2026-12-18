/* S45 durable regression: an evicted display-cache record owns no late draw,
 * assignment, repaint, or second counter release when deferred rim callbacks land.
 * The harness evaluates the exact functions extracted from js/xlplay.js in a VM. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const GAME = 'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man';
const XLPLAY = resolve(GAME, 'js', 'xlplay.js');
const source = readFileSync(XLPLAY, 'utf8');

function between(start, end) {
  const a = source.indexOf(start);
  const b = source.indexOf(end, a + start.length);
  assert.ok(a >= 0 && b > a, `source anchors missing: ${start} .. ${end}`);
  return source.slice(a, b);
}

const subjectFns = [
  between('  function s41DispDrop(rec, d) {', '  /** Evict the lazy one-shot population'),
  between('  function s41DispCopyLanded(rec, d, v, repaint) {', '  function s41Resample(rec, d) {'),
  between('  function exportSprite(canvas, label, assign) {', '  /* sRGB <-> CIE Lab'),
  between('  function s41RimSprite(img, cellW, cellH, label, assign, cancelled) {', '  function buildLitSprites() {'),
].join('\n');

async function exercise(code) {
  const metrics = { active: null, lateDraws: 0, lateRepaints: 0, images: [] };
  class FakeImage {
    constructor() { metrics.images.push(this); }
    set src(v) { this._src = v; }
    get src() { return this._src; }
  }
  const ink = new Uint8ClampedArray(9 * 9 * 4);
  for (let i = 3; i < ink.length; i += 4) ink[i] = 255;
  const drawContext = {
    imageSmoothingEnabled: false,
    imageSmoothingQuality: 'low',
    drawImage() { if (metrics.active && metrics.active.evicted) metrics.lateDraws += 1; },
    getImageData() { return { data: ink.slice() }; },
    putImageData() {},
  };
  const sandbox = {
    console,
    __metrics: metrics,
    __root: {
      Image: FakeImage,
      document: { createElement: () => ({ width: 0, height: 0, getContext: () => drawContext, toDataURL: () => 'data:image/png;base64,AA==' }) },
      setTimeout: (fn) => fn(),
    },
  };
  vm.createContext(sandbox);
  vm.runInContext(`
    var root = __root;
    var s41DispShotQueue = [], s41DispBuilding = 0, s41DispCancelledShots = 0;
    var s41DispBuilt = 0, s41DispEvictedRecords = 0;
    var S41_DISP_RIM_HALF_RES = true, S41_DISP_RIM_FROM_SOURCE = false;
    var LIT_RETRIES = 1, LIT_RETRY_MS = 1, s41RimFill = false;
    var LAVA_BOUNCE_RGB = '#ff8800', S41_RIM_HUE_DEG = 20, S41_RIM_FRAC = 0.2;
    var S41_RIM_FADE = 2, S41_RIM_CHROMA_MIN = 0, S41_RIM_CHROMA_MUL = 1;
    var S41_RIM_CHROMA_ADD = 0, S41_RIM_DL = 0;
    var TOUCH_LABEL = /$a/, needsPaint = function () {
      if (__metrics.active && __metrics.active.evicted) __metrics.lateRepaints += 1;
    };
    function touchSheet() {}
    function CS41() { return { WARM_CLIPS: ['idle', 'move'] }; }
    function s41DispLabel() { return 's41 disp test'; }
    function s41DispProved() { return true; }
    function s41ToLab() { return [50, 1, 1]; }
    function s41FromLab(L) { return [L, L, L]; }
    function s41ResampleRim() { throw new Error('source-rim branch was not expected'); }
    ${code}
    globalThis.__api = {
      drop: s41DispDrop,
      copy: s41DispCopyLanded,
      rim: s41DispRimLanded,
      reset: function (building, built) {
        s41DispShotQueue.length = 0; s41DispBuilding = building; s41DispBuilt = built;
        s41DispCancelledShots = 0; s41DispEvictedRecords = 0;
      },
      queueShot: function (rec, d) { s41DispShotQueue.push(rec, d); },
      stats: function () { return { building: s41DispBuilding, built: s41DispBuilt, evictedRecords: s41DispEvictedRecords }; }
    };
  `, sandbox, { filename: XLPLAY });
  const api = sandbox.__api;

  // Ownership is released once even if two eviction paths name the same record.
  const owned = { evicted: false, building: true, img: null };
  const ownedRec = { disp: [owned] };
  api.reset(1, 0);
  api.queueShot(ownedRec, owned);
  assert.equal(api.drop(ownedRec, owned), true);
  assert.equal(api.drop(ownedRec, owned), false);
  assert.deepEqual(JSON.parse(JSON.stringify(api.stats())), { building: 0, built: 0, evictedRecords: 1 });

  // Race 1: eviction while the half-rim source decode is in flight.
  let releaseDecode;
  const decode = new Promise((resolveDecode) => { releaseDecode = resolveDecode; });
  const decodeD = { evicted: false, building: false, img: {}, rim: null, cellW: 20, cellH: 20, key: '20x20' };
  const decodeRec = { disp: [decodeD], frames: 1, figure: 'cyan', clip: 'idle', skin: 'side' };
  metrics.active = decodeD;
  api.reset(0, 1);
  api.rim(decodeRec, decodeD, { decode: () => decode });
  api.drop(decodeRec, decodeD);
  releaseDecode();
  await Promise.resolve();
  await Promise.resolve();
  const afterDecode = { lateDraws: metrics.lateDraws, lateAssign: !!decodeD.rim, lateRepaints: metrics.lateRepaints, ...JSON.parse(JSON.stringify(api.stats())) };

  // Race 2: eviction after export starts but before Image.onload assigns/repaints.
  metrics.lateDraws = 0; metrics.lateRepaints = 0; metrics.images.length = 0;
  const exportD = { evicted: false, building: false, img: {}, rim: null, cellW: 20, cellH: 20, key: '20x20' };
  const exportRec = { disp: [exportD], frames: 1, figure: 'cyan', clip: 'idle', skin: 'side' };
  metrics.active = exportD;
  api.reset(0, 1);
  api.rim(exportRec, exportD, {});
  assert.equal(metrics.images.length, 1, 'export race did not reach Image creation');
  api.drop(exportRec, exportD);
  metrics.images[0].onload();
  const afterExport = { lateDraws: metrics.lateDraws, lateAssign: !!exportD.rim, lateRepaints: metrics.lateRepaints, ...JSON.parse(JSON.stringify(api.stats())) };

  // Race 3: eviction while the full-rim source decode is in flight.
  metrics.lateDraws = 0; metrics.lateRepaints = 0; metrics.images.length = 0;
  let releaseFullDecode;
  const fullDecode = new Promise((resolveDecode) => { releaseFullDecode = resolveDecode; });
  const fullDecodeD = { evicted: false, building: false, img: {}, rim: null, cellW: 9, cellH: 9, key: '9x9' };
  const fullDecodeRec = { disp: [fullDecodeD], frames: 1, figure: 'cyan', clip: 'idle', skin: 'side' };
  metrics.active = fullDecodeD;
  api.reset(0, 1);
  api.copy(fullDecodeRec, fullDecodeD, { naturalWidth: 9, naturalHeight: 9, decode: () => fullDecode }, false);
  api.drop(fullDecodeRec, fullDecodeD);
  releaseFullDecode();
  await Promise.resolve();
  await Promise.resolve();
  const afterFullDecode = { lateDraws: metrics.lateDraws, lateAssign: !!fullDecodeD.rim, lateRepaints: metrics.lateRepaints, ...JSON.parse(JSON.stringify(api.stats())) };

  // Race 4: eviction after the full-rim export starts but before Image.onload.
  metrics.lateDraws = 0; metrics.lateRepaints = 0; metrics.images.length = 0;
  const fullExportD = { evicted: false, building: false, img: {}, rim: null, cellW: 9, cellH: 9, key: '9x9' };
  const fullExportRec = { disp: [fullExportD], frames: 1, figure: 'cyan', clip: 'idle', skin: 'side' };
  metrics.active = fullExportD;
  api.reset(0, 1);
  api.copy(fullExportRec, fullExportD, { naturalWidth: 9, naturalHeight: 9, decode: () => Promise.resolve() }, false);
  await Promise.resolve(); await Promise.resolve();
  assert.equal(metrics.images.length, 1, 'full-rim export race did not reach Image creation');
  api.drop(fullExportRec, fullExportD);
  metrics.images[0].onload();
  const afterFullExport = { lateDraws: metrics.lateDraws, lateAssign: !!fullExportD.rim, lateRepaints: metrics.lateRepaints, ...JSON.parse(JSON.stringify(api.stats())) };

  return { decode: afterDecode, export: afterExport, fullDecode: afterFullDecode, fullExport: afterFullExport };
}

const expected = { lateDraws: 0, lateAssign: false, lateRepaints: 0, building: 0, built: 0, evictedRecords: 1 };
const result = await exercise(subjectFns);
assert.deepEqual(result.decode, expected, 'evict-during-half-rim-decode leaked work');
assert.deepEqual(result.export, expected, 'evict-during-half-rim-export leaked completion');
assert.deepEqual(result.fullDecode, expected, 'evict-during-full-rim-decode leaked work');
assert.deepEqual(result.fullExport, expected, 'evict-during-full-rim-export leaked completion');

// Must-fail control: remove the half/full build guards and shared export cancellation.
const mutant = subjectFns
  .replace("      if (d.evicted) return;             // cancellation covers deferred decode and every retry\n", '')
  .replace("      if (cancelled && cancelled()) return;  // deferred decode and every retry honour eviction\n", '')
  .replace("      if (assign(im) === false) return;  // cancelled async owner: no touch and no repaint\n", '      assign(im);\n');
const control = await exercise(mutant);
assert.ok(control.decode.lateDraws > 0 && control.export.lateRepaints > 0, 'half-rim must-fail control escaped the gate');
assert.ok(control.fullDecode.lateDraws > 0 && control.fullExport.lateRepaints > 0, 'full-rim must-fail control escaped the gate');

console.log('GREEN _evict-cancel-test');
console.log('half decode', JSON.stringify(result.decode));
console.log('half export', JSON.stringify(result.export));
console.log('full decode', JSON.stringify(result.fullDecode));
console.log('full export', JSON.stringify(result.fullExport));
console.log('control caught', JSON.stringify(control));
