/* verotty M1d line 3: WHICH functions allocate per frame (V8 sampling heap profiler, 1 zone, events off and on). Same no-allocation ctx stub as vv-m1d-alloc.cjs. */
const { makeEnv, MD5 } = require('./vv-m1d-env.cjs'); const { zonesN } = require('./vv-m1d-zones.cjs'); const inspector = require('inspector');
const NOOP = function () {}; const GR = { addColorStop: NOOP };
const ctx = { canvas: { width: 1600, height: 900 }, globalAlpha: 1, globalCompositeOperation: 'source-over' };
['save', 'restore', 'drawImage', 'beginPath', 'ellipse', 'fill', 'stroke', 'arc', 'rect', 'clip', 'translate', 'rotate', 'scale', 'setTransform', 'transform', 'fillRect', 'clearRect', 'moveTo', 'lineTo', 'closePath'].forEach((k) => { ctx[k] = NOOP; });
ctx.createRadialGradient = () => GR; ctx.createLinearGradient = () => GR;
(async () => {
  const e = makeEnv({ zones: zonesN(1) }); const r = await e.run(); const E = e.E; E.restartMotion(0, 0, 3500, 3500); e.B.view.scale = 0.5; if (process.env.NOEV) E.setOpt('events', false);
  const frame = (i) => { E.update(16.7); E.drawBack(ctx, 1600, 900, i * 16.7); E.drawMid(ctx, 1600, 900, i * 16.7); E.drawFront(ctx, 1600, 900, i * 16.7); };
  for (let i = 0; i < 400; i++) frame(i);
  const s = new inspector.Session(); s.connect(); const post = (m, p) => new Promise((res, rej) => s.post(m, p || {}, (err, o) => (err ? rej(err) : res(o))));
  await post('HeapProfiler.startSampling', { samplingInterval: 256 }); for (let i = 0; i < 4000; i++) frame(400 + i); const { profile } = await post('HeapProfiler.stopSampling');
  const by = {}; (function walk(n) { const k = n.callFrame.functionName + ':' + n.callFrame.lineNumber; by[k] = (by[k] || 0) + n.selfSize; (n.children || []).forEach(walk); })(profile.head);
  const top = Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 14); const tot = Object.values(by).reduce((a, b) => a + b, 0);
  console.log(MD5.slice(0, 8), process.env.NOEV ? 'events OFF' : 'events ON', 'sampled bytes retained-or-live at stop (selfSize) total', tot);
  top.forEach(([k, v]) => console.log('  ' + String(v).padStart(8) + '  ' + k));
})();
