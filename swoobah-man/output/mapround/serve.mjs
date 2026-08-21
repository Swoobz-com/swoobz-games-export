/* serve.mjs — READ-ONLY repo server with SERVE-TIME SUBSTITUTION, and it proves
 * the substitution took.
 *
 * The map round is read-only on js/ (brief, hard rule 1). Everything it needs to
 * vary — the board's shape, the four camera constants — is varied HERE, in the
 * bytes handed to the browser, never on disk. That is the pattern
 * output/sheets2/sheets2.mjs established, including its most important half:
 *
 *   ⚠ A NUMBER THAT DOES NOT MOVE MAY BE A CHANGE THAT NEVER RAN.
 *
 * So every substitution is (a) asserted to have MATCHED in the source text at
 * substitution time — a regex that hits nothing THROWS — and (b) read back out
 * of the live page by `assertTook()` below, which compares what the page says
 * its geometry is against what was asked for. Neither check alone is enough:
 * (a) can pass while the browser serves a cached copy, (b) can pass while the
 * value happened to already be what was asked for.
 *
 * Ports: this round owns 5840-5859 (brief). `listen()` asserts the port is free
 * before binding and never retries onto a neighbour's port.
 */
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { createConnection } from 'node:net';
import { extname, join, normalize } from 'node:path';
import { REPO } from './board.mjs';

const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg' };

export const PORT_LO = 5840, PORT_HI = 5859;

/** Is anything listening on 127.0.0.1:port? Resolves true if the port is FREE. */
export function portFree(port) {
  return new Promise((res) => {
    const s = createConnection({ host: '127.0.0.1', port });
    const done = (free) => { s.destroy(); res(free); };
    s.on('connect', () => done(false));
    s.on('error', () => done(true));
    setTimeout(() => done(true), 800);
  });
}

/** Camera-constant substitution on js/game.js. Every key must MATCH or throw. */
const CAM_RE = {
  POV_KX:     /var POV_KX\s*=\s*[\d.]+;/,
  POV_KY:     /var POV_KY\s*=\s*[\d.]+;/,
  POV_SQUASH: /var POV_SQUASH\s*=\s*[\d.]+;/,
  CAM_Z:      /var CAM_Z\s*=\s*[\d.]+;/,
};

/**
 * @param {number} port
 * @param {{mazeSrc?:string, cam?:object}} sub
 */
export async function serve(port, sub = {}) {
  if (port < PORT_LO || port > PORT_HI)
    throw new Error(`serve.mjs: port ${port} is outside this round's block ${PORT_LO}-${PORT_HI}`);
  if (!(await portFree(port)))
    throw new Error(`serve.mjs: port ${port} is IN USE — another agent may own it. Pick another in ${PORT_LO}-${PORT_HI}.`);

  /* the substituted game.js is built ONCE, here, so the "did the regex match"
   * assertion fires at startup and not on the first request */
  let gameSrc = null;
  if (sub.cam && Object.keys(sub.cam).length) {
    gameSrc = await readFile(join(REPO, 'js', 'game.js'), 'utf8');
    for (const [k, v] of Object.entries(sub.cam)) {
      const re = CAM_RE[k];
      if (!re) throw new Error(`serve.mjs: no substitution site known for ${k}`);
      if (!re.test(gameSrc)) throw new Error(`serve.mjs: ${k} substitution site NOT FOUND in js/game.js`);
      const before = gameSrc;
      gameSrc = gameSrc.replace(re, `var ${k} = ${v};`);
      if (gameSrc === before) throw new Error(`serve.mjs: ${k} substitution CHANGED NOTHING`);
    }
  }

  const server = createServer(async (req, res) => {
    try {
      let rel = decodeURIComponent(new URL(req.url, 'http://l').pathname);
      if (rel === '/') rel = '/index.html';
      if (sub.mazeSrc && rel === '/js/maze.js') {
        res.writeHead(200, { 'content-type': TYPES['.js'], 'cache-control': 'no-store' });
        return res.end(sub.mazeSrc);
      }
      if (gameSrc && rel === '/js/game.js') {
        res.writeHead(200, { 'content-type': TYPES['.js'], 'cache-control': 'no-store' });
        return res.end(gameSrc);
      }
      const f = join(REPO, normalize(rel).replace(/^([/\\])+/, ''));
      if (!f.startsWith(REPO)) { res.writeHead(403).end(); return; }
      const b = await readFile(f);
      res.writeHead(200, { 'content-type': TYPES[extname(f).toLowerCase()] || 'application/octet-stream',
                           'cache-control': 'no-store' });
      res.end(b);
    } catch { res.writeHead(404).end('no'); }
  });
  await new Promise((r, j) => { server.once('error', j); server.listen(port, '127.0.0.1', r); });
  return server;
}

/** THE SECOND HALF OF THE PROOF. Reads the live page's own geometry and camera
 *  back and compares them with what was asked for. Throws on any mismatch. */
export async function assertTook(page, want) {
  const got = await page.evaluate(() => {
    const G = window.SwoobahGame, V = G.VIEW, M = window.SwoobahMaze;
    /* POV_KX/KY are not exported, so they are RECOVERED from the projection the
     * renderer actually uses, at CAM_Z 1 semantics:
     *   povS0(u) = 1/(1+(KX-1)(1-u/ROWS))  =>  KX = povS0(ROWS)/povS0(0)
     *   povY0 row height is linear in u    =>  KY = p(ROWS)/p(0)
     * Both are read through V.povS / V.povY, i.e. through the renderer's own
     * functions, so this cannot be a re-derivation that drifts. */
    const z = V.CAM.zoom();
    const R = V.ROWS;
    const KX = V.povS(R) / V.povS(0);
    /* povY is the INTEGRAL of the row height, so povY(1)-povY(0) is p(0.5) and
     * povY(R)-povY(R-1) is p(R-0.5) — NOT p(0) and p(R). Inverting that is one
     * line and it is the difference between recovering KY and recovering a
     * number 2.4% away from it, which at a 5e-3 tolerance reads as "the
     * substitution did not take". */
    const a = V.povY(1) - V.povY(0), b = V.povY(R) - V.povY(R - 1);
    const x = (b / a - 1) / (R - 0.5 - 0.5 * (b / a));
    return {
      COLS: V.COLS, ROWS: R, TILE: V.TILE, W: V.W, H: V.H,
      BOARD_H: V.BOARD_H, BOARD_PX_H: V.BOARD_PX_H,
      KX: KX, KY: 1 + x * R, CAM_Z: z,
      SQUASH: V.BOARD_H / (V.ROWS * V.TILE),
      scaffold: M.__SCAFFOLD || null,
    };
  });
  const bad = [];
  const near = (a, b, tol) => Math.abs(a - b) <= tol;
  if (want.COLS !== undefined && got.COLS !== want.COLS) bad.push(`COLS ${got.COLS} != ${want.COLS}`);
  if (want.ROWS !== undefined && got.ROWS !== want.ROWS) bad.push(`ROWS ${got.ROWS} != ${want.ROWS}`);
  if (want.POV_KX !== undefined && !near(got.KX, want.POV_KX, 2e-3)) bad.push(`POV_KX ${got.KX.toFixed(4)} != ${want.POV_KX}`);
  if (want.POV_KY !== undefined && !near(got.KY, want.POV_KY, 5e-3)) bad.push(`POV_KY ${got.KY.toFixed(4)} != ${want.POV_KY}`);
  if (want.CAM_Z !== undefined && !near(got.CAM_Z, want.CAM_Z, 1e-6)) bad.push(`CAM_Z ${got.CAM_Z} != ${want.CAM_Z}`);
  if (want.scaffold && !got.scaffold) bad.push('SCAFFOLD MARKER ABSENT — js/maze.js was served from disk');
  if (bad.length) throw new Error('SUBSTITUTION DID NOT TAKE: ' + bad.join(' · '));
  return got;
}
