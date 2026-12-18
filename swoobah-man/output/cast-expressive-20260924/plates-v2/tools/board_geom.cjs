// Loads js/boardxl-map.js + js/boardxl.js headless (read-only) and dumps the engine's own cell geometry at view.scale = 1
// (canvas == plate px): every walkable cell's centre + cellPx, and the lava stencil answer is left to the plate itself.
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.resolve(__dirname, '../../../..');
const ctx = { console, Math, JSON, Date, Image: function () {}, document: { createElement: () => ({ getContext: () => null }) } };
ctx.window = ctx; ctx.globalThis = ctx; vm.createContext(ctx);
for (const f of ['js/boardxl-map.js', 'js/boardxl.js']) vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), ctx, { filename: f });
const B = ctx.SwoobahBoardXL; B.layout(B.PLATE_W, B.PLATE_H);
const v = B.view; const out = { view: { x: v.x, y: v.y, w: v.w, h: v.h, scale: v.scale }, cells: [] };
const MOVE = ctx.SWOOBAH_MAP_XL.move || { cols: 57, rows: 29 };
for (let r = 0; r < 29; r++) for (let c = 0; c < 57; c++) if (B.isWalkable(c, r)) {
  const p = B.cellToScreen(c, r), s = B.cellSize(c, r); out.cells.push([c, r, +p[0].toFixed(2), +p[1].toFixed(2), +Math.min(s[0], s[1]).toFixed(3)]);
}
fs.writeFileSync(process.argv[2], JSON.stringify(out)); console.log('view', JSON.stringify(out.view), 'walkable', out.cells.length);
