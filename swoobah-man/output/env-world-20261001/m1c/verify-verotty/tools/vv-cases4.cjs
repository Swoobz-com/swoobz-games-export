/* verotty M1c: NEW cases for v7c (my expectations, written before the run). Phase range boundary, finite-huge on every engine-read leaf the vm fuzz still accepts, denormals, caps exact / over, bubble box. */
const C = require('./vv-cases.cjs'); const { cases, add, T, M, H } = C; cases.length = 0;
const MAX = '1.7976931348623157e308', NMAX = '-1.7976931348623157e308';
/* A. phase range boundary (RANGE_PHASE_RAD = [-1e6, 1e6]) */
add('ph = 1e6 (boundary)', 'accept', T(['pools', 0, 'rows', 'ph'], '1000000')); add('ph = -1e6 (boundary)', 'accept', T(['pools', 0, 'cols', 'ph'], '-1000000'));
add('phx = 1000000.0000001', 'drop', T(['pools', 0, 'rows', 'phx'], '1000000.0000001')); add('phy = -1000000.0000001', 'drop', T(['pools', 1, 'cols', 'phy'], '-1000000.0000001'));
add('ph = -0', 'accept', T(['pools', 0, 'rows', 'ph'], '-0')); add('phy = 5e-324', 'accept', T(['pools', 1, 'cols', 'phy'], '5e-324'));
/* B. finite-huge on fields the validator does not range-check but the engine (or the census) reads */
add('depthRow = +max on every layer', 'accept', M((m) => m.layers.forEach((l, i) => { l.depthRow = i % 2 ? 1.7976931348623157e308 : -1.7976931348623157e308; })));
add('layers[].w/h = 1e300 (unread)', 'accept', M((m) => m.layers.forEach((l) => { l.w = 1e300; l.h = -1e300; })));
add('masks[].w/h = max (unread)', 'accept', M((m) => m.masks.forEach((k) => { k.w = 1.7976931348623157e308; k.h = 1.7976931348623157e308; })));
add('cleanPatches[].w/h/shift = max (unread)', 'accept', M((m) => m.cleanPatches.forEach((p) => { p.w = 1.7976931348623157e308; p.h = -1.7976931348623157e308; if (p.shift) p.shift = [1e308, -1e308]; })));
add('sheet.frame_w/h + motion.frames + lag_ms = 1e300', 'accept', M((m) => m.layers.forEach((l) => { if (l.sheet) { l.sheet.frame_w = 1e300; l.sheet.frame_h = 1e300; } if (l.motion) { l.motion.lag_ms = 1e300; if (l.motion.frames !== undefined) l.motion.frames = 1e300; l.motion.hidden_px_under_cap = 1e300; l.motion.glow_breathe_L = 1e300; } })));
/* C. denormals / -0 on ranged fields whose 0 or near-0 matters */
add('ampScale = 5e-324 on stems', 'accept', M((m) => m.layers.forEach((l) => { if (l.kind === 'stem') l.ampScale = 5e-324; })));
add('capGlowScale = 5e-324, capGlowRadius = 0.05', 'accept', M((m) => { m.groups['F-N1'].capGlowScale = 5e-324; m.groups['F-N1'].capGlowRadius = 0.05; }));
add('vent laneAlpha = 5e-324, glowAlpha = -0', 'accept', M((m) => { m.vents[0].laneAlpha = 5e-324; m.vents[0].glowAlpha = -0; }));
add('flash spot weight 5e-324', 'accept', M((m) => m.events[0].flash.spots.forEach((s) => { s[3] = 5e-324; })));
add('offsetMs = -0, jitterMs = -0', 'accept', M((m) => { m.events[0].offsetMs = -0; m.events[0].jitterMs = -0; }));
/* D. caps: exactly at and one over */
const cl = (o) => JSON.parse(JSON.stringify(o));
const plainStone = (m) => m.layers.find((l) => (l.kind || 'stone') === 'stone' && !l.sheet && l.file);
const addLayers = (m, n) => { const s = plainStone(m); for (let i = 0; m.layers.length < n; i++) { const l = cl(s); l.id = s.id + '_vv' + i; delete l.group; m.layers.push(l); } };
add('CAP layers = 120', 'accept', M((m) => addLayers(m, 120))); add('CAP layers = 121', 'drop', M((m) => addLayers(m, 121)));
const addPools = (m, n) => { const k0 = m.masks.find((k) => k.kind === 'lava'), p0 = m.pools.find((p) => p.id === k0.id); for (let i = 0; m.pools.length < n; i++) { const k = cl(k0), p = cl(p0); k.id = p.id = k0.id + '_vv' + i; if (k.flowExclude) k.flowExclude.forEach((e) => { e.id = e.id + '_vv' + i; }); m.masks.push(k); m.pools.push(p); } };
add('CAP pools = 8', 'accept', M((m) => addPools(m, 8))); add('CAP pools = 9', 'drop', M((m) => addPools(m, 9)));
const addVents = (m, n) => { const v0 = m.vents[0]; for (let i = 0; m.vents.length < n; i++) { const v = cl(v0); v.id = v0.id + '_vv' + i; m.vents.push(v); } };
add('CAP vents = 16', 'accept', M((m) => addVents(m, 16))); add('CAP vents = 17', 'drop', M((m) => addVents(m, 17)));
const addEvents = (m, n) => { const e0 = m.events[0]; for (let i = 0; m.events.length < n; i++) { const e = cl(e0); e.id = e0.id + '_vv' + i; e.offsetMs = 977 * (i + 1); m.events.push(e); } };
add('CAP events = 12', 'accept', M((m) => addEvents(m, 12))); add('CAP events = 13', 'drop', M((m) => addEvents(m, 13)));
const addBub = (m, n) => { const b = m.pools[0].bubbles; const b0 = b[0]; for (let i = 0; b.length < n; i++) b.push({ x: b0.x + (i % 5) - 2, y: b0.y + ((i / 5) | 0) % 5 - 2, off: (i * 397) % 9000 }); };
add('CAP bubbles = 64 in pool 0', 'accept', M((m) => addBub(m, 64))); add('CAP bubbles = 65 in pool 0', 'drop', M((m) => addBub(m, 65)));
/* E. bubble inside the plate but outside the zone box (M1c minor 3) */
add('bubble outside box (inside plate)', 'drop', M((m) => { m.pools[0].bubbles.push({ x: m.box[2] + 40, y: m.box[1] + 40, off: 0 }); }));
add('bubble on box edge', 'accept', M((m) => { m.pools[0].bubbles.push({ x: m.box[2], y: m.box[3], off: 0 }); }));
add('no box + bubble far from art (derived-box check)', 'drop', M((m) => { delete m.box; m.pools[0].bubbles.push({ x: 50, y: 50, off: 0 }); }));
add('no box + normal bubbles (derived box accepts)', 'accept', M((m) => { delete m.box; }));
module.exports = C;
