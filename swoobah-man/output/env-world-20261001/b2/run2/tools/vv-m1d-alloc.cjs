/* verotty M1d line 3: bytes allocated per env frame (drawBack + drawMid + drawFront) by the shipped engine vs v7c, in the vm with a NO-ALLOCATION ctx stub.
 * Run:  node --expose-gc --min-semi-space-size=512 --max-semi-space-size=1024 vv-m1d-alloc.cjs   (new space big enough that no scavenge happens in a sample, so heapUsed delta = bytes allocated)
 * ENV VVSRC/VVMD5 pick the engine; VVTAG names the output. */
const { makeEnv, MD5 } = require('./vv-m1d-env.cjs'); const { zonesN } = require('./vv-m1d-zones.cjs'); const fs = require('fs'); const v8 = require('v8');
const TAG = process.env.VVTAG || 'v7d'; const NF = +(process.env.NF || 6000);
const NOOP = function () {}; const GR = { addColorStop: NOOP };
const ctx = { canvas: { width: 1600, height: 900 }, globalAlpha: 1, globalCompositeOperation: 'source-over', imageSmoothingEnabled: true, imageSmoothingQuality: 'high', fillStyle: '', strokeStyle: '', lineWidth: 1 };
['save', 'restore', 'drawImage', 'beginPath', 'ellipse', 'fill', 'stroke', 'arc', 'rect', 'clip', 'translate', 'rotate', 'scale', 'setTransform', 'transform', 'fillRect', 'clearRect', 'moveTo', 'lineTo', 'closePath', 'strokeRect', 'quadraticCurveTo', 'bezierCurveTo', 'fillText'].forEach((k) => { ctx[k] = NOOP; });
ctx.createRadialGradient = () => GR; ctx.createLinearGradient = () => GR;
(async () => {
  const res = { md5: MD5, tag: TAG, frames: NF, runs: [] };
  for (const n of [1, 3]) {
    const e = makeEnv({ zones: zonesN(n) }); const r = await e.run(); if (!r.ready) throw new Error('not ready ' + r.failed);
    const E = e.E; E.restartMotion(0, 0, 3500, 3500); E.setOpt('oldAmbience', true); if (process.env.NOEV) E.setOpt('events', false);
    e.B.view.x = 0; e.B.view.y = 0; e.B.view.scale = 0.5; e.B.view.baseW = 1600;
    const frame = (i) => { E.update(16.7); E.drawBack(ctx, 1600, 900, i * 16.7); E.drawMid(ctx, 1600, 900, i * 16.7); E.drawFront(ctx, 1600, 900, i * 16.7); };
    for (let i = 0; i < 400; i++) frame(i);      /* warm up: caches built, JIT */
    const samples = [];
    for (let s = 0; s < 5; s++) {
      global.gc(); const h0 = process.memoryUsage().heapUsed, gc0 = v8.getHeapStatistics().total_heap_size; const t0 = process.hrtime.bigint();
      for (let i = 0; i < NF; i++) frame(400 + s * NF + i);
      const t1 = process.hrtime.bigint(); const h1 = process.memoryUsage().heapUsed; samples.push({ bytesPerFrame: Math.round((h1 - h0) / NF), usPerFrame: Math.round(Number(t1 - t0) / NF / 1000) });
    }
    const c = E.census(); const drew = c.drawMs;
    res.runs.push({ zones: n, samples, medianBytesPerFrame: samples.map((x) => x.bytesPerFrame).sort((a, b) => a - b)[2], evictions: c.evictions, cacheBuilds: c.cacheBuilds, clock: Math.round(E.now()) });
    console.log('zones', n, JSON.stringify(res.runs[res.runs.length - 1]));
  }
  fs.writeFileSync(__dirname + '/../vv-alloc.' + TAG + (process.env.NOEV ? '.noev' : '') + '.json', JSON.stringify(res, null, 1));
})().catch((e) => { console.error('FATAL', e); process.exit(1); });
