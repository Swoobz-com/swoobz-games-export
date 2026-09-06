/* MOTION-QC S35 · H3 — key spacing inside the sheets.
 * For every sheet: decode, cut into `frames` tiles of `box`, and for each adjacent pair compute
 *   - madA   : mean |alpha_i - alpha_i+1| over the whole tile (0..255)  -> silhouette change
 *   - madRGB : mean |rgb| difference over pixels where either is opaque -> shading/pose change
 *   - dcx,dcy: alpha-centroid shift in BOX px (and in on-screen px, given a display size)
 *   - dArea  : alpha-coverage change, % of mean coverage
 * Reports the worst 5 transitions per sheet + the mean, and the "smoothness ratio"
 *   worst / median  (a clean in-betweened cycle is < 2; a chunky one spikes).
 */
import puppeteer from 'puppeteer-core';
import { writeFileSync, readFileSync, mkdirSync } from 'node:fs';

const ROOT = 'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man';
const PORT = 5197;
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';

const SHEETS = [];
function add(label, url, manifestPath, dirs = ['D', 'L', 'U']) {
  const m = JSON.parse(readFileSync(`${ROOT}/${manifestPath}`, 'utf8'));
  for (const d of dirs) SHEETS.push({ label: `${label}:${d}`, url: url.replace('%D', d), box: m.box, cols: m.cols, frames: m.frames, fps: m.fps, every: m.every, loop: label.includes('walk') || label.includes('sprint') });
}
add('thief.walk', 'assets/player/walk_%D.png', 'assets/player/manifest.json');
for (const c of ['idle_break', 'hit', 'celebrate']) add(`thief.${c}`, `assets/player-clips/${c}/walk_%D.png`, `assets/player-clips/${c}/manifest.json`, ['D']);
add('warden.walk', 'assets/hunter/walk_%D.png', 'assets/hunter/manifest.json', ['D']);
for (const c of ['search', 'lunge', 'caught', 'withdraw']) add(`warden.${c}`, `assets/hunter-clips/${c}/walk_%D.png`, `assets/hunter-clips/${c}/manifest.json`, ['D']);
// ghosts: the SMALL (128) sheets are what the engine draws
SHEETS.push({ label: 'ghost.walk.small:D', url: 'assets/ghosts-small/cyan_D.png', box: 128, cols: 6, frames: 30, fps: 24, loop: true });
SHEETS.push({ label: 'ghost.walk.big:D', url: 'assets/ghost-cyan/walk_D.png', box: 256, cols: 6, frames: 30, fps: 24, loop: true });
for (const c of ['taunt', 'sprint', 'strike', 'spook']) {
  const m = JSON.parse(readFileSync(`${ROOT}/assets/ghost-clips/cyan/${c}/manifest.json`, 'utf8'));
  SHEETS.push({ label: `ghost.${c}.small:D`, url: `assets/ghost-clips/cyan/${c}/small_D.png`, box: 128, cols: m.cols, frames: m.frames, fps: m.fps, loop: c === 'sprint' });
}

const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox'] });
try {
  const page = await browser.newPage();
  await page.goto(`http://127.0.0.1:${PORT}/boardxl.html`, { waitUntil: 'domcontentloaded' });
  const out = await page.evaluate(async (SHEETS) => {
    const res = [];
    for (const s of SHEETS) {
      const img = new Image();
      img.src = '/' + s.url;
      await img.decode();
      const cv = document.createElement('canvas'); cv.width = cv.height = s.box;
      const cx = cv.getContext('2d', { willReadFrequently: true });
      const tiles = [];
      for (let f = 0; f < s.frames; f++) {
        cx.clearRect(0, 0, s.box, s.box);
        cx.drawImage(img, (f % s.cols) * s.box, Math.floor(f / s.cols) * s.box, s.box, s.box, 0, 0, s.box, s.box);
        tiles.push(cx.getImageData(0, 0, s.box, s.box).data);
      }
      const N = s.box * s.box;
      const stat = (d) => { let a = 0, sx = 0, sy = 0; for (let p = 0; p < N; p++) { const al = d[p * 4 + 3]; if (al > 8) { a++; sx += (p % s.box); sy += Math.floor(p / s.box); } } return { area: a, cx: a ? sx / a : 0, cy: a ? sy / a : 0 }; };
      const st = tiles.map(stat);
      const pairs = [];
      const last = s.loop ? s.frames : s.frames - 1;
      for (let i = 0; i < last; i++) {
        const A = tiles[i], B = tiles[(i + 1) % s.frames];
        let sa = 0, srgb = 0, n = 0;
        for (let p = 0; p < N; p++) {
          const ia = A[p * 4 + 3], ib = B[p * 4 + 3];
          sa += Math.abs(ia - ib);
          if (ia > 8 || ib > 8) { n++; srgb += (Math.abs(A[p * 4] - B[p * 4]) + Math.abs(A[p * 4 + 1] - B[p * 4 + 1]) + Math.abs(A[p * 4 + 2] - B[p * 4 + 2])) / 3; }
        }
        const a = st[i], b = st[(i + 1) % s.frames];
        pairs.push({
          i, j: (i + 1) % s.frames,
          madA: +(sa / N).toFixed(3),
          madRGB: +(n ? srgb / n : 0).toFixed(2),
          dc_boxpx: +Math.hypot(b.cx - a.cx, b.cy - a.cy).toFixed(3),
          dArea_pct: +(200 * (b.area - a.area) / (a.area + b.area)).toFixed(2),
        });
      }
      const sorted = [...pairs].sort((x, y) => y.madA - x.madA);
      const med = [...pairs].map(p => p.madA).sort((x, y) => x - y)[Math.floor(pairs.length / 2)];
      const meanArea = st.reduce((t, x) => t + x.area, 0) / st.length;
      res.push({
        label: s.label, box: s.box, frames: s.frames, fps: s.fps, loop: !!s.loop,
        cover_pct: +(100 * meanArea / N).toFixed(1),
        madA_mean: +(pairs.reduce((t, p) => t + p.madA, 0) / pairs.length).toFixed(3),
        madA_med: +med.toFixed(3),
        madA_max: sorted[0].madA,
        spike_ratio: +(sorted[0].madA / (med || 1e-6)).toFixed(2),
        dc_boxpx_max: +Math.max(...pairs.map(p => p.dc_boxpx)).toFixed(3),
        dc_boxpx_mean: +(pairs.reduce((t, p) => t + p.dc_boxpx, 0) / pairs.length).toFixed(3),
        dArea_pct_absmax: +Math.max(...pairs.map(p => Math.abs(p.dArea_pct))).toFixed(2),
        worst5: sorted.slice(0, 5),
      });
    }
    return res;
  }, SHEETS);
  mkdirSync(`${ROOT}/output/motion-qc`, { recursive: true });
  writeFileSync(`${ROOT}/output/motion-qc/sheets-H3.json`, JSON.stringify(out, null, 1));
  const pad = (s, n) => String(s).padEnd(n);
  console.log(pad('sheet', 26), pad('box', 5), pad('f', 4), pad('cov%', 6), pad('madA_mean', 10), pad('madA_med', 9), pad('madA_max', 9), pad('spike', 7), pad('dCent_mean', 11), pad('dCent_max', 10), 'dArea%max');
  for (const r of out) console.log(pad(r.label, 26), pad(r.box, 5), pad(r.frames, 4), pad(r.cover_pct, 6), pad(r.madA_mean, 10), pad(r.madA_med, 9), pad(r.madA_max, 9), pad(r.spike_ratio, 7), pad(r.dc_boxpx_mean, 11), pad(r.dc_boxpx_max, 10), r.dArea_pct_absmax);
  console.log('\nWORST 5 per sheet (frame i -> j : madA, centroid px in box, area %):');
  for (const r of out) console.log(pad(r.label, 26), r.worst5.map(p => `${p.i}->${p.j} ${p.madA}/${p.dc_boxpx}/${p.dArea_pct}`).join('  '));
} finally { await browser.close(); }
