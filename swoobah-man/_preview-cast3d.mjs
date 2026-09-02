/* THE 3D-PASS CAST CAMERA — a copy of `_preview-cast.mjs` whose sprite draw
 * takes a GROUNDING pass before it hits the board.
 *
 *   node _preview-cast3d.mjs output/cast-preview/optB B-flat
 *   node _preview-cast3d.mjs output/cast-preview/optB B-shadow            --shadow
 *   node _preview-cast3d.mjs output/cast-preview/optB B-shadow-lift       --shadow --lift 0.22
 *   node _preview-cast3d.mjs output/cast-preview/optB B-shadow-lift-relit --shadow --lift 0.22 --relit
 *   node _preview-cast3d.mjs output/cast-preview/optA A-shadow-lift-relit --shadow --lift 0.22 --relit
 *   node _preview-cast3d.mjs --compose
 *
 * Tim: "de characters zien er wat plat uit ook al hebben we toch een soort 3D
 * map". The board is a perspective plate; the cast is a flat cut-out pasted on
 * it. The three things a flat cut-out is missing, in the board's OWN grammar
 * (see `js/boardxl.js` `pellet()` — every dot levitates 0.235 squares over a
 * contact shadow, which is how this board says "this object stands here"):
 *
 *   --shadow        a contact ellipse on the stone, rx 0.62 / ry 0.26 cell
 *   --lift <cells>  the sprite raised off the cell while the shadow stays put
 *   --relit         a baked top-left→bottom-right luminance ramp + a 1px
 *                   basalt inner rim on the bottom-right edge of the alpha
 *
 * NOT a gate, and it changes NOTHING: `js/xlplay.js` still draws its own
 * placeholder circles, and the candidate sprites are painted on a SEPARATE
 * offscreen canvas that is injected as a decoded <img>. Nothing tracked is
 * edited to look at art.
 *
 * Everything else is inherited verbatim from `_preview-cast.mjs`: the in-page
 * round start, the engine-derived sprite diameter
 *
 *     diameter = 2 * PLAYER_RADIUS_CELLS (0.70) * __cellPx(col, row)
 *     diameter = 2 * HUNTER_RADIUS_CELLS (0.78) * __cellPx(col, row)
 *
 * read LIVE off window.SwoobahXLPlay, the four-directions-along-one-lane quad,
 * the 4x nearest-neighbour crops taken off the DPR canvas, and the file-size
 * floor on disk (an overlay <canvas> in the document blacks out the game canvas
 * in headless while every in-page probe still reads "inked", so the ARTIFACT is
 * what gets judged, not the DOM).
 *
 * Written per run, all under `output/cast-3d/`:
 *   <tag>-plate.png          1600x900, the board with NO sprites (the ring
 *                            colour is measured on this, so the contact shadow
 *                            cannot contaminate the stone reading)
 *   <tag>-desktop.png        1600x900 DPR 1, board + cast
 *   <tag>-crop-<pos>.png     the U sprite, 6x6 movement cells, 4x nearest
 *   <tag>-quad-<pos>.png     all four directions at that position, 4x nearest
 *   <tag>-pixel7.png         412x915 DPR 2.625
 *   <tag>-pixel7-crop.png    one 4x crop off the phone's DPR canvas
 *   <tag>-measure.json       diameters, lift, crop rects, canvas offsets
 * and from `--compose`: CAST-3D.png, CAST-3D-1x.png, REPORT.md
 */

import { createServer } from 'node:http';
import { readFileSync, writeFileSync, existsSync, mkdirSync, statSync } from 'node:fs';
import { join, extname, normalize, basename } from 'node:path';
import { spawnSync } from 'node:child_process';
import puppeteer from 'puppeteer-core';

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const OUT = 'output/cast-3d/';
const ARGV = process.argv.slice(2);
const COMPOSE = ARGV.includes('--compose');
const FLAG = (n) => ARGV.includes(n);
const OPT = (n, d) => { const i = ARGV.indexOf(n); return i >= 0 && ARGV[i + 1] ? ARGV[i + 1] : d; };
const POS = ARGV.filter((a) => !a.startsWith('--') && ARGV[ARGV.indexOf(a) - 1] !== '--lift');

const SRC = (POS[0] || 'output/cast-preview/optB').replace(/[\\]/g, '/').replace(/\/+$/, '');
const TAG = (POS[1] || 'B-flat').replace(/[^\w-]/g, '');
const DO_SHADOW = FLAG('--shadow');
const LIFT = FLAG('--lift') ? Number(OPT('--lift', '0.22')) : 0;
const DO_RELIT = FLAG('--relit');
const PORT = 6140 + (process.pid % 60);
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json', '.woff2': 'font/woff2' };

/* ── THE FIVE VARIANTS, in the order they are read on the sheet ──────────── */
const ROWS = [
  { tag: 'B-flat', src: 'output/cast-preview/optB', label: 'B-flat', sub: 'optB as-is (baseline)' },
  { tag: 'B-shadow', src: 'output/cast-preview/optB', label: 'B-shadow', sub: 'contact ellipse on the stone' },
  { tag: 'B-shadow-lift', src: 'output/cast-preview/optB', label: 'B-shadow-lift', sub: '+ raised 0.22 cell (pellet grammar)' },
  { tag: 'B-shadow-lift-relit', src: 'output/cast-3d/optB-relit', label: 'B-shadow-lift-relit', sub: '+ baked ramp 1.18 -> 0.50 + basalt rim' },
  { tag: 'A-shadow-lift-relit', src: 'output/cast-3d/optA-relit', label: 'A-shadow-lift-relit', sub: 'the same pass on optA (Tim plates)' },
];

const server = createServer((q, r) => {
  try {
    const rel = normalize(decodeURIComponent(q.url.split('?')[0])).replace(/^[/\\]+/, '') || 'boardxl.html';
    const body = readFileSync(join(process.cwd(), rel));
    r.writeHead(200, { 'Content-Type': MIME[extname(rel)] || 'application/octet-stream', 'cache-control': 'no-store' });
    r.end(body);
  } catch { r.writeHead(404); r.end('not found'); }
});

const MAIN_SPOTS = [
  { pos: 'far', col: 13, row: 1, step: [2, 0] },
  { pos: 'ghosthouse', col: 13, row: 13, step: [2, 0] },
  { pos: 'tunnel', col: 0, row: 13, step: [2, 0] },
  { pos: 'near', col: 13, row: 27, step: [2, 0] },
];
const CHASER_SPOTS = [
  { pos: 'c-far', col: 33, row: 1, step: [2, 0] },
  { pos: 'c-mid', col: 5, row: 20, step: [2, 0] },
  { pos: 'c-tunnel', col: 56, row: 13, step: [-2, 0] },
  { pos: 'c-near', col: 33, row: 27, step: [2, 0] },
  { pos: 'c-spawnrow', col: 36, row: 23, step: [2, 0] },
];

/* ── PAGE SIDE ──────────────────────────────────────────────────────────── */

const START = `(async function () {
  const P = window.SwoobahXLPlay, R = window.SwoobahXLRound;
  P.__setManual(true);
  const st0 = P.roundState();
  if (st0.phase.kind === 'game' || st0.phase.kind === 'runup') R.forfeitRound(st0);
  await P.startRound();
  P.repaint();
  const st = P.roundState();
  return { cell: P.playerCell(), phase: st.phase.kind,
           playerR: P.PLAYER_RADIUS_CELLS, hunterR: P.HUNTER_RADIUS_CELLS };
})`;

/** The 3D pass. Three optional steps, all in CELL units so they scale with the
 *  perspective exactly the way the sprite already does:
 *
 *  1. CONTACT SHADOW. An ellipse on the cell centre, rx 0.62 / ry 0.26 cell,
 *     rgba(0,0,0,0.55) held solid to 62% of the radius and then run out to
 *     zero, so the edge is soft without a blur filter. Drawn BEFORE the sprite.
 *     It stays on the CELL — it never moves with the lift, which is the whole
 *     point: the gap between the shadow and the feet is the height.
 *
 *  2. LIFT. The sprite is drawn `lift` cells above the cell centre. This is the
 *     board's own grammar, lifted off `js/boardxl.js` pellet(): every dot on
 *     this board floats 0.235 squares over a contact shadow.
 *
 *  3. RELIGHT is NOT here — it is baked into the sprite files before the run,
 *     because a per-frame filter would be a different picture from the one the
 *     engine would ship. `--relit` points this camera at the baked directory.
 *
 *  THE OVERLAY IS AN <img>, NOT A SECOND <canvas>: appending a second canvas
 *  over the game canvas makes headless Chrome's screenshot compositor hand back
 *  a BLACK game canvas (measured: board mean luminance 47.9 -> 11.7 the moment
 *  an EMPTY overlay canvas was appended) while getImageData still read 84%
 *  inked. So the sprites are drawn offscreen and only a decoded <img> enters
 *  the document. */
const DRAW = `(async function (variant, spots, opt) {
  const P = window.SwoobahXLPlay, B = window.SwoobahBoardXL;
  const gc = document.querySelector('canvas');
  const box = gc.getBoundingClientRect();
  const dpr = gc.width / box.width;

  const ov = document.createElement('canvas');
  ov.width = gc.width; ov.height = gc.height;
  window.__castOverlay = ov;

  const load = (n) => new Promise((res, rej) => {
    const i = new Image();
    i.onload = () => res(i);
    i.onerror = () => rej(new Error('missing sprite: ' + n));
    i.src = '/' + variant + '/' + n + '.png';
  });
  const S = {};
  for (const who of ['main', 'chaser'])
    for (const d of ['U', 'D', 'L', 'R']) S[who + d] = await load(who + '_' + d);

  function contactShadow(ctx, cx, cy, s) {
    const rx = 0.62 * s, ry = 0.26 * s;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(rx, ry);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0.00, 'rgba(0,0,0,0.55)');
    g.addColorStop(0.62, 'rgba(0,0,0,0.55)');
    g.addColorStop(0.82, 'rgba(0,0,0,0.28)');
    g.addColorStop(1.00, 'rgba(0,0,0,0.00)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 0, 1, 0, 6.2832); ctx.fill();
    ctx.restore();
  }

  const ctx = ov.getContext('2d');
  ctx.clearRect(0, 0, ov.width, ov.height);
  const measured = [];
  for (const sp of spots) {
    const rad = sp.who === 'chaser' ? P.HUNTER_RADIUS_CELLS : P.PLAYER_RADIUS_CELLS;
    const cells = [];
    ['U', 'D', 'L', 'R'].forEach((d, i) => {
      const c = sp.col + sp.step[0] * i, r = sp.row + sp.step[1] * i;
      const xy = B.cellToScreen(c, r), s = P.__cellPx(c, r), dia = 2 * rad * s;
      if (opt.shadow) contactShadow(ctx, xy[0], xy[1], s);
      const cy = xy[1] - opt.lift * s;
      ctx.drawImage(S[sp.who + d], xy[0] - dia / 2, cy - dia / 2, dia, dia);
      cells.push({ dir: d, col: c, row: r, cellPxCanvas: +s.toFixed(2),
                   diameterCanvasPx: +dia.toFixed(2), diameterCssPx: +(dia / dpr).toFixed(2),
                   liftCanvasPx: +(opt.lift * s).toFixed(2) });
    });
    const anchor = B.cellToScreen(sp.col, sp.row);
    const last = B.cellToScreen(sp.col + sp.step[0] * 3, sp.row + sp.step[1] * 3);
    const s0 = P.__cellPx(sp.col, sp.row);
    measured.push({
      pos: sp.pos, who: sp.who, anchorCell: [sp.col, sp.row],
      anchorCanvas: [+anchor[0].toFixed(2), +anchor[1].toFixed(2)],
      cellPxCanvas: +s0.toFixed(2),
      cellPxCss: +(s0 / dpr).toFixed(2),
      diameterCssPx: +(2 * rad * s0 / dpr).toFixed(2),
      diameterCanvasPx: +(2 * rad * s0).toFixed(2),
      liftCanvasPx: +(opt.lift * s0).toFixed(2),
      radiusCells: rad,
      cells: cells,
      /* crop rectangles, in DPR canvas pixels. The top edge is pulled up by the
       * lift so a raised sprite cannot walk out of its own crop. */
      crop6: [Math.round(anchor[0] - 3 * s0), Math.round(anchor[1] - 3 * s0 - opt.lift * s0), Math.round(6 * s0), Math.round(6 * s0)],
      quad: [Math.round(Math.min(anchor[0], last[0]) - 3 * s0), Math.round(anchor[1] - 3 * s0 - opt.lift * s0),
             Math.round(Math.abs(last[0] - anchor[0]) + 6 * s0), Math.round(6 * s0)],
    });
  }
  const old = document.getElementById('cast-ov-img');
  if (old) old.remove();
  const img = document.createElement('img');
  img.id = 'cast-ov-img';
  img.style.cssText = 'position:fixed;left:' + box.left + 'px;top:' + box.top + 'px;'
    + 'width:' + box.width + 'px;height:' + box.height + 'px;'
    + 'pointer-events:none;z-index:9999;';
  img.src = ov.toDataURL('image/png');
  await img.decode();
  document.body.appendChild(img);

  return { dpr: dpr, canvas: [gc.width, gc.height], cssBox: [box.width, box.height],
           boxOrigin: [box.left, box.top], measured: measured };
})`;

const CROP = `(function (rect, zoom) {
  const gc = document.querySelector('canvas'), ov = window.__castOverlay;
  let [x, y, w, h] = rect;
  x = Math.max(0, Math.min(gc.width - 1, x)); y = Math.max(0, Math.min(gc.height - 1, y));
  w = Math.max(1, Math.min(gc.width - x, w)); h = Math.max(1, Math.min(gc.height - y, h));
  const c = document.createElement('canvas');
  c.width = w * zoom; c.height = h * zoom;
  const g = c.getContext('2d');
  g.imageSmoothingEnabled = false;
  g.drawImage(gc, x, y, w, h, 0, 0, w * zoom, h * zoom);
  g.drawImage(ov, x, y, w, h, 0, 0, w * zoom, h * zoom);
  return c.toDataURL('image/png');
})`;

/* ── PYTHON HELPERS (written into output/cast-3d/, run with PIL+numpy) ───── */

const PY_RELIT = String.raw`
import sys, os
import numpy as np
from PIL import Image

src, dst = sys.argv[1], sys.argv[2]
os.makedirs(dst, exist_ok=True)

# "dark basalt tone, not black" - the board's own cooled-stone value from
# js/game.js PAL.floor #2b2329.
BASALT = np.array([43.0, 35.0, 41.0])
RIM_K  = 0.70
TOP_GAIN, BOT_GAIN = 1.18, 0.50

def smoothstep(t):
    return t * t * (3.0 - 2.0 * t)

report = []
for who in ('main', 'chaser'):
    for d in ('U', 'D', 'L', 'R'):
        name = who + '_' + d
        im = Image.open(os.path.join(src, name + '.png')).convert('RGBA')
        a = np.asarray(im).astype(np.float64)
        alpha = a[..., 3]
        m = alpha > 8
        if not m.any():
            raise SystemExit('empty alpha: ' + name)
        ys, xs = np.nonzero(m)
        y0, y1, x0, x1 = int(ys.min()), int(ys.max()), int(xs.min()), int(xs.max())
        H, W = a.shape[:2]
        yy, xx = np.mgrid[0:H, 0:W].astype(np.float64)
        u = np.clip((xx - x0) / max(1, (x1 - x0)), 0.0, 1.0)
        v = np.clip((yy - y0) / max(1, (y1 - y0)), 0.0, 1.0)
        t = smoothstep((u + v) * 0.5)
        gain = TOP_GAIN + (BOT_GAIN - TOP_GAIN) * t
        rgb = a[..., :3] * gain[..., None]

        # 1-px inner rim, only where the alpha edge FACES bottom-right.
        tr  = np.zeros_like(m); tr[:, :-1]   = ~m[:, 1:]
        tb  = np.zeros_like(m); tb[:-1, :]   = ~m[1:, :]
        tbr = np.zeros_like(m); tbr[:-1, :-1] = ~m[1:, 1:]
        rim = m & (tr | tb | tbr)
        rgb[rim] = rgb[rim] * (1.0 - RIM_K) + BASALT * RIM_K

        out = np.concatenate([np.clip(rgb, 0, 255), alpha[..., None]], axis=2).astype(np.uint8)
        big = Image.fromarray(out, 'RGBA')
        big.save(os.path.join(dst, name + '.png'))

        # _96: premultiplied LANCZOS, the same contract optA/optB ship.
        p = np.asarray(big).astype(np.float64)
        al = p[..., 3:4] / 255.0
        pm = np.concatenate([p[..., :3] * al, p[..., 3:4]], axis=2).astype(np.uint8)
        sm = np.asarray(Image.fromarray(pm, 'RGBA').resize((96, 96), Image.LANCZOS)).astype(np.float64)
        sa = np.clip(sm[..., 3:4], 0, 255)
        sr = np.where(sa > 0, sm[..., :3] * 255.0 / np.maximum(sa, 1e-6), 0.0)
        fin = np.concatenate([np.clip(sr, 0, 255), sa], axis=2).astype(np.uint8)
        Image.fromarray(fin, 'RGBA').save(os.path.join(dst, name + '_96.png'))
        report.append('%s bbox %d,%d-%d,%d' % (name, x0, y0, x1, y1))
print('\n'.join(report))
`;

const PY_COMPOSE = String.raw`
import json, os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont

OUT = 'output/cast-3d/'
BG = (11, 10, 14)
rows = json.load(open(OUT + '_rows.json'))
COLS = [('quad-near',   'quad-near   4x   (bottom ring road, biggest cells)', '-quad-near.png'),
        ('quad-far',    'quad-far   4x   (top ring road, smallest cells)',    '-quad-far.png'),
        ('c-near',      'c-near   4x   (chaser, bottom ring road)',           '-quad-c-near.png'),
        ('pixel7-crop', 'pixel7-crop   4x   (phone 412x915, DPR 2.625)',      '-pixel7-crop.png')]

def font(sz, bold=False):
    p = 'C:/Windows/Fonts/' + ('arialbd.ttf' if bold else 'arial.ttf')
    try:    return ImageFont.truetype(p, sz)
    except: return ImageFont.load_default()

F_ROW, F_SUB, F_COL = font(34, True), font(20), font(24, True)

LAB_W, HEAD_H, GX, GY, PAD = 380, 66, 26, 30, 24
tiles = [[Image.open(OUT + r['tag'] + suf).convert('RGB') for _, _, suf in COLS] for r in rows]
cw = [max(tiles[i][c].width for i in range(len(rows))) for c in range(len(COLS))]
rh = [max(t.height for t in tiles[i]) for i in range(len(rows))]

W = PAD + LAB_W + sum(cw) + GX * len(COLS) + PAD
H = PAD + HEAD_H + sum(rh) + GY * len(rows) + PAD
sheet = Image.new('RGB', (W, H), BG)
dr = ImageDraw.Draw(sheet)

x = PAD + LAB_W
for c, (_, title, _) in enumerate(COLS):
    dr.text((x + cw[c] // 2, PAD + 14), title, font=F_COL, fill=(232, 232, 238), anchor='ma')
    x += cw[c] + GX

y = PAD + HEAD_H
for i, r in enumerate(rows):
    dr.text((PAD + 8, y + rh[i] // 2 - 18), r['label'], font=F_ROW, fill=(240, 240, 246))
    dr.text((PAD + 8, y + rh[i] // 2 + 22), r['sub'],   font=F_SUB, fill=(150, 150, 162))
    x = PAD + LAB_W
    for c in range(len(COLS)):
        sheet.paste(tiles[i][c], (x, y))
        x += cw[c] + GX
    y += rh[i] + GY
sheet.save(OUT + 'CAST-3D.png')
print('CAST-3D.png %dx%d' % sheet.size)

# ---- 1x: the desktop near crop per row, the camera's 4x nearest zoom undone
# with an exact BOX/4 reduction, so these pixels ARE the shipped pixels.
ones = []
for r in rows:
    im = Image.open(OUT + r['tag'] + '-crop-near.png').convert('RGB')
    a = np.asarray(im).astype(np.float64)
    h, w = a.shape[0] // 4 * 4, a.shape[1] // 4 * 4
    a = a[:h, :w].reshape(h // 4, 4, w // 4, 4, 3).mean(axis=(1, 3))
    ones.append(Image.fromarray(np.round(a).astype(np.uint8), 'RGB'))
LW, P2, G2 = 210, 18, 16
W2 = P2 + LW + max(o.width for o in ones) + P2
H2 = P2 + sum(o.height for o in ones) + G2 * len(ones) + P2
one = Image.new('RGB', (W2, H2), BG)
d2 = ImageDraw.Draw(one)
F1 = font(19, True)
y = P2
for r, o in zip(rows, ones):
    d2.text((P2 + 6, y + o.height // 2 - 9), r['label'], font=F1, fill=(240, 240, 246))
    one.paste(o, (P2 + LW, y))
    y += o.height + G2
one.save(OUT + 'CAST-3D-1x.png')
print('CAST-3D-1x.png %dx%d  (tile %dx%d)' % (one.size + ones[0].size))

# ---- WCAG contrast: sprite mean colour (alpha-weighted) vs the mean stone in a
# 1-cell ring around it. The ring is read off <tag>-plate.png - the board with
# NO sprites on it - so neither the sprite nor its own contact shadow can
# contaminate the number it is being compared against.
def lin(c):
    c = c / 255.0
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)

def relL(rgb):
    r, g, b = lin(np.array(rgb, dtype=np.float64))
    return 0.2126 * r + 0.7152 * g + 0.0722 * b

def ratio(c1, c2):
    a, b = relL(c1), relL(c2)
    hi, lo = max(a, b), min(a, b)
    return (hi + 0.05) / (lo + 0.05)

def sprite_mean(d):
    im = np.asarray(Image.open(os.path.join(d, 'main_U.png')).convert('RGBA')).astype(np.float64)
    a = im[..., 3]
    w = a.sum()
    return tuple((im[..., i] * a).sum() / w for i in range(3))

def ring_mean(plate, cx, cy, r_in, r_out):
    im = np.asarray(Image.open(plate).convert('RGB')).astype(np.float64)
    H, W = im.shape[:2]
    yy, xx = np.mgrid[0:H, 0:W]
    d = np.hypot(xx - cx, yy - cy)
    m = (d >= r_in) & (d <= r_out)
    return tuple(im[..., i][m].mean() for i in range(3)), int(m.sum())

lines = []
for tag in ('B-flat', 'B-shadow-lift-relit'):
    row = [r for r in rows if r['tag'] == tag][0]
    mj = json.load(open(OUT + tag + '-measure.json'))
    sm = sprite_mean(row['src'])
    dk = mj['desktop']
    ox, oy = dk['boxOrigin']
    for pos in ('near', 'far'):
        m = [x for x in dk['measured'] if x['pos'] == pos][0]
        cx = ox + m['anchorCanvas'][0] / dk['dpr']
        cy = oy + m['anchorCanvas'][1] / dk['dpr']
        s = m['cellPxCss']
        r_in = m['diameterCssPx'] / 2.0
        st, n = ring_mean(OUT + tag + '-plate.png', cx, cy, r_in, r_in + s)
        lines.append({'tag': tag, 'pos': pos, 'sprite': [round(float(v), 1) for v in sm],
                      'stone': [round(float(v), 1) for v in st], 'px': n,
                      'ratio': round(ratio(sm, st), 3),
                      'diameterCssPx': m['diameterCssPx'], 'cellPxCss': s})
json.dump(lines, open(OUT + '_contrast.json', 'w'), indent=2)
for l in lines:
    print('%-22s %-5s sprite %-20s stone %-20s -> %.3f:1' %
          (l['tag'], l['pos'], l['sprite'], l['stone'], l['ratio']))
`;

/* ── NODE SIDE ──────────────────────────────────────────────────────────── */

const files = [];
function writePng(name, dataUrl) {
  const p = OUT + name;
  writeFileSync(p, Buffer.from(dataUrl.split(',')[1], 'base64'));
  files.push(p);
}

function py(script, args, label) {
  const p = OUT + '_' + label + '.py';
  writeFileSync(p, script);
  const r = spawnSync('python', [p].concat(args), { encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`${label}.py failed:\n${r.stdout || ''}\n${r.stderr || ''}`);
  return (r.stdout || '').trim();
}

/** Screenshot, then check THE FILE — not the DOM. The in-page inked probe read
 *  84% while the PNG on disk was a black rectangle, because the defect was in
 *  the screenshot compositor and not in the canvas. A flat black 1600x900 PNG
 *  compresses to ~85KB; the lava plate does not go under ~700KB. */
async function shotFull(page, name, floorKB) {
  const p = OUT + name;
  await page.screenshot({ path: p });
  const kb = Math.round(statSync(p).size / 1024);
  if (kb < floorKB) throw new Error(`${name} is only ${kb}KB (floor ${floorKB}KB) — that is a BLANK board, not a board`);
  files.push(p);
  return kb;
}

async function shoot(browser, viewport, spots, label, variant, plateName) {
  const page = await browser.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(String(e).slice(0, 160)));
  await page.setViewport(viewport);
  await page.goto(`http://127.0.0.1:${PORT}/boardxl.html`, { waitUntil: 'load' });
  await page.waitForFunction('window.BOARD_XL_READY === true', { timeout: 30000 });
  await page.waitForFunction('!!window.SwoobahXLPlay', { timeout: 30000 });

  const start = await page.evaluate(`(${START})()`);

  /* SETTLE before anything is measured: the board repaints on a rAF the page
   * schedules itself, and the very first screenshot after a start caught a
   * BLACK game canvas. A picture of the cast against a void answers nothing. */
  await page.evaluate('window.SwoobahXLPlay.repaint()');
  await page.evaluate('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))');
  await new Promise((r) => setTimeout(r, 400));
  const inked = await page.evaluate(`(function () {
    const gc = document.querySelector('canvas');
    const d = gc.getContext('2d').getImageData(0, 0, gc.width, gc.height).data;
    let lit = 0;
    for (let i = 0; i < d.length; i += 4 * 997) if (d[i] + d[i + 1] + d[i + 2] > 40) lit++;
    return lit / Math.ceil(d.length / (4 * 997));
  })()`);
  if (inked < 0.2) throw new Error(`[${label}] the board is DARK (${(inked * 100).toFixed(1)}% inked) — the plate never painted, so this shot would be a lie`);

  /* THE BARE PLATE, before a single sprite exists. This is what the stone ring
   * gets measured on. */
  if (plateName) await shotFull(page, plateName, viewport.deviceScaleFactor > 1 ? 250 : 700);

  const all = [{ pos: 'spawn', col: start.cell[0], row: start.cell[1], step: [2, 0], who: 'main' }].concat(spots);
  const res = await page.evaluate(`(${DRAW})(${JSON.stringify(variant)}, ${JSON.stringify(all)}, ${JSON.stringify({ shadow: DO_SHADOW, lift: LIFT })})`);
  await page.evaluate('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))');
  await new Promise((r) => setTimeout(r, 200));

  console.log(`  [${label}] round phase ${start.phase} · spawn cell [${start.cell}] · canvas ${res.canvas.join('x')} @ DPR ${res.dpr.toFixed(3)} · board ${(inked * 100).toFixed(1)}% inked`);
  return { page, res, errs };
}

let browser;
try {
  if (!existsSync(OUT)) mkdirSync(OUT, { recursive: true });

  /* ── compose mode: no browser, no server, just the sheets and the numbers ── */
  if (COMPOSE) {
    for (const r of ROWS)
      if (!existsSync(OUT + r.tag + '-measure.json')) throw new Error(`missing run: ${r.tag}`);
    writeFileSync(OUT + '_rows.json', JSON.stringify(ROWS, null, 2));
    console.log(py(PY_COMPOSE, [], 'compose'));
    process.exit(0);
  }

  if (!existsSync(CHROME)) throw new Error(`Chrome is not at ${CHROME}`);
  if (!existsSync(SRC)) throw new Error(`no such variant dir: ${SRC}`);

  /* THE BAKE. `--relit` never filters at draw time: it writes a real sprite
   * directory in the same file contract optA/optB ship (256 RGBA + a
   * premultiplied LANCZOS _96), and the camera then photographs THOSE files.
   * A per-frame canvas filter would be a picture of something the engine could
   * not load. */
  let variant = SRC;
  if (DO_RELIT) {
    variant = OUT + basename(SRC) + '-relit';
    console.log(`  RELIT BAKE ${SRC} -> ${variant}`);
    console.log('    ' + py(PY_RELIT, [SRC, variant], 'relit').split('\n').join('\n    '));
    for (const w of ['main', 'chaser']) for (const d of ['U', 'D', 'L', 'R'])
      for (const s of ['', '_96']) files.push(`${variant}/${w}_${d}${s}.png`);
  }

  await new Promise((r) => server.listen(PORT, r));
  browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox'] });

  const SPOTS = MAIN_SPOTS.map((s) => ({ ...s, who: 'main' }))
    .concat(CHASER_SPOTS.map((s) => ({ ...s, who: 'chaser' })));

  console.log(`  ${TAG}: src ${variant} · shadow ${DO_SHADOW} · lift ${LIFT} cells · relit ${DO_RELIT}`);

  /* (a) desktop, DPR 1 — bare plate first, then board + cast */
  const d = await shoot(browser, { width: 1600, height: 900, deviceScaleFactor: 1 }, SPOTS, 'desktop', variant, TAG + '-plate.png');
  console.log(`  [desktop] ${TAG}-desktop.png ${await shotFull(d.page, TAG + '-desktop.png', 700)}KB`);

  /* (b) the 4x nearest-neighbour crops */
  for (const m of d.res.measured) {
    writePng(`${TAG}-crop-${m.pos}.png`, await d.page.evaluate(`(${CROP})(${JSON.stringify(m.crop6)}, 4)`));
    writePng(`${TAG}-quad-${m.pos}.png`, await d.page.evaluate(`(${CROP})(${JSON.stringify(m.quad)}, 4)`));
  }
  const measure = { tag: TAG, variant: variant, source: SRC,
    pass: { shadow: DO_SHADOW, shadow_rx_cells: 0.62, shadow_ry_cells: 0.26, shadow_alpha: 0.55,
            lift_cells: LIFT, relit: DO_RELIT },
    desktop: { dpr: d.res.dpr, canvas: d.res.canvas, cssBox: d.res.cssBox, boxOrigin: d.res.boxOrigin, measured: d.res.measured } };

  /* (c) the phone */
  const p7 = await shoot(browser, { width: 412, height: 915, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true }, SPOTS, 'pixel7', variant, null);
  console.log(`  [pixel7]  ${TAG}-pixel7.png ${await shotFull(p7.page, TAG + '-pixel7.png', 250)}KB`);
  const near = p7.res.measured.find((m) => m.pos === 'near') || p7.res.measured[0];
  writePng(`${TAG}-pixel7-crop.png`, await p7.page.evaluate(`(${CROP})(${JSON.stringify(near.quad)}, 4)`));
  measure.pixel7 = { dpr: p7.res.dpr, canvas: p7.res.canvas, cssBox: p7.res.cssBox, boxOrigin: p7.res.boxOrigin, measured: p7.res.measured };

  writeFileSync(OUT + TAG + '-measure.json', JSON.stringify(measure, null, 2));
  files.push(OUT + TAG + '-measure.json');

  console.log('\n  MEASURED SPRITE DIAMETER (CSS px, at the anchor cell of each position)');
  console.log('  ' + 'position'.padEnd(13) + 'who'.padEnd(8) + 'cell'.padEnd(11) + 'desktop'.padEnd(11) + 'pixel7');
  for (const m of measure.desktop.measured) {
    const q = measure.pixel7.measured.find((x) => x.pos === m.pos);
    console.log('  ' + m.pos.padEnd(13) + m.who.padEnd(8)
      + `[${m.anchorCell}]`.padEnd(11)
      + `${m.diameterCssPx.toFixed(2)}`.padEnd(11)
      + `${q ? q.diameterCssPx.toFixed(2) : '-'}`);
  }
  const errs = d.errs.concat(p7.errs);
  if (errs.length) console.log('\n  PAGE ERRORS: ' + errs.slice(0, 4).join(' · '));

  console.log('\n  FILES');
  for (const f of files) console.log('    ' + f);
  process.exit(0);
} catch (e) {
  console.error('  PREVIEW ERROR:', (e && e.stack) || e);
  process.exit(1);
} finally {
  if (browser) await browser.close().catch(() => {});
  server.close();
}
