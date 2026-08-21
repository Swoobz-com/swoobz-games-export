/* sheets2.mjs — THE DOTS-OFF LADDERS. Tim's decision ③ and standing rule ⑤.
 *
 *   node --max-old-space-size=8192 output/sheets2/sheets2.mjs [1,2,3]
 *
 * WHY THIS ROUND EXISTS, verbatim: "RECESS_M and COB_AO_A: NOT decided from
 * these sheets — re-render both ladders DOTS OFF first. In every crop the ember
 * grid and its rings dominate the eye; the pools and stone bodies are being
 * judged through a curtain of money."
 *
 * NOTHING HERE PROPOSES ANYTHING AND NOTHING HERE CHANGES THE ART. js/ is not
 * touched — not one character. Every state is a dev seam that already exists:
 *   G.COIN.draw(false)      the money layer's preview switch (js/game.js:8851)
 *   V.RECESS.face(bool)     the drop face                    (js/game.js:8631)
 *   V.RECESS.baseAO(x)      COB_AO_A                         (js/game.js:8496)
 *   V.RECESS.faceGate(9,9)  the UNGATED control              (js/game.js:8667)
 * RECESS_M has NO runtime setter — `V.RECESS.M` is a static snapshot — so it is
 * driven by serve-time substitution, one server per value, through the same
 * `serveF` (output/face3c/f3lib.mjs) the previous round used, which asserts
 * EXACTLY ONE replacement or refuses to serve.
 *
 * ── THE JUDGED CROP IS READ OUT OF THE RECORD, NOT RE-CHOSEN ────────────────
 * x 688 y 641 260x180 at 3x. Chain of custody:
 *   output/stones/BASEGRAD-PICS.txt:11   "causeway crop x 688 y 641 260x180 at
 *                                         3x, chosen on the BEFORE frame and
 *                                         reused"
 *   output/stones/B7PZERO/eye.mjs:44-45  reads that line back verbatim
 * A crop re-chosen on today's frame would be a different test.
 *
 * ── HOUSE LAW 2, AND HOW IT IS WIRED ───────────────────────────────────────
 * Every panel carries a raw-RGBA SHA-256 of the FULL frame and of the CROP that
 * appears on the sheet. But a bare "all hashes differ" check is the wrong law
 * here, because this round DELIBERATELY renders the same board twice by two
 * different routes (sheet 1's M 0.469 rung and sheet 2's AO 1.4994 rung ARE the
 * same board). So the law is stated as an IDENTITY instead:
 *
 *   a full-frame hash and a STATE KEY (m | face | ao | dots) are in bijection.
 *   same state  -> the SAME hash, asserted  (a cross-route consistency control)
 *   diff state  -> a DIFFERENT hash, asserted (the seam-fired check)
 *
 * Either direction failing throws. That is strictly stronger than "no
 * collisions", and it turns the expected collisions from an excuse into a
 * control.
 */
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execSync } from 'node:child_process';
import { launch, warmup, grabOurs, savePng, fp256 } from '../pitch/grab.mjs';
import { crop, nnUp } from '../tilemock2/lib2.mjs';
import { serveF } from '../face3c/f3lib.mjs';
import { sheetOf, fit, diffOf } from '../sheets/slib.mjs';
import { sourceConsts } from '../gated/glib.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..', '..');
const WANT = new Set((process.argv[2] || '1,2,3').split(',').map((s) => s.trim()));

/* THE JUDGED CROP — read out of the record. See the header. */
const JX = 688, JY = 641, JW = 260, JH = 180, JK = 3;
/* THE FAR / THIN-WALL CROP — output/face3c/face3c.mjs:255,260 (CROP-4X-FAR). The
 * rows where the veins live and where the ungated face killed 46 of 46. */
const FX = 300, FY = 300, FW = 380, FH = 260, FK = 4;
/* THE WIDE-POOL CROP IS **CHOSEN BY MEASUREMENT**, below, and its rule is on the
 * sheet: the window that maximises min(face kept by the gate, face REMOVED by
 * the gate) — i.e. the window where the partial coverage is most visible as
 * adjacent edges that differ. Its size is fixed here; its position is not. */
/* WK IS 2 AND THAT IS A SIZE LIMIT, NOT A TASTE. `savePng` hands the whole
 * sheet to the page as one base64 string; a 3676x5510 sheet is 81 MB of RGBA =
 * 108 MB of base64 and the hop dies (measured: 3676x4508 = 88 MB carries, the
 * five-row sheet at 3x does not). The two wide rows drop to 2x, which keeps the
 * far rows at the record's 4x where the fine detail — the veins — actually is. */
const WW = 400, WH = 280, WK = 2, WSTRIDE = 20;

/* THIS ROUND'S PORTS — 5560-5580, per the brief. */
const PORTS = { plain: 5560, m420: 5561, m481: 5562, m495: 5563 };
const MSHIP = 0.469;

const SRC = sourceConsts();
const L = [];
const say = (s = '') => { L.push(s); console.log(s); };
const f = (v, n = 3) => (Number.isFinite(v) ? v.toFixed(n) : ' - ');
const git = (c) => { try { return execSync(c, { cwd: join(ROOT, '..') }).toString().trim(); } catch { return '?'; } };
/* the vein a 1-cell wall keeps, in cells — ARITHMETIC OUT OF THE SOURCE COMMENT
 * (js/game.js:2643-2648: "1-cell-wide walls whose greatest distance from open
 * ground is exactly 0.5 ... at 0.469 a 1-cell wall keeps a 0.062-cell VEIN").
 * Not a new measurement: 2*(0.5-0.469) = 0.062 reproduces the quoted number. */
const vein = (m) => 2 * (0.5 - m);

const browser = await launch();
const servers = [];
const openServer = (port, opts) => { const s = serveF(port, opts); servers.push(s); return s; };

try {
  const plain = PORTS.plain;
  openServer(plain, {});
  await warmup(browser, plain);
  const pen = await browser.newPage();

  /* ── ONE RENDER ────────────────────────────────────────────────────────────
   * Fresh page, the pinned IO path, the `before` seam, then the PAGE'S OWN
   * report of the state it rendered — never this file's belief about it. Every
   * requested quantity is asserted against that readback before the pixels are
   * allowed onto a sheet. */
  async function shot(port, { m, faceOn, ao, dots, extra = '' }) {
    const bits = [];
    bits.push(`G.COIN.draw(${dots});`);
    bits.push(`V.RECESS.face(${faceOn});`);
    if (ao !== null) bits.push(`V.RECESS.baseAO(${ao});`);
    if (extra) bits.push(extra);
    const before = bits.join(' ');
    const page = await browser.newPage();
    let img, seen;
    try {
      img = await grabOurs(page, port, before);
      seen = await page.evaluate(() => {
        const G = window.SwoobahGame, R = G.VIEW.RECESS;
        return { M: R.M, face: R.face(), far: R.farTrough(), comp: R.faceComp(),
                 K: R.faceK(), anchor: R.faceKAnchor, gate: R.faceGate(), ao: R.baseAO(),
                 lava: R.lava(), counts: R.counts(), money: G.COIN.draw() };
      });
    } finally { await page.close(); }
    /* THE ASSERTIONS. A sheet built on a seam that did not fire is the defect
     * this project has been bitten by four times. */
    if (Math.abs(seen.M - m) > 1e-9) throw new Error(`page reports M ${seen.M}, asked ${m}`);
    if (seen.face !== faceOn) throw new Error(`page reports face ${seen.face}, asked ${faceOn}`);
    if (seen.money !== dots) throw new Error(`page reports COIN.draw ${seen.money}, asked ${dots}`);
    if (ao !== null && Math.abs(seen.ao - ao) > 1e-9) throw new Error(`page reports baseAO ${seen.ao}, asked ${ao}`);
    img.seen = seen;
    img.sha = fp256(img);
    img.stateKey = `m ${f(m, 3)} | face ${faceOn} | gate [${seen.gate[0]},${seen.gate[1]}] | ao ${f(seen.ao, 4)} | dots ${dots}`;
    img.before = before;
    return img;
  }

  /* ── HOUSE LAW 2 AS A BIJECTION (see the header) ──────────────────────────*/
  const byState = new Map(), byHash = new Map();
  function register(sheet, panel, img) {
    const k = img.stateKey, h = img.sha;
    if (byState.has(k) && byState.get(k).sha !== h)
      throw new Error(`SAME STATE, TWO BOARDS — ${k}\n  ${byState.get(k).who} ${byState.get(k).sha}\n  ${sheet}/${panel} ${h}`);
    if (byHash.has(h) && byHash.get(h).key !== k)
      throw new Error(`TWO STATES, ONE BOARD — a seam did not fire\n  ${byHash.get(h).who} ${byHash.get(h).key}\n  ${sheet}/${panel} ${k}`);
    const dup = byState.has(k) ? `  == ${byState.get(k).who} (SAME STATE BY A DIFFERENT ROUTE)` : '';
    if (!byState.has(k)) byState.set(k, { sha: h, who: `${sheet}/${panel}` });
    if (!byHash.has(h)) byHash.set(h, { key: k, who: `${sheet}/${panel}` });
    return dup;
  }

  /* ── TIM'S PREMISE, AS A NUMBER ────────────────────────────────────────────
   * "the pools and stone bodies are being judged through a curtain of money."
   * That is a claim about pixels and it can be measured on the very crops the
   * sheet carries, with no new instrument and no new render:
   *
   *   THE CURTAIN  at a fixed rung, how much of the judged crop the money layer
   *                repaints — diff(dots-off crop, dots-on crop). The dots do not
   *                move with the parameter, so this is pure occlusion.
   *   THE SIGNAL   how much the LADDER moves between two adjacent rungs, taken
   *                dots-off and taken dots-on. The dots-on figure can only be
   *                lower, because the money layer paints over the same pixels in
   *                both frames of the pair. What is lost is the part of the
   *                parameter's evidence the eye never gets to see.
   *
   * This does not decide anything and is not a bar. It says whether Tim's
   * decision ③ was about a real effect or a feeling — which is worth knowing
   * before four more sheets are made on the strength of it. */
  function curtain(sheet, name, vals, offRaw, onRaw) {
    say('');
    say(`  THE CURTAIN — how much of the judged crop the MONEY LAYER repaints (${sheet}, dots off vs dots on at the same rung)`);
    const cur = [];
    for (let i = 0; i < vals.length; i++) {
      const d = diffOf(offRaw[i], onRaw[i]);
      cur.push(d);
      say(`      ${name} ${vals[i]}:  ${f(d.pct2, 1)}% of the crop moves >=2   ${f(d.pct8, 1)}% >=8   mean ${f(d.mean, 2)}   max ${d.max}`);
    }
    say(`  THE SIGNAL — how much the LADDER itself moves between adjacent rungs, seen DOTS OFF vs seen DOTS ON`);
    const lost = [];
    for (let i = 1; i < vals.length; i++) {
      const a = diffOf(offRaw[i - 1], offRaw[i]), b = diffOf(onRaw[i - 1], onRaw[i]);
      const keep = a.pct8 > 0 ? b.pct8 / a.pct8 : NaN;
      lost.push(1 - keep);
      say(`      ${name} ${vals[i - 1]} -> ${vals[i]}:  dots OFF ${f(a.pct8, 2)}% >=8   dots ON ${f(b.pct8, 2)}% >=8`
        + `   -> the money layer hides ${f(100 * (1 - keep), 1)}% of the change`);
    }
    const meanCur = cur.reduce((s, d) => s + d.pct2, 0) / cur.length;
    const meanLost = lost.reduce((s, v) => s + v, 0) / lost.length;
    say(`  SO: the money layer repaints ${f(meanCur, 1)}% of the judged crop on average and hides ${f(100 * meanLost, 1)}% of this ladder's change.`);
    return { meanCur, meanLost };
  }

  const panelOf = (img, x, y, w, h, k) => {
    const c = crop(img, x, y, w, h);
    return { img: nnUp(c, k), raw: c, sha: fp256(c) };
  };

  const REPORT = [];
  const row = (sheet, panel, img, cropSha, extra = '') => {
    const dup = register(sheet, panel, img);
    REPORT.push({ sheet, panel, state: img.stateKey, fullSha: img.sha, cropSha, before: img.before });
    say(`  ${sheet.padEnd(8)} ${panel.padEnd(26)} full ${img.sha.slice(0, 16)}  crop ${cropSha.slice(0, 16)}  `
      + `M ${f(img.seen.M)} face ${String(img.seen.face).padEnd(5)} dots ${String(img.seen.money).padEnd(5)} `
      + `ao ${f(img.seen.ao, 4)} lava ${f(100 * img.seen.lava, 2)}% facepx ${img.seen.counts ? img.seen.counts.face : '?'}`
      + `${extra}${dup}`);
  };

  say('THE DOTS-OFF LADDERS — output/sheets2/sheets2.mjs');
  say('='.repeat(132));
  say(`repo HEAD ${git('git rev-parse --short HEAD')}   js/game.js blob (working tree) ${git('git hash-object swoobah-man/js/game.js')}`);
  say(`js/game.js as it stands: RECESS_M ${SRC.RECESS_M} · FACE_ON ${SRC.FACE_ON} · FACE_K ${SRC.FACE_K} (anchor ${SRC.FACE_K_ANCH})`);
  say(`                         gate [${SRC.FACE_CK0}, ${SRC.FACE_CK1}] · TROUGH_FACING true (the SIGN is SHIPPED) · COB_AO_A 1.4994`);
  say(`JUDGED CROP  x ${JX} y ${JY} ${JW}x${JH} at ${JK}x  — output/stones/BASEGRAD-PICS.txt:11 via B7PZERO/eye.mjs:44-45`);
  say(`FAR CROP     x ${FX} y ${FY} ${FW}x${FH} at ${FK}x  — output/face3c/face3c.mjs:255,260 (CROP-4X-FAR)`);
  say(`WIDE CROP    ${WW}x${WH} at ${WK}x, POSITION CHOSEN BY MEASUREMENT (see sheet 3)`);
  say('THE M LADDER IS SERVED, NOT SET: RECESS_M has no runtime setter. One server per value, serveF asserts 1 substitution.');
  say('');

  /* ═══ SHEET 1 — THE RECESS_M LADDER, DOTS OFF, ON THE GATED-FACE BOARD ════ */
  if (WANT.has('1')) {
    say('SHEET 1 — RECESS-M 0.420 / 0.469 / 0.481 / 0.495, DOTS OFF, GATED FACE ON');
    say('-'.repeat(132));
    const MS = [
      [0.420, PORTS.m420, 'BELOW THE SHIPPED VALUE -- MORE LAVA'],
      [0.469, plain,      'SHIPPED TODAY'],
      [0.481, PORTS.m481, 'DOTS-IN TARGET 0.2200 -- ROUTE A 0.4809 / ROUTE B 0.4923'],
      [0.495, PORTS.m495, 'NEAR THE 0.5 CEILING'],
    ];
    for (const [m, port] of MS) if (port !== plain) openServer(port, { m });

    const close = [], wide = [], comp = [];
    const rawClose = [], rawWide = [], rawComp = [];
    for (const [m, port, meaning] of MS) {
      const img = await shot(port, { m, faceOn: true, ao: null, dots: false });
      const p = panelOf(img, JX, JY, JW, JH, JK);
      const small = fit(img, Math.round(img.w / 3), Math.round(img.h / 3));
      const smallSha = fp256(small);
      row('SHEET1', `DOTS-OFF M ${m}`, img, p.sha, `  vein ${f(vein(m), 3)} cells  (${meaning})`);
      say(`           377-frame sha ${smallSha}`);
      close.push({ cap: `RECESS-M ${m.toFixed(3)} -- VEIN ${vein(m).toFixed(3)}`, img: p.img });
      wide.push({ cap: `M ${m.toFixed(3)} -- WHOLE BOARD AT 377`, img: nnUp(small, 2) });
      rawClose.push(p.raw); rawWide.push(small);
      img.d = null;
    }
    for (let i = 1; i < rawClose.length; i++) {
      const d = diffOf(rawClose[i - 1], rawClose[i]), e = diffOf(rawWide[i - 1], rawWide[i]);
      say(`      judged-crop diff M ${MS[i - 1][0]} -> ${MS[i][0]}: ${f(d.pct2, 1)}% >=2  ${f(d.pct8, 1)}% >=8  mean ${f(d.mean, 2)}  max ${d.max}`
        + `   |   377-frame ${f(e.pct2, 1)}% >=2  ${f(e.pct8, 1)}% >=8  mean ${f(e.mean, 2)}  max ${e.max}`);
    }

    /* the COMPANION strip — with dots, SMALLER, and it is never the frame the
     * judgment is made on (standing rule 5). */
    for (const [m, port] of MS) {
      const img = await shot(port, { m, faceOn: true, ao: null, dots: true });
      const p = panelOf(img, JX, JY, JW, JH, 2);
      row('SHEET1', `COMPANION DOTS-ON M ${m}`, img, p.sha);
      comp.push({ cap: `DOTS ON M ${m.toFixed(3)}`, img: p.img });
      rawComp.push(p.raw);
      img.d = null;
    }
    const curtain1 = curtain('SHEET1', 'RECESS-M', MS.map((r) => r[0]), rawClose, rawComp);

    const sh = sheetOf('RECESS-M LADDER -- DOTS OFF -- ON THE GATED-FACE BOARD', [
      { cap: 'ROW 1 -- THE JUDGED CROP AT 3X -- DOTS OFF -- PRIMARY', panels: close },
      { cap: 'ROW 2 -- THE WHOLE BOARD AT 377 CSS PX -- DOTS OFF -- PRIMARY -- THE ROW THAT ANSWERED IT LAST TIME', panels: wide },
      { cap: 'ROW 3 -- COMPANION ONLY -- WITH DOTS -- SECONDARY -- NEVER THE FRAME THE PICK IS MADE ON', panels: comp },
    ], {
      k: 3,
      sub: [
        'FACE ON WITH THE GATE ON DISK 0.000 - 0.300. THAT IS THE CANDIDATE BOARD. SIGN ON. COB-AO-A 1.4994.',
        'JUDGED CROP X 688 Y 641 260X180 AT 3X -- OUTPUT/STONES/BASEGRAD-PICS.TXT LINE 11. SAME CROP AS THE LAST SHEETS.',
        '',
        'HARD CEILING -- READ THIS BEFORE PICKING. RECESS-M MUST BE UNDER 0.5. JS/GAME.JS LINE 2682.',
        'A 1-CELL WALLS GREATEST DISTANCE FROM OPEN GROUND IS EXACTLY 0.5 -- SO ANY M AT OR OVER 0.5 DELETES',
        'THE THIN WALLS ENTIRELY AND A QUARTER OF THE MAZE STOPS READING AS IMPASSABLE. THERE IS NO CLAMP IN',
        'CODE. THE COMMENT IS THE ONLY GUARD. 0.5 IS A CLIFF -- NOT A PREFERENCE.',
        'VEIN LEFT DOWN A 1-CELL WALL = 2 X (0.5 - M) CELLS:   M 0.420 VEIN 0.160     M 0.469 VEIN 0.062 (SHIPPED)',
        '                                                      M 0.481 VEIN 0.038     M 0.495 VEIN 0.010',
        '',
        'THE M VALUES MOVED SINCE THE LAST SHEET BECAUSE THE FACE DID. THE GATED FACE COVERS 29.2% OF THE',
        'CAMERA-FACING EDGE THE UNGATED ONE DID -- IT HIDES FAR LESS LAVA -- SO THE INSET THAT HITS ANY GIVEN',
        'LAVA TARGET MOVES UP. RE-SOLVED AGAINST THE GATED FACE (OUTPUT/GATED/JOINTA + JOINTB):',
        '   DOTS-IN TARGET 0.2200 -- M = 0.4809 (BOARD SPACE) / 0.4923 (DEVICE SPACE)',
        '   DOTS-OUT TARGET 0.1875 -- M = 0.5206 / 0.5131 -- BOTH OVER THE CEILING. DOTS-OUT IS UNREACHABLE.',
        'THE EARLIER PROVISIONAL LEAN OF 0.430 WAS COMPUTED AGAINST THE UNGATED FACE AND DOES NOT SURVIVE.',
        '',
        `WHY ROW 3 IS ONLY A COMPANION -- MEASURED ON THESE VERY CROPS: THE MONEY LAYER REPAINTS ${curtain1.meanCur.toFixed(1)}% OF THE`,
        `JUDGED CROP AND HIDES ${(100 * curtain1.meanLost).toFixed(1)}% OF THIS LADDERS CHANGE BETWEEN ADJACENT RUNGS. THE CURTAIN IS REAL.`,
        '',
        'NOTHING HERE IS SHIPPED. RECESS-M IS STILL 0.469 ON DISK AND JS/GAME.JS IS UNTOUCHED.',
      ],
    });
    await savePng(pen, join(HERE, 'SHEET-M-DOTSOFF.png'), sh);
    say(`  wrote SHEET-M-DOTSOFF.png  ${sh.w}x${sh.h}`);
    say('');
  }

  /* ═══ SHEET 2 — THE COB_AO_A LADDER, DOTS OFF, GATED FACE ON ═════════════ */
  if (WANT.has('2')) {
    say('SHEET 2 — COB-AO-A 0.25 / 0.5 / 0.9 / 1.4994, DOTS OFF, GATED FACE ON, M 0.469');
    say('-'.repeat(132));
    const AO = [0.25, 0.5, 0.9, 1.4994];
    const prim = [], comp = [], raws = [], rawComp = [];
    for (const a of AO) {
      const img = await shot(plain, { m: MSHIP, faceOn: true, ao: a, dots: false });
      const p = panelOf(img, JX, JY, JW, JH, JK);
      row('SHEET2', `DOTS-OFF AO ${a}`, img, p.sha);
      prim.push({ cap: `COB-AO-A ${a.toFixed(4)}`, img: p.img });
      raws.push(p.raw);
      img.d = null;
    }
    for (let i = 1; i < raws.length; i++) {
      const d = diffOf(raws[i - 1], raws[i]);
      say(`      judged-crop diff AO ${AO[i - 1]} -> ${AO[i]}: ${f(d.pct2, 1)}% >=2  ${f(d.pct8, 1)}% >=8  mean ${f(d.mean, 2)}  max ${d.max}`);
    }
    for (const a of AO) {
      const img = await shot(plain, { m: MSHIP, faceOn: true, ao: a, dots: true });
      const p = panelOf(img, JX, JY, JW, JH, 2);
      row('SHEET2', `COMPANION DOTS-ON AO ${a}`, img, p.sha);
      comp.push({ cap: `DOTS ON AO ${a.toFixed(4)}`, img: p.img });
      rawComp.push(p.raw);
      img.d = null;
    }
    const curtain2 = curtain('SHEET2', 'COB-AO-A', AO, raws, rawComp);
    const sh = sheetOf('COB-AO-A LADDER -- DOTS OFF -- ON THE GATED-FACE BOARD', [
      { cap: 'ROW 1 -- THE JUDGED CROP AT 3X -- DOTS OFF -- PRIMARY', panels: prim },
      { cap: 'ROW 2 -- COMPANION ONLY -- WITH DOTS -- SECONDARY -- NEVER THE FRAME THE PICK IS MADE ON', panels: comp },
    ], {
      k: 3,
      sub: [
        'COB-AO-A IS THE BASE SHADOW -- THE BROAD BODY SHADING UNDER EACH COBBLE. 1.4994 IS THE VALUE ON DISK.',
        'FACE ON WITH THE GATE ON DISK 0.000 - 0.300 -- THE CANDIDATE BOARD. RECESS-M 0.469. SIGN ON.',
        'JUDGED CROP X 688 Y 641 260X180 AT 3X -- OUTPUT/STONES/BASEGRAD-PICS.TXT LINE 11. IT IS THE CROP',
        'THE TERM WAS ORIGINALLY JUDGED AT -- SAME CROP AND SAME 3X NEAREST-NEIGHBOUR AS THE RECORD.',
        '',
        'THE AO 1.4994 PANEL IS THE SAME BOARD AS SHEET 1 M 0.469 -- REACHED BY A DIFFERENT ROUTE. THE TWO',
        'FULL-FRAME HASHES ARE ASSERTED EQUAL -- THAT IS A CONSISTENCY CONTROL AND NOT A COLLISION.',
        '',
        `WHY ROW 2 IS ONLY A COMPANION -- MEASURED ON THESE VERY CROPS: THE MONEY LAYER REPAINTS ${curtain2.meanCur.toFixed(1)}% OF THE`,
        `JUDGED CROP AND HIDES ${(100 * curtain2.meanLost).toFixed(1)}% OF THIS LADDERS CHANGE BETWEEN ADJACENT RUNGS. THE CURTAIN IS REAL.`,
        '',
        'NOTHING HERE IS SHIPPED. COB-AO-A IS STILL 1.4994 ON DISK AND JS/GAME.JS IS UNTOUCHED.',
      ],
    });
    await savePng(pen, join(HERE, 'SHEET-COBAO-DOTSOFF.png'), sh);
    say(`  wrote SHEET-COBAO-DOTSOFF.png  ${sh.w}x${sh.h}`);
    say('');
  }

  /* ═══ SHEET 3 — THE FACE DECISION, DOTS OFF ══════════════════════════════ */
  if (WANT.has('3')) {
    say('SHEET 3 — THE FACE: SHIPPED (OFF) vs GATED (ON), DOTS OFF, at the FAR rows and at a WIDE POOL');
    say('-'.repeat(132));
    /* three full frames, dots off. UNGATED is the CONTROL — control before
     * treatment: if the gate is what saved the veins, the gate-removed arm has
     * to be able to show them dying, in the same run, at the same crop. */
    const S0 = await shot(plain, { m: MSHIP, faceOn: false, ao: null, dots: false });
    const SG = await shot(plain, { m: MSHIP, faceOn: true, ao: null, dots: false });
    const SU = await shot(plain, { m: MSHIP, faceOn: true, ao: null, dots: false,
                                   extra: 'V.RECESS.faceGate(9, 9);' });
    if (SU.seen.gate[0] !== 9) throw new Error(`ungated arm reports gate ${SU.seen.gate}`);
    if (SG.seen.gate[0] !== SRC.FACE_CK0 || SG.seen.gate[1] !== SRC.FACE_CK1)
      throw new Error(`gated arm reports gate ${SG.seen.gate}, disk says [${SRC.FACE_CK0}, ${SRC.FACE_CK1}]`);

    /* ── THE WIDE-POOL CROP, CHOSEN BY MEASUREMENT ──────────────────────────
     * A window is interesting exactly when it contains BOTH kinds of edge: pool
     * top that KEPT a face, and pool top that the gate took the face away from.
     * Those are two masks the round can compute without any new instrument:
     *   KEPT    = pixels where GATED differs from SHIPPED
     *   REMOVED = pixels where UNGATED differs from SHIPPED and GATED does not
     * The score is min(KEPT, REMOVED) over the window, so a window full of face
     * and a window full of bare edge both score zero and the winner is the one
     * where the partial coverage is most visible AS A DIFFERENCE. Integral
     * images, so the scan is exact and not a sample. */
    const N = S0.w * S0.h;
    const kept = new Uint8Array(N), removed = new Uint8Array(N);
    const dif = (a, b, i) => Math.abs(a.d[i * 4] - b.d[i * 4]) + Math.abs(a.d[i * 4 + 1] - b.d[i * 4 + 1])
                           + Math.abs(a.d[i * 4 + 2] - b.d[i * 4 + 2]);
    let nK = 0, nR = 0;
    for (let i = 0; i < N; i++) {
      const g = dif(S0, SG, i) > 12, u = dif(S0, SU, i) > 12;
      if (g) { kept[i] = 1; nK++; } else if (u) { removed[i] = 1; nR++; }
    }
    const integ = (m) => {
      const I = new Int32Array((S0.w + 1) * (S0.h + 1));
      for (let y = 0; y < S0.h; y++) {
        let rs = 0;
        for (let x = 0; x < S0.w; x++) {
          rs += m[y * S0.w + x];
          I[(y + 1) * (S0.w + 1) + x + 1] = I[y * (S0.w + 1) + x + 1] + rs;
        }
      }
      return I;
    };
    const IK = integ(kept), IR = integ(removed);
    const box = (I, x, y, w, h) => I[(y + h) * (S0.w + 1) + x + w] - I[y * (S0.w + 1) + x + w]
                                 - I[(y + h) * (S0.w + 1) + x] + I[y * (S0.w + 1) + x];
    let best = null, dmg = null;
    for (let y = 0; y + WH <= S0.h; y += WSTRIDE) for (let x = 0; x + WW <= S0.w; x += WSTRIDE) {
      const a = box(IK, x, y, WW, WH), b = box(IR, x, y, WW, WH);
      const s = Math.min(a, b);
      if (!best || s > best.s) best = { x, y, s, a, b };
      /* ── AND WHERE THE CONTROL CAN SHOW ITS SUBJECT ────────────────────────
       * The far crop is the record's and it stays, but it is a crop of VERTICAL
       * veins — and vertical veins are the ones the ungated face mostly SPARES
       * (SWEEP.txt: 22 of 201 dead, against 46 of 46 horizontal). So the
       * gate-removed control, shown only there, is a control that cannot show
       * the damage it exists to show, which is this project's own stated
       * disqualifier for a check. The window that maximises REMOVED face is
       * where the ungated face took the most lava away, so it is where the
       * difference between the two faces is legible AS a difference. */
      if (!dmg || b > dmg.b) dmg = { x, y, b };
    }
    say(`  FACE FOOTPRINT OVER THE WHOLE FRAME: kept by the gate ${nK} px   removed by the gate ${nR} px`
      + `   (${f(100 * nK / (nK + nR), 1)}% of the ungated face survives in device px)`);
    say(`  WIDE-POOL CROP CHOSEN BY MEASUREMENT: x ${best.x} y ${best.y} ${WW}x${WH} at ${WK}x`);
    say(`     score min(kept, removed) = ${best.s}   kept ${best.a} px   removed ${best.b} px   inside the window`);
    say(`     the rule is on the sheet: maximise min(face KEPT, face REMOVED), so the window is the one where`);
    say('     partial coverage is most visible as ADJACENT EDGES THAT DIFFER.');
    say(`  CONTROL-DAMAGE CROP CHOSEN BY MEASUREMENT: x ${dmg.x} y ${dmg.y} ${WW}x${WH} at ${WK}x   removed ${dmg.b} px inside the window`);
    say('     the far crop is the RECORD s and it stays -- but it is a crop of VERTICAL veins and the ungated face');
    say('     mostly spares those (22/201 dead, against 46/46 horizontal). This window is where it does the damage.');

    /* the two-colour footprint at that window: cyan = the face the gate KEPT,
     * magenta = the face the gate REMOVED. Drawn on the SHIPPED frame, so the
     * tint is a difference of renders that differ in one switch and nothing
     * else can be in it. */
    const tint = { w: S0.w, h: S0.h, d: new Uint8ClampedArray(S0.d) };
    for (let i = 0; i < N; i++) {
      const o = i * 4;
      if (kept[i]) { tint.d[o] = 40; tint.d[o + 1] = 255; tint.d[o + 2] = 230; }
      else if (removed[i]) { tint.d[o] = 255; tint.d[o + 1] = 60; tint.d[o + 2] = 180; }
    }

    const pFar0 = panelOf(S0, FX, FY, FW, FH, FK);
    const pFarG = panelOf(SG, FX, FY, FW, FH, FK);
    const pFarU = panelOf(SU, FX, FY, FW, FH, FK);
    const pW0 = panelOf(S0, best.x, best.y, WW, WH, WK);
    const pWG = panelOf(SG, best.x, best.y, WW, WH, WK);
    const pWT = panelOf(tint, best.x, best.y, WW, WH, WK);
    const pD0 = panelOf(S0, dmg.x, dmg.y, WW, WH, WK);
    const pDG = panelOf(SG, dmg.x, dmg.y, WW, WH, WK);
    const pDU = panelOf(SU, dmg.x, dmg.y, WW, WH, WK);
    row('SHEET3', 'FAR  S0 SHIPPED FACE OFF', S0, pFar0.sha, `  edges ${S0.seen.counts.edgeOn}/${S0.seen.counts.edge}`);
    row('SHEET3', 'FAR  GATED FACE ON', SG, pFarG.sha, `  edges ${SG.seen.counts.edgeOn}/${SG.seen.counts.edge}`);
    row('SHEET3', 'FAR  UNGATED (CONTROL)', SU, pFarU.sha, `  edges ${SU.seen.counts.edgeOn}/${SU.seen.counts.edge}`);
    say(`  WIDE crop hashes  S0 ${pW0.sha.slice(0, 16)}   GATED ${pWG.sha.slice(0, 16)}   FOOTPRINT ${pWT.sha.slice(0, 16)}`);
    REPORT.push({ sheet: 'SHEET3', panel: 'WIDE S0 SHIPPED', state: S0.stateKey, fullSha: S0.sha, cropSha: pW0.sha, before: S0.before });
    REPORT.push({ sheet: 'SHEET3', panel: 'WIDE GATED FACE ON', state: SG.stateKey, fullSha: SG.sha, cropSha: pWG.sha, before: SG.before });
    REPORT.push({ sheet: 'SHEET3', panel: 'WIDE FOOTPRINT TINT', state: 'DERIVED — S0 with the face difference tinted', fullSha: fp256(tint), cropSha: pWT.sha, before: '(computed, not rendered)' });
    say(`  DAMAGE crop hashes  S0 ${pD0.sha.slice(0, 16)}   GATED ${pDG.sha.slice(0, 16)}   UNGATED ${pDU.sha.slice(0, 16)}`);
    REPORT.push({ sheet: 'SHEET3', panel: 'DAMAGE S0 SHIPPED', state: S0.stateKey, fullSha: S0.sha, cropSha: pD0.sha, before: S0.before });
    REPORT.push({ sheet: 'SHEET3', panel: 'DAMAGE GATED FACE ON', state: SG.stateKey, fullSha: SG.sha, cropSha: pDG.sha, before: SG.before });
    REPORT.push({ sheet: 'SHEET3', panel: 'DAMAGE UNGATED CONTROL', state: SU.stateKey, fullSha: SU.sha, cropSha: pDU.sha, before: SU.before });
    {
      const a = diffOf(pD0.raw, pDG.raw), b = diffOf(pD0.raw, pDU.raw);
      say(`      damage-crop S0 -> GATED   ${f(a.pct2, 1)}% >=2  ${f(a.pct8, 1)}% >=8  mean ${f(a.mean, 2)}  max ${a.max}`);
      say(`      damage-crop S0 -> UNGATED ${f(b.pct2, 1)}% >=2  ${f(b.pct8, 1)}% >=8  mean ${f(b.mean, 2)}  max ${b.max}   <- the control, where it can be seen`);
    }

    const dFar = diffOf(pFar0.raw, pFarG.raw), dFarU = diffOf(pFar0.raw, pFarU.raw);
    const dW = diffOf(pW0.raw, pWG.raw);
    say(`      far-crop  S0 -> GATED  ${f(dFar.pct2, 1)}% >=2  ${f(dFar.pct8, 1)}% >=8  mean ${f(dFar.mean, 2)}  max ${dFar.max}`);
    say(`      far-crop  S0 -> UNGATED ${f(dFarU.pct2, 1)}% >=2  ${f(dFarU.pct8, 1)}% >=8  mean ${f(dFarU.mean, 2)}  max ${dFarU.max}   <- the control`);
    say(`      wide-crop S0 -> GATED  ${f(dW.pct2, 1)}% >=2  ${f(dW.pct8, 1)}% >=8  mean ${f(dW.mean, 2)}  max ${dW.max}`);

    /* the dots-on companion, at the far crop, smaller */
    const C0 = await shot(plain, { m: MSHIP, faceOn: false, ao: null, dots: true });
    const CG = await shot(plain, { m: MSHIP, faceOn: true, ao: null, dots: true });
    const cFar0 = panelOf(C0, FX, FY, FW, FH, 2), cFarG = panelOf(CG, FX, FY, FW, FH, 2);
    row('SHEET3', 'COMPANION DOTS-ON S0', C0, cFar0.sha);
    row('SHEET3', 'COMPANION DOTS-ON GATED', CG, cFarG.sha);

    const sh = sheetOf('THE FACE -- DOTS OFF -- SHIPPED vs THE GATED FACE', [
      { cap: 'ROW 1 -- THE FAR THIN-WALL ROWS AT 4X -- DO THE VEINS SURVIVE -- DOTS OFF -- PRIMARY',
        panels: [{ cap: 'SHIPPED -- FACE OFF', img: pFar0.img }, { cap: 'GATED -- FACE ON', img: pFarG.img }] },
      { cap: 'ROW 2 -- THE CONTROL AT THE SAME FAR CROP -- THE SAME FACE WITH THE GATE REMOVED',
        panels: [{ cap: 'UNGATED -- FACEGATE 9 9 -- 46 OF 46 H VEINS DEAD (SWEEP.TXT)', img: pFarU.img }] },
      { cap: `ROW 3 -- THE CONTROL WHERE IT CAN BE SEEN -- X ${dmg.x} Y ${dmg.y} ${WW}X${WH} AT ${WK}X -- CHOSEN BY MEASUREMENT`,
        panels: [{ cap: 'SHIPPED -- FACE OFF', img: pD0.img }, { cap: 'GATED -- FACE ON', img: pDG.img },
                 { cap: 'UNGATED -- THE GATE REMOVED', img: pDU.img }] },
      { cap: `ROW 4 -- A WIDE POOL AT ${WK}X -- X ${best.x} Y ${best.y} ${WW}X${WH} -- WHAT 29.2% COVERAGE LOOKS LIKE`,
        panels: [{ cap: 'SHIPPED -- FACE OFF', img: pW0.img }, { cap: 'GATED -- FACE ON', img: pWG.img },
                 { cap: 'FOOTPRINT -- CYAN KEPT / MAGENTA REMOVED', img: pWT.img }] },
      { cap: 'ROW 5 -- COMPANION ONLY -- WITH DOTS -- SECONDARY -- NEVER THE FRAME THE PICK IS MADE ON',
        panels: [{ cap: 'DOTS ON -- SHIPPED', img: cFar0.img }, { cap: 'DOTS ON -- GATED', img: cFarG.img }] },
    ], {
      k: 3,
      sub: [
        'FACE HEIGHT K 0.367 -- TIMS EYE VERDICT. THE MEASURED TWO-REFERENCE ANCHOR IT REPLACED WAS 0.458.',
        `THE GATE ON DISK IS ${SRC.FACE_CK0.toFixed(3)} - ${SRC.FACE_CK1.toFixed(3)} ON CK -- THE FACE IS DRAWN ONLY ON POOL EDGE AND NEVER OVER A CHANNEL.`,
        '',
        'THE TWO QUESTIONS THIS SHEET IS FOR.',
        '1  DO THE VEINS SURVIVE. ROW 1 IS THE FAR THIN-WALL ROWS -- OUTPUT/FACE3C CROP-4X-FAR. THE MEASURED',
        '   ANSWER IS ALREADY IN OUTPUT/GATED/SWEEP.TXT: SHIPPED 2/46 H AND 1/201 V DEAD -- GATED IDENTICAL',
        '   -- UNGATED 46/46 H AND 22/201 V DEAD. ROWS 2 AND 3 ARE THAT CONTROL AS A PICTURE. ROW 2 HOLDS THE',
        '   RECORDS CROP -- BUT THAT CROP IS VERTICAL VEINS AND THE UNGATED FACE MOSTLY SPARES THOSE. ROW 3 IS',
        '   THE WINDOW WHERE THE GATE-REMOVED FACE TAKES THE MOST LAVA AWAY -- THE SAME CONTROL WHERE IT SHOWS.',
        '2  WHAT DOES PARTIAL COVERAGE LOOK LIKE. ROW 4. THE GATE KEEPS 2118 OF 7256 CAMERA-FACING CROSSINGS',
        '   -- 29.2% -- SO SOME POOL TOPS CARRY A WALL AND THE POOL TOP BESIDE THEM DOES NOT. THE THIRD PANEL',
        '   IS THE FACES OWN FOOTPRINT: CYAN IS FACE THE GATE KEPT AND MAGENTA IS FACE THE GATE REMOVED.',
        '   BOTH ARE DIFFERENCES OF TWO RENDERS THAT DIFFER IN ONE SWITCH -- NOTHING ELSE CAN BE IN THE TINT.',
        '',
        'THE ROUND STOPPED HERE ON PURPOSE: NO THRESHOLD CLEARS BOTH BARS -- ROUTE-VS-LAVA IS 43 OF 1150 AT',
        'THE TIGHTEST GATE AGAINST A BOUND OF 40 -- SO FACE-ON IS TIMS CALL AND NOT THE MAKERS. FACE-ON IS',
        'FALSE ON DISK AND JS/GAME.JS IS UNTOUCHED.',
      ],
    });
    await savePng(pen, join(HERE, 'SHEET-FACE-GATED.png'), sh);
    say(`  wrote SHEET-FACE-GATED.png  ${sh.w}x${sh.h}`);
    say('');
    S0.d = null; SG.d = null; SU.d = null; C0.d = null; CG.d = null; tint.d = null;
  }

  /* ═══ THE HASH TABLE — HOUSE LAW 2 ═══════════════════════════════════════ */
  say('='.repeat(132));
  say('EVERY PANEL, EVERY HASH. SHA-256 over RAW RGBA: the full 1131x1989 frame, and the crop that is on the sheet.');
  say('='.repeat(132));
  for (const r of REPORT) {
    say(`  ${r.sheet.padEnd(8)} ${r.panel.padEnd(26)} full ${r.fullSha}`);
    say(`  ${''.padEnd(8)} ${''.padEnd(26)} crop ${r.cropSha}    state  ${r.state}`);
  }
  say('');
  say('THE BIJECTION — see the header. Same state must give the same hash; different states must give different ones.');
  say(`  distinct STATES rendered  ${byState.size}`);
  say(`  distinct FULL-FRAME hashes ${byHash.size}`);
  if (byState.size !== byHash.size) throw new Error('state/hash counts disagree — the bijection is broken');
  say('  the two counts agree, and every panel was checked against both maps as it was made — so no seam');
  say('  silently failed to fire and no two different states rendered the same board.');
  const dupPanels = new Map();
  for (const r of REPORT) dupPanels.set(r.fullSha, (dupPanels.get(r.fullSha) || []).concat(`${r.sheet}/${r.panel}`));
  say('');
  say('  PANELS THAT SHARE A FULL-FRAME HASH (expected: the same board reached by two routes):');
  let any = 0;
  for (const [h, who] of dupPanels) if (who.length > 1) { say(`    ${h.slice(0, 16)}  ${who.join('   ==   ')}`); any++; }
  if (!any) say('    none');
  const dupCrop = new Map();
  for (const r of REPORT) dupCrop.set(r.cropSha, (dupCrop.get(r.cropSha) || []).concat(`${r.sheet}/${r.panel}`));
  say('');
  say('  PANELS THAT SHARE A CROP HASH:');
  let anyc = 0;
  for (const [h, who] of dupCrop) if (who.length > 1) { say(`    ${h.slice(0, 16)}  ${who.join('   ==   ')}`); anyc++; }
  if (!anyc) say('    none');

  await pen.close();
} finally {
  /* THE LOG IS WRITTEN FIRST AND THE TEARDOWN IS ALLOWED TO FAIL. On Windows
   * `browser.close()` intermittently throws EBUSY unlinking Chrome's own
   * temp profile, and on the first full run that threw INSIDE this finally and
   * took SHEETS2.txt with it — so a run that had produced every number lost
   * every number, and the real failure above it was masked by the teardown's.
   * A cleanup step may not be able to destroy the result it is cleaning up
   * after. */
  writeFileSync(join(HERE, 'SHEETS2.txt'), L.join('\n') + '\n');
  console.log('\nwrote output/sheets2/SHEETS2.txt');
  for (const s of servers) { try { await new Promise((r) => s.close(r)); } catch (e) { console.log('server close:', e.message); } }
  try { await browser.close(); } catch (e) { console.log('browser close (ignored):', e.message); }
}
