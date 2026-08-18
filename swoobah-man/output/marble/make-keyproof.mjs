/* THE KEY PROOF + THE CONTACT SHEET.
 *
 * Read-only on every source. Writes ONLY into output/marble/.
 *
 *  KIT-CONTACT.png      all 18 pieces, labelled, each over a LIGHT half and a
 *                       DARK half so the matte is judged on both in one look.
 *  KEY-PROOF-light.png  one representative piece (corner-l-open-top-left) over
 *  KEY-PROOF-dark.png   white / over the game's real corridor floor #0a1c26,
 *                       at 1:1, at the size it would actually be drawn on a
 *                       Pixel 7 (41.19 device px per tile at the near row, so a
 *                       85px kit bar -> 1 tile), and at 6x zoom on the edge.
 *
 * Usage: node output/marble/make-keyproof.mjs
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import puppeteer from 'puppeteer-core';

const DIR = 'input/carrara-marble';
const files = readdirSync(DIR).filter(f => f.endsWith('.png')).sort();
const imgs = files.map(f => ({ name: f, uri: 'data:image/png;base64,' + readFileSync(DIR + '/' + f).toString('base64') }));

/* measured in probe5 off the LIVE game at Pixel 7 */
const GEOM = JSON.parse(readFileSync('output/marble/probe5-livegeom.json', 'utf8'));
const NEAR = GEOM.rows[GEOM.rows.length - 1];        // row 49
const nearTileW = NEAR.tileW * GEOM.dscale;          // device px
const nearRowH = NEAR.rowH * GEOM.dscale;
const wallDev = GEOM.WALL * GEOM.dscale;

const b = await puppeteer.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true, args: ['--no-sandbox'],
});
const p = await b.newPage();

const outs = await p.evaluate(async (list, nearTileW2, nearRowH2, wallDev2) => {
  const load = async (uri) => { const im = new Image(); await new Promise((r, j) => { im.onload = r; im.onerror = j; im.src = uri; }); return im; };
  const loaded = [];
  for (const it of list) loaded.push({ name: it.name, im: await load(it.uri) });

  const FLOOR = '#0a1c26';        // the game's real corridor floor (js/game.js PAL.floor)
  const LIGHT = '#ffffff';
  const results = {};

  /* ── 1. CONTACT SHEET ── */
  {
    const COLS = 6, CELL_W = 300, CELL_H = 340, PADT = 46;
    const ROWSN = Math.ceil(loaded.length / COLS);
    const c = document.createElement('canvas');
    c.width = COLS * CELL_W; c.height = PADT + ROWSN * CELL_H + 30;
    const x = c.getContext('2d');
    x.fillStyle = '#15181c'; x.fillRect(0, 0, c.width, c.height);
    x.fillStyle = '#e8ecf2'; x.font = 'bold 24px system-ui, sans-serif';
    x.fillText('CARRARA MARBLE KIT — all 18 pieces, each over LIGHT (left half) and DARK (right half). Source resolution, fit to cell.', 16, 30);
    loaded.forEach((it, i) => {
      const cx = (i % COLS) * CELL_W, cy = PADT + Math.floor(i / COLS) * CELL_H;
      const bw = CELL_W - 24, bh = CELL_H - 60;
      // split background
      x.fillStyle = LIGHT; x.fillRect(cx + 12, cy + 8, bw / 2, bh);
      x.fillStyle = FLOOR; x.fillRect(cx + 12 + bw / 2, cy + 8, bw / 2, bh);
      const s = Math.min(bw / it.im.width, bh / it.im.height) * 0.92;
      const dw = it.im.width * s, dh = it.im.height * s;
      x.drawImage(it.im, cx + 12 + (bw - dw) / 2, cy + 8 + (bh - dh) / 2, dw, dh);
      x.fillStyle = '#9fb0c0'; x.font = '13px ui-monospace, monospace';
      x.fillText(it.name.replace('.png', ''), cx + 12, cy + bh + 26);
      x.fillStyle = '#6c7d8c';
      x.fillText(`${it.im.width} x ${it.im.height}`, cx + 12, cy + bh + 42);
    });
    results.contact = c.toDataURL('image/png');
  }

  /* ── 2. KEY PROOF, over LIGHT and over the game's DARK floor ── */
  const piece = loaded.find(v => v.name === 'corner-l-open-top-left.png');
  const mk = (bg, label) => {
    const c = document.createElement('canvas');
    c.width = 1340; c.height = 640;
    const x = c.getContext('2d');
    x.fillStyle = bg; x.fillRect(0, 0, c.width, c.height);
    const ink = bg === LIGHT ? '#101418' : '#dbe6ef';
    x.fillStyle = ink; x.font = 'bold 20px system-ui, sans-serif';
    x.fillText(label, 16, 30);
    x.font = '14px ui-monospace, monospace';

    // (a) 1:1 source, scaled 0.9 to fit
    const s1 = 0.9;
    x.drawImage(piece.im, 30, 60, piece.im.width * s1, piece.im.height * s1);
    x.fillText('1:1 source x0.9  (296 x 427)', 30, 60 + piece.im.height * s1 + 22);

    /* (b) at the size the GAME would draw it, if the kit's 85px bar is ONE TILE
     * (mapping C).  85 kit px -> 41.19 device px at the near row.  Uniform. */
    const k = nearTileW2 / 85;
    const dw = piece.im.width * k, dh = piece.im.height * k;
    x.drawImage(piece.im, 330, 60, dw, dh);
    x.fillText(`real draw size, uniform`, 330, 60 + dh + 22);
    x.fillText(`${dw.toFixed(0)} x ${dh.toFixed(0)} device px`, 330, 60 + dh + 40);

    /* (c) the same, but PUT THROUGH THE GAME'S CAMERA: the 296x296 footprint is
     * squashed to the near row's tile aspect, and the 130px extrusion is drawn
     * at the game's CONSTANT wall height instead of scaling with it. */
    const footH = 296, extr = 130;
    const sx = nearTileW2 / 85;
    const syTop = nearRowH2 / 85;                 // ground squash
    const bx = 560, by = 60;
    // top face (source y 0..296)
    x.drawImage(piece.im, 0, 0, piece.im.width, footH, bx, by, piece.im.width * sx, footH * syTop);
    // south face (source y 296..427) drawn at the game's constant wall height
    x.drawImage(piece.im, 0, footH, piece.im.width, piece.im.height - footH,
      bx, by + footH * syTop, piece.im.width * sx, wallDev2);
    x.fillText(`IN THE GAME'S CAMERA (squash + split face)`, bx, by + footH * syTop + wallDev2 + 22);
    x.fillText(`${(piece.im.width * sx).toFixed(0)} x ${(footH * syTop + wallDev2).toFixed(0)} device px`, bx, by + footH * syTop + wallDev2 + 40);

    /* (d) 6x ZOOM on the outer edge — the halo/fringe test */
    const zx = 980, zy = 60, ZW = 320, ZH = 260, Z = 6;
    // sample the piece's south-east outer corner where the bevel + rim live
    const sxr = 240, syr = 380;
    x.imageSmoothingEnabled = false;
    x.drawImage(piece.im, sxr, syr, ZW / Z, ZH / Z, zx, zy, ZW, ZH);
    x.imageSmoothingEnabled = true;
    x.strokeStyle = ink; x.lineWidth = 1; x.strokeRect(zx + .5, zy + .5, ZW, ZH);
    x.fillText(`6x ZOOM on the outer edge (src ${sxr},${syr})`, zx, zy + ZH + 22);

    // (e) 6x zoom on the INNER concave corner
    const zy2 = 360, sxr2 = 190, syr2 = 190;
    x.imageSmoothingEnabled = false;
    x.drawImage(piece.im, sxr2, syr2, ZW / Z, ZH / Z, zx, zy2, ZW, ZH);
    x.imageSmoothingEnabled = true;
    x.strokeRect(zx + .5, zy2 + .5, ZW, ZH);
    x.fillText(`6x ZOOM on the INNER corner fillet (src ${sxr2},${syr2})`, zx, zy2 + ZH + 22);
    return c.toDataURL('image/png');
  };
  results.light = mk(LIGHT, 'KEY PROOF over WHITE — corner-l-open-top-left.png');
  results.dark = mk(FLOOR, "KEY PROOF over the GAME'S CORRIDOR FLOOR #0a1c26 — corner-l-open-top-left.png");
  return results;
}, imgs, nearTileW, nearRowH, wallDev);

await b.close();
const wr = (name, uri) => writeFileSync(`output/marble/${name}`, Buffer.from(uri.split(',')[1], 'base64'));
wr('KIT-CONTACT.png', outs.contact);
wr('KEY-PROOF-light.png', outs.light);
wr('KEY-PROOF-dark.png', outs.dark);
console.log('wrote output/marble/KIT-CONTACT.png, KEY-PROOF-light.png, KEY-PROOF-dark.png');
console.log(`near tile = ${nearTileW.toFixed(2)} x ${nearRowH.toFixed(2)} device px, wall = ${wallDev.toFixed(2)} device px`);
