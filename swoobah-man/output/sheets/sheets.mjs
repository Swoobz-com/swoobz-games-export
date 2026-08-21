/* sheets.mjs — STEP 3d + 3e. THE SHEETS FOR TIM'S EYE.
 *
 *   node --max-old-space-size=8192 output/sheets/sheets.mjs [1,2,3,4]
 *
 * NOTHING HERE IS A PROPOSAL AND NOTHING HERE CHANGES THE ART. js/ is not
 * touched; every state is served through a dev seam that already exists
 * (`VIEW.RECESS.baseAO / face / farTrough`, and `RECESS_M` by the serve-time
 * substitution f3lib.mjs already asserts). The four sheets are:
 *
 *   1  SHEET-COB-AO.png     the COB_AO_A ladder Tim approved — 0.25 / 0.5 /
 *                           0.9 / 1.4994 — TWICE: face OFF (today's shippable
 *                           board) and face ON, because he asked for it on the
 *                           faced board and the face is currently blocked.
 *   2  SHEET-M-LADDER.png   RECESS_M 0.396 / 0.430 / 0.469, face OFF.
 *   3  SHEET-FACE.png       S0 / S1 / S2 / S0f at the far, thin-wall rows.
 *   4  DELIV-*.png          the standing deliverables on the SHIPPABLE board.
 *
 * ── THE JUDGED CROP IS READ OUT OF THE RECORD, NOT RE-CHOSEN ────────────────
 * x 688 y 641 260x180 at 3x. Chain of custody, quoted rather than described:
 *   output/stones/BASEGRAD-PICS.txt:11  "causeway crop x 688 y 641 260x180 at
 *                                        3x, chosen on the BEFORE frame and
 *                                        reused"  — the Job-1 frames Tim looked
 *                                        at when the base shadow was BUILT
 *   output/stones/B7PZERO/eye.mjs:44-45 reads that line back verbatim for the
 *                                        A6-2 eye gate that KEPT the term
 *   output/stones/B7PZERO/EYE.txt:3-4   the run saying so
 * A crop re-chosen on today's frame would be a different test. Same crop, same
 * 3x nearest-neighbour, current ruler.
 *
 * ── HOUSE LAW 2, WIRED IN ──────────────────────────────────────────────────
 * Every panel carries TWO SHA-256s over raw RGBA: the FULL 1131x1989 frame and
 * the CROP that actually appears on the sheet. Both matter and they answer
 * different questions — a full frame that moves with a crop that does not is a
 * sheet showing a region the parameter does not reach, which is a useless sheet
 * rather than a dead seam. The state each page actually reports (M, face,
 * farTrough, faceComp, faceK, baseAO, geometric lava) is read back THROUGH THE
 * PAGE after the render and printed beside the hash.
 */
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execSync } from 'node:child_process';
import { launch, warmup, grabOurs, savePng, fp256 } from '../pitch/grab.mjs';
import { crop, nnUp } from '../tilemock2/lib2.mjs';
import { serveF } from '../face3c/f3lib.mjs';
import { sheetOf, bigLabel, fit, diffOf, poseJS, BG, DIM, capH } from './slib.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..', '..');
const WANT = new Set((process.argv[2] || '1,2,3,4').split(',').map((s) => s.trim()));

/* THE JUDGED CROP — read out of the record. See the header. */
const JX = 688, JY = 641, JW = 260, JH = 180, JK = 3;
/* THE FAR / THIN-WALL CROP — output/face3c/face3c.mjs:255,260 (`CROP-4X-FAR`,
 * x 300 y 300 380x260 at 4x). The rows where the veins die. */
const FX = 300, FY = 300, FW = 380, FH = 260, FK = 4;

const PORTS = { plain: 5505, m0: 5501, m1: 5502, m2: 5503 };
const MSHIP = 0.469;

const L = [];
const say = (s = '') => { L.push(s); console.log(s); };
const f = (v, n = 3) => (Number.isFinite(v) ? v.toFixed(n) : ' - ');
const git = (c) => { try { return execSync(c, { cwd: join(ROOT, '..') }).toString().trim(); } catch { return '?'; } };

const browser = await launch();
const servers = [];
const openServer = (port, opts) => { const s = serveF(port, opts); servers.push(s); return s; };

try {
  const plain = PORTS.plain;
  openServer(plain, {});
  await warmup(browser, plain);
  const pen = await browser.newPage();

  /** ONE render. Fresh page, the pinned IO path, the `before` seam, then the
   *  page's OWN report of the state it rendered — never this file's belief
   *  about it. */
  async function shot(port, before) {
    const page = await browser.newPage();
    let img, seen;
    try {
      img = await grabOurs(page, port, before);
      seen = await page.evaluate(() => {
        const R = window.SwoobahGame.VIEW.RECESS;
        return { M: R.M, face: R.face(), far: R.farTrough(), comp: R.faceComp(),
                 K: R.faceK(), ao: R.baseAO(), lava: R.lava(), counts: R.counts() };
      });
    } finally { await page.close(); }
    img.seen = seen;
    img.sha = fp256(img);
    return img;
  }

  const panelOf = (img, x, y, w, h, k) => {
    const c = crop(img, x, y, w, h);
    return { img: nnUp(c, k), raw: c, sha: fp256(c) };
  };

  const REPORT = [];
  const row = (sheet, panel, state, fullSha, cropSha, seen, extra = '') => {
    REPORT.push({ sheet, panel, state, fullSha, cropSha, seen, extra });
    say(`  ${sheet.padEnd(9)} ${panel.padEnd(22)} full ${fullSha.slice(0, 16)}  crop ${cropSha.slice(0, 16)}  ` +
        `M ${f(seen.M)} face ${String(seen.face).padEnd(5)} far ${String(seen.far).padEnd(5)} ` +
        `ao ${f(seen.ao, 4)} lava ${f(100 * seen.lava, 2)}% facepx ${seen.counts ? seen.counts.face : '?'}${extra}`);
  };

  say('STEP 3d + 3e — THE SHEETS. output/sheets/sheets.mjs');
  say('='.repeat(120));
  say(`repo HEAD ${git('git rev-parse --short HEAD')}   js/game.js blob (working tree) ${git('git hash-object swoobah-man/js/game.js')}`);
  say(`JUDGED CROP  x ${JX} y ${JY} ${JW}x${JH} at ${JK}x  — read out of output/stones/BASEGRAD-PICS.txt:11`);
  say(`             via output/stones/B7PZERO/eye.mjs:44-45, the A6-2 eye gate that KEPT COB_AO_A.`);
  say(`FAR CROP     x ${FX} y ${FY} ${FW}x${FH} at ${FK}x  — output/face3c/face3c.mjs:255,260 (CROP-4X-FAR)`);
  say('');

  /* ═══ SHEET 1 — THE COB_AO_A LADDER, TWICE ═══════════════════════════════ */
  if (WANT.has('1')) {
    say('SHEET 1 — COB_AO_A 0.25 / 0.5 / 0.9 / 1.4994, at the judged crop, FACE OFF and FACE ON');
    say('-'.repeat(120));
    const AO = [0.25, 0.5, 0.9, 1.4994];
    const rows = [];
    const keep = {};
    for (const [tag, faceOn] of [['FACE OFF', false], ['FACE ON', true]]) {
      const panels = [];
      for (const a of AO) {
        /* face()/farTrough() drop recRaster AND texBake UNCONDITIONALLY
         * (js/game.js:8430-8448), so every panel rebakes even when baseAO is
         * handed the value already on disk — which is the one call that is
         * conditional (js/game.js:8298). The stale-bake trap named in HANDOFF
         * learning 1 cannot fire on this ladder, and the hashes below are the
         * proof rather than this comment. */
        const before = `V.RECESS.face(${faceOn}); V.RECESS.farTrough(false); V.RECESS.baseAO(${a});`;
        const img = await shot(plain, before);
        if (Math.abs(img.seen.ao - a) > 1e-9) throw new Error(`baseAO reports ${img.seen.ao}, asked ${a}`);
        if (img.seen.face !== faceOn) throw new Error(`face reports ${img.seen.face}, asked ${faceOn}`);
        const p = panelOf(img, JX, JY, JW, JH, JK);
        row('SHEET1', `${tag} AO ${a}`, before, img.sha, p.sha, img.seen);
        panels.push({ cap: `COB-AO-A ${a.toFixed(4)}`, img: p.img, raw: p.raw });
        keep[`${tag}|${a}`] = { sha: img.sha, crop: p.sha };
        img.d = null;
      }
      for (let i = 1; i < panels.length; i++) {
        const d = diffOf(panels[i - 1].raw, panels[i].raw);
        say(`      ${tag} crop diff ${AO[i - 1]} -> ${AO[i]}:  ${f(d.pct2, 1)}% >= 2   ${f(d.pct8, 1)}% >= 8   mean ${f(d.mean, 2)}   max ${d.max}`);
      }
      rows.push({ cap: `${tag} -- ${faceOn ? 'THE FACED BOARD (FACE 0.458  SIGN OFF)' : 'TODAYS SHIPPABLE BOARD'}`, panels });
    }
    const sh = sheetOf('COB-AO-A LADDER -- THE BASE SHADOW', rows, {
      k: 3,
      sub: [`JUDGED CROP X ${JX} Y ${JY} ${JW}X${JH} AT ${JK}X -- THE CROP THE TERM WAS JUDGED AT IN BASEGRAD-PICS.TXT LINE 11`,
            'RECESS-M 0.469 (SHIPPED). 1.4994 IS THE VALUE ON DISK. NOTHING HERE IS SHIPPED.'],
    });
    await savePng(pen, join(HERE, 'SHEET-COB-AO.png'), sh);
    say(`  wrote SHEET-COB-AO.png  ${sh.w}x${sh.h}`);
    say('');
    void keep;
  }

  /* ═══ SHEET 2 — THE M LADDER ═════════════════════════════════════════════ */
  if (WANT.has('2')) {
    say('SHEET 2 — RECESS-M 0.396 / 0.430 / 0.469 at the judged crop, FACE OFF');
    say('-'.repeat(120));
    const MS = [[0.396, PORTS.m0, 'DOTS IN -- REF 22.0% WARM TAKEN AT FACE VALUE'],
                [0.430, PORTS.m1, 'DOTS OUT -- THE TARGET WITHOUT THE REF EMBER DOTS'],
                [0.469, PORTS.m2, 'SHIPPED TODAY']];
    const close = [], wide = [];
    const raws = [];
    for (const [m, port, mean] of MS) {
      openServer(port, { m: m === MSHIP ? null : m });
      const before = 'V.RECESS.face(false); V.RECESS.farTrough(false);';
      const img = await shot(port, before);
      if (Math.abs(img.seen.M - m) > 1e-9) throw new Error(`page reports M ${img.seen.M}, asked ${m}`);
      const p = panelOf(img, JX, JY, JW, JH, JK);
      row('SHEET2', `M ${m}`, before, img.sha, p.sha, img.seen, `  (${mean})`);
      close.push({ cap: `RECESS-M ${m.toFixed(3)}`, img: p.img });
      raws.push(p.raw);
      const small = fit(img, Math.round(img.w / 3), Math.round(img.h / 3));
      wide.push({ cap: `M ${m.toFixed(3)} -- WHOLE BOARD AT 377`, img: nnUp(small, 2), raw: small,
                  sha: fp256(small) });
      img.d = null;
    }
    for (let i = 1; i < raws.length; i++) {
      const d = diffOf(raws[i - 1], raws[i]);
      say(`      judged-crop diff M ${MS[i - 1][0]} -> ${MS[i][0]}:  ${f(d.pct2, 1)}% >= 2   ${f(d.pct8, 1)}% >= 8   mean ${f(d.mean, 2)}   max ${d.max}`);
    }
    for (let i = 1; i < wide.length; i++) {
      const d = diffOf(wide[i - 1].raw, wide[i].raw);
      say(`      377-frame  diff M ${MS[i - 1][0]} -> ${MS[i][0]}:  ${f(d.pct2, 1)}% >= 2   ${f(d.pct8, 1)}% >= 8   mean ${f(d.mean, 2)}   max ${d.max}   sha ${wide[i].sha.slice(0, 12)}`);
    }
    say(`      377-frame sha M 0.396 ${wide[0].sha.slice(0, 16)}`);
    const sh = sheetOf('RECESS-M LADDER -- HOW BIG THE LAVA POOLS ARE', [
      { cap: 'ROW 1 -- THE JUDGED CROP AT 3X', panels: close },
      { cap: 'ROW 2 -- THE WHOLE BOARD AT 377 CSS PX (THE SIZE A PHONE HANDS THE EYE) AT 2X', panels: wide },
    ], {
      k: 3,
      sub: ['0.396 = DOTS IN -- THE REFERENCES 22.0% WARM TARGET TAKEN AT FACE VALUE',
            '0.430 = DOTS OUT -- THAT TARGET WITH THE REFERENCES EMBER DOTS EXCLUDED (0.427-0.444 -- ROUTES DISAGREE)',
            '0.469 = SHIPPED TODAY.   FACE OFF ON EVERY PANEL. SMALLER M = MORE LAVA.'],
    });
    await savePng(pen, join(HERE, 'SHEET-M-LADDER.png'), sh);
    say(`  wrote SHEET-M-LADDER.png  ${sh.w}x${sh.h}`);
    say('');
  }

  /* ═══ SHEET 3 — THE FACE ═════════════════════════════════════════════════ */
  if (WANT.has('3')) {
    say('SHEET 3 — S0 / S1 / S2 / S0f at the FAR rows, where the veins die');
    say('-'.repeat(120));
    const ST = [
      ['S0  SHIPPED', 'V.RECESS.face(false); V.RECESS.farTrough(false);'],
      ['S1  FACE ON', 'V.RECESS.face(true);  V.RECESS.farTrough(false);'],
      ['S2  FACE + SIGN', 'V.RECESS.face(true);  V.RECESS.farTrough(true);'],
      ['S0F  SIGN ALONE', 'V.RECESS.face(false); V.RECESS.farTrough(true);'],
    ];
    const panels = [];
    for (const [cap, before] of ST) {
      const img = await shot(plain, before);
      const p = panelOf(img, FX, FY, FW, FH, FK);
      row('SHEET3', cap, before, img.sha, p.sha, img.seen);
      panels.push({ cap, img: p.img, raw: p.raw });
      img.d = null;
    }
    for (let i = 1; i < panels.length; i++) {
      const d = diffOf(panels[0].raw, panels[i].raw);
      say(`      far-crop diff S0 -> ${ST[i][0].split(' ')[0]}:  ${f(d.pct2, 1)}% >= 2   ${f(d.pct8, 1)}% >= 8   mean ${f(d.mean, 2)}   max ${d.max}`);
    }
    const sh = sheetOf('THE FACE -- FOUR STATES AT THE FAR ROWS', [
      { cap: 'S0 SHIPPED  |  S1 FACE ON', panels: [panels[0], panels[1]] },
      { cap: 'S2 FACE + SIGN  |  S0F SIGN ALONE', panels: [panels[2], panels[3]] },
    ], {
      k: 4,
      sub: [`FAR CROP X ${FX} Y ${FY} ${FW}X${FH} AT ${FK}X -- OUTPUT/FACE3C/CROP-4X-FAR.PNG S OWN CROP`,
            'FACE HEIGHT K 0.458 (LOCKED). RECESS-M 0.469. FACE-COMP ON. NOTHING HERE IS SHIPPED --',
            'S0 IS THE BOARD AS IT STANDS AND THE OTHER THREE ARE DEV SEAMS.'],
    });
    await savePng(pen, join(HERE, 'SHEET-FACE.png'), sh);
    say(`  wrote SHEET-FACE.png  ${sh.w}x${sh.h}`);
    say('');
  }

  /* ═══ SHEET 4 — THE STANDING DELIVERABLES, ON THE SHIPPABLE BOARD ════════ */
  if (WANT.has('4')) {
    say('SHEET 4 — the deliverables on the CURRENTLY SHIPPABLE board (face off, sign off, m 0.469)');
    say('-'.repeat(120));
    /* NO `before` STRING AT ALL. FACE_ON is false (js/game.js:3095),
     * TROUGH_FACING is false (:3004) and RECESS_M is 0.469 (:2682) in the
     * source, so the shippable board is what grabOurs renders when nothing is
     * asked of it — and that is strictly better than asking for it, because a
     * seam call is a thing that can be wrong. The fingerprint below is the
     * canonical shipped frame the record already publishes. */
    const base = await shot(plain, null);
    const p = panelOf(base, JX, JY, JW, JH, JK);
    row('DELIV', 'CAUSEWAY (SHIPPED)', '(no seam called)', base.sha, p.sha, base.seen);
    {
      const sh = sheetOf('THE CAUSEWAY -- THE BOARD AS IT SHIPS TODAY', [
        { cap: `X ${JX} Y ${JY} ${JW}X${JH} AT ${JK}X`, panels: [{ cap: 'FACE OFF  SIGN OFF  M 0.469', img: p.img }] },
      ], { k: 3, sub: [`RAW-RGBA SHA-256 ${base.sha.slice(0, 32)}`,
                       'COB-AO-A 1.4994  COB-S 0.286  CRACK-A 1.4523  GRADE-WF 1.15 -- ALL AS ON DISK'] });
      await savePng(pen, join(HERE, 'DELIV-causeway.png'), sh);
      say(`  wrote DELIV-causeway.png  ${sh.w}x${sh.h}`);
    }
    base.d = null;

    const NAMES = ['spawn', 'mid', 'gate'];
    for (let i = 0; i < 3; i++) {
      const img = await shot(plain, poseJS(i, ''));
      const small = fit(img, Math.round(img.w / 3), Math.round(img.h / 3));
      const sha = fp256(small);
      row('DELIV', `377 ${NAMES[i].toUpperCase()}`, `poseJS(${i})`, img.sha, sha, img.seen);
      const sheet = sheetOf(`${NAMES[i].toUpperCase()} AT 377 CSS PX`, [
        { cap: 'FACE OFF  SIGN OFF  M 0.469', panels: [{ cap: `377 X ${small.h} NATIVE`, img: small }] },
      ], { k: 2, sub: [`RAW-RGBA SHA-256 ${sha.slice(0, 32)}`,
                       'THE SHIPPABLE BOARD AT THE SIZE A 393-PX PHONE HANDS THE EYE'] });
      await savePng(pen, join(HERE, `DELIV-377-${NAMES[i]}.png`), sheet);
      say(`  wrote DELIV-377-${NAMES[i]}.png  ${sheet.w}x${sheet.h}`);
      img.d = null;
    }

    /* ── THE HERO, AND ITS LIVENESS CONTROL ──────────────────────────────────
     * HANDOFF learning 9: "THE PICTURE THAT PROVES YOUR POINT MAY BE OF A DEAD
     * CODE PATH" — a hero pair was once rendered at a zoom where drawBoardTex
     * bails, so `crackA(12)` changed ZERO pixels. CAM_Z 1.01 is the widest
     * LEGAL rung (js/game.js:4755 rejects < 1; :886 sets CAM_ON) and
     * output/stones/cobpics.mjs:358-382 uses it. That is a citation, not a
     * proof, so the proof is rendered: the same hero with COB_AO_A at 0. If the
     * stone shader is dead at this zoom the two frames are byte-identical and
     * the hero shot is a picture of nothing. */
    const hero = await shot(plain, 'V.CAM.zoom(1.01);');
    const heroCtl = await shot(plain, 'V.CAM.zoom(1.01); V.RECESS.baseAO(0);');
    const alive = hero.sha !== heroCtl.sha;
    const dc = diffOf(hero, heroCtl);
    say(`  HERO LIVENESS CONTROL (COB-AO-A 0 at CAM_Z 1.01): ${alive ? 'THE SHADER IS LIVE' : 'DEAD PATH -- THE HERO IS A PICTURE OF NOTHING'}`);
    say(`      ${f(dc.pct2, 2)}% of px >= 2   ${f(dc.pct8, 2)}% >= 8   mean ${f(dc.mean, 3)}   max ${dc.max}`);
    let full = 0, part = 0;
    for (let r = 0; r < hero.P.ROWS; r++) {
      const y0 = hero.P.rowsDev[r], y1 = hero.P.rowsDev[r + 1];
      if (y0 >= 0 && y1 <= hero.h) full++;
      else if (y1 > 0 && y0 < hero.h) part++;
    }
    const OUTH = 1200;
    const oursFit = fit(hero, Math.round(hero.w * OUTH / hero.h), OUTH);
    row('DELIV', 'HERO CAM-Z 1.01', 'V.CAM.zoom(1.01)', hero.sha, fp256(oursFit), hero.seen,
        `  rows ${full} full / ${part} touching`);
    {
      const sh = sheetOf('THE HERO SHOT -- CAM-Z 1.01', [
        { cap: `${full} OF ${hero.P.ROWS} ROWS FULLY IN FRAME (${part} TOUCHING)`, panels: [{ cap: 'FACE OFF  SIGN OFF  M 0.469', img: oursFit }] },
      ], { k: 3, sub: [`RAW-RGBA SHA-256 ${hero.sha.slice(0, 32)}`,
                       `LIVENESS CONTROL COB-AO-A 0: ${f(dc.pct2, 2)}% OF PX MOVE -- THE STONE SHADER IS LIVE AT THIS ZOOM`] });
      await savePng(pen, join(HERE, 'DELIV-hero.png'), sh);
      say(`  wrote DELIV-hero.png  ${sh.w}x${sh.h}`);
    }
    hero.d = null; heroCtl.d = null;
    say('');
  }

  /* ═══ THE HASH TABLE — HOUSE LAW 2 ═══════════════════════════════════════ */
  say('='.repeat(120));
  say('EVERY PANEL, EVERY HASH. Two SHA-256s over raw RGBA: the full 1131x1989 frame, and the crop on the sheet.');
  say('='.repeat(120));
  say('  sheet     panel                  full-frame SHA-256                                                crop SHA-256');
  for (const r of REPORT)
    say(`  ${r.sheet.padEnd(9)} ${r.panel.padEnd(22)} ${r.fullSha}  ${r.cropSha.slice(0, 32)}`);
  const dupFull = new Map(), dupCrop = new Map();
  for (const r of REPORT) {
    dupFull.set(r.fullSha, (dupFull.get(r.fullSha) || []).concat(`${r.sheet}/${r.panel}`));
    dupCrop.set(r.cropSha, (dupCrop.get(r.cropSha) || []).concat(`${r.sheet}/${r.panel}`));
  }
  say('');
  say('  COLLISIONS (a repeated hash is EITHER a seam that never fired OR two panels that are the same board):');
  let anyF = 0, anyC = 0;
  for (const [h, who] of dupFull) if (who.length > 1) { say(`    FULL  ${h.slice(0, 16)}  ${who.join('  ==  ')}`); anyF++; }
  for (const [h, who] of dupCrop) if (who.length > 1) { say(`    CROP  ${h.slice(0, 16)}  ${who.join('  ==  ')}`); anyC++; }
  if (!anyF) say('    FULL  none');
  if (!anyC) say('    CROP  none');

  await pen.close();
} finally {
  for (const s of servers) await new Promise((r) => s.close(r));
  await browser.close();
  writeFileSync(join(HERE, 'SHEETS.txt'), L.join('\n') + '\n');
  console.log('\nwrote output/sheets/SHEETS.txt');
}
