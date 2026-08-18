/**
 * arc.mjs — THE DAY'S ARC AS THREE PANELS, and the primary pair inside it.
 *
 * Tim: "Give me the frames. Current board and this morning's flat original,
 * identical camera, identical size, side by side. I'm not signing off the art
 * direction on a percentage."
 *
 *   A  012f759  session start   CAM_Z 1.00  KX 1.000   WALL 0.10  flat, whole board
 *   B  aec832a  flat at zoom    CAM_Z 1.62  KX 1.000   WALL 0.10  flat, cropped
 *   C  e074a25  today           CAM_Z 1.62  KX 1.3125  WALL 1.15  extruded, lit, tiled
 *
 * B vs C IS THE CONTROLLED PAIR: same CAM_Z, so the only differences are the
 * projection and the art. A cannot share a camera with them — 012f759 has no
 * CAM_Z at all, there is no camera in that build — so A is an ARC REFERENCE and
 * is labelled as one inside the image. It is not presented as controlled.
 *
 * All three panels are rendered IN ONE BROWSER PROCESS against ONE copy of every
 * asset: index.html, castsheet.js, coinsheet.js, lavatiles.js, maze.js, math.js,
 * tables.js and the styles are read from disk once and shared. Only js/game.js
 * differs between the panels, so a difference in the picture is attributable to
 * game.js and to nothing else.
 *
 * EVERY PANEL'S SHA256 IS PRINTED. This pass's own headline was that its
 * BEFORE/AFTER pairs came back bit-identical; a hash per panel is what stops two
 * identical panels masquerading as a change.
 *
 *   node output/extrude/arc.mjs [port]
 */
import puppeteer from 'puppeteer-core';
import { readFile } from 'node:fs/promises';
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import { extname, join, normalize, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..', '..');
const REPO = join(ROOT, '..');
const PORT = Number(process.argv[2] || 5421);
const CSS_W = 377;
const DPR = 3;

/* ---------------------------------------------------------------- THE THREE */

const fromGit = (ref) => execFileSync('git', ['show', `${ref}:swoobah-man/js/game.js`],
  { cwd: REPO, encoding: 'utf8', maxBuffer: 1 << 26 });

const WORKING = await readFile(join(ROOT, 'js', 'game.js'), 'utf8');
const HEAD_BLOB = fromGit('e074a25');
/* content-aware, because core.autocrlf=true makes a raw byte compare lie */
const norm = (s) => s.replace(/\r\n/g, '\n');
const C_IS_HEAD = norm(WORKING) === norm(HEAD_BLOB);

const PANELS = [
  { id: 'A', ref: '012f759', label: 'session start', src: fromGit('012f759'), zoom: null,
    note: 'flat #f4671b, whole board', arc: true },
  { id: 'B', ref: 'aec832a', label: 'flat at zoom', src: fromGit('aec832a'), zoom: 1.62,
    note: 'flat #f4671b, cropped', arc: false },
  { id: 'C', ref: 'e074a25', label: 'today', src: WORKING, zoom: 1.62,
    note: 'extruded, lit, tiled', arc: false },
];

/* THE CONSTANTS COME OUT OF THE SERVED SOURCE, not out of my memory of it. If a
 * panel's label and its pixels ever disagree, the label was read from the wrong
 * file and this is where it would show. */
const constOf = (src, name, dflt) => {
  const m = new RegExp(`^\\s*var\\s+${name}\\s*=\\s*([0-9.]+)\\s*;`, 'm').exec(src);
  return m ? m[1] : dflt;
};
for (const p of PANELS) {
  p.KX = constOf(p.src, 'POV_KX', '?');
  p.WALL = constOf(p.src, 'POV_WALL_TILES', '?');
  p.CAMZ_SRC = constOf(p.src, 'CAM_Z', null);          // absent at 012f759 == no camera
  p.sha_src = createHash('sha256').update(p.src).digest('hex').slice(0, 12);
}

const INDEX = await readFile(join(ROOT, 'index.html'), 'utf8');
const BUILT = Object.fromEntries(PANELS.map((p) => [p.id, p.src]));

/* --------------------------------------------------------------- ONE SERVER */

const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg' };
const server = createServer(async (req, res) => {
  try {
    let rel = decodeURIComponent(new URL(req.url, 'http://l').pathname);
    if (rel === '/') rel = '/index.html';
    if (rel === '/_v/SHEET.html') {          // a page with NO scripts, for compositing
      res.writeHead(200, { 'content-type': TYPES['.html'], 'cache-control': 'no-store' });
      res.end('<!doctype html><meta charset=utf-8><title>sheet</title><body></body>');
      return;
    }
    const m = /^\/_v\/([A-Z]+)\.html$/.exec(rel);
    if (m && BUILT[m[1]]) {
      res.writeHead(200, { 'content-type': TYPES['.html'], 'cache-control': 'no-store' });
      res.end(INDEX.replace('<script src="js/game.js"></script>', `<script src="/_v/${m[1]}.js"></script>`)
                   .replace(/(href|src)="(?!http|\/)/g, '$1="/'));
      return;
    }
    const j = /^\/_v\/([A-Z]+)\.js$/.exec(rel);
    if (j && BUILT[j[1]]) {
      res.writeHead(200, { 'content-type': TYPES['.js'], 'cache-control': 'no-store' });
      res.end(BUILT[j[1]]); return;
    }
    const f = join(ROOT, normalize(rel).replace(/^([/\\])+/, ''));
    if (!f.startsWith(ROOT)) { res.writeHead(403).end(); return; }
    const b = await readFile(f);
    res.writeHead(200, { 'content-type': TYPES[extname(f).toLowerCase()] || 'application/octet-stream',
                         'cache-control': 'no-store' });
    res.end(b);
  } catch { res.writeHead(404).end('no'); }
}).listen(PORT);

const browser = await puppeteer.launch({
  executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  headless: true, args: ['--no-sandbox', '--force-color-profile=srgb', '--disable-lcd-text', '--hide-scrollbars'],
});

/* THE SAME BOARD POSITIONS IN ALL THREE, named here so no panel picks its own.
 * These are the positions _qa-lavatex, output/perspective/ and pair.mjs already
 * shoot, so these frames are comparable with everything on the record. */
const SPOTS = [['mid', 12, 25], ['open', 12, 9], ['spawn', 12, 40]];

const runOne = async (panel) => {
  const p = await browser.newPage();
  const errs = [];
  p.on('pageerror', (e) => errs.push(String(e && e.message || e)));
  await p.goto(`http://127.0.0.1:${PORT}/_v/${panel.id}.html`, { waitUntil: 'load' });
  await p.waitForFunction(() => window.SwoobahGame && window.SwoobahGame.COIN
    && (!window.SwoobahGame.COIN.ready || window.SwoobahGame.COIN.ready()), { timeout: 15000 });
  const out = await p.evaluate(({ CSS_W, DPR, SPOTS, zoom }) => {
    const G = window.SwoobahGame, V = G.VIEW, T = V.TILE;
    const devW = Math.round(CSS_W * DPR);
    const cv = document.createElement('canvas');
    cv.width = devW; cv.height = Math.round(devW * V.H / V.W);
    const x = cv.getContext('2d', { willReadFrequently: true });
    G.__setContextsForTest(x, cv);
    const shots = {};
    const frame = (col, row) => {
      if (V.CAM && zoom != null) V.CAM.zoom(zoom);
      const s = G.newGame();
      s.phase = 'play';
      s.player.x = col * T + T / 2; s.player.y = row * T + T / 2;
      s.player.col = col; s.player.row = row;
      x.clearRect(0, 0, cv.width, cv.height); G.render(s);
      x.clearRect(0, 0, cv.width, cv.height); G.render(s);   // twice: second frame is the settled one
    };
    for (const [nm, col, row] of SPOTS) {
      frame(col, row);
      /* ATSIZE377 — the picture as a 377 px-wide image, which is the size Tim
       * judges at and the size every frame on the record was written at. */
      const small = document.createElement('canvas');
      small.width = CSS_W; small.height = Math.round(CSS_W * V.H / V.W);
      const sx = small.getContext('2d');
      sx.imageSmoothingEnabled = true; sx.imageSmoothingQuality = 'high';
      sx.drawImage(cv, 0, 0, small.width, small.height);
      shots[`${nm}-ATSIZE377`] = small.toDataURL('image/png');
      /* DEVICE — 1:1 device pixels, no resample in either direction. */
      shots[`${nm}-DEVICE`] = cv.toDataURL('image/png');
      /* A 1:1 DEVICE-PIXEL DETAIL CROP, located by V.cell(col,row) and NOT by a
       * fixed pixel rect — the three panels have different projections and
       * different canvas heights, so only the projection itself can say where
       * the same board cell is. This is the crop at which a side face, its AO
       * and the tile grain are judgeable at all. */
      const cell = V.cell(col, row);
      const k = cv.width / V.W, HALF = 230;
      const cx = Math.round(cell.cx * k), cy = Math.round(cell.cy * k);
      const sx0 = Math.max(0, Math.min(cv.width - HALF * 2, cx - HALF));
      const sy0 = Math.max(0, Math.min(cv.height - HALF * 2, cy - HALF));
      const d = document.createElement('canvas');
      d.width = HALF * 2; d.height = HALF * 2;
      d.getContext('2d').drawImage(cv, sx0, sy0, HALF * 2, HALF * 2, 0, 0, HALF * 2, HALF * 2);
      shots[`${nm}-DETAIL1x`] = d.toDataURL('image/png');
    }
    return {
      shots,
      zoomLive: V.CAM ? V.CAM.zoom() : null,
      hasCam: !!V.CAM,
      bake: V.TEX ? V.TEX.size() : null,
      VW: V.W, VH: V.H, cvW: cv.width, cvH: cv.height,
    };
  }, { CSS_W, DPR, SPOTS, zoom: panel.zoom });
  await p.close();
  return { ...out, errs };
};

const R = {};
for (const p of PANELS) R[p.id] = await runOne(p);

/* ------------------------------------------------------- WRITE + HASH FIRST */

const png = (dataUrl) => Buffer.from(dataUrl.split(',')[1], 'base64');
const sha = (buf) => createHash('sha256').update(buf).digest('hex');
const written = [];
const put = (name, buf) => {
  writeFileSync(join(HERE, name), buf);
  written.push([name, sha(buf), buf.length]);
  return sha(buf);
};

const hashes = {};
for (const p of PANELS) {
  for (const [k, url] of Object.entries(R[p.id].shots)) {
    const buf = png(url);
    hashes[`${p.id}-${k}`] = put(`ARC-${p.id}-${k}.png`, buf);
  }
}

/* ------------------------------------------------- THE LABELLED CONTACT SHEETS */

const sheetPage = await browser.newPage();
await sheetPage.goto(`http://127.0.0.1:${PORT}/_v/SHEET.html`, { waitUntil: 'load' });

const meta = PANELS.map((p) => ({
  id: p.id, ref: p.ref, label: p.label, note: p.note, arc: p.arc,
  KX: p.KX, WALL: p.WALL,
  CAMZ: R[p.id].hasCam ? (R[p.id].zoomLive).toFixed(2) : '1.00',
  camNote: R[p.id].hasCam ? '' : 'no camera in this build',
  bake: R[p.id].bake ? `${R[p.id].bake.w}x${R[p.id].bake.h}` : 'no tile bake',
  sha8: null,
}));

const buildSheet = async (kind, tag) => {
  const items = PANELS.map((p, i) => ({
    ...meta[i], url: R[p.id].shots[`${tag}-${kind}`],
    sha8: hashes[`${p.id}-${tag}-${kind}`].slice(0, 12),
  }));
  const url = await sheetPage.evaluate(async ({ items, tag, kind, note }) => {
    const imgs = await Promise.all(items.map((it) => new Promise((res, rej) => {
      const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = it.url;
    })));
    /* THE PANELS ARE NOT THE SAME HEIGHT AND THAT IS A FINDING, NOT A BUG:
     * extruding the walls makes the projected board taller, so C's canvas is
     * 1131x1989 against 1131x1942. Same WIDTH (the 377 Tim judges at), and each
     * panel is CENTRED in a common box so the camera's target — the player —
     * sits at the same y in B and C. Drawing them all at A's height, which the
     * first cut of this sheet did, paints 16 px of C over its own caption. */
    const PW = imgs[0].width, PH = Math.max(...imgs.map((i) => i.height));
    const GUT = 14, PAD = 16, HEAD = 78, CAP = 92;
    const W = PAD * 2 + PW * 3 + GUT * 2;
    const H = PAD + HEAD + PH + CAP + PAD;
    const cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    const c = cv.getContext('2d');
    c.fillStyle = '#12100f'; c.fillRect(0, 0, W, H);
    c.textBaseline = 'top';
    const mono = (px, w) => `${w || 400} ${px}px Consolas, "DejaVu Sans Mono", monospace`;
    c.fillStyle = '#efe9e2'; c.font = mono(19, 700);
    c.fillText(`SWOOBAH MAN — THE DAY'S ARC — ${tag.toUpperCase()} — ${kind}`, PAD, PAD);
    c.fillStyle = '#c9a06a'; c.font = mono(13);
    c.fillText(note, PAD, PAD + 26);
    c.fillStyle = '#8a7f74'; c.font = mono(12);
    c.fillText('one browser process, one copy of every asset — only js/game.js differs between panels',
      PAD, PAD + 44);
    items.forEach((it, i) => {
      const h = imgs[i].height;
      const x0 = PAD + i * (PW + GUT), y0 = PAD + HEAD + Math.round((PH - h) / 2);
      c.drawImage(imgs[i], x0, y0);
      c.strokeStyle = it.arc ? '#a8631f' : '#4a4340'; c.lineWidth = 2;
      c.strokeRect(x0 - 1, y0 - 1, PW + 2, h + 2);
      let y = PAD + HEAD + PH + 8;
      c.fillStyle = '#efe9e2'; c.font = mono(15, 700);
      c.fillText(`${it.id}  ${it.ref}  ${it.label}`, x0, y); y += 19;
      c.fillStyle = '#c9a06a'; c.font = mono(12);
      c.fillText(`CAM_Z ${it.CAMZ}  KX ${it.KX}  WALL ${it.WALL}`, x0, y); y += 15;
      c.fillStyle = '#8a7f74';
      c.fillText(`${it.note}  ·  ${PW}x${h} px`, x0, y); y += 15;
      c.fillText(`sha256 ${it.sha8}`, x0, y); y += 15;
      if (it.arc) {
        c.fillStyle = '#d2792a'; c.font = mono(12, 700);
        c.fillText('ARC REFERENCE — NOT CONTROLLED', x0, y); y += 14;
        c.fillStyle = '#a8631f'; c.font = mono(11);
        c.fillText(`different camera (${it.camNote})`, x0, y);
      }
    });
    /* the primary-pair rule, drawn under B and C so it cannot be read off */
    const bx = PAD + (PW + GUT);
    c.strokeStyle = '#5f8f6a'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(bx, PAD + HEAD - 7); c.lineTo(bx + PW * 2 + GUT, PAD + HEAD - 7); c.stroke();
    c.fillStyle = '#7fae87'; c.font = mono(12, 700);
    c.fillText('B vs C — THE CONTROLLED PAIR, same CAM_Z', bx, PAD + HEAD - 24);
    return cv.toDataURL('image/png');
  }, { items, tag, kind, note: 'A cannot share a camera with B and C: 012f759 has no CAM_Z — arc reference only' });
  return put(`ARC-SHEET-${tag}-${kind}.png`, png(url));
};

for (const [, nm] of SPOTS.map((s) => [0, s[0]])) await buildSheet('ATSIZE377', nm);
for (const [, nm] of SPOTS.map((s) => [0, s[0]])) await buildSheet('DETAIL1x', nm);

/* THE DEVICE-RESOLUTION PAIR — B vs C at mid, 1:1 device pixels, so fine detail
 * (the side faces, the AO, the contact shadow, the tile grain) is judgeable. */
const devPair = await sheetPage.evaluate(async ({ items }) => {
  const imgs = await Promise.all(items.map((it) => new Promise((res, rej) => {
    const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = it.url;
  })));
  const PW = imgs[0].width, PH = Math.max(...imgs.map((i) => i.height));
  const GUT = 12, PAD = 14, HEAD = 46, CAP = 56;
  const cv = document.createElement('canvas');
  cv.width = PAD * 2 + PW * 2 + GUT; cv.height = PAD + HEAD + PH + CAP + PAD;
  const c = cv.getContext('2d');
  c.fillStyle = '#12100f'; c.fillRect(0, 0, cv.width, cv.height);
  c.textBaseline = 'top';
  const mono = (px, w) => `${w || 400} ${px}px Consolas, "DejaVu Sans Mono", monospace`;
  c.fillStyle = '#efe9e2'; c.font = mono(22, 700);
  c.fillText('B vs C — MID — DEVICE RESOLUTION 1:1 (DPR 3), the controlled pair', PAD, PAD);
  c.fillStyle = '#8a7f74'; c.font = mono(14);
  c.fillText('same CAM_Z 1.62, same board position, same assets — projection and art are the only variables',
    PAD, PAD + 26);
  items.forEach((it, i) => {
    const h = imgs[i].height;
    const x0 = PAD + i * (PW + GUT), y0 = PAD + HEAD + Math.round((PH - h) / 2);
    c.drawImage(imgs[i], x0, y0);
    c.strokeStyle = '#4a4340'; c.lineWidth = 2; c.strokeRect(x0 - 1, y0 - 1, PW + 2, h + 2);
    let y = PAD + HEAD + PH + 8;
    c.fillStyle = '#efe9e2'; c.font = mono(17, 700);
    c.fillText(`${it.id}  ${it.ref}  ${it.label}   CAM_Z ${it.CAMZ}  KX ${it.KX}  WALL ${it.WALL}`, x0, y);
    y += 21;
    c.fillStyle = '#8a7f74'; c.font = mono(13);
    c.fillText(`${it.note}   ·   ${PW}x${h} px   ·   ${it.bake}   ·   sha256 ${it.sha8}`, x0, y);
  });
  return cv.toDataURL('image/png');
}, {
  items: ['B', 'C'].map((id) => {
    const i = PANELS.findIndex((p) => p.id === id);
    return { ...meta[i], url: R[id].shots['mid-DEVICE'], sha8: hashes[`${id}-mid-DEVICE`].slice(0, 12) };
  }),
});
put('ARC-DEVICE-PAIR-mid.png', png(devPair));

await sheetPage.close();
await browser.close();
server.close();

/* ------------------------------------------------------------------- REPORT */

const line = (s) => console.log(s);
line('');
line('  THE ARC — three panels, one browser process, one copy of every asset');
line(`  ${CSS_W} CSS px per panel, DPR ${DPR}, positions ${SPOTS.map((s) => s[0]).join(' / ')}`);
line('');
line(`  C == e074a25 (content-aware compare of working tree vs git blob): ${C_IS_HEAD ? 'YES' : 'NO — WORKING TREE DIFFERS'}`);
line('');
line('  panel  ref       CAM_Z  KX      WALL   camera   game.js sha  canvas       bake        page errors');
for (const p of PANELS) {
  const r = R[p.id];
  line(`  ${p.id}      ${p.ref}   ${(r.hasCam ? r.zoomLive.toFixed(2) : '1.00').padEnd(6)} ` +
       `${String(p.KX).padEnd(7)} ${String(p.WALL).padEnd(6)} ` +
       `${(r.hasCam ? 'yes' : 'NONE').padEnd(8)} ${p.sha_src}  ` +
       `${(r.cvW + 'x' + r.cvH).padEnd(12)} ` +
       `${(r.bake ? r.bake.w + 'x' + r.bake.h : '—').padEnd(11)} ` +
       `${r.errs.length ? r.errs.join(' | ') : 'none'}`);
}
line('');
line('  PANEL HASHES — a change that does not change the hash did not happen');
const keys = Object.keys(hashes).sort();
for (const k of keys) line(`    ${k.padEnd(22)} ${hashes[k]}`);
line('');
line('  IDENTITY CHECK across panels at the same position/kind:');
const byShot = {};
for (const k of keys) {
  const [id, ...rest] = k.split('-');
  (byShot[rest.join('-')] ||= []).push([id, hashes[k]]);
}
for (const [shot, list] of Object.entries(byShot)) {
  const same = [];
  for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
    if (list[i][1] === list[j][1]) same.push(`${list[i][0]}==${list[j][0]}`);
  }
  line(`    ${shot.padEnd(22)} ${same.length ? 'IDENTICAL: ' + same.join(', ') : 'all three DISTINCT'}`);
}
line('');
line('  files written:');
for (const [n, h, len] of written) line(`    ${n.padEnd(34)} ${(len + ' B').padStart(10)}  ${h.slice(0, 24)}`);
line('');
