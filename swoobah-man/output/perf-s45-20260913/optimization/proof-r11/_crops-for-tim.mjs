/* S45 round 10 — the BEFORE/AFTER crops of every differing cell-111 frame, for Tim's eye.
 * Reads the raw RGBA pairs vis10.mjs dumped (A = HEAD 35e7a62a, B = the round-10 tree) and writes
 * one PNG per frame: HEAD | NEW | |delta| x32, cropped to the differing box with a margin, at 4x.
 * usage: node _crops-for-tim.mjs
 */
import { readFileSync, writeFileSync, readdirSync, mkdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const HERE = dirname(fileURLToPath(import.meta.url));
const GAME = resolve(HERE, '..', '..', '..', '..');
import { sideBySide, diffStats } from 'file:///C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/tools/s45/_pnglib.mjs';

const IN = resolve(HERE, 'vis111-r1'), OUT = resolve(HERE, 'for-tim');
mkdirSync(OUT, { recursive: true });
const live = JSON.parse(readFileSync(resolve(IN, 'live.json'), 'utf8'));
const W = 1568, H = 746;                       // the screen canvas (from the ghostpath captures)
const rows = [];
for (const f of readdirSync(IN).filter((n) => n.endsWith('-A.bin'))) {
  const key = f.replace(/^raw-/, '').replace(/-A\.bin$/, '');
  const A = readFileSync(resolve(IN, f)), B = readFileSync(resolve(IN, f.replace('-A.bin', '-B.bin')));
  const w = Math.round(Math.sqrt(A.length / 4 * (W / H)));   // sanity only; W/H are the real dims
  const st = diffStats(A, B, W, H);
  const row = live.frames[key];
  const box = row && row.box ? row.box : null;
  if (!box) continue;
  const m = 8;
  const x = Math.max(0, box[0] - m), y = Math.max(0, box[1] - m);
  const cw = Math.min(W - x, box[2] - box[0] + 1 + 2 * m), ch = Math.min(H - y, box[3] - box[1] + 1 + 2 * m);
  writeFileSync(resolve(OUT, key + '.png'), sideBySide(A, B, W, H, x, y, cw, ch, 4));
  rows.push({ key, differing: st.differing, max: st.maxAny, box, crop: [x, y, cw, ch],
    drawnHead: row.drawnHead, drawnNew: row.drawnNew });
  console.log(key, 'px', st.differing, 'max', st.maxAny, 'crop', [x, y, cw, ch].join(','), 'sanityW', w);
}
writeFileSync(resolve(OUT, 'INDEX.json'), JSON.stringify({ head: '35e7a62a', canvas: [W, H], frames: rows }, null, 2));
console.log('wrote', rows.length, 'crops to', OUT);
