/**
 * RG-C5 verdict on the death animation, with its own DETERMINISM CONTROL.
 *
 * My first attempt hashed whole frames and reported 161/210 frames differing
 * between a rung-1 and a rung-400 death. Then the control — the SAME rung run
 * twice — differed in exactly as many. The signal was my own harness drifting
 * between sequential runs in one page context, not the game. A comparison that
 * reports a difference is worthless until you have shown the identical case
 * reports none.
 *
 * So: three runs (rung 1, rung 1 again, rung 400), compare A-vs-A2 (must be 0)
 * against A-vs-B (the actual question), on real pixels with a reported bbox,
 * at named frames across the whole sequence.
 */
import puppeteer from 'puppeteer-core';
const FRAMES = [0, 1, 3, 6, 9, 20, 44, 88, 100, 149, 160];

const browser = await puppeteer.launch({
  executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  headless: true, args: ['--no-sandbox'],
});
const page = await browser.newPage();
await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });
await page.goto(`http://127.0.0.1:${process.argv[2] || '5188'}/`, { waitUntil: 'load' });
await new Promise((r) => setTimeout(r, 500));

const out = await page.evaluate((FRAMES) => {
  const G = window.SwoobahGame, Maze = window.SwoobahMaze;
  function arm(s, n) {
    s.round.phase = { kind: 'active' }; s.round.survived = n; s.round.rung = 0;
    s.round.outcome = null; s.warden = null; s.idleFrames = 0; s.phase = 'play';
  }
  function step(s) {
    const W = Maze.W, N = W * Maze.H, start = s.player.row * W + s.player.col;
    const prev = new Int32Array(N).fill(-1), seen = new Uint8Array(N), q = [start];
    seen[start] = 1; const D = [[0, -1], [-1, 0], [0, 1], [1, 0]]; let goal = -1;
    for (let qi = 0; qi < q.length; qi++) {
      const cur = q[qi], cc = cur % W, cr = (cur - cc) / W;
      if (cur !== start && (s.grid.orbs[cur] || s.grid.power[cur])) { goal = cur; break; }
      for (const [dx, dy] of D) {
        const nc = (cc + dx + W) % W, nr = cr + dy;
        if (nr < 0 || nr >= Maze.H) continue;
        const ni = nr * W + nc;
        if (seen[ni] || Maze.isWall(s.grid, nc, nr)) continue;
        seen[ni] = 1; prev[ni] = cur; q.push(ni);
      }
    }
    if (goal < 0) return null;
    let cur = goal; while (prev[cur] !== -1 && prev[cur] !== start) cur = prev[cur];
    const cc = cur % W, cr = (cur - cc) / W;
    if (cr < s.player.row) return 'up'; if (cr > s.player.row) return 'down';
    const dx = cc - s.player.col;
    return (dx > 1 || (dx < 0 && dx > -Maze.W / 2)) ? 'left' : 'right';
  }
  const canvas = document.getElementById('screen'), cctx = canvas.getContext('2d');
  const scale = canvas.width / window.SwoobahGame.VIEW.W;

  function run(rung) {
    const s = G.newGame(); s.hunters = []; arm(s, 3);
    let g = 0;
    while (s.phase === 'play' && g < 20000) { const d = step(s); if (d) s.player.wantDir = d; G.tick(s); g++; }
    s.round.survived = rung;
    if (s.round.outcome) s.round.outcome.rung = rung;
    const keep = {};
    const max = Math.max.apply(null, FRAMES);
    for (let f = 0; f <= max; f++) {
      G.render(s);
      if (FRAMES.indexOf(f) >= 0) keep[f] = new Uint8ClampedArray(cctx.getImageData(0, 0, canvas.width, canvas.height).data);
      G.tick(s);
    }
    return keep;
  }
  const A = run(1), A2 = run(1), B = run(400);

  function bbox(a, b) {
    let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1, n = 0;
    for (let y = 0; y < canvas.height; y++) for (let x = 0; x < canvas.width; x++) {
      const i = (y * canvas.width + x) * 4;
      if (a[i] !== b[i] || a[i + 1] !== b[i + 1] || a[i + 2] !== b[i + 2]) {
        n++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      }
    }
    if (!n) return { n: 0 };
    return { n, tile: { col: Math.floor(x0 / scale / 8) + '-' + Math.floor(x1 / scale / 8), row: Math.floor((y0 / scale - 24) / 8) + '-' + Math.floor((y1 / scale - 24) / 8) } };
  }
  const control = {}, question = {};
  for (const f of FRAMES) { control[f] = bbox(A[f], A2[f]); question[f] = bbox(A[f], B[f]); }
  return { control_sameRungTwice: control, question_rung1_vs_rung400: question };
}, FRAMES);

await browser.close();
const fmt = (o) => Object.entries(o).map(([f, v]) => `f${f}:${v.n}${v.n ? ` @tile col ${v.tile.col} row ${v.tile.row}` : ''}`).join('  ');
console.log('CONTROL  (rung 1 vs rung 1, must be all 0):\n  ' + fmt(out.control_sameRungTwice));
console.log('QUESTION (rung 1 vs rung 400):\n  ' + fmt(out.question_rung1_vs_rung400));
