/* THE SHEETS TIM READS FROM THE FOLDER.
 *
 *   DOTS-01-mid-BEFORE-vs-AFTER.png     ) the pair at 377 CSS px, the size the
 *   DOTS-02-open-BEFORE-vs-AFTER.png    ) phone actually shows, one panel each
 *   DOTS-03-spawn-BEFORE-vs-AFTER.png   )
 *   DOTS-04-REFERENCE-vs-BEFORE-vs-AFTER.png   all three at 50 px/tile
 *   DOTS-05-DETAIL-6X.png                      the coal itself, 6x
 *
 * Nothing is resampled to flatter anything: the pair panels are the PNGs
 * shoot.mjs wrote, blitted; the 50 px/tile sheet is the reference at its own
 * native scale beside the board rendered at the device width that puts a
 * mid-board cell at exactly 50 px.
 *
 *   node sheets.mjs
 */
import { openPage, loadPixels, savePixels, crop, nnUp, blank, blit, label }
  from '../tilemock2/lib2.mjs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

const HERE = dirname(fileURLToPath(import.meta.url));
const sha = (p) => createHash('sha256').update(readFileSync(p)).digest('hex').slice(0, 12);
const { browser, page } = await openPage();
const P = (f) => join(HERE, f);

/* 1-3 — the pairs at 377 CSS px */
const SPOTS = [['mid', '01'], ['open', '02'], ['spawn', '03']];
for (const [nm, n] of SPOTS) {
  const bf = P(`DOTS-BEFORE-84628d9-${nm}-ATSIZE377.png`);
  const af = P(`DOTS-AFTER-${nm}-ATSIZE377.png`);
  const b = await loadPixels(page, bf), a = await loadPixels(page, af);
  const sheet = blank(b.w + a.w + 30, b.h + 34, [14, 10, 14]);
  blit(sheet, b, 10, 24);
  blit(sheet, a, b.w + 20, 24);
  label(sheet, `BEFORE 84628d9  ${sha(bf)}`, 12, 6);
  label(sheet, `AFTER THE DOT PASS  ${sha(af)}`, b.w + 22, 6);
  await savePixels(page, P(`DOTS-${n}-${nm}-BEFORE-vs-AFTER.png`), sheet);
  console.log(`wrote DOTS-${n}-${nm}-BEFORE-vs-AFTER.png`);
}

/* 4 — reference, before and after, all three at 50 px/tile */
{
  const r = await loadPixels(page, P('ROI-REFERENCE.png'));
  const b = await loadPixels(page, P('ROI-BEFORE-dotson.png'));
  const a = await loadPixels(page, P('ROI-AFTER-dotson.png'));
  const H = Math.max(r.h, b.h, a.h);
  const sheet = blank(r.w + b.w + a.w + 40, H + 34, [14, 10, 14]);
  blit(sheet, r, 10, 24);
  blit(sheet, b, r.w + 20, 24);
  blit(sheet, a, r.w + b.w + 30, 24);
  label(sheet, 'REFERENCE  MAP NEW.JPG  50 PX/TILE', 12, 6);
  label(sheet, 'BEFORE 84628d9  SAME 50 PX/TILE', r.w + 22, 6);
  label(sheet, 'AFTER  SAME 50 PX/TILE', r.w + b.w + 32, 6);
  await savePixels(page, P('DOTS-04-REFERENCE-vs-BEFORE-vs-AFTER.png'), sheet);
  console.log('wrote DOTS-04-REFERENCE-vs-BEFORE-vs-AFTER.png');

  /* 5 — the coal itself, 6x, on the same three */
  const CW = 150, CH = 110, K = 6;
  const cuts = [['REFERENCE  a dot run', r, 20, 130], ['REFERENCE  a corner', r, 300, 40],
                ['BEFORE  a dot run', b, 40, 250], ['BEFORE  a corner', b, 330, 120],
                ['AFTER  a dot run', a, 40, 250], ['AFTER  a corner', a, 330, 120]];
  const det = blank(CW * K * 2 + 30, (CH * K + 26) * 3 + 8, [14, 10, 14]);
  for (let i = 0; i < cuts.length; i++) {
    const [t, img, x, y] = cuts[i];
    const px = 10 + (i % 2) * (CW * K + 10);
    const py = 24 + ((i / 2) | 0) * (CH * K + 26);
    blit(det, nnUp(crop(img, x, y, CW, CH), K), px, py);
    label(det, t.toUpperCase(), px + 2, py - 16);
  }
  await savePixels(page, P('DOTS-05-DETAIL-6X.png'), det);
  console.log('wrote DOTS-05-DETAIL-6X.png');
}
await browser.close();
