/* pack-sheet.mjs — turn the two 1200x120 sheets into js/coinsheet.js.
 *
 * WHY A DATA URI AND NOT A PNG NEXT TO index.html:
 * this game ships as "open index.html and it runs". A <img src="coin.png">
 * loaded from file:// TAINTS the canvas, and every pixel instrument in this
 * repo — _qa-xray, _qa-povverify, _qa-cast-live, the target and cointypes
 * harnesses — reads the board back with getImageData(). A tainted canvas throws
 * on that call, so a linked PNG would silently disable the entire measuring
 * apparatus the moment anyone opened the file directly. A data URI is
 * same-origin by construction and cannot taint.
 *
 * WHY 48px CELLS AND NOT 120:
 * the coin draws at 15 device px at the near row and 11 at the far. 48 is a 3-4x
 * source, which is ample for a downscale, and it takes the module from ~190 KB
 * to ~30 KB. There is no case where more than 48 is sampled.
 *
 *   node output/hfcoin/pack-sheet.mjs
 */
import { readFileSync, writeFileSync } from 'node:fs'
import puppeteer from 'puppeteer-core'

const CELL = 48, CELLS = 10
const br = await puppeteer.launch({ channel: 'chrome', headless: 'new', args: ['--no-sandbox'] })
const page = await br.newPage()

const shrink = async (file) => page.evaluate(async (d, cell, cells) => {
  const img = new Image(); img.src = 'data:image/png;base64,' + d; await img.decode()
  const src = img.width / cells
  const c = document.createElement('canvas')
  c.width = cell * cells; c.height = cell
  const x = c.getContext('2d')
  x.imageSmoothingQuality = 'high'
  /* cell by cell, so no cell can bleed into its neighbour on the downscale */
  for (let i = 0; i < cells; i++) x.drawImage(img, i * src, 0, src, img.height, i * cell, 0, cell, cell)
  return c.toDataURL('image/png')
}, readFileSync(file).toString('base64'), CELL, CELLS)

const live = await shrink('output/hfcoin/SHEET-31.png')
const dead = await shrink('output/hfcoin/SHEET-31-DEAD.png')
await br.close()

const js = `/* coinsheet.js — THE COIN, as a sprite sheet. Generated; do not hand-edit.
 * Rebuild with: node output/hfcoin/pack-sheet.mjs
 *
 * A gold arcade coin with a near-black S struck into it, spinning about its
 * vertical axis. ${CELLS} cells of ${CELL}x${CELL}, played in order: the six rendered
 * rotation frames out, then frames 5..2 back, which completes the turn because
 * a coin's two faces match.
 *
 * WHY A SPRITE AND NOT PATHS. The drawn coin could not be seen on the sandstone
 * the board is moving to: the registry gold #f0b542 and that stone are the SAME
 * VALUE (1.05:1), so no shape made only of gold reads on it. A coin legible on
 * both the stone and the dark corridor has to carry gold AND near-black on its
 * own face, and a rendered coin carries a full value range by construction.
 * Measured at the shipped 15px: dark ink 7.79:1 against the sandstone, bright
 * ink 7.18:1 against the floor.
 *
 * WHY THE DEAD SHEET IS DERIVED AND NOT DRAWN SEPARATELY. The lock signal is a
 * COLOUR change on the SAME object. This sheet is the live one with every
 * pixel's luminance mapped onto the game's own orbDead ramp, so every
 * silhouette, frame width and highlight is pixel-identical between the two.
 * Rendered separately the geometry drifts and the field going grey reads as the
 * coins being swapped out rather than dying.
 *
 * KNOWN, AND NOT THIS FILE'S TO FIX: the dead ramp was tuned against the old
 * near-black teal floor, where it measures 2.51:1. On the sandbrick floor the
 * same ink is 1.30:1 and the dead coin nearly vanishes. It cannot be fixed by
 * lightening it either — a dead coin bright enough to read on sand sits 1.42:1
 * from live gold. On a light floor the dead state has to be carried by CHROMA,
 * and a luminance ratio cannot measure that. See the HANDOFF. */
;(function (w) {
  'use strict';
  w.SwoobahCoinSheet = {
    CELL: ${CELL},
    CELLS: ${CELLS},
    live: '${live}',
    dead: '${dead}',
  };
})(typeof window !== 'undefined' ? window : globalThis);
`

writeFileSync('js/coinsheet.js', js)
console.log(`js/coinsheet.js  ${(js.length / 1024).toFixed(0)} KB  ·  ${CELLS} cells of ${CELL}px`)
console.log(`  live ${(live.length / 1024).toFixed(0)} KB  ·  dead ${(dead.length / 1024).toFixed(0)} KB`)
