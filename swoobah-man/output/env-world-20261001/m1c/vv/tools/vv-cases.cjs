/* verotty M1b: my own case list for the browser fault matrix (not the maker's 37). Each case: {n, e: 'drop'|'accept', build(): manifestText, opts?} */
const H = require('./vv-page.cjs');
const set = (m, p, lit) => { let c = m; for (let i = 0; i < p.length - 1; i++) c = c[p[i]]; c[p[p.length - 1]] = lit === 'DEL' ? undefined : '@@L@@'; if (lit === 'DEL') { if (Array.isArray(c)) c.splice(+p[p.length - 1], 1); else delete c[p[p.length - 1]]; } };
const T = (p, lit, pre) => () => { const m = H.shifted(pre); set(m, p, lit); let t = JSON.stringify(m); if (lit !== 'DEL') t = t.replace('"@@L@@"', lit); return t; };
const M = (fn) => () => JSON.stringify(H.shifted(fn));
const cases = [];
const add = (n, e, build, opts) => cases.push({ n, e, build, opts: opts || {} });
const GI = (k) => ['groups', 'F-N1', k];
/* A. finite-but-huge phases (the validator only isNum-checks ph / phx / phy) */
['rows.ph', 'rows.phx', 'cols.ph', 'cols.phy'].forEach((k) => { const [a, b] = k.split('.'); add('HUGE ' + k + '=1.7976931348623157e308', 'drop', T(['pools', 0, a, b], '1.7976931348623157e308')); add('HUGE ' + k + '=-1.7976931348623157e308', 'drop', T(['pools', 0, a, b], '-1.7976931348623157e308')); });
add('ph=1e308 (x1.7 still finite) [M1c FLIP accept->drop: RANGE_PHASE_RAD]', 'drop', T(['pools', 0, 'rows', 'ph'], '1e308'));
add('ph=1.06e308 (x1.7 overflows)', 'drop', T(['pools', 0, 'rows', 'ph'], '1.06e308'));
add('ph=1e9 [M1c FLIP accept->drop]', 'drop', T(['pools', 0, 'rows', 'ph'], '1e9'));
add('depthRow=1.79e308', 'accept', T(['layers', 0, 'depthRow'], '1.7976931348623157e308'));
/* B. strings where numbers are expected, Infinity, null, bool, arrays */
const S = [['groups.F-N1.t2Mul', GI('t2Mul'), '"1.35"'], ['capGlowScale', GI('capGlowScale'), '"0.34"'], ['capGlowRadius', GI('capGlowRadius'), '"0.7"'], ['periodMul', GI('periodMul'), '"1.55"'],
  ['S15 amp_px', ['layers', 0, 'motion', 'amp_px'], '"2"'], ['S15 tilt_deg', ['layers', 0, 'motion', 'tilt_deg'], '"6"'], ['S15 hz', ['layers', 0, 'motion', 'hz'], '"0.1"'], ['stem period_s', ['layers', 1, 'motion', 'period_s'], '"6"'],
  ['pivot[0]', ['layers', 0, 'pivot', 0], '"2034"'], ['layer x', ['layers', 3, 'x'], '"100"'], ['box[0]', ['box', 0], '"390"'], ['vent x', ['vents', 0, 'x'], '"880"'], ['vent clampX[1]', ['vents', 0, 'clampX', 1], '"958"'],
  ['vent glowAlpha', ['vents', 0, 'glowAlpha'], '"0.09"'], ['vent phaseMs', ['vents', 0, 'phaseMs'], '"0"'], ['event x', ['events', 0, 'x'], '"589"'], ['firstMs', ['events', 0, 'firstMs'], '"2300"'], ['periodMs', ['events', 0, 'periodMs'], '"9600"'],
  ['jitterMs', ['events', 0, 'jitterMs'], '"900"'], ['sig n', ['events', 0, 'sigs', 0, 'n'], '"4"'], ['sig swell', ['events', 0, 'sigs', 0, 'swell'], '"900"'], ['riseMin', ['events', 0, 'riseMin'], '"77"'], ['dxMin', ['events', 0, 'dxMin'], '"-42"'],
  ['spot r', ['events', 0, 'flash', 'spots', 0, 2], '"62"'], ['spot weight', ['events', 0, 'flash', 'spots', 0, 3], '"1"'], ['laneRect[0]', ['events', 0, 'flash', 'laneRect', 0], '"36"'],
  ['rows.lam', ['pools', 0, 'rows', 'lam'], '"128"'], ['rows.per', ['pools', 0, 'rows', 'per'], '"15500"'], ['rows.dir', ['pools', 0, 'rows', 'dir'], '"1"'], ['rows.ax', ['pools', 0, 'rows', 'ax'], '"2.2"'], ['cols.pery', ['pools', 0, 'cols', 'pery'], '"27000"'],
  ['bubblePeriod', ['pools', 0, 'bubblePeriod'], '"13800"'], ['bubbleMaxR', ['pools', 0, 'bubbleMaxR'], '"9"'], ['bubble x', ['pools', 0, 'bubbles', 0, 'x'], '"1950"'], ['bubble off', ['pools', 0, 'bubbles', 0, 'off'], '"3400"'], ['pool phaseMs', ['pools', 0, 'phaseMs'], '"0"'],
  ['sheet.count', null, null], ['flowExclude dilate', ['masks', 1, 'flowExclude', 0, 'dilate'], '"10"']];
S.forEach(([n, p, lit]) => { if (p) add('STR ' + n, 'drop', T(p, lit)); });
['1e999', '-1e999', 'null', 'true', '[]', '{}'].forEach((lit) => { add('t2Mul=' + lit, 'drop', T(GI('t2Mul'), lit)); add('vent glowAlpha=' + lit, 'drop', T(['vents', 0, 'glowAlpha'], lit)); add('rows.lam=' + lit, 'drop', T(['pools', 0, 'rows', 'lam'], lit)); add('event x=' + lit, 'drop', T(['events', 0, 'x'], lit)); });
module.exports = { cases, add, T, M, set, H };
