/* M1c: one case per new range check / cap / box rule (js/envworld.js v7c). Same shape as vv-cases*.cjs: {n, e: 'drop'|'accept', build()}. Run: VVCASES=./vv-cases4.cjs VVTAG=c4_ node vv-faults.cjs
 * 'drop' = the test zone ztest is dropped whole, zone 1 stays at 0 px, ztest ROI = the zone-1-only page (0 px), no non-finite canvas call, no pageerror.
 * 'accept' (boundary controls) = ztest ready, visible, zone 1 at 0 px. */
const C = require('./vv-cases.cjs'); const { cases, add, T, M, H } = C; cases.length = 0;
const clone = (o) => JSON.parse(JSON.stringify(o));
/* phase range (major): the bound is +-1e6 rad */
['rows.ph', 'rows.phx', 'cols.ph', 'cols.phy'].forEach((k) => { const [a, b] = k.split('.');
  add('PHASE ' + k + ' = 1e6 (boundary)', 'accept', T(['pools', 0, a, b], '1e6')); add('PHASE ' + k + ' = -1e6 (boundary)', 'accept', T(['pools', 0, a, b], '-1e6'));
  add('PHASE ' + k + ' = 1000001', 'drop', T(['pools', 0, a, b], '1000001')); add('PHASE ' + k + ' = -1000001', 'drop', T(['pools', 0, a, b], '-1000001'));
  add('PHASE ' + k + ' = 1.7976931348623157e308 (pool 2)', 'drop', T(['pools', 1, a, b], '1.7976931348623157e308')); });
/* caps (minor 4): at the cap the zone loads, one over it is dropped whole */
const stone = (m) => m.layers.find((l) => (l.kind || 'stone') === 'stone' && !l.sheet && !l.ring);
const growLayers = (n) => (m) => { const s = stone(m); while (m.layers.length < n) { const c = clone(s); c.id = 'xl' + m.layers.length; delete c.group; m.layers.push(c); } };
const growVents = (n) => (m) => { while (m.vents.length < n) { const v = clone(m.vents[0]); v.id = 'xv' + m.vents.length; m.vents.push(v); } };
const growEvents = (n) => (m) => { while (m.events.length < n) { const e = clone(m.events[0]); e.id = 'xe' + m.events.length; m.events.push(e); } };
const growPools = (n) => (m) => { while (m.pools.length < n) { const id = 'XP' + m.pools.length, mk = clone(m.masks.find((k) => k.kind === 'lava')), p = clone(m.pools[0]); mk.id = id; p.id = id; m.masks.push(mk); m.pools.push(p); } };
const growBubbles = (n) => (m) => { const b = m.pools[0].bubbles; while (b.length < n) b.push({ x: b[0].x, y: b[0].y, off: (b.length * 37) % 9000 }); };
add('CAP layers = 120 (MAX_LAYERS)', 'accept', M(growLayers(120))); add('CAP layers = 121', 'drop', M(growLayers(121)));
add('CAP pools = 8 (MAX_POOLS)', 'accept', M(growPools(8))); add('CAP pools = 9', 'drop', M(growPools(9)));
add('CAP vents = 16 (MAX_VENTS)', 'accept', M(growVents(16))); add('CAP vents = 17', 'drop', M(growVents(17)));
add('CAP events = 12 (MAX_EVENTS)', 'accept', M(growEvents(12))); add('CAP events = 13', 'drop', M(growEvents(13)));
add('CAP bubbles = 64 per pool (MAX_BUBBLES)', 'accept', M(growBubbles(64))); add('CAP bubbles = 65', 'drop', M(growBubbles(65)));
add('CAP bubbles = 20000', 'drop', M(growBubbles(20000)));
/* bubbles vs the zone box (minor 3) */
const bub = (dx, dy) => (m) => { const b = m.pools[0].bubbles[0]; b.x = m.box[2] + dx; b.y = m.box[1] + dy; };
add('BOX bubble on the right edge of the box', 'accept', M(bub(0, 100))); add('BOX bubble 1 px right of the box', 'drop', M(bub(1, 100)));
add('BOX bubble far outside the box but inside the plate', 'drop', M((m) => { const b = m.pools[0].bubbles[0]; b.x = 100; b.y = 100; }));
add('BOX bubble above the box top (-1 px)', 'drop', M((m) => { const b = m.pools[0].bubbles[0]; b.x = m.box[0] + 50; b.y = m.box[1] - 1; }));
add('BOX no box in the manifest, bubble inside the pool: loads (derived box)', 'accept', M((m) => { delete m.box; }));
add('BOX no box in the manifest, bubble far from everything: dropped at assembly', 'drop', M((m) => { delete m.box; const b = m.pools[0].bubbles[0]; b.x = 100; b.y = 1400; }));
module.exports = C;
