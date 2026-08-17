/* THE REFERENCE, THE BEFORE AND THE AFTER SIDE BY SIDE AT 50 px/TILE — the one
 * scale at which all three are the same size, so the channel treatment can be
 * compared without anything being resampled.
 *   node sheet.mjs
 */
import { openPage, loadPixels, savePixels, crop, nnUp, blank, blit, label, REF }
  from '../tilemock2/lib2.mjs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const { browser, page } = await openPage();

const S = 540;                                     // 10.8 x 10.8 cells at 50 px/tile
const ref = crop(await loadPixels(page, REF), 300, 82, S, S);
const bef = crop(await loadPixels(page, join(HERE, 'ROI-BEFORE-bd089bb-dotsoff.png')), 80, 80, S, S);
const aft = crop(await loadPixels(page, join(HERE, 'ROI-FINAL-dotsoff.png')), 80, 80, S, S);

{
  const pad = 12, sheet = blank(3 * S + 4 * pad, S + 44, [10, 8, 11]);
  blit(sheet, ref, pad, 32);
  blit(sheet, bef, 2 * pad + S, 32);
  blit(sheet, aft, 3 * pad + 2 * S, 32);
  label(sheet, 'REFERENCE  map new.jpg   50 PX/TILE', pad, 12);
  label(sheet, 'BEFORE  bd089bb   SAME 50 PX/TILE', 2 * pad + S, 12);
  label(sheet, 'AFTER  CHANNEL PASS   SAME 50 PX/TILE', 3 * pad + 2 * S, 12);
  await savePixels(page, join(HERE, 'CHAN-01-REFERENCE-vs-BEFORE-vs-AFTER.png'), sheet);
  console.log('wrote CHAN-01-REFERENCE-vs-BEFORE-vs-AFTER.png');
}

/* and the same three at 4x on a stretch that carries a 1-cell wall, which is
 * the object this pass is about */
{
  const k = 4, w = 150, h = 260;
  const a = nnUp(crop(ref, 30, 120, w, h), k);
  const b = nnUp(crop(bef, 150, 120, w, h), k);
  const c = nnUp(crop(aft, 150, 120, w, h), k);
  const pad = 12, sheet = blank(3 * (w * k) + 4 * pad, h * k + 44, [10, 8, 11]);
  blit(sheet, a, pad, 32);
  blit(sheet, b, 2 * pad + w * k, 32);
  blit(sheet, c, 3 * pad + 2 * w * k, 32);
  label(sheet, `REFERENCE  ${k}X`, pad, 12);
  label(sheet, `BEFORE bd089bb  ${k}X`, 2 * pad + w * k, 12);
  label(sheet, `AFTER  ${k}X`, 3 * pad + 2 * w * k, 12);
  await savePixels(page, join(HERE, 'CHAN-02-DETAIL-4X.png'), sheet);
  console.log('wrote CHAN-02-DETAIL-4X.png');
}
await browser.close();
