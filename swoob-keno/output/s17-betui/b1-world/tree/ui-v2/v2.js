/* SWOOB KENO · S16 H-v2 · the V2 UI layer (Captain's Chart + sea glass + compass FIRE with the ball ring).
 *
 * UI ONLY. It never decides an outcome, a payout or a timing: it LISTENS to the game's presentation events (js/game.js ui(): swoob:ui) and to
 * the legacy nodes (#balance, #bet, #win, html.turbo), and it ACTS only by click() on the legacy controls (#play #quick #clear #lucky #dec #inc
 * #turbo #auto #layoutDrawerToggle #openInfo), so the round, the autoplay law and the money paths are the shipped ones. The legacy chrome stays
 * in layout (the board fit reads its rects) but is invisible (ui-v2/v2.css). Everything here is keyed on structure (the pick count, the landed
 * count, the hit count), never on the size of a win or a streak (RG-C5): the same sentence form, the same beat, for every result.
 *
 * Reuse from the S16 concepts: B (island) = press state written in the same handler as the tap with an animated release, the one-fixed-beat
 * count end, direction-aware bet-digit roll, reduced motion = instant state; D (flow) = the copy deck (one line, FIRE's consequence sub-line,
 * pay map in money at the current bet, results told in one identical sentence). */
import * as M from '../js/math.js';
import { WAGER_LADDER } from '../js/round.js';

/* ---- module constants (no value is read from a win, a streak or the session) ---- */
const T = Object.freeze({
  SWEEP_STEP_MS: 28,      // result refill: segment k lights k * 28 ms after the first (a ~0.4 s sweep)
  SWEEP_STEP_TURBO_MS: 16,// the same sweep at turbo speed
  ROLL_MS: 200,           // bet digits roll
  END_BEAT_MS: 220,       // the one beat at the final count value
  FLASH_MS: 2600,         // a refused-tap / toggle message, then the line returns
  FLASH_LONG_MS: 6000,    // the auto summary
  LINE_IN_MS: 140,
});
const SEGMENTS = M.DRAW_COUNT;                 // 10 balls = 10 segments at 36 degrees
const doc = document.documentElement;
const $ = id => document.getElementById(id);
const rm = () => doc.dataset.rm === '1';
const params = new URLSearchParams(location.search);
const FACE = params.get('face') === 'light' ? '' : '-deep';   // ?face=light = the plain translucent glass face of the kit
/* S16 I-fire: three FIRE treatments behind ?fire=a|b|c (CSS keys on .v2[data-fire]); the same geometry, ring logic and text for all three.
 *  a = refined + calm (glass breathes), b = alive + tactile (balls load in a cascade, the needle settles and sways), c = b + a click and a glint.
 * The needle is a separate layer only on the deep face (kit/fire-needle-deep.png + the face without it, split by output/s16-ui/I-fire/work/needle.py). */
/* S16 N-helm-juice: the ship's helm is the default FIRE (FIRE_V 'h'); ?fire=a|b|c keep the I-fire treatments reachable for comparison. */
const FIRE_V = /^[abc]$/.test(params.get('fire') || '') ? params.get('fire') : 'h';
const HELM = FIRE_V === 'h';
const NEEDLE = FACE === '-deep' && FIRE_V !== 'a' && !HELM;
/* ---- the helm (S16 N-helm-juice). Every value is a module constant: identical for every press and every round, never read from a win, a
 * bet, a streak or a press count (RG-C5). The idle loop periods, glow strengths and colours are CSS vars on .v2 (ui-v2/v2.css, "helm tuning").
 * KIT = the ONE path to the helm sprites (same names, canvases and pivots in both rounds). Round 2 adds optional extras (a warm back glow,
 * a brighter face for the idle pulse, an ember sprite); KIT_X says whether the kit has them, so a kit swap stays this one line. */
const H = Object.freeze({
  KIT: params.get('helmkit') === 'l1' ? 'ui-v2/helm-l1/' : 'ui-v2/helm-l2/',   // L2-helm (round 2) by default; ?helmkit=l1 = round 1 for comparison
  SPIN_MS: 760, SPIN_TURBO_MS: 520,   // FIRE: one full counter-clockwise turn of the wheel with a spring settle
  STEP_MS: 300, STEP_TURBO_MS: 170,   // per landing: the wheel steps one handle (36 deg) with a small overshoot
  POP_MS: 420,                        // release of a press that fired: squash -> stretch -> settle
  FLASH_MS: 240,                      // the glass face flash on FIRE (local to the button, once per round)
  WAVE_MS: 420,                       // one thin ring that leaves the hub on FIRE
  SPARK_MS: 520, SPARKS: 8,           // embers on FIRE: 8 pooled, fixed angles and distances, then hidden again
  FLARE_MS: 280,                      // the orb that just fired flares and goes dark
  COUNT_POP_MS: 200,                  // the balls-left number pops on every landing
  VIBRATE_MS: 12,                     // one short haptic on a press that fires (where supported; never under reduced motion)
  W_MIN: 100, W_MAX: 118, GAP: 4,     // phone wheel tip-to-tip (css px) fitted between the chart and the BET row with GAP px each side
  FIRE_MID: 0.97,                     // S16 O-board8b: the FIRE button's visible size for the lift = the mean of its resting scale (.94, arm off) and its armed scale (1), so the gap below the chart is within 2 px of the gap above the board in both states
  CHART_CLEAR: 0.14,                  // the chart scroll's painted edge sits 14 % of its height above its box bottom (measured: 9.4 of 65 css)
});

const fmtX = bps => `${bps / 10_000n}${bps % 10_000n ? '.' + String(bps % 10_000n).padStart(4, '0').replace(/0+$/, '') : ''}x`;   // S16 O-risk: exact multiplier (cells sit on the 0.01x grid)
const fmt = micro => { const neg = micro < 0n; const a = neg ? -micro : micro; return `${neg ? '−' : ''}${a / 1_000_000n}.${((a % 1_000_000n) / 10_000n).toString().padStart(2, '0')}`; };
const fmtChip = micro => {   // S16 O-risk F1: the chip shows the EXACT amount up to 999 999.99 (the top bet 100.00 x the 1000x top = 100 000.00 used to print "100.0k"); only a bigger amount compacts, in BigInt (no float)
  if (micro < 1_000_000_000_000n) return fmt(micro);
  const tenths = micro / 100_000_000_000n;
  return `${tenths / 10n}.${tenths % 10n}M`;
};
const KIT_X = /helm-l2\/$/.test(H.KIT);
const turboOn = () => doc.classList.contains('turbo');
const isPhone = () => matchMedia('(max-width: 1023px) and (orientation: portrait)').matches;

/* S16 O-risk: the risk selector's labels (same order as M.RISKS). Copy only; the tables live in js/math.js. */
const RISK_LABEL = Object.freeze({ classic: 'Classic', low: 'Low', medium: 'Medium', high: 'High' });

/* ---- state mirrored from the game's events ---- */
const S = {
  picks: [], wager: WAGER_LADDER[3], low: false, busy: false, hold: false, canPlay: false, auto: false, autoPlayed: 0, autoPlanned: 0, plannedRounds: 0,
  lucky: 0, canQuick: false, canClear: false, canStep: false, canTurbo: false, canAuto: false,
  risk: M.DEFAULT_RISK, canRisk: false,   // S16 O-risk: mirrored from the game's state event (the round machine owns it)
  mode: 'idle',           // idle | firing | result
  shot: 0, landed: 0, hits: 0, result: null, lastKey: '', played: false, flash: '', chartKey: '',
};

/* ---- build ---- */
const ICON_MENU = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" stroke="#fff" stroke-width="2.6" stroke-linecap="round" fill="none"/></svg>';
/* the ball ring, S16 I-fire: a hairline brass track hugging the glass (orbit r 91 on a 200 box, the glass is r 80) with 10 pearl balls in small
 * sockets; .lit = the game's ring logic (one goes out per real landing), .ld = presentation only (b/c: unloaded while nothing is picked). */
function ringSVG() {
  const R = 91, rad = d => d * Math.PI / 180;
  const pt = deg => [100 + R * Math.sin(rad(deg)), 100 - R * Math.cos(rad(deg))].map(v => +v.toFixed(2));
  let s = '<svg class="fd-ring" viewBox="0 0 200 200" aria-hidden="true" focusable="false"><defs>' +
    '<linearGradient id="v2brass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffe7a8"/><stop offset=".45" stop-color="#d7a651"/><stop offset="1" stop-color="#7a4a12"/></linearGradient>' +
    '<radialGradient id="v2glow"><stop offset="0" stop-color="#9ff8ff" stop-opacity=".9"/><stop offset=".5" stop-color="#38e8f4" stop-opacity=".42"/><stop offset="1" stop-color="#38e8f4" stop-opacity="0"/></radialGradient>' +
    '<radialGradient id="v2ball" cx=".36" cy=".3" r=".78"><stop offset="0" stop-color="#fff"/><stop offset=".5" stop-color="#e9f9fb"/><stop offset="1" stop-color="#86c4cf"/></radialGradient></defs>' +
    `<circle class="fd-track" cx="100" cy="100" r="${R}" fill="none" stroke="url(#v2brass)" stroke-width="2.6"/>` +
    `<circle cx="100" cy="100" r="${R}" fill="none" stroke="#02161d" stroke-opacity=".35" stroke-width="1" transform="translate(.6 .9)"/>`;
  for (let k = 0; k < SEGMENTS; k++) {
    const [cx, cy] = pt(k * 36);
    s += `<g class="seg on" data-k="${k}" style="--c:${k * 34}ms"><circle cx="${cx}" cy="${cy}" r="6.4" fill="#04161d" fill-opacity=".86" stroke="url(#v2brass)" stroke-width="1.5"/>` +
      `<g class="lit"><g class="ld"><circle cx="${cx}" cy="${cy}" r="11" fill="url(#v2glow)"/><circle class="ball" cx="${cx}" cy="${cy}" r="5.6" fill="url(#v2ball)"/></g></g></g>`;
  }
  return s + '</svg>';
}
/* the helm: static glow, then the wheel (sway > spin > step rotate the rim + 10 handles; the rim light and the drop shadow stay fixed so the light
 * never turns), the glass face in a brass hub, the text, and the FIRE beat layers (flash, wave, embers). Handle k sits at k*36 deg; .seg/.lit/.ld
 * keep the I-fire ring logic and hooks exact (.seg.on = loaded; one goes out per real landing). */
function helmHTML() { return helmHTML0().replace(/<img /g, LOOK_N_LAZY); }   // B1: look N never shows the helm (ui-s17/look-n.css hides it); lazy = a hidden img is never fetched
const LOOK_N_LAZY = document.documentElement.dataset.look === 'n' ? '<img loading="lazy" ' : '<img ';
function helmHTML0() {
  const K = H.KIT; let h = '';
  for (let k = 0; k < SEGMENTS; k++) {
    h += `<span class="seg on hm-h" data-k="${k}" style="--k:${k};--c:${k * 34}ms"><img class="hd-spent" src="${K}helm-handle-spent.png" alt="" draggable="false">` +
      `<span class="lit"><span class="ld"><img class="hd-lit" src="${K}helm-handle-lit.png" alt="" draggable="false"><i class="hd-tw"></i></span></span><i class="hd-fl"></i></span>`;
  }
  let sp = ''; for (let i = 0; i < H.SPARKS; i++) sp += '<i></i>';
  return `<span class="hm-glow"></span><span class="hm-pop"><span class="hm-wheel"><span class="hm-sway"><span class="hm-spin"><span class="hm-step">` +
    `<img class="hm-rim" src="${K}helm-rim.png" alt="" draggable="false">${h}</span></span></span>` +
    `<img class="hm-rimlight" src="${K}helm-rim-light.png" alt="" draggable="false"></span>` +
    `<span class="hm-hub"><span class="fd-glass"></span>` +
    `<img class="fd-face fd-blank" src="ui-v2/kit/fire-face-blank${FACE}.png" alt="" draggable="false">` +
    `<img class="fd-face fd-ready" src="ui-v2/kit/fire-face-ready${FACE}.png" alt="" draggable="false">` +
    (KIT_X ? `<img class="fd-face hm-hubglow" src="${K}helm-hub-glow.png" alt="" draggable="false">` : '') +
    `<span class="hm-shine"><i></i></span><span class="hm-flash"></span><img class="hm-collar" src="${K}helm-hub-ring.png" alt="" draggable="false"></span>` +
    `<span class="hm-wave"></span><span class="hm-sparks">${sp}</span>` +
    `<span class="txt t-fire"><b id="v2FireB">FIRE</b><i id="v2FireSub"></i></span>` +
    `<span class="txt t-count"><b id="v2Count">10</b><i>balls left</i></span></span>`;
}
const root = document.createElement('div');
root.className = 'v2'; root.id = 'v2';
root.innerHTML = `
<button class="v2-round v2-menu v2-btn" id="v2Menu" type="button" aria-label="Menu: sound, calm mode, history, ranks">${ICON_MENU}</button>
<div class="v2-plate g9 glass" id="v2Plate"><div class="v2-title">SWOOB <i>KENO</i></div><div class="v2-line" id="v2Line"></div></div>
<button class="v2-round v2-help v2-btn" id="v2Help" type="button" aria-label="How it pays">?</button>
<section class="v2-chart g9" id="v2Chart" aria-label="Captain's Chart: what each hit count pays back at your bet">
  <div class="v2-chart-head"><b>Captain's Chart</b><span id="v2ChartBet"></span></div>
  <div class="v2-cells" id="v2Cells"></div>
</section>
<div class="v2-risk glass" id="v2Risk" role="radiogroup" aria-label="Risk: the pay table of your next round">
  <span class="v2-risk-lab" aria-hidden="true">Risk</span>${M.RISKS.map(r => `<button class="v2-btn" type="button" role="radio" data-risk="${r}" aria-checked="false">${RISK_LABEL[r]}</button>`).join('')}
</div>
<div class="v2-bar-bg g9 glass" aria-hidden="true"></div>
<button class="v2-pill v2-random v2-btn g9 glass" id="v2Random" type="button">Random</button>
<button class="v2-pill v2-clear v2-btn g9 glass" id="v2Clear" type="button">Clear</button>
<button class="v2-fire v2-btn" id="v2Fire" type="button" data-face="ready" data-arm="off" aria-label="Fire the cannons"><span class="fv">${HELM ? helmHTML() : `
  <span class="fd-halo"></span>
  <span class="fd-glass"></span>
  <img class="fd-face fd-blank" src="ui-v2/kit/fire-face-blank${FACE}.png" alt="" draggable="false">
  <img class="fd-face fd-ready" src="ui-v2/kit/fire-face-ready${FACE}${NEEDLE ? '-noneedle' : ''}.png" alt="" draggable="false">
  ${NEEDLE ? '<span class="fd-nwrap"><img class="fd-needle" src="ui-v2/kit/fire-needle-deep.png" alt="" draggable="false"></span>' : ''}
  ${FIRE_V === 'c' ? '<span class="fd-sweep"><i></i></span>' : ''}
  ${ringSVG()}
  <span class="txt t-fire"><b id="v2FireB">FIRE</b><i id="v2FireSub"></i></span>
  <span class="txt t-count"><b id="v2Count">10</b><i>balls left</i></span>`}
</span></button>
<div class="v2-bet g9 glass" id="v2Bet"><button class="v2-btn" id="v2Dec" type="button" aria-label="Lower the bet"><span>−</span></button>
  <div class="v2-bet-val"><small>BET</small><b id="v2BetV">1.00</b></div>
  <button class="v2-btn" id="v2Inc" type="button" aria-label="Raise the bet"><span>+</span></button></div>
<button class="v2-round v2-auto v2-btn" id="v2Auto" type="button" aria-expanded="false" aria-label="Autoplay settings">AUTO</button>
<button class="v2-round v2-turbo v2-btn" id="v2Turbo" type="button" aria-pressed="false" aria-label="Turbo: quicker show, same odds">TURBO</button>
<div class="v2-bar-txt"><span><em>Balance</em><b class="v2-bal-v">0.00</b></span><span><em>This round</em><b class="v2-win-v">0.00</b></span></div>
<div class="v2-strip g9" id="v2Strip"><span><em>Balance</em><b class="v2-bal-v">0.00</b></span><span><em>Bet</em><b class="v2-bet-v2">1.00</b></span><span><em>This round</em><b class="v2-win-v">0.00</b></span></div>
<div class="v2-sr" id="v2Live" aria-live="polite"></div>
<div class="v2-sbprobe" id="v2Sb" style="position:absolute;left:0;top:0;width:0;height:var(--sb);pointer-events:none"></div>`;
root.dataset.fire = FIRE_V;
/* absolute URLs: a url() inside a custom property resolves against the stylesheet that USES the var (ui-v2/v2.css), not this document */
if (HELM && KIT_X) { const u = f => `url("${new URL(H.KIT + f, document.baseURI).href}")`; root.dataset.helmx = '1'; root.style.setProperty('--hm-backglow', u('helm-backglow.png')); root.style.setProperty('--hm-ember-img', u('helm-spark-2.png')); }
/* S16 M-contrast: the high-contrast glass is the default; ?contrast=0 restores the S16 H-v2 look exactly (CSS keys on .v2[data-hc]) */
if (params.get('contrast') !== '0') root.dataset.hc = '1';
document.body.appendChild(root);
doc.classList.add('v2on');

const el = {
  line: $('v2Line'), chart: $('v2Chart'), cells: $('v2Cells'), chartBet: $('v2ChartBet'), fire: $('v2Fire'), fireB: $('v2FireB'), fireSub: $('v2FireSub'), count: $('v2Count'),
  random: $('v2Random'), clear: $('v2Clear'), dec: $('v2Dec'), inc: $('v2Inc'), betV: $('v2BetV'), auto: $('v2Auto'), turbo: $('v2Turbo'), menu: $('v2Menu'), help: $('v2Help'), live: $('v2Live'),
  risk: $('v2Risk'), riskBtns: [...document.querySelectorAll('#v2Risk [data-risk]')],
  segs: [...root.querySelectorAll('.seg')],
};
const all = sel => [...root.querySelectorAll(sel)];

/* ---- layout vars from the (frozen) board rect: the dock fits the room under the board ---- */
function layout() {
  const board = $('board'); if (!board) return;
  const b = board.getBoundingClientRect(); if (!b.width) return;
  const H_ = innerHeight, sb = $('v2Sb').offsetHeight || 0, st = root.style;
  /* S16 O-board8b (phone): the dock is laid out from the PINNED board bottom (js/board-fx.js publishes it as --board-pin, with --board-h), NOT from the live board rect, so lifting the
   * board never moves a control. REF = that pinned bottom; below, the board + the chart under it are lifted so gap(plate -> board) == gap(chart -> top of the FIRE row). */
  const bs = board.style, pin = parseFloat(bs.getPropertyValue('--board-pin')), bh = parseFloat(bs.getPropertyValue('--board-h'));
  const pinned = isPhone() && pin > 0 && bh > 0, REF = pinned ? pin : b.bottom;
  st.setProperty('--bb', `${b.bottom}px`); st.setProperty('--bt', `${b.top}px`); st.setProperty('--bl', `${b.left}px`); st.setProperty('--br', `${b.right}px`);
  if (isPhone()) {
    const room = H_ - sb - REF;
    const fd = Math.max(100, Math.min(132, room - 6 - 62 - 74));
    const chartH = Math.min(72, Math.max(62, room - 6 - fd - 74));
    st.setProperty('--fd', `${fd}px`); st.setProperty('--chart-h', `${chartH}px`);
    let hw = 0, hmDy = 0;
    if (HELM) {   // the wheel fits between the chart's bottom edge and the BET row's top edge (both placed by this function + v2.css), GAP each side
      const top = REF + 6 + chartH * (1 - H.CHART_CLEAR) + H.GAP, bot = H_ - sb - 76 - H.GAP, w = Math.max(H.W_MIN, Math.min(H.W_MAX, bot - top));
      hw = w; hmDy = (top + bot) / 2 - (H_ - sb - 70 - fd / 2);
      st.setProperty('--hw', `${w}px`); st.setProperty('--hm-dy', `${hmDy.toFixed(2)}px`);
    }
    if (pinned) {   // the lift: top of the FIRE row = the helm's visible top (HELM: box centre + --hm-dy - half the wheel box), or the visible button (a|b|c: centred in the box)
      const half = (HELM ? hw * 1.05528 : Math.max(84, Math.min(104, fd * .76))) * H.FIRE_MID / 2;
      const fireTop = H_ - sb - 70 - fd / 2 + hmDy - half, plateB = $('v2Plate').getBoundingClientRect().bottom;
      const bbWant = (fireTop + plateB + bh - 6 - chartH) / 2;   // gap above = (bb - bh) - plateB; gap below = fireTop - (bb + 6 + chartH); equal
      dispatchEvent(new CustomEvent('swoob:board-lift', { detail: { lift: Math.max(0, REF - bbWant) } }));
      const lift = parseFloat(bs.getPropertyValue('--board-lift')) || 0;   // what board-fx really applied (clamped)
      /* S16 O-board8c: the chart keeps its NATIVE spot (--bb = the pinned bottom, chart top = REF + 6, just above the FIRE helm); only the board is lifted. --bt = the lifted board top (unused on a phone). */
      st.setProperty('--bb', `${REF}px`); st.setProperty('--bt', `${REF - lift - bh}px`);
    }
  } else {
    const fd = Math.max(110, Math.min(156, 2 * (H_ - 89 - b.bottom - 6)));
    st.setProperty('--fd', `${fd}px`); if (HELM) { st.setProperty('--hw', `${fd}px`); st.setProperty('--hm-dy', '0px'); }
  }
}
let layouts = 0; const layoutSoon = () => requestAnimationFrame(() => { layout(); });
new ResizeObserver(layoutSoon).observe($('v2Sb'));   // the bottom safe area can arrive after the first layout (a host sets --safe-b late)
addEventListener('swoob:board-layout', layout);   // S16 O-board8b: board-fx re-laid the board out (phone): re-fit the dock + the lift in the same task
addEventListener('resize', layoutSoon); addEventListener('orientationchange', layoutSoon); document.fonts?.ready.then(layoutSoon);
layout();

/* ---- the one line ---- */
let lineText = '';
function setLine(text) {
  if (text === lineText) return; lineText = text; el.line.textContent = text;
  if (!rm() && el.line.animate) el.line.animate([{ opacity: .35 }, { opacity: 1 }], { duration: T.LINE_IN_MS, easing: 'ease-out' });
}
const live = text => { if (el.live.textContent !== text) el.live.textContent = text; };
let flashTimer = 0;
function flash(text, ms = T.FLASH_MS) { S.flash = text; clearTimeout(flashTimer); flashTimer = setTimeout(() => { S.flash = ''; sync(); }, ms); live(text); sync(); }
const firstPaying = (n, wager) => { for (let h = 1; h <= n; h++) { const pay = M.settlePayout(wager, n, h, S.risk); if (pay >= wager && pay > 0n) return h; } return null; };   // S16 O-risk F1: >= like game.js `won` (payout >= wager), so a break-even cell reads the same in the line and in the result
const cardKey = () => S.picks.slice().sort((a, b) => a - b).join(',');
function defaultLine() {
  const n = S.picks.length;
  if (S.auto) return `Auto · ${S.autoPlayed} of ${S.autoPlanned} played · tap the compass to stop`;
  if (S.low) return `Balance is below the ${fmt(S.wager)} bet. Lower the bet.`;
  if (n === 0) return !S.played && !S.lucky ? 'Tap up to 10 numbers. The cannons fire 10 balls.' : S.lucky ? `Tap up to 10 numbers, or bring back your last ${S.lucky}.` : 'Tap up to 10 numbers.';
  const need = firstPaying(n, S.wager), lead = n === M.MAX_PICKS ? 'Card full' : `${n} number${n > 1 ? 's' : ''}`;
  return need == null ? lead : `${lead} · ${need === n && n === 1 ? '1 hit' : `${need} hit${need > 1 ? 's' : ''} or more`} pays at least ${fmt(S.wager)} back`;
}
function resultLine(r) {
  const back = r.payout === 0n ? 'nothing back' : `${fmt(r.payout)} back on ${fmt(r.wager)}`;
  if (r.picks === 1) return r.hits ? `Your number came up · ${back}` : 'Your number did not come up · nothing back';
  return `${r.hits === 0 ? `None of your ${r.picks}` : `${r.hits} of your ${r.picks}`} came up · ${back}`;
}

/* ---- the Captain's Chart: money at the current bet; zero rows collapse into one chip ---- */
function chartCells(n, wager) {
  const cells = []; let zero = null;
  for (let h = 0; h <= n; h++) {
    const pay = M.settlePayout(wager, n, h, S.risk);   // the selected risk's table (locked during a round, so it is the round's table)
    if (pay === 0n) { if (zero) zero.hi = h; else { zero = { lo: h, hi: h, pay }; cells.push(zero); } } else cells.push({ lo: h, hi: h, pay });
  }
  return cells;
}
let cellList = [];
function buildChart() {
  const key = `${S.picks.length}:${S.wager}:${S.risk}`; if (key === S.chartKey) return; S.chartKey = key;
  const n = S.picks.length; el.cells.replaceChildren(); cellList = [];
  el.chartBet.textContent = n ? `PAYS ON ${fmt(S.wager)}` : '';
  if (!n) { const p = document.createElement('div'); p.className = 'v2-chart-empty'; p.textContent = 'Pick numbers to see what each hit pays back.'; el.cells.appendChild(p); return; }
  for (const c of chartCells(n, S.wager)) {
    const d = document.createElement('div'); d.className = 'v2-cell';
    const lab = c.lo === c.hi ? `${c.lo} hit${c.lo === 1 ? '' : 's'}` : `${c.lo}–${c.hi} hits`;
    d.innerHTML = `<em>${lab}</em><b>${fmtChip(c.pay)}</b>`; const full = `${lab}: ${fmt(c.pay)} back (${fmtX(M.multiplierBps(n, c.lo, S.risk))})`; d.title = full; d.setAttribute('aria-label', full);
    c.node = d; el.cells.appendChild(d); cellList.push(c);
  }
  markChart();
}
function markChart() {
  const on = S.mode !== 'idle';
  for (const c of cellList) { const hot = on && S.hits >= c.lo && S.hits <= c.hi; c.node.classList.toggle('now', hot); c.node.classList.toggle('got', hot && S.mode === 'result'); }
  const hot = cellList.find(c => c.node.classList.contains('now'));
  if (hot && el.cells.scrollWidth > el.cells.clientWidth + 1 && isPhone()) el.cells.scrollTo({ left: hot.node.offsetLeft - (el.cells.clientWidth - hot.node.offsetWidth) / 2, behavior: rm() ? 'auto' : 'smooth' });
}

/* ---- the ball ring: lit state is per segment, in firing order ---- */
const lit = () => el.segs.filter(g => g.classList.contains('on')).length;
function setSeg(k, on, delay = 0) { const g = el.segs[k]; if (!g) return; g.style.setProperty('--d', `${rm() ? 0 : delay}ms`); g.classList.toggle('on', on); }
function refill(sweep) { const step = doc.classList.contains('turbo') ? T.SWEEP_STEP_TURBO_MS : T.SWEEP_STEP_MS; el.segs.forEach((g, k) => setSeg(k, true, sweep ? k * step : 0)); }
function setCount() { const v = String(Math.max(0, SEGMENTS - S.landed)); if (el.count.textContent !== v) el.count.textContent = v; }

/* ---- the helm beats (presentation only; each one is identical every time it plays) ---- */
const hm = HELM ? { fv: root.querySelector('#v2Fire .fv'), pop: root.querySelector('.hm-pop'), spin: root.querySelector('.hm-spin'), step: root.querySelector('.hm-step'),
  flash: root.querySelector('.hm-flash'), wave: root.querySelector('.hm-wave'), sparks: [...root.querySelectorAll('.hm-sparks i')], flares: [...root.querySelectorAll('.hd-fl')] } : null;
const SPARK_DEG = Array.from({ length: H.SPARKS }, (_, i) => 18 + i * (360 / H.SPARKS));   // fixed angles (between handles), never random
const hmAnims = new Map();   // one live animation per node: a new beat replaces the old one, nothing piles up
function hmPlay(node, kf, opt) {
  if (!node || !node.animate) return null;
  const old = hmAnims.get(node); if (old) old.cancel();
  const a = node.animate(kf, opt); hmAnims.set(node, a);
  const done = () => { if (hmAnims.get(node) === a) hmAnims.delete(node); };
  a.finished.then(done, done); return a;
}
/* the wheel angle = -36 deg per landed ball, so the next loaded handle always waits at 12 o'clock; -360 after ball 10 = the start angle */
function helmStep(landed, instant) {
  if (!hm) return;
  const s = hm.step.style;
  if (instant) { s.transition = 'none'; s.rotate = `${-36 * landed}deg`; void getComputedStyle(hm.step).rotate; s.transition = ''; return; }
  s.transitionDuration = `${turboOn() ? H.STEP_TURBO_MS : H.STEP_MS}ms`; s.rotate = `${-36 * landed}deg`;
}
function helmFire() {   // round-start: spin + local flash + one wave + embers. Never under reduced motion.
  if (!hm || rm()) return;
  const T_ = turboOn() ? H.SPIN_TURBO_MS : H.SPIN_MS;
  hmPlay(hm.spin, [
    { rotate: '0deg', easing: 'cubic-bezier(0.25, 0.6, 0.3, 1)' }, { rotate: '-378deg', offset: 0.62, easing: 'cubic-bezier(0.4, 0, 0.5, 1)' },
    { rotate: '-355deg', offset: 0.84, easing: 'cubic-bezier(0.4, 0, 0.5, 1)' }, { rotate: '-361.5deg', offset: 0.94 }, { rotate: '-360deg' }], { duration: T_ });
  hmPlay(hm.flash, [{ opacity: 0 }, { opacity: 0.7, offset: 0.25 }, { opacity: 0 }], { duration: H.FLASH_MS, easing: 'ease-out' });
  hmPlay(hm.wave, [{ opacity: 0.9, transform: 'scale(.5)' }, { opacity: 0, transform: 'scale(1.02)' }], { duration: H.WAVE_MS, easing: 'cubic-bezier(0.2, 0, 0, 1)' });
  const C = hm.fv.offsetWidth, r0 = C * 0.27, r1 = C * 0.6;
  hm.sparks.forEach((n, i) => {
    const a = SPARK_DEG[i];
    hmPlay(n, [
      { opacity: 0, transform: `rotate(${a}deg) translateY(${-r0}px) scale(1)` },
      { opacity: 1, transform: `rotate(${a}deg) translateY(${-(r0 + (r1 - r0) * 0.25)}px) scale(1)`, offset: 0.15 },
      { opacity: 0, transform: `rotate(${a + 8}deg) translateY(${-r1}px) scale(.35)` }], { duration: H.SPARK_MS, easing: 'cubic-bezier(0.1, 0.6, 0.3, 1)' });
  });
}
function helmLanding(k) {   // the orb that fired flares and goes dark; the number pops; the wheel steps
  if (!hm) return;
  helmStep(S.landed, rm());
  if (rm()) return;
  hmPlay(hm.flares[k], [{ opacity: 0.95, transform: 'scale(.7)' }, { opacity: 0, transform: 'scale(1.7)' }], { duration: H.FLARE_MS, easing: 'ease-out' });
  hmPlay(el.count, [{ transform: 'scale(1.22)' }, { transform: 'scale(1)' }], { duration: H.COUNT_POP_MS, easing: 'cubic-bezier(0.2, 0, 0, 1)' });
}
function helmRelease() {   // a press that fired: squash (held while down, the box) -> stretch -> settle, on the inner group
  if (!hm || rm()) return;
  hmPlay(hm.pop, [{ scale: '1 1' }, { scale: '1.045 1.08', offset: 0.36 }, { scale: '0.99 0.985', offset: 0.7 }, { scale: '1 1' }], { duration: H.POP_MS, easing: 'cubic-bezier(0.3, 0, 0.3, 1)' });
}

/* ---- FIRE face + text from state ---- */
function fireSub() {
  const n = S.picks.length;
  if (S.auto) return ['STOP', `${S.autoPlayed} of ${S.autoPlanned} played`];
  if (n === 0) return ['FIRE', 'pick|numbers'];
  if (S.low) return ['FIRE', 'balance too low'];
  if (S.plannedRounds > 0) return ['START', `auto · ${S.plannedRounds} rounds`];
  return ['FIRE', `${cardKey() === S.lastKey ? `same ${n}` : `${n} number${n > 1 ? 's' : ''}`}|${fmt(S.wager)}`];
}
let fireKey = '';
function sync() {
  const n = S.picks.length;
  setLine(S.flash || (S.mode === 'firing' ? `Cannons away · ball ${Math.min(SEGMENTS, S.shot + 1)} of ${SEGMENTS}` : S.mode === 'result' && S.result ? resultLine(S.result) : defaultLine()));
  const [b, sub] = fireSub(), k = `${b}/${sub}`;
  if (k !== fireKey) {
    fireKey = k; el.fireB.textContent = b;
    el.fireSub.innerHTML = sub.includes('|') ? sub.split('|').map((x, i) => `${i ? '<span class="dot"> · </span>' : ''}<span>${x}</span>`).join('') : `<span>${sub}</span>`;
  }
  const f = el.fire;
  f.dataset.face = S.mode === 'firing' ? 'count' : 'ready';
  f.dataset.pending = S.busy && S.mode !== 'firing' ? '1' : '0';
  /* FIRE life, keyed on structure only (picked or not, round running or not), identical every round: off = nothing to fire (calm, receded),
   * live = ready to fire (the only state with idle life), busy = a round or autoplay is running. data-enter = where live came from (b/c cascade). */
  const arm = S.mode === 'firing' || S.busy || S.auto ? 'busy' : S.canPlay ? 'live' : 'off';
  if (arm !== f.dataset.arm) { if (arm === 'live') f.dataset.enter = f.dataset.arm; f.dataset.arm = arm; }
  const dis = S.busy && !S.auto ? true : !S.canPlay;
  f.setAttribute('aria-disabled', String(dis && !S.busy));
  f.setAttribute('aria-label', S.auto ? 'Stop autoplay after this round' : `Fire the cannons, ${sub.replace('|', ', ')}`);
  const bet = $('bet').textContent;
  el.random.textContent = `Random ${n || 5}`; el.random.setAttribute('aria-disabled', String(!S.canQuick));
  const last = n === 0 && S.lucky > 0;
  el.clear.textContent = last ? `Last ${S.lucky}` : 'Clear'; el.clear.setAttribute('aria-disabled', String(last ? !S.canQuick : !S.canClear));
  el.dec.setAttribute('aria-disabled', String(!S.canStep)); el.inc.setAttribute('aria-disabled', String(!S.canStep));
  const a = S.plannedRounds > 0 && !S.auto; el.auto.textContent = S.auto ? `${S.autoPlayed}/${S.autoPlanned}` : a ? `AUTO ${S.plannedRounds}` : 'AUTO';
  el.auto.classList.toggle('armed', a || S.auto); el.auto.setAttribute('aria-disabled', String(!S.canAuto));
  el.turbo.setAttribute('aria-disabled', String(!S.canTurbo)); el.turbo.setAttribute('aria-pressed', String(doc.classList.contains('turbo')));
  el.auto.setAttribute('aria-expanded', String(!$('autoConfig').hidden));
  el.risk.setAttribute('aria-disabled', String(!S.canRisk));
  for (const b of el.riskBtns) { const on = b.dataset.risk === S.risk; b.setAttribute('aria-checked', String(on)); b.setAttribute('aria-disabled', String(!S.canRisk)); b.tabIndex = on ? 0 : -1; }
  void bet;
}

/* ---- money mirrors (the game's own count-up writes these nodes; the strip repeats them, nothing is computed here) ---- */
let lastBet = '';
function money() {
  const bal = $('balance').textContent, bet = $('bet').textContent, win = $('win').textContent.replace('-', '−'), plus = win.startsWith('+');
  all('.v2-bal-v').forEach(n => { if (n.textContent !== bal) n.textContent = bal; });
  all('.v2-bet-v2').forEach(n => { if (n.textContent !== bet) n.textContent = bet; });
  all('.v2-win-v').forEach(n => { if (n.textContent !== win) n.textContent = win; n.classList.toggle('plus', plus); });
  if (bet !== lastBet) {
    const prev = parseFloat(lastBet), cur = parseFloat(bet), dir = cur >= prev ? 1 : -1; el.betV.textContent = bet;
    if (lastBet && !rm() && el.betV.animate) el.betV.animate([{ transform: `translateY(${dir * 9}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: T.ROLL_MS, easing: 'cubic-bezier(0.2,0,0,1)' });
    lastBet = bet;
  }
}
const mo = new MutationObserver(money);
for (const id of ['balance', 'bet', 'win']) mo.observe($(id), { childList: true, characterData: true, subtree: true, attributes: id === 'win', attributeFilter: id === 'win' ? ['class'] : undefined });
new MutationObserver(sync).observe(doc, { attributes: true, attributeFilter: ['class'] });
new MutationObserver(sync).observe($('autoConfig'), { attributes: true, attributeFilter: ['hidden'] });
/* legacy status lines that matter outside a round: auto summary, stop, loss-limit prompt, recovery (the round's own lines come from the events) */
new MutationObserver(() => {
  const t = $('status').textContent.trim();
  if (/^stopping/i.test(t)) flash('Stopping after this round');
  else if (/^set a loss limit/i.test(t)) flash('Choose a loss limit for auto, then tap the compass.');
  else if (/^round recovered/i.test(t)) flash('That round hit a glitch. It is settled: see your rounds in the menu.', T.FLASH_LONG_MS);
  else { const m = /^AUTO (\w+) · (\d+) rounds · wagered ([\d.]+) · returned ([\d.]+)/i.exec(t); if (m) flash(`Auto finished: ${m[2]} rounds, ${m[3]} in, ${m[4]} back.`, T.FLASH_LONG_MS); }
}).observe($('status'), { childList: true, characterData: true, subtree: true });

/* ---- game events ---- */
addEventListener('swoob:ui', e => {
  const d = e.detail;
  switch (d.type) {
    case 'state': {
      const prevKey = S.chartKey;
      Object.assign(S, { picks: d.picks, wager: BigInt(d.wager), risk: d.risk, canRisk: d.canRisk === true, low: d.low, busy: d.busy, hold: d.holdResult, canPlay: d.canPlay, auto: d.auto, autoPlayed: d.autoPlayed, autoPlanned: d.autoPlanned,
        plannedRounds: d.plannedRounds, lucky: d.lucky, canQuick: d.canQuick, canClear: d.canClear, canStep: d.canStep, canTurbo: d.canTurbo, canAuto: d.canAuto });
      if (S.mode === 'result' && !d.busy && !d.holdResult) { S.mode = 'idle'; S.result = null; refill(false); markChart(); }
      if (layouts < 3) { layouts++; layout(); }
      buildChart(); if (prevKey !== S.chartKey) markChart(); sync(); money();
      break;
    }
    case 'round-start':
      S.mode = 'firing'; S.shot = 0; S.landed = 0; S.hits = 0; S.result = null; S.played = true; S.flash = ''; clearTimeout(flashTimer);
      refill(false); setCount(); markChart(); sync(); live('Cannons away');
      helmStep(0, true); helmFire(); firedThisPress = pressDown;
      break;
    case 'shot': S.shot = d.k; sync(); break;
    case 'landing':
      S.landed++; S.hits = d.hits; setSeg(d.k, false, 0); setCount(); markChart(); sync(); helmLanding(d.k);
      break;
    case 'settle':
      S.mode = 'result'; S.hits = d.hits; S.lastKey = d.key; S.result = { picks: d.picks, hits: d.hits, payout: BigInt(d.payout), wager: BigInt(d.wager) };
      refill(true); markChart(); sync(); live(resultLine(S.result));
      break;
    case 'count-end': {
      if (rm()) break;
      for (const n of all('.v2-win-v')) if (n.offsetParent !== null && n.animate) n.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.09)', offset: .4 }, { transform: 'scale(1)' }], { duration: T.END_BEAT_MS, easing: 'cubic-bezier(0.34,1.56,0.64,1)' });
      break;
    }
    case 'rearm': S.busy = false; if (d.recovered && S.mode === 'firing') { S.mode = 'idle'; refill(false); helmStep(0, true); } sync(); break;
    default: break;
  }
});

/* ---- controls: press state in the pointerdown task (1 frame), release animates, the action is the legacy control's click() ---- */
function bindPress(node, act, { onDown = false, ackWhenDisabled = false } = {}) {
  const off = () => node.getAttribute('aria-disabled') === 'true';
  const release = () => node.classList.remove('pressed');
  let acted = false;
  node.addEventListener('pointerdown', ev => {
    if (off() && !ackWhenDisabled) return;
    node.classList.add('pressed'); try { node.setPointerCapture(ev.pointerId); } catch { /* none */ }
    if (onDown) { acted = true; act(ev); }
  });
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) node.addEventListener(t, release);
  node.addEventListener('click', ev => {
    if (acted && ev.detail > 0) { acted = false; return; }
    acted = false; act(ev);
  });
}
const legacy = id => { const n = $(id); if (n && !n.disabled) n.click(); };
bindPress(el.random, () => legacy('quick'));
bindPress(el.clear, () => (S.picks.length === 0 && S.lucky > 0 ? legacy('lucky') : legacy('clear')));
bindPress(el.dec, () => stepBet('dec'));
bindPress(el.inc, () => stepBet('inc'));
function stepBet(id) {
  if (el[id].getAttribute('aria-disabled') === 'true') return;
  const before = $('bet').textContent; legacy(id);
  if ($('bet').textContent === before && !$(id).disabled) flash(id === 'dec' ? `The lowest bet is ${fmt(WAGER_LADDER[0])}` : `The highest bet is ${fmt(WAGER_LADDER[WAGER_LADDER.length - 1])}`);
}
/* S16 O-risk: a risk tap asks the game (swoob:set-risk); the game and the round machine refuse it during a round or autoplay. Silent, no beat:
 * the risk never reaches an animation, a cue or a timing (RG-C5). */
for (const b of el.riskBtns) bindPress(b, () => {
  if (!S.canRisk) { flash(S.auto ? 'Risk is locked while auto runs' : 'Risk is locked until this round ends'); return; }
  dispatchEvent(new CustomEvent('swoob:set-risk', { detail: { risk: b.dataset.risk } }));
  if (b.dataset.risk !== S.risk) return;   // refused (the state event did not move it)
  const n = S.picks.length, top = n ? M.payRow(n, S.risk)[n] : 0n;   // the table's own top cell for this card (structure, never a result)
  flash(`${RISK_LABEL[S.risk]} risk · ${n ? `${n} number${n > 1 ? 's' : ''} pay up to ${fmtX(top)}` : 'pick numbers to see what it pays'} · every table pays back about 96.5%`);
}, { ackWhenDisabled: true });
el.risk.addEventListener('keydown', ev => {   // radiogroup arrows
  const i = el.riskBtns.findIndex(b => b.dataset.risk === S.risk), d = ev.key === 'ArrowRight' || ev.key === 'ArrowDown' ? 1 : ev.key === 'ArrowLeft' || ev.key === 'ArrowUp' ? -1 : 0;
  if (!d || !S.canRisk) return; ev.preventDefault();
  const next = el.riskBtns[(i + d + el.riskBtns.length) % el.riskBtns.length]; next.click(); next.focus();
});
bindPress(el.turbo, () => { legacy('turbo'); flash(doc.classList.contains('turbo') ? 'Turbo on · quicker show · same odds' : 'Turbo off'); });
bindPress(el.auto, () => { window.__opener = el.auto; legacy('auto'); });   // N2 F9: the opener is remembered so a sheet can hand focus back to it
bindPress(el.menu, () => { window.__opener = el.menu; $('layoutDrawerToggle').click(); });
bindPress(el.help, () => { window.__opener = el.help; $('openInfo').click(); });
let pressDown = false, firedThisPress = false;   // helm: the release rebound plays only for the press that started a round
if (HELM) {
  el.fire.addEventListener('pointerdown', () => { pressDown = true; firedThisPress = false; }, true);
  for (const t of ['pointerup', 'pointercancel']) el.fire.addEventListener(t, () => { pressDown = false; if (firedThisPress) { firedThisPress = false; helmRelease(); } });
}
bindPress(el.fire, () => {
  if (S.busy && !S.auto) return;
  if (!S.canPlay) {
    el.fire.classList.remove('nudge'); void el.fire.offsetWidth; if (!rm()) el.fire.classList.add('nudge');
    flash(S.low ? `Balance is below the ${fmt(S.wager)} bet. Lower the bet.` : 'Pick at least one number first, or use Random.');
    return;
  }
  if (HELM && !S.auto && !rm() && navigator.vibrate) { try { navigator.vibrate(H.VIBRATE_MS); } catch { /* none */ } }
  $('play').click();
}, { onDown: true, ackWhenDisabled: true });
el.fire.addEventListener('animationend', () => el.fire.classList.remove('nudge'));

/* test hook (read-only): the ring's logical and visual state */
window.__v2 = { lit, get landed() { return S.landed; }, get hits() { return S.hits; }, get mode() { return S.mode; }, get line() { return lineText; },
  litVisual: () => el.segs.filter(g => +getComputedStyle(g.querySelector('.lit')).opacity > .99 && +getComputedStyle(g.querySelector('.ld')).opacity > .99).length,
  ringCount: () => el.count.textContent, get arm() { return el.fire.dataset.arm; }, variant: FIRE_V,
  get helmStep() { return hm ? hm.step.style.rotate || '0deg' : null; }, helmAnims: () => hmAnims.size };
sync(); money();
