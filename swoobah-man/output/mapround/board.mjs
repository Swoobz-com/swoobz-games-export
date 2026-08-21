/* board.mjs — THE SCAFFOLD BOARD, AND IT IS A SCAFFOLD, NOT A CANDIDATE.
 *
 * ⚠ THIS AUTHORS NO LAYOUT. The map round's brief forbids authoring one until
 * Tim has picked a width. What this file produces is a MEASUREMENT SURFACE: a
 * board of the right SHAPE (COLS x ROWS) so the renderer can be asked questions
 * that are functions of shape alone — what is one tile worth in CSS px, how big
 * is the cast, does the whole board fit at a given CAM_Z, what does the row
 * ladder look like. Nothing about WHICH tiles are wall is claimed, judged or
 * carried forward.
 *
 * It is `output/ruin/gen-pac.mjs`'s `makePac(W, H)` at the default seed — the
 * same generator that produced the shipped 25x50 board — so the scaffold is
 * reproducible from two integers and nothing here is hand-drawn.
 *
 * NOTHING UNDER js/ IS EDITED. This returns a STRING; `serve.mjs` hands that
 * string to the browser in place of js/maze.js for the life of one process, and
 * asserts in the page that the substitution took.
 */
import { readFile } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { makePac } from '../ruin/gen-pac.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
export const REPO = join(HERE, '..', '..');

/** Replace `var NAME = [ ... \n  ];` wholesale. Throws if the block is not
 *  found, because a substitution that silently does nothing is the defect this
 *  whole project keeps re-finding. */
function replBlock(src, name, body) {
  const open = `var ${name} = [`;
  const i = src.indexOf(open);
  if (i < 0) throw new Error(`board.mjs: block ${name} not found`);
  const j = src.indexOf('\n  ];', i);
  if (j < 0) throw new Error(`board.mjs: block ${name} has no terminator`);
  return src.slice(0, i) + `var ${name} = [\n${body}\n  ];` + src.slice(j + 5);
}

function replLine(src, re, to, name) {
  if (!re.test(src)) throw new Error(`board.mjs: line ${name} not found`);
  return src.replace(re, to);
}

/** Open-tile degree, using the same 4-neighbour + wrap rule maze.js uses. */
function degrees(LAYOUT, W, H, TUNNEL_ROWS) {
  const wall = (c, r) => {
    if (r < 0 || r >= H) return true;
    if (c < 0 || c >= W) return TUNNEL_ROWS.indexOf(r) === -1;
    return LAYOUT[r][c] === '#';
  };
  const wrap = (c, r) => (TUNNEL_ROWS.indexOf(r) === -1 ? c : (c < 0 ? W - 1 : (c >= W ? 0 : c)));
  const out = [];
  for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) {
    if (wall(c, r)) continue;
    let d = 0;
    for (const [dc, dr] of [[0, -1], [0, 1], [-1, 0], [1, 0]])
      if (!wall(wrap(c + dc, r + dr), r + dr)) d++;
    out.push({ col: c, row: r, deg: d });
  }
  return out;
}

/**
 * @param {number} W columns
 * @param {number} H rows
 * @returns {{src:string, meta:object}} a maze.js source string and what is in it
 */
export async function scaffold(W, H) {
  const P = makePac(W, H);
  if (P.LAYOUT.length !== H) throw new Error('scaffold: generator returned the wrong row count');
  for (const row of P.LAYOUT) if (row.length !== W) throw new Error('scaffold: ragged row');

  const open = degrees(P.LAYOUT, W, H, P.TUNNEL_ROWS);
  const junc = open.filter((t) => t.deg >= 3).sort((a, b) => a.row - b.row);
  if (junc.length < 5) throw new Error('scaffold: fewer than 5 junctions');
  /* five dens spread down the long axis — the shipped board's own shape rule.
   * They exist only so maze.js's validator (which throws on a den in a wall)
   * passes; every shot in this round parks the hunters off-board anyway. */
  const dens = [0, 1, 2, 3, 4].map((i) => junc[Math.min(junc.length - 1,
    Math.round((i + 0.5) * junc.length / 5))]);
  const ids = ['chaser', 'ambusher', 'flanker', 'erratic', 'stalker'];
  const patrol = [{ col: W - 2, row: -3 }, { col: 1, row: -3 },
                  { col: W - 2, row: H + 2 }, { col: 1, row: H + 2 }, { col: (W / 2) | 0, row: -3 }];

  let src = await readFile(join(REPO, 'js', 'maze.js'), 'utf8');
  src = replLine(src, /var W = \d+, H = \d+;/, `var W = ${W}, H = ${H};`, 'W/H');
  src = replBlock(src, 'LAYOUT', P.LAYOUT.map((r) => `    '${r}',`).join('\n'));
  src = replLine(src, /var TUNNEL_ROWS = \[[^\]]*\];/,
    `var TUNNEL_ROWS = [${P.TUNNEL_ROWS.join(', ')}];`, 'TUNNEL_ROWS');
  src = replLine(src, /var PLAYER_SPAWN = \{[^}]*\};/,
    `var PLAYER_SPAWN = { col: ${P.SPAWN.col}, row: ${P.SPAWN.row}, dir: 'left' };`, 'PLAYER_SPAWN');
  src = replLine(src, /var GATE = \{[^}]*\};/,
    `var GATE = { col: ${P.GATE.col}, row: ${P.GATE.row} };`, 'GATE');
  src = replBlock(src, 'HUNTERS', dens.map((d, i) =>
    `    { id: '${ids[i]}', den: { col: ${d.col}, row: ${d.row} }, ` +
    `patrol: { col: ${patrol[i].col}, row: ${patrol[i].row} }, releaseOrder: ${i} },`).join('\n'));
  src = replBlock(src, 'NO_UP_TILES', '    /* scaffold: none */');

  /* the substitution must be visible from inside the page, so serve.mjs can
   * assert it took rather than trust that it did */
  src += `\n;(function(r){ r.SwoobahMaze.__SCAFFOLD = { W: ${W}, H: ${H}, gen: 'makePac' }; }` +
         `(typeof window !== 'undefined' ? window : globalThis));\n`;

  return { src, meta: { W, H, TUNNEL_ROWS: P.TUNNEL_ROWS, GATE: P.GATE, SPAWN: P.SPAWN,
                        dens, openTiles: open.length } };
}
