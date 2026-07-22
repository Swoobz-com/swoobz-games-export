/* Analyze the heartbeat luminance trace + entry push-in/breathe + fps traces vs the 3Hz law.
 * Methodology: samples = browser-computed animated driver of the pulsing region, sampled per
 * animation frame (rAF). boss.filter brightness() (mix-blend:screen) is the luminance multiplier
 * that drives the on-screen boss pulse; redveil.opacity is the co-pulsing red lift. We measure the
 * REAL interpolated (ease-in-out) waveform, count luminance flashes/sec (WCAG 2.3.1 metric) and the
 * max luminance step-rate, and report peak-to-peak spacing. */
import { readFileSync } from 'fs';
const hb = JSON.parse(readFileSync('evidence/heartbeat-trace.json', 'utf8'));
const S = (hb.samples || []).filter(s => s.bright != null);
// trim the static tail: keep samples where the pulse is still animating (drop trailing run of identical bright)
let end = S.length; while (end > 2 && S[end-1].bright === S[end-2].bright && S[end-1].bright === 0.5) end--;
// also drop a possible static HEAD (before 9.6s delay elapsed relative to sample clock) — keep as-is, we started ~10.3s in
const T = S.slice(0, end);
const bs = T.map(s => s.bright), ts = T.map(s => s.t);
const span = (ts[ts.length-1]-ts[0])/1000;
const min = Math.min(...bs), max = Math.max(...bs), range = max-min;
// peak detection: local maxima with prominence, min-separation 60ms
const peaks = [];
for (let i = 2; i < T.length-2; i++) {
  if (bs[i] >= bs[i-1] && bs[i] >= bs[i+1] && bs[i] > (min + range*0.35)) {
    if (!peaks.length || ts[i]-ts[peaks[peaks.length-1]] > 60) peaks.push(i);
    else if (bs[i] > bs[peaks[peaks.length-1]]) peaks[peaks.length-1] = i;
  }
}
const peakT = peaks.map(i => ts[i]);
const gaps = peakT.slice(1).map((t,k)=> t-peakT[k]);
const flashesPerSec = peaks.length / span;
// cycle = pair of peaks; detect the two gap families (short lub-dub gap vs long inter-cycle gap)
const sortedGaps = [...gaps].sort((a,b)=>a-b);
const shortGap = sortedGaps.slice(0, Math.ceil(sortedGaps.length/2)).reduce((a,b)=>a+b,0)/Math.max(1,Math.ceil(sortedGaps.length/2));
const longGap  = sortedGaps.slice(Math.floor(sortedGaps.length/2)).reduce((a,b)=>a+b,0)/Math.max(1,sortedGaps.length-Math.floor(sortedGaps.length/2));
// max luminance step-rate (relative luminance change per second between consecutive frames)
let maxStepRate = 0, maxStepAt = 0;
for (let i = 1; i < T.length; i++) { const dt=(ts[i]-ts[i-1])/1000; if (dt<=0) continue;
  const r = Math.abs(bs[i]-bs[i-1])/dt; if (r>maxStepRate){maxStepRate=r; maxStepAt=ts[i];} }
// count opposing-transition reversals per sliding 1s window (WCAG flash count) using smoothed signal
function reversals(win){ let mx=0; for(let a=0;a<T.length;a++){ const t0=ts[a]; let c=0,dir=0,lastExt=bs[a];
  for(let b=a;b<T.length&&ts[b]-t0<=win;b++){ const d=bs[b]-lastExt;
    if(Math.abs(d)>range*0.4){ const nd=Math.sign(d); if(nd!==dir&&dir!==0)c++; dir=nd; lastExt=bs[b]; } }
  if(c>mx)mx=c; } return mx; }
const maxReversals1s = reversals(1000);

console.log('=== HEARTBEAT (intro boss brightness driver) ===');
console.log('samples(active):', T.length, 'span(s):', span.toFixed(2), '~sampleHz:', (T.length/span).toFixed(0));
console.log('brightness min/max/range:', min.toFixed(3), max.toFixed(3), range.toFixed(3));
console.log('peaks detected:', peaks.length, '-> flashes/sec:', flashesPerSec.toFixed(2));
console.log('peak gaps (ms):', gaps.map(g=>g.toFixed(0)).join(', '));
console.log('lub-dub short gap avg(ms):', shortGap.toFixed(0), '=> inst', (1000/shortGap).toFixed(2),'Hz (local pair spacing)');
console.log('inter-cycle long gap avg(ms):', longGap.toFixed(0), '=> cycle', (1000/(shortGap+longGap)).toFixed(2),'Hz fundamental');
console.log('max luminance step-rate (Δbright/s):', maxStepRate.toFixed(2), 'at t=', maxStepAt.toFixed(0),'ms');
console.log('WCAG opposing-flash reversals in worst 1s window:', maxReversals1s, '(law: <=3)');
// redveil
const rv = (hb.samples||[]).filter(s=>s.rvo!=null).map(s=>s.rvo);
if (rv.length){ console.log('redveil opacity min/max:', Math.min(...rv).toFixed(2), Math.max(...rv).toFixed(2)); }

// ---- ENTRY push-in + breathe ----
try { const e = JSON.parse(readFileSync('evidence/entry-trace.json','utf8'));
  const sm = e.samples||[];
  const scaleOf = (tf)=>{ if(!tf||tf==='none')return null; const m=/matrix\(([^)]+)\)/.exec(tf); if(m){const p=m[1].split(',').map(parseFloat); return p[0];} const m3=/matrix3d\(([^)]+)\)/.exec(tf); if(m3){return parseFloat(m3[1].split(',')[0]);} return null; };
  const scales = sm.map(s=>scaleOf(s.tf)).filter(v=>v!=null);
  if(scales.length){ console.log('\n=== ENTRY cine push-in ==='); console.log('scale first/last:', scales[0].toFixed(4), scales[scales.length-1].toFixed(4), 'monotonic drift:', (scales[0]!==scales[scales.length-1]));
    // max per-frame scale jump (jank check)
    let mj=0; for(let i=1;i<scales.length;i++) mj=Math.max(mj,Math.abs(scales[i]-scales[i-1]));
    console.log('max per-frame scale step:', mj.toFixed(6),'(smooth if tiny)'); }
  // breathers frequency: pick breather 0 opacity series
  if(sm.length && sm[0].op && sm[0].op.length){ const series=sm.map(s=>s.op[0]).filter(v=>!isNaN(v));
    const mn=Math.min(...series),mx=Math.max(...series);
    // count peaks
    let pk=0; for(let i=2;i<series.length-2;i++) if(series[i]>series[i-1]&&series[i]>=series[i+1]&&series[i]>mn+(mx-mn)*0.6) pk++;
    const espan=(sm[sm.length-1].t-sm[0].t)/1000;
    console.log('breather0 opacity min/max:', mn.toFixed(2), mx.toFixed(2), 'approx peaks/', espan.toFixed(1)+'s:', pk, '=>~', (pk/espan).toFixed(2),'Hz'); }
} catch(e){ console.log('entry analysis skipped:', String(e)); }

// ---- FPS ----
try { const f = JSON.parse(readFileSync('evidence/fps-trace.json','utf8'));
  for (const [k,arr] of Object.entries(f)) { if(!arr||!arr.length) continue;
    const d=arr.slice(1); const sorted=[...d].sort((a,b)=>a-b); const p50=sorted[Math.floor(sorted.length*0.5)]; const p95=sorted[Math.floor(sorted.length*0.95)]; const mx=Math.max(...d);
    const long=d.filter(x=>x>32).length;
    console.log(`\n=== FPS ${k} ===`); console.log('frames:',d.length,'median dt(ms):',p50.toFixed(1),'p95:',p95.toFixed(1),'max:',mx.toFixed(1),'>32ms frames:',long, `(~${(1000/p50).toFixed(0)}fps median)`); }
} catch(e){ console.log('fps analysis skipped:', String(e)); }
