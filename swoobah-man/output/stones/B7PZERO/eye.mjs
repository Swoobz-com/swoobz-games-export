/* eye.mjs — THE EYE GATE (AMENDMENT 6, A6-2). The term entered on an eye
 * verdict, so it exits past one.
 *
 *   node --max-old-space-size=8192 output/stones/B7PZERO/eye.mjs
 *
 * IT RENDERS TWO THINGS AND NOTHING ELSE:
 *
 *   1. THE CAUSEWAY CLOSE-UP PAIR, COB_AO_A current vs 0, AT THE SAME CROP AS
 *      THE ORIGINAL JOB-1 JUDGEMENT. That crop is not re-chosen here: it is
 *      READ OUT OF THE RECORD — output/stones/BASEGRAD-PICS.txt line 11,
 *      "causeway crop x 688 y 641 260x180 at 3x, chosen on the BEFORE frame and
 *      reused" — and applied unchanged, at the same 3x nearest-neighbour, on
 *      the same pose, through the same shot function. A crop re-chosen on
 *      today's frame would be a different test, and A6-2 says the test is the
 *      same crop.
 *      The frames themselves are NOT the record's: those were rendered 18 Aug
 *      on an UNPINNED instrument. These are re-rendered on the pinned one. The
 *      CROP is what is held; the ruler is the current one.
 *
 *   2. THE THREE POSITIONS AT 377 CSS px, before and after — because removing
 *      four rounds of work is a visible change and the player's size is where
 *      it has to still hold.
 *
 * THE POSE STRING FOR THE THREE POSITIONS IS VERBATIM FROM output/stones/
 * cobpics.mjs, which is a SCRIPT and therefore cannot be imported. It is copied
 * rather than re-written for the same reason shot.mjs was moved rather than
 * re-derived: a second, differently-written pose would make the three positions
 * a different three positions.
 *
 * NOTHING HERE MEASURES ANYTHING THAT DECIDES ANYTHING. The two descriptive
 * numbers printed per crop exist so the picture and the arithmetic sit on the
 * same page; A6-2's verdict is the EYE's and it is written in the report, not
 * computed here.
 */
import { serveRepo, launch, warmup, grabOurs, savePng, fp256 } from '../../pitch/grab.mjs';
import { crop, nnUp, blank, blit, label, lumB } from '../../tilemock2/lib2.mjs';
import { shoot } from '../shot.mjs';
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const PORT = 5973;
/* READ OUT OF THE RECORD — BASEGRAD-PICS.txt, not re-derived */
const ZX = 688, ZY = 641, ZW = 260, ZH = 180, ZK = 3;
const CANON_SHIP = 'df8ec8baf94ea2c3', CANON_A0 = '2db84fc7ca40940e';

const out = [];
const say = (s = '') => { out.push(s); console.log(s); };
const f = (v, n = 4) => (Number.isFinite(v) ? v.toFixed(n) : '  -  ');

/* picture helpers, verbatim from output/stones/cobpics.mjs — picture code, it
 * never feeds a number */
function fit(img, W, H) {
  const o = { w: W, h: H, d: new Uint8ClampedArray(W * H * 4) };
  const sx = img.w / W, sy = img.h / H;
  for (let y = 0; y < H; y++) {
    const y0 = Math.floor(y * sy), y1 = Math.max(y0 + 1, Math.floor((y + 1) * sy));
    for (let x = 0; x < W; x++) {
      const x0 = Math.floor(x * sx), x1 = Math.max(x0 + 1, Math.floor((x + 1) * sx));
      let r = 0, g = 0, b = 0, n = 0;
      for (let yy = y0; yy < y1; yy++) for (let xx = x0; xx < x1; xx++) {
        const i = (yy * img.w + xx) * 4;
        r += img.d[i]; g += img.d[i + 1]; b += img.d[i + 2]; n++;
      }
      const o2 = (y * W + x) * 4;
      o.d[o2] = r / n; o.d[o2 + 1] = g / n; o.d[o2 + 2] = b / n; o.d[o2 + 3] = 255;
    }
  }
  return o;
}
function rowOf(imgs, gap = 12, bg = [45, 28, 40]) {
  const H = Math.max(...imgs.map((i) => i.h));
  const W = imgs.reduce((s, i) => s + i.w, 0) + gap * (imgs.length - 1);
  const o = { w: W, h: H, d: new Uint8ClampedArray(W * H * 4) };
  for (let i = 0; i < W * H; i++) { o.d[i * 4] = bg[0]; o.d[i * 4 + 1] = bg[1]; o.d[i * 4 + 2] = bg[2]; o.d[i * 4 + 3] = 255; }
  let x0 = 0;
  for (const im of imgs) {
    for (let y = 0; y < im.h; y++) for (let x = 0; x < im.w; x++) {
      const s = (y * im.w + x) * 4, d = (y * W + x0 + x) * 4;
      o.d[d] = im.d[s]; o.d[d + 1] = im.d[s + 1]; o.d[d + 2] = im.d[s + 2]; o.d[d + 3] = 255;
    }
    x0 += im.w + gap;
  }
  return o;
}
/* VERBATIM from output/stones/cobpics.mjs — see the header */
const poseJS = (which, extra) => `
  var M = window.SwoobahMaze, D4 = { up: [0,-1], down: [0,1], left: [-1,0], right: [1,0] };
  var key = function (c, r) { return r * V.COLS + c; };
  var prev = new Map([[key(M.PLAYER_SPAWN.col, M.PLAYER_SPAWN.row), null]]);
  var q = [[M.PLAYER_SPAWN.col, M.PLAYER_SPAWN.row]];
  while (q.length) {
    var cr = q.shift(), c = cr[0], r = cr[1];
    if (c === M.GATE.col && r === M.GATE.row) break;
    for (var k in D4) {
      var nc = M.wrapCol(c + D4[k][0], r), nr = r + D4[k][1];
      if (nr < 0 || nr >= V.ROWS || M.isWall(S.grid, nc, nr) || prev.has(key(nc, nr))) continue;
      prev.set(key(nc, nr), [c, r]); q.push([nc, nr]);
    }
  }
  var path = [], cur = [M.GATE.col, M.GATE.row];
  while (cur) { path.push(cur); cur = prev.get(key(cur[0], cur[1])) || null; }
  path.reverse();
  var SPOT = [path[0], path[Math.floor(path.length * 0.55)], path[path.length - 2]][${which}];
  var pc = SPOT[0], pr = SPOT[1];
  if (M.isWall(S.grid, pc, pr)) throw new Error('posed on a WALL');
  var lastX = -1, lastY = -1, still = 0;
  for (var t = 0; t < 600; t++) {
    S.player.x = pc * V.TILE + V.TILE / 2; S.player.y = pr * V.TILE + V.TILE / 2;
    S.player.col = pc; S.player.row = pr; S.player.dir = 'up'; S.player.wantDir = null;
    S.player.acc = 0; S.player.cornerPx = 0;
    S.hunters.forEach(function (h) { h.x = -999; h.y = -999; h.col = -9; h.row = -9; h.eaten = true; });
    G.tick(S);
    var a = V.CAM.at();
    if (a.x === lastX && a.y === lastY) { if (++still >= 3) break; } else still = 0;
    lastX = a.x; lastY = a.y;
  }
  V.CAM.zoom(1.62);
  ${extra || ''}
`;

/** two descriptive numbers per crop, so the picture and the arithmetic sit on
 *  one page. NOT a verdict and not a gate. */
function describe(img) {
  let sum = 0, dark = 0, lo = 1, hi = 0;
  const n = img.w * img.h;
  for (let i = 0; i < n; i++) {
    const o = i * 4, Y = lumB(img.d[o], img.d[o + 1], img.d[o + 2]);
    sum += Y; if (Y < 0.02) dark++;
    if (Y < lo) lo = Y; if (Y > hi) hi = Y;
  }
  return { mean: sum / n, darkPct: 100 * dark / n, lo, hi };
}

const { server } = serveRepo(PORT);
let browser = null;
try {
  browser = await launch();
  await warmup(browser, PORT);
  say('THE EYE GATE — A6-2. output/stones/B7PZERO/eye.mjs');
  say('='.repeat(80));
  say(`the causeway crop is READ OUT OF THE RECORD: x ${ZX} y ${ZY} ${ZW}x${ZH} at ${ZK}x`);
  say('   (output/stones/BASEGRAD-PICS.txt line 11 — chosen on the Job-1 BEFORE frame and reused)');
  say('');

  const pen = await browser.newPage();
  let drawn = 0, rejected = 0;

  /* ── 1. THE CAUSEWAY PAIR ─────────────────────────────────────────────── */
  const p1 = await browser.newPage();
  const g1 = await grabOurs(p1, PORT);
  const sCur = await shoot(p1, g1.P, {});            // nothing touched: the SOURCE's own board
  drawn++; if (!sCur.sha.startsWith(CANON_SHIP)) rejected++;
  const sZero = await shoot(p1, g1.P, { ao: 0 });
  drawn++; if (!sZero.sha.startsWith(CANON_A0)) rejected++;
  say(`  CURRENT  COB_AO_A ${f(sCur.ao)}  CRACK_A ${f(sCur.crack)}  sha ${sCur.sha.slice(0, 16)}...  ` +
      `${sCur.sha.startsWith(CANON_SHIP) ? '== the canonical SHIP frame' : 'OFF-SUBJECT'}   cam ${sCur.cam}`);
  say(`  ZERO     COB_AO_A ${f(sZero.ao)}  CRACK_A ${f(sZero.crack)}  sha ${sZero.sha.slice(0, 16)}...  ` +
      `${sZero.sha.startsWith(CANON_A0) ? '== the canonical A0 frame' : 'OFF-SUBJECT'}   cam ${sZero.cam}`);
  say(`  the two frames share a camera: ${sCur.cam === sZero.cam ? 'YES — the only difference is the shader' : 'NO — NOT COMPARABLE'}`);
  say('');

  const panels = [];
  for (const [nm, shot] of [['CURRENT', sCur], ['ZERO', sZero]]) {
    const c = crop(shot, ZX, ZY, ZW, ZH);
    const d = describe(c);
    const sheet = blank(ZW * ZK, ZH * ZK + 24, [14, 10, 14]);
    blit(sheet, nnUp(c, ZK), 0, 24);
    label(sheet, `${nm}  COB_AO_A ${f(shot.ao)}  ${ZK}X  CROP ${ZX},${ZY} ${ZW}X${ZH}`, 6, 8);
    await savePng(pen, join(HERE, `EYE-CAUSEWAY-${nm}.png`), sheet);
    panels.push({ nm, panel: nnUp(c, ZK), d });
    say(`  wrote EYE-CAUSEWAY-${nm}.png   mean Y ${f(d.mean, 5)}   Y range ${f(d.lo, 5)}..${f(d.hi, 5)}   px under Y 0.02 ${f(d.darkPct, 2)}%`);
  }
  const pair = blank(panels[0].panel.w * 2 + 16, panels[0].panel.h + 26, [14, 10, 14]);
  blit(pair, panels[0].panel, 0, 26);
  blit(pair, panels[1].panel, panels[0].panel.w + 16, 26);
  label(pair, `CURRENT COB_AO_A 1.4994          |          PROPOSED COB_AO_A 0        SAME CROP ${ZX},${ZY} ${ZW}x${ZH} AT ${ZK}X`, 6, 8);
  await savePng(pen, join(HERE, 'EYE-CAUSEWAY-PAIR.png'), pair);
  say('  wrote EYE-CAUSEWAY-PAIR.png');
  await p1.close();
  say('');

  /* ── 2. THE THREE POSITIONS AT 377 ────────────────────────────────────── */
  const POSN = ['1-SPAWN', '2-MID', '3-GATE'];
  const at377 = (g) => fit(g, Math.round(g.w / 3), Math.round(g.h / 3));
  const fresh = async (js) => {
    const p = await browser.newPage();
    try { return await grabOurs(p, PORT, js); } finally { await p.close(); }
  };
  for (let p = 0; p < 3; p++) {
    /* CURRENT calls NO hook at all — §4.0a carry-item 1: baseAO invalidates
     * only when the value DIFFERS, so probing the shipped value races the
     * page's own bake. Not probing it cannot race. */
    const gCur = await fresh(poseJS(p, ''));
    const gZero = await fresh(poseJS(p, 'V.RECESS.baseAO(0);'));
    drawn += 2;
    const sheet = rowOf([at377(gCur), at377(gZero)], 12);
    const cap = blank(sheet.w, sheet.h + 30, [45, 28, 40]);
    blit(cap, sheet, 0, 30);
    label(cap, `${POSN[p]} AT 377 CSS PX — LEFT COB_AO_A 1.4994 (CURRENT)   RIGHT COB_AO_A 0 (PROPOSED)`, 6, 8);
    await savePng(pen, join(HERE, `EYE-377-${POSN[p]}.png`), cap);
    say(`  wrote EYE-377-${POSN[p]}.png   raw-RGBA sha256  current ${fp256(gCur).slice(0, 12)}  zero ${fp256(gZero).slice(0, 12)}`);
  }
  say('');
  say(`  fingerprint gate: frames drawn ${drawn}   off-subject ${rejected}   rate ${f(rejected / drawn, 4)}`);
  await pen.close();
  writeFileSync(join(HERE, 'EYE.txt'), out.join('\n') + '\n');
  console.log('\nwrote EYE.txt');
} catch (e) {
  console.error('FAILED:', (e && e.stack) || e);
  writeFileSync(join(HERE, 'EYE.txt'), out.join('\n') + '\n\nFAILED: ' + ((e && e.stack) || e) + '\n');
  process.exitCode = 1;
} finally {
  if (browser) await browser.close().catch(() => {});
  server.close();
}
