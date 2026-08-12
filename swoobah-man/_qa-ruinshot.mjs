/* RUINSHOT — the first honest look at the rebuilt board: a real layout, in the
 * derived pale-sandstone palette, under the pitched camera.
 *
 * This is a PREVIEW, not the shipped renderer. It exists because every judgement
 * up to now has been made on a ratio table or a flat placeholder, and neither
 * answers the only question that matters — does it look like the man's map.
 *
 * THE CAMERA: pitch, no yaw (Tim's call). The ground plane is squashed
 * vertically; walls stand up from it showing a lit TOP and a shaded FRONT FACE.
 * Horizontal corridors stay horizontal and vertical ones stay vertical, so the
 * d-pad mapping is untouched — that is the whole reason pitch was chosen over
 * the reference's full 45-degree rotation.
 *
 * Painter's algorithm, back to front: a wall must be able to occlude the wall
 * behind it or there is no depth, only a pattern.
 *
 * Usage: node _qa-ruinshot.mjs [layout.mjs] [outname]
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import puppeteer from 'puppeteer-core';

const src = process.argv[2] || 'output/ruin/layout-Btun.mjs';
const out = process.argv[3] || 'RUIN-PREVIEW';
const L = (await import(pathToFileURL(src).href)).default;

/* PALE SANDSTONE — derived by _qa-ruinpal.mjs against the measured reference,
 * every value gated there. The two deliberate departures from that derivation:
 *   • water is the REFERENCE'S OWN turquoise (#4eaba2, measured by _qa-mapref),
 *     not the greener compromise. Tim took the GATE off volt precisely so the
 *     pool could be the colour it is in his photo.
 *   • the GATE is therefore no longer volt. It is a dark opening with daylight
 *     beyond it — the way OUT of the ruin. Desaturated and cool, so it cannot
 *     be confused with gold (money), with volt (the player), or with the pool.
 *     Provisional and unmeasured; the ratio work comes next. */
const PAL = {
  sandLit: '#e4ac72', sandShade: '#b46d4f',
  wallTop: '#f4d3ad', wallSun: '#b87c4e', wallShade: '#8a5334', wallFoot: '#432517',
  orb: '#f0b542', orbCore: '#1e1403',
  water: '#4eaba2', waterLit: '#7fd0c4',
  gateJamb: '#3a2418', gateGlow: '#dbe9f2',
  player: '#00F0FF',
  void: '#7a5a3e',
};

const T = 22;          // logical px per tile in this preview
const SQUASH = 0.68;   // ground-plane vertical squash — the pitch
const WALL_H = 1.75;    // wall height in TILE widths. The plan budgeted 1.35 and
                       // the palette work measured that as too short against the
                       // reference; taller halved the distribution error.
const SUN = { dx: 1, dy: 1 };   // one raking sun, upper-left, shadows down-right

mkdirSync('output/ruin', { recursive: true });
const b = await puppeteer.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true, args: ['--no-sandbox'],
});
const p = await b.newPage();

const png = await p.evaluate((L2, PAL2, T2, S2, WH2, SUN2) => {
  const { W, H, LAYOUT, GATE, SPAWN } = L2;
  const wallH = WH2 * T2;
  const pad = Math.ceil(wallH) + 24;
  const c = document.createElement('canvas');
  c.width = W * T2 + 48;
  c.height = Math.ceil(H * T2 * S2) + pad + 24;
  const x = c.getContext('2d');
  const OX = 24, OY = pad;

  const at = (col, row) => (row < 0 || row >= H || col < 0 || col >= W ? '#' : LAYOUT[row][col]);
  const solid = (col, row) => { const ch = at(col, row); return ch === '#' || ch === '~'; };
  const isWall = (col, row) => at(col, row) === '#';
  const gy = (row) => OY + row * T2 * S2;
  const gx = (col) => OX + col * T2;

  x.fillStyle = PAL2.void; x.fillRect(0, 0, c.width, c.height);

  /* ── 1. the sand ── */
  for (let r = 0; r < H; r++) for (let col = 0; col < W; col++) {
    if (isWall(col, r)) continue;
    x.fillStyle = at(col, r) === '~' ? PAL2.water : PAL2.sandLit;
    x.fillRect(gx(col), gy(r), T2 + 1, T2 * S2 + 1);
  }
  /* ── 1b. THE CAST SHADOWS, as real geometry ──
   * The first pass shaded a tile if a neighbour held stone, which is an
   * ambient-occlusion rule, not a shadow — it produced a faint outline round
   * every block and no direction at all. A shadow is the wall's own silhouette
   * PROJECTED along the sun ray, so it has to be drawn as a displaced copy of
   * the block, clipped to the ground. That is what gives the reference its
   * long raking light, and it is most of why the walls there read as tall. */
  const SH_X = T2 * 0.55, SH_Y = T2 * S2 * 0.55 + wallH * 0.42;
  x.save();
  x.globalAlpha = 0.42;
  x.fillStyle = '#5c3620';
  for (let r = 0; r < H; r++) for (let col = 0; col < W; col++) {
    if (!solid(col, r)) continue;
    x.beginPath();
    x.moveTo(gx(col) + SH_X, gy(r) + SH_Y);
    x.lineTo(gx(col + 1) + SH_X, gy(r) + SH_Y);
    x.lineTo(gx(col + 1) + SH_X, gy(r + 1) + SH_Y);
    x.lineTo(gx(col) + SH_X, gy(r + 1) + SH_Y);
    x.closePath(); x.fill();
  }
  x.restore();
  /* stone never receives its own cast shadow here — repaint the sand under it
   * would be wrong, so instead the stone is drawn after and covers it */
  /* the pool's lit rim, so water reads as a surface and not a hole */
  for (let r = 0; r < H; r++) for (let col = 0; col < W; col++) {
    if (at(col, r) !== '~') continue;
    if (at(col, r - 1) !== '~') { x.fillStyle = PAL2.waterLit; x.fillRect(gx(col), gy(r), T2 + 1, 3); }
  }

  /* ── 2. the stone, back to front ── */
  for (let r = 0; r < H; r++) {
    for (let col = 0; col < W; col++) {
      if (!isWall(col, r)) continue;
      const x0 = gx(col), y0 = gy(r), y1 = gy(r + 1);
      const openInFront = !isWall(col, r + 1);

      /* the FRONT FACE, only where the wall actually ends and air begins */
      if (openInFront) {
        x.fillStyle = PAL2.wallSun;
        x.fillRect(x0, y1 - wallH, T2 + 1, wallH);
        /* the shaded side of the same face, so the block has two values and
         * reads as a solid rather than a card */
        x.fillStyle = PAL2.wallShade;
        x.fillRect(x0, y1 - wallH * 0.34, T2 + 1, wallH * 0.34);
        /* THE CONTACT BAND — the one cue present at every wall/ground boundary
         * regardless of where the sun is. Drawn as a short gradient rather than
         * a hard 1px line: the hard version measures the same and reads as ink
         * round every block, which is the open defect from the palette round. */
        const g = x.createLinearGradient(0, y1 - 5, 0, y1 + 2);
        g.addColorStop(0, 'rgba(67,37,23,0.85)');
        g.addColorStop(1, 'rgba(67,37,23,0)');
        x.fillStyle = g;
        x.fillRect(x0, y1 - 5, T2 + 1, 7);
      }
      /* the LIT TOP — the wall's true plan footprint, and the whole 3D read */
      x.fillStyle = PAL2.wallTop;
      x.fillRect(x0, y0 - wallH, T2 + 1, (y1 - y0) + 1);
      /* course line along the top's front edge */
      x.fillStyle = 'rgba(120,78,50,0.35)';
      x.fillRect(x0, y1 - wallH - 1, T2 + 1, 1);
    }
  }

  /* ── 3. the money — a bright ring around a dark core, which is what lets gold
   * survive on BRIGHT sand (flat gold measures 1.10:1 there and vanishes) ── */
  for (let r = 0; r < H; r++) for (let col = 0; col < W; col++) {
    const ch = at(col, r);
    if (ch !== '.' && ch !== 'o') continue;
    const cx = gx(col) + T2 / 2, cy = gy(r) + T2 * S2 / 2;
    const rad = ch === 'o' ? T2 * 0.30 : T2 * 0.19;
    x.fillStyle = PAL2.orb;
    x.beginPath(); x.ellipse(cx, cy, rad, rad * S2, 0, 0, 7); x.fill();
    x.fillStyle = PAL2.orbCore;
    x.beginPath(); x.ellipse(cx, cy, rad * 0.42, rad * 0.42 * S2, 0, 0, 7); x.fill();
  }

  /* ── 4. the GATE — a hole through the wall with daylight past it ── */
  {
    const x0 = gx(GATE.col), y1 = gy(GATE.row + 1);
    x.fillStyle = PAL2.gateJamb;
    x.fillRect(x0 - 2, y1 - wallH, T2 + 5, wallH);
    x.fillStyle = PAL2.gateGlow;
    x.fillRect(x0 + 3, y1 - wallH * 0.82, T2 - 5, wallH * 0.82);
  }

  /* ── 5. the player, so scale is legible ── */
  {
    const cx = gx(SPAWN.col) + T2 / 2, cy = gy(SPAWN.row) + T2 * S2 / 2;
    x.fillStyle = '#0D0F15';
    x.beginPath(); x.arc(cx, cy - T2 * 0.3, T2 * 0.46, 0, 7); x.fill();
    x.fillStyle = PAL2.player;
    x.beginPath(); x.arc(cx, cy - T2 * 0.3, T2 * 0.38, 0.5, 5.9); x.lineTo(cx, cy - T2 * 0.3); x.fill();
  }

  return c.toDataURL('image/jpeg', 0.93);
}, L, PAL, T, SQUASH, WALL_H, SUN);

writeFileSync(`output/ruin/${out}.jpg`, Buffer.from(png.split(',')[1], 'base64'));
await b.close();
console.log(`  ${src}  ->  output/ruin/${out}.jpg   (pitch ${SQUASH}, wall ${WALL_H}x tile)`);
