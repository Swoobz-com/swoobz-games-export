/* sheet.mjs — THE COLOUR AUDIT'S VERDICT, AS FRAMES.
 *
 *   node output/colour/sheet/sheet.mjs
 *
 * THIS IS A COMPOSITOR, NOT AN INSTRUMENT. It measures nothing. It re-runs
 * nothing. Every number it prints is copied out of ../COLOUR.txt (the audit's
 * own report, run 2026-08-21T17:54:18.630Z) and is marked MEASURED; the few
 * numbers this file chose for itself — crop rectangles and display scales —
 * are marked NEW on the sheet itself.
 *
 * It applies NO colour correction and previews none: the audit proposed none
 * (../PROPOSALS.txt), so there is no "after" to show and manufacturing one
 * would misrepresent the round.
 *
 * It writes ONLY into output/colour/sheet/. It touches nothing under js/.
 * It needs no dev server — the pages are loaded over file:// .
 *
 * The plates it composes are the audit's own, byte-unmodified:
 *   ../PLATE-SAMESCALE-2X.png   ../PLATE-REF-RAW.png   ../PLATE-REF-CLASSES.png
 *   ../PLATE-REF-DOTMASK.png    ../PLATE-OURS-RAW-DOTSOFF.png
 *   ../PLATE-OURS-CLASSES.png   ../PLATE-CTRL-HARD.png ../PLATE-CTRL-MILD.png
 */
import puppeteer from 'puppeteer-core';
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';   // grab.mjs:21

/* ── GEOMETRY OF THE AUDIT'S OWN SAME-SCALE PLATE ────────────────────────────
 * READ OUT OF colour.mjs:925-929, not guessed:
 *     CW=430 CH2=300; sheet = blank(2*CW*2+24, CH2*2)              -> 1744x600
 *     LEFT   nnUp(crop(ref,  380, 250, 430, 300), 2)  at x 0
 *     RIGHT  nnUp(crop(oursD, centre, 430, 300), 2)   at x 884
 * so BOTH panels are already nearest-neighbour x2, and `oursD` is our board
 * box-downsampled IN LINEAR LIGHT by 1.0495 — i.e. brought to the reference's
 * cited cell scale (PXT 50 against our measured 52.473 device px). */
const SS = { w: 1744, h: 600, refX: 0, oursX: 884, panW: 860, refCrop: [380, 250] };

/* stone-dominant windows inside each panel, picked by THIS FILE (NEW).
 * RULE, stated so the choice is not a taste call: scanned on a 10 px grid for
 * the interior 400x195 window with the highest fraction of dark non-molten
 * pixels, then moved off the reference's coin causeway and off our avatar —
 * both of which the audit excludes from every number anyway. OURS (450,0) IS
 * the argmax (0.908); the reference's argmax windows all sit on the causeway,
 * so REF is the best coin-light window (180,170). Panel coordinates. */
const CROP = { w: 400, h: 195, ref: [180, 170], ours: [450, 0], zoom: 2 };

/* stone-dominant windows in the two CLASS plates, same rule (NEW).
 * ours is pre-scaled by 50/52.473 = 0.953 so the two crops sit at ONE cell
 * scale — that ratio is the audit's own (COLOUR.txt step 3, residual 2.473 px,
 * ratio 1.0495). */
const CLS = { refRect: [480, 380, 340, 240], oursRect: [500, 1480, 357, 252], k: 0.9529, zoom: 1.6 };

/* ── EVERY NUMBER BELOW IS COPIED FROM ../COLOUR.txt ─────────────────────── */
const RUN = '2026-08-21T17:54:18.630Z';
const CLAUSES = [
  { h: 'H1', mat: 'LAVA BODY',     axis: 'S',  text: 'ref more saturated',           dir: +1, cliff: +0.1461, refP50: '0.8857',  oursP50: '0.8815',  dmed: '+0.0042', v: 'NULL' },
  { h: 'H1', mat: 'LAVA BODY',     axis: 'H',  text: 'ref redder (lower hue angle)', dir: -1, cliff: -0.5646, refP50: '11.0127', oursP50: '12.4528', dmed: '-1.4402', v: 'SUPPORTED' },
  { h: 'H2', mat: 'LAVA CAUSTICS', axis: 'H',  text: 'ref more yellow (higher hue)', dir: +1, cliff: -0.5838, refP50: '16.1421', oursP50: '20.8955', dmed: '-4.7534', v: 'VOID-BY-CONTROL' },
  { h: 'H2', mat: 'LAVA CAUSTICS', axis: 'Y',  text: 'ref brighter',                 dir: +1, cliff: -0.1598, refP50: '0.2494',  oursP50: '0.2620',  dmed: '-0.0126', v: 'NULL' },
  { h: 'H3', mat: 'STONE TOP',     axis: 'Y',  text: 'ref lighter',                  dir: +1, cliff: +0.2368, refP50: '0.0203',  oursP50: '0.0181',  dmed: '+0.0022', v: 'SUPPORTED' },
  { h: 'H3', mat: 'STONE TOP',     axis: 'RC', text: 'ref cooler (lower r-chroma)',  dir: -1, cliff: -0.1721, refP50: '0.5098',  oursP50: '0.5258',  dmed: '-0.0160', v: 'NULL' },
];
/* STONE (ALL), L*, five percentiles + mean — COLOUR.txt step 6 */
const LSTAR = {
  ref:  { p05: 9.0923, p25: 12.8414, p50: 15.0851, p75: 17.2988, p95: 20.4718, mean: 15.1030, n: '223 855' },
  ours: { p05: 0.8992, p25: 9.5749,  p50: 12.7859, p75: 15.1149, p95: 18.5539, mean: 11.7841, n: '1 454 652' },
};

/* ── page furniture ──────────────────────────────────────────────────────── */
const CSS = `
*{box-sizing:border-box;margin:0;padding:0}
body{background:#0d0d10;color:#e9e7e3;font-family:"Segoe UI",Inter,Arial,sans-serif;
     font-size:22px;line-height:1.35;-webkit-font-smoothing:antialiased}
svg{font-family:"Segoe UI",Inter,Arial,sans-serif}
.page{padding:44px 48px 60px}
.mono{font-family:Consolas,"Courier New",monospace}
h1{font-size:52px;font-weight:700;letter-spacing:-.5px;line-height:1.05}
h2{font-size:33px;font-weight:700;margin:0 0 6px;letter-spacing:.2px}
.sub{font-size:24px;color:#a8a49c;margin-top:10px}
.src{font-size:18px;color:#7e7a73}
.rule{height:2px;background:#2a2a32;margin:34px 0 26px}
.sec{margin-top:40px}
.kick{font-size:17px;letter-spacing:2.4px;color:#8d8880;text-transform:uppercase;margin-bottom:10px}
.card{background:#16161c;border:1px solid #2a2a33;border-radius:10px;padding:22px 26px}
.tag{display:inline-block;font-size:15px;letter-spacing:1.6px;padding:3px 10px;border-radius:4px;
     font-weight:700;vertical-align:middle}
.m{background:#1d2a20;color:#7fd39a;border:1px solid #2f5c3c}
.n{background:#2b2416;color:#e0b25f;border:1px solid #5c4a24}
.cite{background:#1a2430;color:#7fb0d3;border:1px solid #2e4a63}
.big{font-size:44px;font-weight:800;letter-spacing:.5px}
.null{color:#c9c4bb}.void{color:#e0553f}.sup{color:#6dc98a}.bad{color:#e0553f}
table{border-collapse:collapse;width:100%}
td,th{padding:11px 14px;text-align:left;border-bottom:1px solid #24242c;font-size:22px}
th{font-size:16px;letter-spacing:1.4px;color:#8d8880;text-transform:uppercase;border-bottom:2px solid #33333d}
td.num{font-family:Consolas,monospace;text-align:right}
.plate{display:block;border:1px solid #33333d;border-radius:4px}
.wrap{position:relative;display:inline-block}
.call{position:absolute;background:rgba(10,10,12,.9);border:1px solid #55525c;border-radius:5px;
      padding:7px 11px;font-size:18px;line-height:1.25;color:#f0eee9}
.callk{border-color:#e0b25f;color:#ffe6b0}
.arrow{position:absolute;background:#e0b25f;height:2px;transform-origin:0 50%}
.dot{position:absolute;width:18px;height:18px;border:3px solid #e0b25f;border-radius:50%;
     transform:translate(-50%,-50%)}
.box{position:absolute;border:3px solid #e0b25f;border-radius:2px}
.boxlab{position:absolute;background:#e0b25f;color:#1a1408;font-size:16px;font-weight:700;
        padding:2px 8px;border-radius:3px 3px 0 0;letter-spacing:1px}
.note{font-size:19px;color:#a8a49c;margin-top:12px;line-height:1.4}
.warn{border-left:4px solid #e0553f;background:#1d1416;padding:16px 20px;border-radius:0 8px 8px 0}
.ok{border-left:4px solid #6dc98a;background:#131c16;padding:16px 20px;border-radius:0 8px 8px 0}
.amb{border-left:4px solid #e0b25f;background:#1c1811;padding:16px 20px;border-radius:0 8px 8px 0}
.grid2{display:flex;gap:26px;align-items:flex-start}
.crop{overflow:hidden;border:2px solid #3b3b46;border-radius:4px;position:relative}
.crop img{image-rendering:pixelated;display:block;position:absolute;top:0;left:0}
.cap{font-size:18px;color:#a8a49c;margin-top:8px;line-height:1.35}
.pill{display:inline-block;padding:6px 14px;border-radius:6px;font-weight:700;font-size:20px}
`;
const head = (t) => `<meta charset="utf-8"><title>${t}</title><style>${CSS}</style>`;
const TAG_M = '<span class="tag m">MEASURED</span>';
const TAG_N = '<span class="tag n">NEW</span>';
const TAG_C = '<span class="tag cite">CITED</span>';

function leader(x1, y1, x2, y2) {
  const dx = x2 - x1, dy = y2 - y1;
  return `<div class="arrow" style="left:${x1}px;top:${y1}px;width:${Math.hypot(dx, dy)}px;transform:rotate(${Math.atan2(dy, dx) * 180 / Math.PI}deg)"></div>`;
}

/* ══════════════ SHEET 1 — THE VERDICT ══════════════ */
function ladderSvg() {
  const W = 2280, rowH = 78, top = 104, H = top + CLAUSES.length * rowH + 60;
  const x0 = 700, x1 = 1600, mid = (x0 + x1) / 2, span = (x1 - x0) / 2, MAX = 0.70;
  const VX = 1690;                    // verdict column
  const X = (d) => mid + (d / MAX) * span;
  let s = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">`;
  s += `<text x="0" y="24" fill="#8d8880" font-size="17" letter-spacing="2.2">PLOTTED: THE EFFECT IN THE PREDICTED DIRECTION = dir x CLIFF'S DELTA. The audit's own signed d is printed beside every row.</text>`;
  s += `<text x="${mid - 20}" y="70" fill="#e0553f" font-size="21" text-anchor="end" font-weight="700">&#8592; BACKWARDS</text>`;
  s += `<text x="${mid + 20}" y="70" fill="#6dc98a" font-size="21" font-weight="700">AS TIM PREDICTED &#8594;</text>`;
  const yBot = top + CLAUSES.length * rowH + 6;
  for (const d of [-0.2, 0.2])
    s += `<line x1="${X(d)}" y1="${top - 18}" x2="${X(d)}" y2="${yBot}" stroke="#e0b25f" stroke-width="2" stroke-dasharray="7 6"/>`;
  s += `<line x1="${X(0)}" y1="${top - 18}" x2="${X(0)}" y2="${yBot}" stroke="#4a4a56" stroke-width="2"/>`;
  s += `<text x="${mid}" y="${yBot + 34}" fill="#e0b25f" font-size="19" text-anchor="middle">the dashed lines are |d| = 0.20 &#8212; the bar, committed before the first run and never moved</text>`;
  CLAUSES.forEach((c, i) => {
    const y = top + i * rowH + rowH / 2;
    const v = c.dir * c.cliff;
    const sup = Math.abs(v) >= 0.2 && v > 0, con = Math.abs(v) >= 0.2 && v < 0;
    const col = sup ? '#6dc98a' : con ? '#e0553f' : '#8f8a82';
    s += `<text x="0"   y="${y + 7}" fill="#e9e7e3" font-size="23" font-weight="700">${c.h}</text>`;
    s += `<text x="52"  y="${y + 7}" fill="#a8a49c" font-size="21">${c.mat}</text>`;
    s += `<text x="278" y="${y + 7}" fill="#e9e7e3" font-size="21">${c.text}</text>`;
    s += `<rect x="${Math.min(X(0), X(v))}" y="${y - 16}" width="${Math.abs(X(v) - X(0))}" height="32" fill="${col}" opacity="${sup || con ? 0.92 : 0.45}" rx="3"/>`;
    const tx = v > 0 ? X(v) + 12 : X(v) - 12;
    s += `<text x="${tx}" y="${y + 8}" fill="${col}" font-size="22" font-family="Consolas,monospace" text-anchor="${v > 0 ? 'start' : 'end'}">${v > 0 ? '+' : ''}${v.toFixed(4)}</text>`;
    s += `<text x="${VX}" y="${y - 4}" fill="${col}" font-size="20" font-weight="700">${sup ? 'SUPPORTED' : con ? 'CONTRADICTED' : 'NULL &#8212; under the bar'}</text>`;
    s += `<text x="${VX}" y="${y + 20}" fill="#7e7a73" font-size="16" font-family="Consolas,monospace">COLOUR.txt Cliff d ${c.cliff > 0 ? '+' : ''}${c.cliff.toFixed(4)} &#183; ref p50 ${c.refP50} &#183; ours p50 ${c.oursP50}</text>`;
  });
  return s + `</svg>`;
}

const tile = (h, verdict, cls, lines) => `<div class="card" style="flex:1">
  <div class="kick">${h}</div><div class="big ${cls}">${verdict}</div>
  ${lines.map(l => `<div style="margin-top:10px;font-size:20px;line-height:1.45">${l}</div>`).join('')}
</div>`;

function sheet1() {
  const ss = '../PLATE-SAMESCALE-2X.png';
  return `<!doctype html><html><head>${head('COLOUR VERDICT')}</head><body><div class="page" style="width:2400px">

  <div style="display:flex;justify-content:space-between;align-items:flex-end">
    <div><h1>COLOUR AUDIT &#183; THE VERDICT, AS FRAMES</h1>
      <div class="sub">Ours against the reference, per material &#183; judged <b>DOTS-OFF</b> &#183; the two boards shown at ONE cell scale</div></div>
    <div class="src mono" style="text-align:right">run ${RUN}<br>
      every number marked ${TAG_M} is copied from output/colour/COLOUR.txt<br>
      PREREG sha256 15a17795&#8230;e815dbe (committed 99b37ff) &#183; METHOD rev 2 sha256 4ae55474&#8230;</div>
  </div>
  <div class="rule"></div>

  <div style="display:flex;gap:24px">
    ${tile('H1 &#183; LAVA BODY', 'NULL', 'null', [
      '<b class="sup">&#10003;</b> redder &#8212; <b>SUPPORTED</b>, <span class="mono">d &#8722;0.5646</span>. The largest clean effect in the run.',
      '<b>&#9675;</b> more saturated &#8212; <b>NULL</b>, <span class="mono">d +0.1461</span>. Right direction, under the bar.'])}
    ${tile('H2 &#183; LAVA CAUSTICS', 'VOID', 'void', [
      '<b class="bad">&#10007;</b> more yellow &#8212; <b class="bad">BACKWARDS</b>, <span class="mono">d &#8722;0.5838</span>. The reference&#8217;s caustics are <b>REDDER</b> than ours: h&#697; <span class="mono">16.14</span> against our <span class="mono">20.90</span>.',
      '<b class="bad">&#10007;</b> brighter &#8212; <b class="bad">also backwards</b>, <span class="mono">d &#8722;0.1598</span>, under the bar. On the numbers alone H2 reads <b class="bad">CONTRADICTED</b>; it is VOID because that hue axis failed the R5-C monotonicity check by 0.0015.'])}
    ${tile('H3 &#183; STONE TOP', 'NULL', 'null', [
      '<b class="sup">&#10003;</b> lighter &#8212; <b>SUPPORTED</b>, <span class="mono">d +0.2368</span> (on STONE (ALL): <span class="mono">+0.3745</span>).',
      '<b>&#9675;</b> cooler &#8212; <b>NULL</b>, <span class="mono">d &#8722;0.1721</span>. Right direction, under the bar.'])}
  </div>
  <div class="src" style="margin-top:10px"><b class="sup">&#10003;</b> clause landed &#183; <b>&#9675;</b> NULL, under the 0.20 bar &#183; <b class="bad">&#10007;</b> points the wrong way. A hypothesis is SUPPORTED only if <b>BOTH</b> its clauses are.</div>

  <div class="card" style="margin-top:22px;border-color:#4a4a56;background:#15151b">
    <div style="display:flex;gap:34px;align-items:center">
      <div style="white-space:nowrap;font-size:34px;font-weight:800;line-height:1.15">NO CORRECTION IS PROPOSED<br>FOR ANY MATERIAL</div>
      <div style="font-size:21px;line-height:1.45">
        Not for LAVA BODY, not for LAVA CAUSTICS, not for STONE TOP, not for CRACK GLOW. <span class="mono src">(PROPOSALS.txt)</span><br>
        <b>THERE IS THEREFORE NO &#8220;AFTER&#8221; ON THIS SHEET.</b> Nothing was applied, nothing under <span class="mono">js/</span> was touched, and no speculative
        grade has been previewed here &#8212; inventing one would misrepresent the round. The bar was a Cliff&#8217;s-&#948; of <b>0.20</b> on <b>both</b> clauses,
        committed before the first run and never moved.
      </div>
    </div>
  </div>

  <div class="sec">
    <div class="kick">1 &#183; what was compared</div>
    <h2>THE TWO BOARDS, ONE CELL SCALE, DOTS-OFF</h2>
    <div class="note" style="margin-bottom:16px">The audit&#8217;s own plate <span class="mono">PLATE-SAMESCALE-2X.png</span>, unmodified. Ours is box-downsampled in linear light by
      <span class="mono">1.0495</span> to the reference&#8217;s cited cell scale (<span class="mono">PXT = 50 px/tile</span> ${TAG_C} <span class="mono">tilemock2/metric.mjs:9</span>, against our
      measured <span class="mono">52.473</span> device px ${TAG_M}); both panels are then nearest-neighbour &#215;2 <span class="mono">(colour.mjs:925-929)</span>.</div>

    <div class="wrap" style="width:${SS.w}px;height:${SS.h}px">
      <img class="plate" src="${ss}" width="${SS.w}" height="${SS.h}">
      <div class="call" style="left:12px;top:12px;width:420px"><b>REFERENCE</b> &#183; <span class="mono">characterpacman/map new.jpg</span> 1280&#215;720, <b>NOT resampled</b> ${TAG_M}.
        This panel is the <b>430&#215;300 window at (380,250)</b> of it, &#215;2 &#8212; not the whole board. The whole board is on SHEET 3.</div>
      <div class="call" style="left:${SS.oursX + 12}px;top:12px;width:420px"><b>OURS</b> &#183; dots-off <b>by render</b> &#8212; <span class="mono">COIN.draw()</span> reads false. <span class="mono">RECESS_M 0.420</span> ${TAG_M}.
        This panel is the <b>centre 430&#215;300</b> of our downsampled board, &#215;2 &#8212; not the whole board.</div>

      <div class="call callk" style="left:26px;top:378px;width:452px">
        <b>THE REFERENCE&#8217;S COINS ARE STILL IN THIS PICTURE.</b> They are baked into the jpg and cannot be turned off, so the audit
        <b>masked</b> them instead &#8212; 627 dots, 7 px dilation, <b>21.28% of the reference ROI</b> excluded from every number ${TAG_M}.
        The two sides are coin-free by <b>DIFFERENT mechanisms</b>, and the audit states that rather than smoothing it over.
      </div>
      ${leader(478, 452, 550, 514)}
      <div class="dot" style="left:552px;top:518px"></div>

      ${leader(SS.oursX + 660, 262, SS.oursX + 500, 300)}
      <div class="call" style="left:${SS.oursX + 660}px;top:224px;width:190px">avatar box is knocked out of our ROI <span class="mono">dflib.mjs:45</span></div>
      <div class="dot" style="left:${SS.oursX + 500}px;top:302px"></div>

      <div class="box" style="left:${SS.refX + CROP.ref[0]}px;top:${CROP.ref[1]}px;width:${CROP.w}px;height:${CROP.h}px"></div>
      <div class="boxlab" style="left:${SS.refX + CROP.ref[0]}px;top:${CROP.ref[1] - 24}px">CROP A</div>
      <div class="box" style="left:${SS.oursX + CROP.ours[0]}px;top:${CROP.ours[1]}px;width:${CROP.w}px;height:${CROP.h}px"></div>
      <div class="boxlab" style="left:${SS.oursX + CROP.ours[0]}px;top:${CROP.ours[1] + CROP.h}px;border-radius:0 0 3px 3px">CROP B</div>
    </div>
    <div class="cap">CROP A and CROP B are opened at a further &#215;2 on <b>SHEET-COLOUR-2-STRUCTURE.png</b>. ROI: ours 93.39% of frame, ref 48.80% ${TAG_M}.</div>
  </div>

  <div class="sec">
    <div class="kick">2 &#183; the six clauses, every one of them</div>
    <h2>WHAT LANDED AND WHAT DID NOT</h2>
    ${ladderSvg()}
  </div>

  <div class="sec" style="margin-top:16px">
    <table>
      <tr><th>hyp</th><th>material</th><th>clause</th><th>axis</th><th style="text-align:right">ref p50</th><th style="text-align:right">ours p50</th><th style="text-align:right">d(med)</th><th style="text-align:right">Cliff d</th><th>clause verdict</th><th>hypothesis</th></tr>
      ${CLAUSES.map((c, i) => {
        const col = c.v === 'SUPPORTED' ? 'sup' : c.v === 'VOID-BY-CONTROL' ? 'void' : 'null';
        const hv = c.h === 'H2' ? '<span class="void">VOID</span>' : '<span class="null">NULL</span>';
        return `<tr>
          <td><b>${c.h}</b></td><td>${c.mat}</td><td>${c.text}</td><td class="mono">${c.axis}</td>
          <td class="num">${c.refP50}</td><td class="num">${c.oursP50}</td><td class="num">${c.dmed}</td>
          <td class="num ${col}">${c.cliff > 0 ? '+' : ''}${c.cliff.toFixed(4)}</td>
          <td class="${col}"><b>${c.v}</b></td>
          ${i % 2 === 0 ? `<td rowspan="2" style="font-size:26px"><b>${hv}</b></td>` : ''}</tr>`;
      }).join('')}
    </table>
    <div class="cap">Cliff&#8217;s delta of REF against OURS ${TAG_M} COLOUR.txt step 7. n is millions of px, so no p-value is quoted &#8212; one would be &#8220;significant&#8221; for any difference at all.</div>
  </div>

  <div class="sec">
    <div class="kick">3 &#183; the pattern, labelled for what it is</div>
    <div class="amb">
      <div style="font-size:27px;font-weight:700;margin-bottom:10px">HYPOTHESIS-GENERATING, <span style="color:#e0553f">NOT CONFIRMATORY</span></div>
      <div style="font-size:21px;line-height:1.5">
        <b>Four of the six clauses point in the direction Tim predicted</b>, and <b>three clauses sit at 0.146 / 0.160 / 0.172</b> &#8212; just under the 0.20 bar.
        That near-miss pattern was <b>NOT pre-registered</b>, so it may not be scored and it may not grade a material. It is a reason to write a sharper
        prereg, not a reason to move a colour.<br><br>
        <b>The two clauses that point backwards are both of H2&#8217;s</b>, and that is the one real miss: the reference&#8217;s caustics are
        <b class="bad">REDDER</b> than ours (h&#697; <span class="mono">16.14</span> vs <span class="mono">20.90</span>, Cliff d <span class="mono">&#8722;0.5838</span>), not more yellow &#8212; and the reference&#8217;s caustics are
        <b class="bad">DARKER</b> than ours, not brighter (<span class="mono">Ylin 0.2494</span> vs <span class="mono">0.2620</span>). H2 is VOID rather than CONTRADICTED only because its hue axis failed
        the R5-C monotonicity check by <span class="mono">0.0015</span> &#8212; the committed rule applied as written. <b>Nothing is hidden by that void; the measurement stands.</b>
      </div>
    </div>
  </div>

  <div class="sec">
    <div class="ok"><div style="font-size:22px;line-height:1.5">
      <b>THE INSTRUMENT WAS PROVEN BEFORE THE VERDICT WAS READ.</b> CTRL-HARD separated on all four pre-registered materials &#183;
      CTRL-MILD separated on all four &#183; the must-pass NULL control (each material split against itself) passed on all six, max |Cliff d|
      <span class="mono">0.0029</span> ${TAG_M} &#8212; so the instrument does not manufacture a difference. <b>THE RUN COUNTS.</b>
      The two aux rows this instrument added are reported both ways: STONE FACE fails CTRL-MILD on luminance (<span class="mono">0.1228</span>) because 8-bit
      quantisation swallows the perturbation in the deep shadows. <b>No hypothesis is scored on STONE FACE.</b>
    </div></div>
  </div>

  <div class="rule"></div>
  <div class="src">SHEET 1 of 3 &#183; generated by output/colour/sheet/sheet.mjs, a compositor &#8212; it measures nothing and applies nothing.
    Sources: COLOUR.txt (verdicts, distributions, controls) &#183; PROPOSALS.txt (no correction proposed) &#183; PLATE-SAMESCALE-2X.png (the plate) &#183; colour.mjs:925-929 (the plate&#8217;s geometry).
    ${TAG_N} on this sheet: only the two amber crop rectangles.</div>
  </div></body></html>`;
}

/* ══════════════ SHEET 2 — WHAT IS ACTUALLY VISIBLE ══════════════ */
function percentileSvg() {
  const W = 1180, H = 372, x0 = 92, x1 = W - 40, HI = 22;
  const X = (v) => x0 + (v / HI) * (x1 - x0);
  const rows = [{ k: 'REF', y: 126, d: LSTAR.ref, c: '#7fb0d3' }, { k: 'OURS', y: 226, d: LSTAR.ours, c: '#e0b25f' }];
  let s = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">`;
  s += `<text x="0" y="22" fill="#8d8880" font-size="17" letter-spacing="2">STONE (ALL) &#183; L* &#183; p05 &#8212; p25 &#8212; p50 &#8212; p75 &#8212; p95, DRAWN FROM COLOUR.txt STEP 6</text>`;
  for (let v = 0; v <= HI; v += 2) {
    s += `<line x1="${X(v)}" y1="60" x2="${X(v)}" y2="296" stroke="#23232b" stroke-width="1"/>`;
    s += `<text x="${X(v)}" y="330" fill="#7e7a73" font-size="17" text-anchor="middle">${v}</text>`;
  }
  s += `<text x="${x1}" y="${H - 4}" fill="#7e7a73" font-size="17" text-anchor="end">L*   (0 = black)</text>`;
  for (const r of rows) {
    s += `<text x="0" y="${r.y + 7}" fill="${r.c}" font-size="23" font-weight="700">${r.k}</text>`;
    s += `<line x1="${X(r.d.p05)}" y1="${r.y}" x2="${X(r.d.p95)}" y2="${r.y}" stroke="${r.c}" stroke-width="3"/>`;
    for (const p of ['p05', 'p95']) s += `<line x1="${X(r.d[p])}" y1="${r.y - 14}" x2="${X(r.d[p])}" y2="${r.y + 14}" stroke="${r.c}" stroke-width="3"/>`;
    s += `<rect x="${X(r.d.p25)}" y="${r.y - 22}" width="${X(r.d.p75) - X(r.d.p25)}" height="44" fill="${r.c}" opacity=".3" stroke="${r.c}" stroke-width="2" rx="3"/>`;
    s += `<line x1="${X(r.d.p50)}" y1="${r.y - 22}" x2="${X(r.d.p50)}" y2="${r.y + 22}" stroke="${r.c}" stroke-width="4"/>`;
    s += `<text x="${X(r.d.p05)}" y="${r.y - 30}" fill="${r.c}" font-size="19" font-family="Consolas,monospace" text-anchor="middle">p05 ${r.d.p05.toFixed(2)}</text>`;
    s += `<text x="${X(r.d.p50)}" y="${r.y + 40}" fill="#a8a49c" font-size="17" font-family="Consolas,monospace" text-anchor="middle">p50 ${r.d.p50.toFixed(2)}</text>`;
  }
  const a = X(LSTAR.ours.p05), b = X(LSTAR.ref.p05), yb = 292;
  s += `<line x1="${a}" y1="${yb}" x2="${b}" y2="${yb}" stroke="#e0553f" stroke-width="3"/>`;
  s += `<line x1="${a}" y1="${yb - 8}" x2="${a}" y2="${yb + 8}" stroke="#e0553f" stroke-width="3"/>`;
  s += `<line x1="${b}" y1="${yb - 8}" x2="${b}" y2="${yb + 8}" stroke="#e0553f" stroke-width="3"/>`;
  s += `<text x="${b + 14}" y="${yb + 7}" fill="#e0553f" font-size="19" font-weight="700">a near-black tail the reference never reaches</text>`;
  return s + `</svg>`;
}

function barsSvg(title, unit, a, b, sub) {
  const W = 940, H = 214, x0 = 96, x1 = W - 330, MAX = Math.max(a, b) * 1.1;
  const X = (v) => x0 + (v / MAX) * (x1 - x0);
  let s = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">`;
  s += `<text x="0" y="20" fill="#8d8880" font-size="17" letter-spacing="1.6">${title}</text>`;
  for (const r of [{ k: 'REF', v: a, y: 74, c: '#7fb0d3' }, { k: 'OURS', v: b, y: 140, c: '#e0b25f' }]) {
    s += `<text x="0" y="${r.y + 8}" fill="${r.c}" font-size="22" font-weight="700">${r.k}</text>`;
    s += `<rect x="${x0}" y="${r.y - 20}" width="${X(r.v) - x0}" height="40" fill="${r.c}" opacity=".85" rx="3"/>`;
    s += `<text x="${X(r.v) + 12}" y="${r.y + 9}" fill="${r.c}" font-size="24" font-family="Consolas,monospace">${r.v.toFixed(r.v >= 10 ? 1 : 2)}${unit}</text>`;
  }
  s += `<text x="0" y="${H - 6}" fill="#7e7a73" font-size="16" font-family="Consolas,monospace">${sub}</text></svg>`;
  return s;
}

/* crop from a source image: rect in SOURCE px, k = pre-scale applied to the source, zoom = display zoom */
function cropBox(src, x, y, w, h, imgW, imgH, zoom, k = 1) {
  const z = zoom * k;
  return `<div class="crop" style="width:${Math.round(w * zoom)}px;height:${Math.round(h * zoom)}px">
    <img src="${src}" width="${Math.round(imgW * z)}" height="${Math.round(imgH * z)}" style="left:${-Math.round(x * z)}px;top:${-Math.round(y * z)}px"></div>`;
}

function sheet2() {
  const ss = '../PLATE-SAMESCALE-2X.png';
  return `<!doctype html><html><head>${head('COLOUR STRUCTURE')}</head><body><div class="page" style="width:2400px">

  <div style="display:flex;justify-content:space-between;align-items:flex-end">
    <div><h1>WHAT IS ACTUALLY VISIBLE</h1>
      <div class="sub">The median colour gaps are small. Where the two boards are far apart is in <b>DISTRIBUTION SHAPE</b> and <b>AREA</b> &#8212; which is why this sheet exists.</div></div>
    <div class="src mono" style="text-align:right">run ${RUN}<br>numbers from COLOUR.txt steps 6 and 8b</div>
  </div>
  <div class="rule"></div>

  <div class="card" style="margin-bottom:30px"><div style="font-size:21px;line-height:1.5">
    <b>WHY A COLOUR HISTOGRAM CANNOT SEE THIS.</b> You can rearrange every pixel in an image and a per-pixel hue/saturation/luminance histogram does not
    move. The gaps below are gaps in <b>how much</b> and in <b>how dark the tail goes</b>, not in what colour the middle is: the median gaps themselves are
    small &#8212; lava-body hue <span class="mono">1.44&#176;</span>, stone-top luminance <span class="mono">Ylin 0.0022</span>, caustics luminance <span class="mono">Ylin 0.0126</span> ${TAG_M}.
  </div></div>

  <div class="grid2">
    <div style="flex:0 0 1180px">
      <div class="kick">A &#183; the near-black tail</div>
      <h2>OUR STONE GOES SOMEWHERE THE REFERENCE&#8217;S NEVER DOES</h2>
      ${percentileSvg()}
      <div class="note"><b>STONE (ALL) L* p05: reference <span class="mono">9.09</span>, ours <span class="mono">0.90</span></b> ${TAG_M}. The middles are close
        (p50 <span class="mono">15.09</span> against <span class="mono">12.79</span>) &#8212; the bottom 5% is not. Ours has a near-black population; the reference has none.
        <span class="src">COLOUR.txt step 6, STONE (ALL), n = ${LSTAR.ref.n} ref / ${LSTAR.ours.n} ours px.</span></div>

      <div class="card" style="margin-top:26px">
        ${barsSvg('CRACK GLOW &#8212; AREA, OF EACH IMAGE&#8217;S OWN ROI', '%', 4.95, 2.54,
          'MEASURED &#183; COLOUR.txt step 6 &#183; ref 22 261 px &#183; ours 53 389 px')}
        <div class="warn" style="font-size:19px;line-height:1.45">
          <b>THIS ONE IS NOT A RESULT.</b> No hypothesis was ever registered for CRACK GLOW &#8212; PREREG:84 lists it as a material to REPORT, not to predict.
          Its class is cut by a luminance threshold that was free to move it, the dot mask removes <b>32.8%</b> of the reference&#8217;s crack-glow pixels, and on
          PLATE-REF-CLASSES.png the class lands mostly on <b>pool rims</b> rather than on the seams the prereg describes. It is shown because it is the
          largest unpredicted area gap in the run. <b>It must not be acted on.</b> <span class="src">(PROPOSALS.txt)</span>
        </div>
      </div>
    </div>

    <div style="flex:1">
      <div class="kick">B &#183; area, not colour</div>
      <h2>THE ONE SHARE THAT IS NOT CLOSE</h2>
      <div class="card">
        ${barsSvg('DARK MORTAR &#8212; STONE FACE AS A SHARE OF STONE (ALL)', '%', 13.7, 36.2,
          'MEASURED &#183; COLOUR.txt 8b &#183; ref 30 668 / 223 855 &#183; ours 527 265 / 1 454 652 &#183; ratio 2.65x')}
        <div class="note" style="margin-top:0;font-size:21px;color:#e9e7e3">Our stone is <b>2.65&#215;</b> as much dark half as the reference&#8217;s. This is the cobble-density
          number in another form and it needed no new instrument &#8212; both figures were already in COLOUR.txt step 6.</div>
        <div class="amb" style="margin-top:16px;font-size:19px;line-height:1.45">
          <b>POST-HOC, NOT PRE-REGISTERED.</b> The audit found this AFTER the hypotheses nulled, so it is a <b>candidate explanation</b> for
          &#8220;it reads different while the numbers say matched&#8221; &#8212; not a finding, and not something to act on from this sheet.
          It is what SHEET 3 makes visible as blue.
        </div>
      </div>

      <div class="card" style="margin-top:26px">
        <div class="kick" style="margin-bottom:6px">and the one that is NOT evidence</div>
        <div style="font-size:20px;line-height:1.45">The audit&#8217;s texture-energy metric <b>must not be quoted</b>: four of its six materials came back between
          <span class="mono">0.94&#215;</span> and <span class="mono">1.09&#215;</span>, and it measures the gradient only <i>within</i> a class while the cobble structure the eye sees lives on the class
          <i>boundaries</i>. The audit reported it as a near-null itself. <span class="src">(COLOUR.txt 8b (1))</span></div>
      </div>
    </div>
  </div>

  <div class="sec">
    <div class="kick">C &#183; the property a colour histogram is blind to</div>
    <h2>THE SAME CELL SCALE, SIDE BY SIDE &#8212; JUDGE IT YOURSELF</h2>
    <div class="note" style="margin-bottom:18px">CROP A and CROP B from SHEET 1, each 400&#215;195 px of <span class="mono">PLATE-SAMESCALE-2X.png</span> opened at a further <b>&#215;2</b>.
      That plate is <b>already</b> nearest-neighbour &#215;2 <span class="mono">(colour.mjs:927-928)</span>, so what you are looking at is <b>&#215;4 of the reference&#8217;s native pixels</b>,
      nearest-neighbour throughout &#8212; blocky on purpose, <b>no pixel is invented</b>. ${TAG_N} the crop rectangles are this file&#8217;s, by a stated rule: the
      interior window with the highest fraction of dark non-molten pixels in each panel, moved clear of the reference&#8217;s coin causeway and of our avatar.
      CROP B <i>is</i> that argmax (0.908); every one of the reference&#8217;s top windows sits on the causeway, so CROP A is the best coin-light window instead.</div>

    <div class="grid2">
      <div>
        <div class="pill" style="background:#1a2430;color:#7fb0d3;margin-bottom:10px">CROP A &#183; REFERENCE &#183; &#215;2 of the plate</div>
        ${cropBox(ss, SS.refX + CROP.ref[0], CROP.ref[1], CROP.w, CROP.h, SS.w, SS.h, CROP.zoom)}
        <div class="cap">Few, large cobbles &#8212; a wall reads two or three stones across &#8212; and the seams between them <b>glow</b>.</div>
      </div>
      <div>
        <div class="pill" style="background:#2b2416;color:#e0b25f;margin-bottom:10px">CROP B &#183; OURS &#183; &#215;2 of the plate &#183; dots-off</div>
        ${cropBox(ss, SS.oursX + CROP.ours[0], CROP.ours[1], CROP.w, CROP.h, SS.w, SS.h, CROP.zoom)}
        <div class="cap">Many, smaller cobbles across the same physical width, and the seams between them are <b>dark</b> &#8212; the 36.2% of panel B, seen.</div>
      </div>
      <div style="flex:1;min-width:520px">
        <div class="amb" style="font-size:21px;line-height:1.5">
          <b>WHAT IS CLAIMED HERE, AND WHAT IS NOT.</b><br><br>
          Three eyes independently reported off this plate that our cobbles read as <b>pebbles</b> where the reference has <b>large cracked slabs</b>.
          The two crops are put here so he can judge that claim from the frames instead of taking it.<br><br>
          <b>NO NUMBER IS PUT ON IT HERE. A separate stone-scale round is measuring it right now.</b><br><br>
          What <i>is</i> measured, and is visible in the same two crops, is the mortar: <b>36.2% of our stone is the dark half against the
          reference&#8217;s 13.7%</b> ${TAG_M} &#8212; and even that is post-hoc, so it is a candidate, not a finding.
        </div>
      </div>
    </div>
  </div>

  <div class="rule"></div>
  <div class="src">SHEET 2 of 3 &#183; every figure is drawn from numbers already in COLOUR.txt; nothing on this sheet was re-measured.
    No correction is proposed, previewed or implied by any panel here.</div>
  </div></body></html>`;
}

/* ══════════════ SHEET 3 — WHAT THE INSTRUMENT LOOKED AT ══════════════ */
function sheet3() {
  const RW = 1180, RH = Math.round(720 * RW / 1280);   // ref plates at 92.2%
  const OK = 0.52;                                      // our plates at 52%
  const OW = Math.round(1131 * OK), OH = Math.round(1989 * OK);
  const CW = 0.30, CWW = Math.round(1131 * CW), CHH = Math.round(1989 * CW);
  return `<!doctype html><html><head>${head('COLOUR WHAT WAS MEASURED')}</head><body><div class="page" style="width:2560px">

  <div style="display:flex;justify-content:space-between;align-items:flex-end">
    <div><h1>WHAT THE INSTRUMENT ACTUALLY LOOKED AT</h1>
      <div class="sub">The class masks, the dot mask and the two must-fail controls &#8212; the audit&#8217;s own plates, byte-unmodified.</div></div>
    <div class="src mono" style="text-align:right">run ${RUN}<br>plates: output/colour/PLATE-*.png</div>
  </div>
  <div class="rule"></div>

  <div class="card" style="margin-bottom:26px"><div style="font-size:21px;line-height:1.5">
    <b>LEGEND</b> &#8212; <span style="color:#ff4a2a">&#9632; RED</span> lava body &#183;
    <span style="color:#ffe14a">&#9632; YELLOW</span> caustics &#183;
    <span style="color:#ff5ce0">&#9632; MAGENTA</span> crack glow &#183;
    <span style="color:#3ec93e">&#9632; GREEN</span> stone top &#183;
    <span style="color:#4a5cff">&#9632; BLUE</span> stone face, the dark mortar &#183;
    untinted = dot-masked or outside the ROI. <span class="src">(COLOUR.txt step 9)</span><br>
    <b>THE BLUE IS SHEET 2&#8217;S MORTAR SHARE MADE VISIBLE:</b> thin blue seams on the reference, blue speckle right through ours &#8212; 13.7% against 36.2% ${TAG_M}.
  </div></div>

  <div class="grid2">
    <div>
      <div class="kick">reference &#183; 1280&#215;720 &#183; shown at 92% ${TAG_N}</div>
      <div class="cap" style="margin-bottom:8px">PLATE-REF-RAW.png &#8212; as decoded by the same Chrome that rendered ours, never resampled</div>
      <img class="plate" src="../PLATE-REF-RAW.png" width="${RW}" height="${RH}">
      <div class="cap" style="margin:18px 0 8px">PLATE-REF-CLASSES.png &#8212; the classes every number was read from</div>
      <img class="plate" src="../PLATE-REF-CLASSES.png" width="${RW}" height="${RH}">
      <div class="cap" style="margin:18px 0 8px">PLATE-REF-DOTMASK.png &#8212; GREEN is what the dot mask removed: 627 dots, 7 px dilation, <b>21.28% of the ROI</b> ${TAG_M}.
        It costs STONE TOP 27.3% of its pixels and CRACK GLOW 32.8% &#8212; and the audit re-scored every verdict at radius 0, 2, 4, 6, 7 and 8 to prove none of them moved with it.</div>
      <img class="plate" src="../PLATE-REF-DOTMASK.png" width="${RW}" height="${RH}">
    </div>

    <div style="flex:1">
      <div class="kick">ours &#183; 1131&#215;1989 device px &#183; shown at 52% ${TAG_N}</div>
      <div class="grid2" style="gap:18px">
        <div><div class="cap" style="margin-bottom:8px">PLATE-OURS-RAW-DOTSOFF.png &#183; RECESS_M 0.420</div>
          <img class="plate" src="../PLATE-OURS-RAW-DOTSOFF.png" width="${OW}" height="${OH}"></div>
        <div><div class="cap" style="margin-bottom:8px">PLATE-OURS-CLASSES.png</div>
          <img class="plate" src="../PLATE-OURS-CLASSES.png" width="${OW}" height="${OH}"></div>
      </div>

      <div style="margin-top:30px">
        <div class="kick">the mortar, at 1.6&#215;, both at the reference&#8217;s cell scale</div>
        <div class="note" style="margin:0 0 12px">Ours pre-scaled by <span class="mono">50 / 52.473 = 0.953</span> ${TAG_N} &#8212; that ratio is the audit&#8217;s own (COLOUR.txt step 3) &#8212; so the two crops sit at one cell scale.</div>
        <div class="grid2">
          <div>
            <div class="pill" style="background:#1a2430;color:#7fb0d3;margin-bottom:8px">REF classes</div>
            ${cropBox('../PLATE-REF-CLASSES.png', CLS.refRect[0], CLS.refRect[1], CLS.refRect[2], CLS.refRect[3], 1280, 720, CLS.zoom)}
            <div class="cap">Blue = thin seams between big green slabs.<br><b>The dark brown discs are the masked coins</b> &#8212; untinted because they are excluded from every number, not because they are a material.</div>
          </div>
          <div>
            <div class="pill" style="background:#2b2416;color:#e0b25f;margin-bottom:8px">OURS classes</div>
            ${cropBox('../PLATE-OURS-CLASSES.png', CLS.oursRect[0], CLS.oursRect[1], CLS.oursRect[2], CLS.oursRect[3], 1131, 1989, CLS.zoom, CLS.k)}
            <div class="cap">Blue right through the surface &#8212; every cobble carries its own dark seam.</div>
          </div>
        </div>
      </div>

      <div class="card" style="margin-top:30px">
        <div class="kick" style="margin-bottom:8px">the two robustness arms &#8212; both changed nothing</div>
        <div style="font-size:20px;line-height:1.5">
          <b>DOT-MASK SENSITIVITY.</b> Every verdict re-scored at dilation radius 0, 2, 4, 6, 7 and 8 &#8212; masked area 2.29% to 25.30% of the reference ROI.
          <b>H1 NULL, H2 CONTRADICTED, H3 NULL at every radius</b> ${TAG_M}. If a verdict had moved with the mask, the mask would have been the finding rather than the board.<br><br>
          <b>SCALE SENSITIVITY.</b> Ours box-downsampled in linear light by 1.0495 to 1078&#215;1895 and every verdict re-scored against the same reference:
          <b>all three unchanged</b> ${TAG_M}. Our device scale is pinned at 3, so re-grabbing at another scale would have been an unpinned instrument.
        </div>
      </div>

      <div class="card" style="margin-top:22px">
        <div class="kick" style="margin-bottom:8px">the one pre-registered item this round did not deliver</div>
        <div style="font-size:20px;line-height:1.5">
          <b>TIM&#8217;S CROP &#8212; NOT RUN.</b> No crop file exists anywhere in the repository (looked for <span class="mono">swoobah-man/input/crop/</span>).
          <b>Nothing is blocked:</b> PREREG:109-110 makes the full-reference arm mandatory and forbids any target being written from a crop, so every number
          above is already the ruler. What is lost is only the <b>delta</b> &#8212; how much brighter than the image average the thing his eye was on actually reads.
          No crop region was guessed, because a guessed crop would answer his own caveat with a number he never looked at.
          Drop the file in and <span class="mono">colour.mjs</span> detects it on the next run.
        </div>
      </div>
    </div>
  </div>

  <div class="sec">
    <div class="kick">the two must-fail controls &#8212; run THIS run, never carried over</div>
    <h2>WHY THE RUN COUNTS &#8212; AND THE ONE CHECK THAT DID NOT PASS</h2>
    <div class="grid2" style="margin-top:14px">
      <div><div class="cap" style="margin-bottom:8px">PLATE-CTRL-HARD.png &#8212; proves the CLASSIFIER has sight</div>
        <img class="plate" src="../PLATE-CTRL-HARD.png" width="${CWW}" height="${CHH}"></div>
      <div><div class="cap" style="margin-bottom:8px">PLATE-CTRL-MILD.png &#8212; proves the DISTRIBUTION COMPARISON has sight</div>
        <img class="plate" src="../PLATE-CTRL-MILD.png" width="${CWW}" height="${CHH}"></div>
      <div style="flex:1">
        <div class="ok" style="font-size:21px;line-height:1.5">
          <b>CTRL-HARD</b> separated on all four pre-registered materials &#8212; three of them by <b>annihilation</b> (the class stops existing on a flat board).<br>
          <b>CTRL-MILD</b> separated on all four.<br>
          <b>THE MUST-PASS NULL CONTROL</b> &#8212; each material of our own frame split into two halves and compared with itself &#8212; passed on all six,
          max |Cliff d| <span class="mono">0.0029</span> against a bar of 0.05. An instrument that manufactured differences would fail this and sail through a must-fail suite alone.<br>
          <b>&#8658; THE RUN COUNTS ON PREREG&#8217;S FOUR MATERIALS.</b>
        </div>
        <div class="warn" style="font-size:21px;line-height:1.5;margin-top:18px">
          <b>AND THE ONE THAT DID NOT.</b> LAVA CAUSTICS / hue came back <b>UPSIDE DOWN</b> on the R5-C monotonicity ladder &#8212;
          |d| <span class="mono">0.5838</span> at t=0 against <span class="mono">0.5823</span> at t=1, a margin of <b>0.0015</b>. That, and only that, is why H2 is <b>VOID</b> rather than CONTRADICTED.
          The audit also discloses that its desaturation control is <b>not hue-preserving</b>, so hue rows of that ladder are confounded by the control itself &#8212;
          and it applied the committed rule anyway rather than rescuing the verdict after the fact.<br><br>
          <b>The aux row that fails:</b> STONE FACE under CTRL-MILD, luminance <span class="mono">0.1228</span> against a bar of 0.20 &#8212; 8-bit quantisation swallows the
          perturbation in the deep shadows. Named, not buried. <b>No hypothesis is scored on STONE FACE.</b>
        </div>
      </div>
    </div>
  </div>

  <div class="rule"></div>
  <div class="src">SHEET 3 of 3 &#183; all eight plates are the audit&#8217;s, byte-unmodified; this sheet only lays them out and labels them.
    ${TAG_N} on this sheet: the display scales (92%, 52%, 30%, 0.953&#215;1.6) and the two class-plate crop rectangles.</div>
  </div></body></html>`;
}

/* ── render ──────────────────────────────────────────────────────────────── */
const SHEETS = [
  { html: 'page-1-verdict.html',   png: 'SHEET-COLOUR-VERDICT.png',     w: 2400, build: sheet1 },
  { html: 'page-2-structure.html', png: 'SHEET-COLOUR-2-STRUCTURE.png', w: 2400, build: sheet2 },
  { html: 'page-3-measured.html',  png: 'SHEET-COLOUR-3-MEASURED.png',  w: 2560, build: sheet3 },
];

const browser = await puppeteer.launch({ executablePath: CHROME, headless: true });
try {
  for (const s of SHEETS) {
    const p = join(HERE, s.html);
    writeFileSync(p, s.build());
    const page = await browser.newPage();
    await page.setViewport({ width: s.w, height: 1200, deviceScaleFactor: 1 });
    await page.goto(pathToFileURL(p).href, { waitUntil: 'networkidle0' });
    await page.evaluate(() => Promise.all(Array.from(document.images).map((i) => i.decode().catch(() => {}))));
    await page.screenshot({ path: join(HERE, s.png), fullPage: true });
    const box = await page.evaluate(() => [document.body.scrollWidth, document.body.scrollHeight]);
    console.log(`${s.png}  ${box[0]}x${box[1]}`);
    await page.close();
  }
} finally {
  await browser.close();
}
