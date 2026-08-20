/* platepics.mjs — THE PLATE REPAINT, BEFORE AND AFTER, ONE VARIABLE.
 *
 * The variable is PLATE_INK and nothing else. AFTER is the repo as it stands on
 * disk; BEFORE is the SAME bytes with one string substitution — PLATE_INK back
 * to '#000000' — served on a second port. Both are rendered by ONE pinned
 * browser (output/pitch/grab.mjs's PIN_ARGS + a discarded warm-up page before
 * every measured page), so a pixel that differs differs because of the plate.
 *
 * FOUR THINGS COME OUT, and they answer two different questions.
 *
 *   WHERE THE CHANGE IS
 *     PLATE-{BEFORE,AFTER}-4X.png       the plate at device resolution, 4x
 *     PLATE-IDLE-{BEFORE,AFTER}-377.png the bet screen at the size the phone
 *                                       hands the eye
 *   WHERE THE CHANGE IS NOT — and this is the load-bearing half
 *     PLATE-CAUSEWAY-{BEFORE,AFTER}.png the stone close-up, at the crop
 *                                       output/stones/BASEGRAD-PICS.txt chose
 *                                       on the band and recorded (x 688 y 641,
 *                                       260x180 at 3x) — reused, not re-chosen
 *     PLATE-{1-SPAWN,2-MID,3-GATE}-{BEFORE,AFTER}-ATSIZE377.png
 *
 * THE PLATE RECT IS NOT TYPED IN. It is the bounding box of the pixels that
 * DIFFER between the two idle frames, which is by construction exactly the
 * plate's interior minus its own text (the type is drawn at alpha 1 on top and
 * is therefore identical in both). So the same measurement locates the plate AND
 * gives the max per-channel delta "inside the plate away from the text" without
 * a second rule about which pixels count as text.
 *
 * THE PLAY FRAMES ARE COMPARED BY SHA-256 OVER THE FULL RGBA BUFFER, not by
 * eye: the claim is that a plate repaint cannot touch the board, and an exact
 * identity over 2,249,559 px is the way to say that. The three positions restate
 * output/pitch/boardshots.mjs's own path/cast/put glue — the ~50 lines that pick
 * the tiles — and the restatement is checked against BOARDSHOTS.json's recorded
 * tiles rather than trusted.
 *
 *   node output/stones/platepics.mjs [port]
 */
import { serveRepo, launch, savePng, warmup, fp256, ROOT } from '../pitch/grab.mjs';
import { blank, blit, label, nnUp, crop } from '../tilemock2/lib2.mjs';
import { readFile } from 'node:fs/promises';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
mkdirSync(HERE, { recursive: true });
const PORT = Number(process.argv[2] || 5551);
const CSS_W = 377;
const CAUSEWAY = { x: 688, y: 641, w: 260, h: 180, z: 3 };   // BASEGRAD-PICS.txt, reused

const out = [];
const say = (s = '') => { out.push(s); console.log(s); };

const TY = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg' };

/** the BEFORE server: the shipped bytes with ONE substitution, which must apply
 *  exactly once or the run is void (a substitution that matched nothing would
 *  serve the shipped board and label it BEFORE). */
function serveBefore(port) {
  let applied = null;
  const server = createServer(async (req, res) => {
    try {
      let rel = decodeURIComponent(new URL(req.url, 'http://l').pathname);
      if (rel === '/') rel = '/index.html';
      const f = join(ROOT, normalize(rel).replace(/^([/\\])+/, ''));
      if (!f.startsWith(ROOT)) { res.writeHead(403).end(); return; }
      let b = await readFile(f);
      if (rel === '/js/game.js') {
        const src = b.toString('utf8');
        const re = /(var\s+PLATE_INK\s*=\s*')[0-9a-fA-F#]+(')/g;
        applied = (src.match(re) || []).length;
        b = Buffer.from(src.replace(re, "$1#000000$2"), 'utf8');
      }
      res.writeHead(200, { 'content-type': TY[extname(f).toLowerCase()] || 'application/octet-stream',
                           'cache-control': 'no-store' });
      res.end(b);
    } catch { res.writeHead(404).end('no'); }
  }).listen(port);
  return { server, count: () => applied };
}

/** ONE side's four subjects, off ONE page load and — critically — ONE evaluate.
 *
 *  IT IS ONE EVALUATE ON PURPOSE, and the first version of this file was two.
 *  grabOurs leaves the page with `paused = false` and `phase = 'play'`, so the
 *  rAF loop keeps running after it returns: the avatar walks, eats dots and
 *  drags the follow-cam with it for however many milliseconds pass before the
 *  next evaluate. Measured, that made a BEFORE/AFTER pair differ in 73.955% of
 *  the canvas at maxdelta 220 — from a change that only repaints a 476x131
 *  plate. A single evaluate is synchronous, so no frame can fire inside it, and
 *  both sides start from the same idling page. This is the same reason grabOurs
 *  does all of its own work in one evaluate.
 */
async function shootSide(page, port) {
  await page.setViewport({ width: 393, height: 852, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
  await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'load' });
  await page.waitForFunction(() => {
    const g2 = window.SwoobahGame;
    return !!(g2 && g2.COIN && g2.COIN.ready() && window.SwoobahCast && g2.VIEW.CAM);
  }, { timeout: 40000 });
  const o = await page.evaluate(async (CSSW, CW) => {
    const G = window.SwoobahGame, V = G.VIEW, M = window.SwoobahMaze;
    const cv = document.querySelector('canvas');
    const S = G.state();
    const bin = (d) => { let s = ''; const CH = 32768;
      for (let i = 0; i < d.length; i += CH) s += String.fromCharCode.apply(null, d.subarray(i, i + CH));
      return btoa(s); };
    const raw = () => {
      const x = cv.getContext('2d', { willReadFrequently: true });
      return bin(x.getImageData(0, 0, cv.width, cv.height).data);
    };
    const at377 = () => {
      const sm = document.createElement('canvas');
      sm.width = CSSW; sm.height = Math.round(CSSW * cv.height / cv.width);
      const sx = sm.getContext('2d');
      sx.imageSmoothingEnabled = true; sx.imageSmoothingQuality = 'high';
      sx.drawImage(cv, 0, 0, sm.width, sm.height);
      return sm.toDataURL('image/png');
    };

    /* ── THE BET SCREEN — the frame the plate is actually on ─────────────── */
    S.paused = true;                       // the loop cannot run inside this evaluate anyway
    S.round.outcome = null; S.warden = null; S.idleFrames = 0;
    S.phase = 'idle';
    /* the player is put at the spawn EXPLICITLY rather than left wherever the
     * page had it: the page has been in phase 'idle' since load, so it is there
     * already, but "it is already there" is an assumption and this is one line */
    S.player.x = M.PLAYER_SPAWN.col * V.TILE + V.TILE / 2;
    S.player.y = M.PLAYER_SPAWN.row * V.TILE + V.TILE / 2;
    S.player.col = M.PLAYER_SPAWN.col; S.player.row = M.PLAYER_SPAWN.row;
    S.player.dir = 'up'; S.player.wantDir = null; S.player.acc = 0; S.player.cornerPx = 0;
    S.hunters.forEach((h) => { h.x = -999; h.y = -999; h.col = -9; h.row = -9; h.eaten = true; });
    V.CAM.zoom(1.62);
    S.frame = 0; G.render(S);       // cold bake
    S.frame = 0; G.render(S);       // the frame that is kept
    const idle = { raw: raw(), at: at377(), w: cv.width, h: cv.height };

    /* ── THE THREE POSITIONS — boardshots.mjs's own glue, restated ───────── */
    const D4 = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
    const key = (c, r) => r * V.COLS + c;
    const prev = new Map([[key(M.PLAYER_SPAWN.col, M.PLAYER_SPAWN.row), null]]);
    const q = [[M.PLAYER_SPAWN.col, M.PLAYER_SPAWN.row]];
    while (q.length) {
      const [c, r] = q.shift();
      if (c === M.GATE.col && r === M.GATE.row) break;
      for (const k of Object.keys(D4)) {
        const nc = M.wrapCol(c + D4[k][0], r), nr = r + D4[k][1];
        if (nr < 0 || nr >= V.ROWS || M.isWall(S.grid, nc, nr) || prev.has(key(nc, nr))) continue;
        prev.set(key(nc, nr), [c, r]); q.push([nc, nr]);
      }
    }
    const path = []; let cur = [M.GATE.col, M.GATE.row];
    while (cur) { path.push(cur); cur = prev.get(key(cur[0], cur[1])) || null; }
    path.reverse();
    const castNear = (c, r) => {
      const spots = [];
      for (let rad = 2; rad <= 9 && spots.length < S.hunters.length; rad++)
        for (let dr = -rad; dr <= rad && spots.length < S.hunters.length; dr++)
          for (const dc of [-rad, rad, 0]) {
            const cc = M.wrapCol(c + dc, r + dr), rr = r + dr;
            if (rr < 1 || rr >= V.ROWS - 1 || cc < 0 || cc >= V.COLS) continue;
            if (M.isWall(S.grid, cc, rr) || (cc === c && rr === r)) continue;
            if (spots.some((s2) => s2[0] === cc && s2[1] === rr)) continue;
            spots.push([cc, rr]);
          }
      S.hunters.forEach((h, i) => {
        const s2 = spots[i % spots.length];
        if (!s2) return;
        h.x = s2[0] * V.TILE + V.TILE / 2; h.y = s2[1] * V.TILE + V.TILE / 2;
        h.col = s2[0]; h.row = s2[1]; h.dir = 'up'; h.mode = 'stalk'; h.eaten = false;
      });
    };
    const put = (c, r) => {
      if (M.isWall(S.grid, c, r)) throw new Error('shot tile is a WALL: ' + c + ',' + r);
      S.round.phase = { kind: 'active' };
      S.round.survived = 1e9; S.round.rung = 0; S.round.outcome = null;
      S.warden = null; S.idleFrames = 0; S.phase = 'play'; S.paused = false;
      S.player.x = c * V.TILE + V.TILE / 2; S.player.y = r * V.TILE + V.TILE / 2;
      S.player.col = c; S.player.row = r; S.player.dir = 'up'; S.player.wantDir = null;
      S.player.acc = 0; S.player.cornerPx = 0;
      S.stunFrames = 0; S.freezeFrames = 0; S.justAte = 0;
      castNear(c, r);
      G.tick(S);
    };
    const SPOTS = [['1-SPAWN', path[0]], ['2-MID', path[Math.floor(path.length * 0.55)]],
                   ['3-GATE', path[path.length - 2]]];
    const pos = [];
    for (const [name, [c, r]] of SPOTS) {
      put(c, r);
      V.CAM.zoom(1.62);
      S.frame = 0; G.render(S);
      S.frame = 0; G.render(S);
      pos.push({ name, col: c, row: r, raw: raw(), at: at377() });
    }

    /* ── THE CAUSEWAY CLOSE-UP — off the MID frame, the recorded crop ────── */
    put(SPOTS[1][1][0], SPOTS[1][1][1]);
    V.CAM.zoom(1.62);
    S.frame = 0; G.render(S);
    S.frame = 0; G.render(S);
    const xc = cv.getContext('2d', { willReadFrequently: true });
    const cwd = xc.getImageData(CW.x, CW.y, CW.w, CW.h);
    return { idle, pos, causeway: bin(cwd.data), devW: cv.width, devH: cv.height };
  }, CSS_W, CAUSEWAY);
  const un = (b64, w, h) => ({ w, h, d: new Uint8ClampedArray(Buffer.from(b64, 'base64')) });
  return {
    idle: { ...un(o.idle.raw, o.idle.w, o.idle.h), at: o.idle.at },
    pos: o.pos.map((p) => ({ ...p, img: un(p.raw, o.devW, o.devH) })),
    causeway: un(o.causeway, CAUSEWAY.w, CAUSEWAY.h),
    devW: o.devW, devH: o.devH,
  };
}

function diff(a, b) {
  let n = 0, x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
  const maxd = [0, 0, 0, 0];
  for (let i = 0, p = 0; i < a.d.length; i += 4, p++) {
    let any = 0;
    for (let c = 0; c < 4; c++) {
      const d = Math.abs(a.d[i + c] - b.d[i + c]);
      if (d) { any = 1; if (d > maxd[c]) maxd[c] = d; }
    }
    if (!any) continue;
    n++;
    const x = p % a.w, y = (p / a.w) | 0;
    if (x < x0) x0 = x; if (x > x1) x1 = x;
    if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  return { n, maxd, box: n ? [x0, y0, x1, y1] : null };
}

const { server: srvA } = serveRepo(PORT);
const { server: srvB, count } = serveBefore(PORT + 1);
let browser = null;
const RESULT = {};
try {
  browser = await launch();
  say('THE PLATE REPAINT — one variable, one pinned browser');
  say('='.repeat(88));
  const disk = readFileSync(join(ROOT, 'js', 'game.js'), 'utf8');
  say(`AFTER  = js/game.js on disk, ${Buffer.byteLength(disk)} bytes, PLATE_INK ${(disk.match(/var\s+PLATE_INK\s*=\s*'([^']+)'/) || [])[1]}`);
  say(`BEFORE = the same bytes with PLATE_INK substituted to '#000000' on port ${PORT + 1}`);
  say('');

  await warmup(browser, PORT + 1);
  const pB = await browser.newPage();
  pB.on('pageerror', (e) => console.log('PAGEERROR(before):', e.message));
  const B = await shootSide(pB, PORT + 1);
  await pB.close();
  if (count() !== 1) throw new Error(`the BEFORE substitution applied ${count()} times, must be exactly 1`);

  await warmup(browser, PORT);
  const pA = await browser.newPage();
  pA.on('pageerror', (e) => console.log('PAGEERROR(after):', e.message));
  const A = await shootSide(pA, PORT);

  /* the tiles, checked against boardshots.mjs's own record rather than assumed */
  let BS = null;
  try { BS = JSON.parse(readFileSync(join(ROOT, 'output', 'pitch', 'BOARDSHOTS.json'), 'utf8')); } catch { /* absent */ }
  say('THE THREE POSITIONS — this file restates boardshots.mjs\'s tile glue, so the tiles are checked');
  for (const p of A.pos) {
    const rec = BS && BS[p.name];
    say(`  ${p.name.padEnd(9)} tile (${p.col},${p.row})` +
        (rec ? `   BOARDSHOTS.json says (${rec.col},${rec.row})  ->  ${rec.col === p.col && rec.row === p.row ? 'MATCH' : '*** DIFFERENT TILE — the restatement has drifted ***'}`
             : '   [BOARDSHOTS.json absent — unchecked]'));
  }
  say('');

  /* ── 1. THE PLATE ─────────────────────────────────────────────────────── */
  const D = diff(B.idle, A.idle);
  say('1. THE BET SCREEN — where the change is');
  say(`   pixels that differ between BEFORE and AFTER: ${D.n} of ${A.idle.w * A.idle.h}` +
      ` (${(100 * D.n / (A.idle.w * A.idle.h)).toFixed(3)}%)`);
  say(`   their bounding box: x ${D.box[0]}..${D.box[2]}  y ${D.box[1]}..${D.box[3]}` +
      `   = ${D.box[2] - D.box[0] + 1} x ${D.box[3] - D.box[1] + 1} device px`);
  say(`   MAX PER-CHANNEL DELTA inside the plate, away from the text: R ${D.maxd[0]} · G ${D.maxd[1]} · B ${D.maxd[2]} · A ${D.maxd[3]}`);
  say('   (the type is drawn at alpha 1 over the plate and so is identical in both frames —');
  say('    it does not appear in this diff at all, which is why no separate text rule is needed)');
  const pad = 10;
  const cx0 = Math.max(0, D.box[0] - pad), cy0 = Math.max(0, D.box[1] - pad);
  const cw = Math.min(A.idle.w - cx0, D.box[2] - D.box[0] + 1 + 2 * pad);
  const ch = Math.min(A.idle.h - cy0, D.box[3] - D.box[1] + 1 + 2 * pad);
  for (const [nm, S] of [['BEFORE', B], ['AFTER', A]]) {
    const z = 4;
    const sheet = blank(cw * z, ch * z + 24, [14, 10, 14]);
    blit(sheet, nnUp(crop(S.idle, cx0, cy0, cw, ch), z), 0, 24);
    label(sheet, `PLATE ${nm}  ${cw}x${ch} DEVICE PX AT ${z}X  x${cx0} y${cy0}`, 6, 8);
    await savePng(pA, join(HERE, `PLATE-${nm}-4X.png`), sheet);
    writeFileSync(join(HERE, `PLATE-IDLE-${nm}-377.png`), Buffer.from(S.idle.at.split(',')[1], 'base64'));
    say(`   wrote PLATE-${nm}-4X.png and PLATE-IDLE-${nm}-377.png   idle frame sha256 ${fp256(S.idle)}`);
  }
  say('');

  /* ── 2. WHERE THE CHANGE IS NOT ───────────────────────────────────────── */
  say('2. THE PLAY FRAMES — where the change must NOT be, by SHA-256 over the full RGBA buffer');
  const posOk = [];
  for (let i = 0; i < A.pos.length; i++) {
    const hb = fp256(B.pos[i].img), ha = fp256(A.pos[i].img);
    const d = hb === ha ? { n: 0 } : diff(B.pos[i].img, A.pos[i].img);
    posOk.push(hb === ha);
    say(`   ${A.pos[i].name.padEnd(9)} BEFORE ${hb}`);
    say(`   ${' '.repeat(9)} AFTER  ${ha}   -> ${hb === ha ? 'BIT-IDENTICAL' : `${d.n} px DIFFER`}`);
    for (const [nm, S] of [['BEFORE', B], ['AFTER', A]])
      writeFileSync(join(HERE, `PLATE-${A.pos[i].name}-${nm}-ATSIZE377.png`),
                    Buffer.from(S.pos[i].at.split(',')[1], 'base64'));
  }
  const hcb = fp256(B.causeway), hca = fp256(A.causeway);
  say(`   CAUSEWAY  BEFORE ${hcb}`);
  say(`             AFTER  ${hca}   -> ${hcb === hca ? 'BIT-IDENTICAL' : 'DIFFERS'}`);
  for (const [nm, S] of [['BEFORE', B], ['AFTER', A]]) {
    const sheet = blank(CAUSEWAY.w * CAUSEWAY.z, CAUSEWAY.h * CAUSEWAY.z + 24, [14, 10, 14]);
    blit(sheet, nnUp(S.causeway, CAUSEWAY.z), 0, 24);
    label(sheet, `CAUSEWAY ${nm}  PLATE_INK ${nm === 'AFTER' ? '#0b0709' : '#000000'}  ` +
                 `x${CAUSEWAY.x} y${CAUSEWAY.y} ${CAUSEWAY.w}x${CAUSEWAY.h} AT ${CAUSEWAY.z}X`, 6, 8);
    await savePng(pA, join(HERE, `PLATE-CAUSEWAY-${nm}.png`), sheet);
  }
  say('');
  say(`   VERDICT: the repaint is ${posOk.every(Boolean) && hcb === hca ? 'CONFINED TO THE PLATE' : 'NOT confined to the plate'}` +
      ` — three play positions and the causeway crop all bit-identical: ${posOk.every(Boolean) && hcb === hca ? 'YES' : 'NO'}`);
  await pA.close();

  RESULT.plate = { n: D.n, box: D.box, maxd: D.maxd, idleBefore: fp256(B.idle), idleAfter: fp256(A.idle) };
  RESULT.positions = A.pos.map((p, i) => ({ name: p.name, col: p.col, row: p.row,
                                            before: fp256(B.pos[i].img), after: fp256(A.pos[i].img) }));
  RESULT.causeway = { crop: CAUSEWAY, before: hcb, after: hca };
  writeFileSync(join(HERE, 'PLATEPICS.txt'), out.join('\n') + '\n');
  writeFileSync(join(HERE, 'PLATEPICS.json'), JSON.stringify(RESULT, null, 1));
} finally {
  if (browser) await browser.close();
  srvA.close(); srvB.close();
}
