/* verotty M1d line 5: independent footprint of an event (sparks, dome, ripple, crater) measured from the REAL draw code through a recording ctx, vs zoneReach.
 * Only events draw (every other effect switched off). Extreme dx / rise are used so that each side dominates in turn. */
const { makeEnv, MAN1 } = require('./vv-m1d-env.cjs'); const clone = (o) => JSON.parse(JSON.stringify(o)); const fs = require('fs');
const rows = [];
async function one(name, mutEv) {
  const m = clone(MAN1); m.box = [-256, -256, 3008, 1792]; mutEv(m.events[0]); delete m.events[0].flash; delete m.events[0].reactsWith;
  const e = makeEnv({ zones: [{ id: 'zone1', man: m }] }); const r = await e.run(); if (!r.ready) { console.log(name, 'NOT READY', r.failed); return; }
  const E = e.E, V = e.V, S = V.S; const Z = S.zones[0], c = Z.events[0];
  ['flow', 'halo', 'flash', 'bubbles', 'stones', 'plants', 'steam', 'patches', 'oldAmbience', 'capGlow'].forEach((k) => E.setOpt(k, false));
  const spark = S.sprites.spark; const bb = { x0: 1e9, y0: 1e9, x1: -1e9, y1: -1e9 }; const grow = (x0, y0, x1, y1) => { bb.x0 = Math.min(bb.x0, x0); bb.y0 = Math.min(bb.y0, y0); bb.x1 = Math.max(bb.x1, x1); bb.y1 = Math.max(bb.y1, y1); };
  const NOOP = function () {}; const GR = { addColorStop: NOOP }; const ctx = { globalAlpha: 1, lineWidth: 1, globalCompositeOperation: 'source-over' };
  ['save', 'restore', 'beginPath', 'fill', 'stroke', 'arc', 'rect', 'clip', 'translate', 'rotate', 'scale', 'setTransform', 'fillRect', 'moveTo', 'lineTo', 'closePath'].forEach((k) => { ctx[k] = NOOP; });
  ctx.createRadialGradient = () => GR; ctx.createLinearGradient = () => GR;
  ctx.drawImage = function (img, dx, dy, dw, dh) { if (img === spark && ctx.globalAlpha > 0) grow(dx, dy, dx + dw, dy + dh); };
  ctx.ellipse = function (cx, cy, rx, ry) { if (ctx.globalAlpha > 0) { const h = ctx.lineWidth / 2; grow(cx - rx - h, cy - ry - h, cx + rx + h, cy + ry + h); } };
  e.B.view.x = 0; e.B.view.y = 0; e.B.view.scale = 1;
  let n = 0; for (let T = 0; T < 80000; T += 20) { E.pin(T); E.drawBack(ctx, 3000, 1800, T); E.drawFront(ctx, 3000, 1800, T); n++; }
  /* the engine's reach for exactly this event: a degenerate box at the event centre makes zoneReach return the largest side */
  const Zt = { box: [c.x, c.y, c.x, c.y], pools: {}, events: [c], layers: [], vents: [], patches: [] }; const reach = V.zoneReach(Zt);
  const ext = { left: c.x - bb.x0, right: bb.x1 - c.x, up: c.y - bb.y0, down: bb.y1 - c.y };
  const maxExt = Math.max(ext.left, ext.right, ext.up, ext.down); const row = { name, ev: { dxMin: c.dxMin, dxMax: c.dxMax, riseMin: c.riseMin, riseMax: c.riseMax }, frames: n, drawn: bb.x0 < 1e8, ext: Object.fromEntries(Object.entries(ext).map(([k, v]) => [k, +v.toFixed(2)])), maxExt: +maxExt.toFixed(2), reach: +reach.toFixed(2), covers: maxExt <= reach + 1e-9, slack: +(reach - maxExt).toFixed(2) };
  rows.push(row); console.log((row.covers && row.drawn ? 'PASS ' : 'FAIL ') + JSON.stringify(row));
}
(async () => {
  await one('zone-1 event as shipped', () => {});
  await one('sideways dominates: dx -400..400, rise default', (ev) => { ev.dxMin = -400; ev.dxMax = 400; });
  await one('left only: dx -300..0', (ev) => { ev.dxMin = -300; ev.dxMax = 0; });
  await one('right only: dx 0..300', (ev) => { ev.dxMin = 0; ev.dxMax = 300; });
  await one('up dominates: rise 395..400, dx -10..10', (ev) => { ev.riseMin = 395; ev.riseMax = 400; ev.dxMin = -10; ev.dxMax = 10; });
  await one('dx both positive 100..200 (band excludes 0)', (ev) => { ev.dxMin = 100; ev.dxMax = 200; });
  await one('dx both negative -200..-100', (ev) => { ev.dxMin = -200; ev.dxMax = -100; });
  await one('narrow default-like: dx -5..5, rise 77..93', (ev) => { ev.dxMin = -5; ev.dxMax = 5; });
  fs.writeFileSync(__dirname + '/../vv-reach.json', JSON.stringify(rows, null, 1));
})();
