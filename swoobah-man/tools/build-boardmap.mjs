/* Bake Tim's authored board into a script the game can load under file://.
 *
 *   node tools/build-boardmap.mjs
 *   characterpacman/route-xl-tim-57x29.json  ->  js/boardxl-map.js
 *
 * WHY A SCRIPT AND NOT THE JSON. This game is opened by DOUBLE-CLICKING an
 * HTML file. Under file:// a fetch() of a sibling .json is a cross-origin
 * request and is blocked; an <img> is not, and neither is a <script>. So the
 * board travels as a script that assigns one global, exactly the way the fonts
 * travel as data URIs in styles.css. Nothing on the board's path touches the
 * network.
 *
 * The generated file carries the SHA-256 of the rows it was built from.
 * `_qa-xl-boardgame.mjs` checks those hashes against this source; the game
 * itself re-derives the COUNTS from its own rows at boot, synchronously, which
 * is the cheap half of the same guard. A hand-edit to either side is then loud
 * instead of silent -- which is a failure this project has already paid for.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const SRC = 'characterpacman/route-xl-tim-57x29.json';
const OUT = 'js/boardxl-map.js';

const s = JSON.parse(readFileSync(SRC, 'utf8'));

/* ---- re-derive rather than trust the export ------------------------------ */
const MC = s.movement_grid.cols, MR = s.movement_grid.rows;
if (s.route_rows.length !== MR) throw new Error('route_rows is not movement_grid.rows tall');
if (s.dot_rows.length !== MR) throw new Error('dot_rows is not movement_grid.rows tall');
if (s.route_rows.some((r) => r.length !== MC)) throw new Error('a route row is not movement_grid.cols wide');
if (s.dot_rows.some((r) => r.length !== MC)) throw new Error('a dot row is not movement_grid.cols wide');

let lanes = 0, dots = 0, power = 0, offRoute = 0;
for (let j = 0; j < MR; j++) for (let i = 0; i < MC; i++) {
  const lane = s.route_rows[j][i] === '1';
  const d = s.dot_rows[j][i];
  if (lane) lanes++;
  if (d === 'o') dots++; else if (d === 'O') power++;
  if (d !== ' ' && !lane) offRoute++;
}
if (offRoute) throw new Error(offRoute + ' pellets are off the route');
if (dots !== s.counts.dots) throw new Error(`dots re-derive to ${dots}, export says ${s.counts.dots}`);
if (power !== s.counts.power) throw new Error(`power re-derives to ${power}, export says ${s.counts.power}`);

const hash = (t) => createHash('sha256').update(t).digest('hex').slice(0, 16);
const H = {
  grid: hash(s.grid_rows.join('|')),
  route: hash(s.route_rows.join('|')),
  dots: hash(s.dot_rows.join('|')),
};

/* ---- levitation ----------------------------------------------------------
 * A board exported before the Levitate control existed has no pellet_render
 * block, so the editor's own shipped defaults stand in. Re-export from the
 * editor and whatever Tim dialled travels with the board instead. */
const DEFAULT_RENDER = {
  lift_step: 2, lift_cells: 0.18,
  drift: true, drift_amplitude_cells: 0.055,
  drift_period_ms: 2600, drift_phase_per_square_rad: 0.37,
  contact_shadow_alpha: 0.34,
};
const render = s.pellet_render || DEFAULT_RENDER;
const renderSource = s.pellet_render ? 'the board export' : 'the editor defaults (this board predates the Levitate control)';

const map = {
  source: SRC,
  name: s.name,
  lava: { cols: s.cols, rows: s.rows },
  grid_rows: s.grid_rows,
  move: { cols: MC, rows: MR },
  route_rows: s.route_rows,
  dot_rows: s.dot_rows,
  pellet_render: render,
  ghost_house: s.ghost_house,
  ghost_house_cells: s.ghost_house_cells,
  gate: s.gate,
  spawn: s.spawn,
  tunnel_cells: s.tunnel_cells,
  tunnel_rows: s.tunnel_rows,
  counts: { lanes: lanes, dots: dots, power: power, walkable: s.counts.walkable },
  hash: H,
};

const body = `/* GENERATED FILE -- DO NOT EDIT.
 *   source:      ${SRC}
 *   regenerate:  node tools/build-boardmap.mjs
 *
 * Tim's hand-authored board: a ${s.cols}x${s.rows} lava map and a ${MC}x${MR}
 * walking route with ${dots} dots and ${power} power pellets on it. Delivered as a
 * SCRIPT, not JSON, because this game is opened by double-clicking a file://
 * page and fetch() is blocked there.
 *
 * Levitation values come from ${renderSource}.
 *
 * The row hashes below are checked against the source by _qa-xl-boardgame.mjs.
 * The game itself re-derives the counts from these rows at boot. Between them,
 * a hand-edit to either side is loud instead of silent.
 */
window.SWOOBAH_MAP_XL = ${JSON.stringify(map, null, 1)};
`;

writeFileSync(OUT, body);
console.log(`  wrote ${OUT}`);
console.log(`  lava ${s.cols}x${s.rows}   movement ${MC}x${MR}   ${lanes} lanes   ${dots}+${power} pellets`);
console.log(`  hashes  grid ${H.grid}  route ${H.route}  dots ${H.dots}`);
console.log(`  levitation from ${renderSource}: lift ${render.lift_cells} cells, drift ${render.drift}`);
