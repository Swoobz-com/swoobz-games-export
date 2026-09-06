/* MOTION-QC S35 · the walk cycle's ON-SCREEN amplitude: peak-to-peak of the alpha centroid,
 * the alpha bbox height and the coverage, over the whole cycle, converted to DRAWN pixels. */
import puppeteer from 'puppeteer-core';
const PORT = Number(process.argv[2] || 5197), CELL = 19.185;
const S = [
  /* S35 re-measure: the thief and the warden moved to a 128 box with a 12-frame walk and new
   * *_ART_RADIUS_CELLS that keep the DRAWN size unchanged, so `drawn` below is (re-derived) the
   * same number of screen pixels it was before. The ghosts are untouched (second builder). */
  { l: 'thief.walk D', u: 'assets/player/walk_D.png', box: 128, cols: 6, n: 12, drawn: 2 * 1.6479 * CELL },
  { l: 'thief.walk L', u: 'assets/player/walk_L.png', box: 128, cols: 6, n: 12, drawn: 2 * 1.6479 * CELL },
  { l: 'thief.walk U', u: 'assets/player/walk_U.png', box: 128, cols: 6, n: 12, drawn: 2 * 1.6479 * CELL },
  { l: 'warden.walk D', u: 'assets/hunter/walk_D.png', box: 128, cols: 6, n: 12, drawn: 2 * 1.9092 * CELL },
  { l: 'warden.walk L', u: 'assets/hunter/walk_L.png', box: 128, cols: 6, n: 12, drawn: 2 * 1.9092 * CELL },
  { l: 'warden.loom D', u: 'assets/hunter-loom/walk_D.png', box: 128, cols: 6, n: 12, drawn: 2 * 1.9092 * CELL },
  { l: 'ghost.walk D', u: 'assets/ghosts-small/cyan_D.png', box: 128, cols: 6, n: 12, drawn: 2 * 1.85 * CELL },
  { l: 'ghost.walk L', u: 'assets/ghosts-small/cyan_L.png', box: 128, cols: 6, n: 12, drawn: 2 * 1.85 * CELL },
  { l: 'ghost.walk U', u: 'assets/ghosts-small/cyan_U.png', box: 128, cols: 6, n: 12, drawn: 2 * 1.85 * CELL },
  { l: 'thief.idle_break D', u: 'assets/player-clips/idle_break/walk_D.png', box: 128, cols: 6, n: 30, drawn: 2 * 1.6326 * CELL },
  { l: 'ghost.taunt D', u: 'assets/ghost-clips/cyan/taunt/small_D.png', box: 128, cols: 6, n: 30, drawn: 2 * 1.85 * CELL },
  { l: 'ghost.strike D', u: 'assets/ghost-clips/cyan/strike/small_D.png', box: 128, cols: 6, n: 24, drawn: 2 * 1.85 * CELL },
];
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--no-sandbox'] });
const p = await b.newPage();
await p.goto(`http://127.0.0.1:${PORT}/boardxl.html`, { waitUntil: 'domcontentloaded' });
const out = await p.evaluate(async (S) => {
  const r = [];
  for (const s of S) {
    const im = new Image(); im.src = '/' + s.u; await im.decode();
    const c = document.createElement('canvas'); c.width = c.height = s.box;
    const x = c.getContext('2d', { willReadFrequently: true });
    const cy = [], cx = [], top = [], bot = [], area = [];
    for (let f = 0; f < s.n; f++) {
      x.clearRect(0, 0, s.box, s.box);
      x.drawImage(im, (f % s.cols) * s.box, Math.floor(f / s.cols) * s.box, s.box, s.box, 0, 0, s.box, s.box);
      const d = x.getImageData(0, 0, s.box, s.box).data;
      let a = 0, sx = 0, sy = 0, t = 1e9, bt = -1;
      for (let i = 0; i < s.box * s.box; i++) { if (d[i * 4 + 3] > 8) { a++; sx += i % s.box; sy += (i / s.box) | 0; const yy = (i / s.box) | 0; if (yy < t) t = yy; if (yy > bt) bt = yy; } }
      cx.push(sx / a); cy.push(sy / a); top.push(t); bot.push(bt); area.push(a);
    }
    const rng = a => Math.max(...a) - Math.min(...a);
    r.push({ l: s.l, k: s.box / s.drawn, drawn: +s.drawn.toFixed(1),
      cy_pp_box: +rng(cy).toFixed(2), cx_pp_box: +rng(cx).toFixed(2),
      top_pp_box: rng(top), h_pp_box: rng(bot.map((v, i) => v - top[i])),
      area_pp_pct: +(100 * rng(area) / (area.reduce((t, v) => t + v, 0) / area.length)).toFixed(1),
      cy_pp_screen: +(rng(cy) / s.box * s.drawn).toFixed(2),
      cx_pp_screen: +(rng(cx) / s.box * s.drawn).toFixed(2),
      h_pp_screen: +(rng(bot.map((v, i) => v - top[i])) / s.box * s.drawn).toFixed(2) });
  }
  return r;
}, S);
console.log('sheet'.padEnd(20), 'drawnPx'.padEnd(8), 'cy_pp_px'.padEnd(9), 'cx_pp_px'.padEnd(9), 'height_pp_px'.padEnd(13), 'area_pp_%');
for (const o of out) console.log(o.l.padEnd(20), String(o.drawn).padEnd(8), String(o.cy_pp_screen).padEnd(9), String(o.cx_pp_screen).padEnd(9), String(o.h_pp_screen).padEnd(13), o.area_pp_pct);
await b.close();
