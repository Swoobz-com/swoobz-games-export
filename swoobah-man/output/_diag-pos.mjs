/* _diag-pos.mjs — DIAGNOSTIC ONLY, read-only.
 * Where is each cast member DRAWN, against the centre of the tile it claims to
 * be on? Opened because the stalker leaves its own den coin untouched while the
 * other four bury theirs.
 */
import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({
  executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  headless: true, args: ['--no-sandbox'],
});
const p = await b.newPage();
await p.goto(`http://127.0.0.1:${process.argv[2] || '5261'}/`, { waitUntil: 'load' });
await new Promise((r) => setTimeout(r, 400));
const out = await p.evaluate(() => {
  const G = window.SwoobahGame, V = G.VIEW, s = G.newGame();
  const one = (id, col, row, x, y) => {
    const c = V.cell(col, row), d = V.point(x, y);
    const tw = V.TILE * c.s, th = V.povY(row + 1) - V.povY(row);
    return { id, col, row, x, y,
      dxTiles: +((d.x - c.cx) / tw).toFixed(3), dyTiles: +((d.y - c.cy) / th).toFixed(3) };
  };
  return s.hunters.map((h) => one(h.id, h.col, h.row, h.x, h.y))
    .concat([one('player', s.player.col, s.player.row, s.player.x, s.player.y)]);
});
console.log('cast member   claimed tile   board px      draw offset from tile centre (tiles)');
out.forEach((m) => console.log(`  ${m.id.padEnd(9)} (${String(m.col).padStart(2)},${String(m.row).padStart(2)})   x=${String(m.x).padStart(5)} y=${String(m.y).padStart(5)}   dx ${String(m.dxTiles).padStart(7)}  dy ${String(m.dyTiles).padStart(7)}`));
await b.close();
