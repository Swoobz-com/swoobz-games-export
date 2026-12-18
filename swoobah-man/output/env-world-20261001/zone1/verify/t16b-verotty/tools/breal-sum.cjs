const d = require('../cap/real-' + (process.argv[2] || 'desktop') + '.json'); const P = d.paints;
console.log('paints', P.length, 'errs', JSON.stringify(d.errs), 'loadMs', d.loadMs);
const sig = (p) => { const o = {}; for (const [k, v] of Object.entries(p.back || {})) o['B:' + k.replace('ImageBitmap', 'IB').replace('HTMLCanvasElement', 'CV').replace('HTMLImageElement', 'IMG')] = v; for (const [k, v] of Object.entries(p.front || {})) o['F:' + k.replace('ImageBitmap', 'IB').replace('HTMLCanvasElement', 'CV').replace('HTMLImageElement', 'IMG')] = v; return o; };
const keys = new Set(); P.forEach((p) => Object.keys(sig(p)).forEach((k) => keys.add(k))); const K = [...keys].sort();
console.log('draw-signature keys:', K.join(' ; '));
console.log('first 14 env paints: i t(ms since nav) envClock mt ms | counts per key (' + K.length + ' keys)');
for (let i = 0; i < 14; i++) { const p = P[i], s = sig(p); console.log(String(i).padStart(2), String(p.t).padStart(6), p.now.toFixed(0).padStart(5), p.mt.toFixed(1).padStart(6), String(p.ms).padStart(6), K.map((k) => s[k] || 0).join(',')); }
/* when does the signature stop changing? steady = median of paints 60..100 for keys excluding eruption-dependent (use mode) */
const mode = (k) => { const m = {}; for (const p of P.slice(40, 140)) { const v = sig(p)[k] || 0; m[v] = (m[v] || 0) + 1; } return +Object.entries(m).sort((a, b) => b[1] - a[1])[0][0]; };
const steady = Object.fromEntries(K.map((k) => [k, mode(k)])); let firstFull = -1; for (let i = 0; i < P.length; i++) { const s = sig(P[i]); if (K.every((k) => (s[k] || 0) >= steady[k])) { firstFull = i; break; } }
console.log('steady signature', JSON.stringify(steady)); console.log('first paint index with the full steady signature (halos / lanterns / sprites all present):', firstFull, 'at', firstFull >= 0 ? P[firstFull].t - P[0].t : null, 'ms after the first env paint');
const lat = P.slice(1, 6).map((p, i) => p.t - P[i].t); console.log('paint intervals (ms) first 5:', lat.join(' '));
const ms = (a) => { const s = a.slice().sort((x, y) => x - y); return { n: s.length, p50: s[Math.floor(s.length * 0.5)], p95: s[Math.floor(s.length * 0.95)], max: s[s.length - 1] }; };
const t0 = P[0].t; const w = (a, b) => ms(P.filter((p) => p.t - t0 >= a && p.t - t0 < b).map((p) => p.ms));
console.log('drawBack ms by window since first env paint: 0-400', JSON.stringify(w(0, 400)), '1.4-5.3s(ramp)', JSON.stringify(w(1400, 5300)), '6-9s(steady)', JSON.stringify(w(6000, 9000)));
console.log('amp trajectory (wall ms since nav | env clock | mt | amp | S15dy):'); for (const s of d.traj.filter((_, i) => i % 3 === 0 || i < 4)) console.log(' ', s.wall, s.now.toFixed(0), s.mt.toFixed(0), s.amp, s.S15dy && +s.S15dy.toFixed(3));
console.log('real reduce:', JSON.stringify(d.reduce.pre), '->held', JSON.stringify(d.reduce.held), '->held2', JSON.stringify(d.reduce.held2)); console.log('real un-reduce amp/mt each 250 ms:', d.reduce.unreduce.map((u) => u.amp + '/' + u.mt).join(' '));
