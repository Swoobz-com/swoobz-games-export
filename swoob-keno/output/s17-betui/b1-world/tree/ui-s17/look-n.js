/* SWOOB KENO · S17 look N "Nautilus", painted after mock A (fal2/_crop_A-phone-t2.png): mother-of-pearl plates in engraved brass, a brass ship's wheel FIRE with a teal-glass
 * dome between Random and Clear, the Captain's Chart on a pearl panel, a brass RISK rail with pearl pills, a pearl status bar. Presentation only: it never decides an outcome,
 * a payout or a timing of the draw, and it is inert unless html[data-look="n"]. Copied from look D (r4) and adapted; look D's beam and slate are NOT shown in look N:
 * the painted backdrop carries the signal rope, the ten pennants hang from its hook points (art-s17/nautilus/anchors.json), and the header plaque carries the one summary line.
 * RG-C5: every beat is a module constant and identical for every result; colour by "paid at least the bet" (game.js `won`), never by the size of a win.
 * A net-loss round settles plainly negative: the hit glow on the board goes out, the chart's reached cell drops its gold. */

import * as M from '../js/math.js';
import { payDisclosure } from '../js/pay-disclosure.js';
import { backdrop } from '../js/board-fx.js';   // the desktop cover transform the painted hooks are mapped with (read only)
const { DRAW_COUNT, MAX_PICKS, payRow, settlePayout } = M;

const doc = document.documentElement;
const isN = () => doc.dataset.look === 'n';
const rm = () => doc.dataset.rm === '1' || matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = id => document.getElementById(id);
const PHONE_MQ = matchMedia('(max-width: 1023px) and (orientation: portrait)');
const T = Object.freeze({ HOIST_MS: 240, MONEY_SETTLE_MS: 140, MONEY_FADE_MS: 220, NOTE_MS: 1800, READY_MAX_MS: 2500, READY_QUIET_MS: 350,
  BET_PULSE_MS: 90, BET_PULSE_SCALE: 1.08, CREDIT_SETTLE_MS: 220, CREDIT_SETTLE_SCALE: 1.06, STAMP_MS: 160, STAMP_SCALE: 1.18, SWAY_MS: 600, SWAY_DEG: 1.2 });   // module constants (RG-C5); r4 feel beats are the same for every value   // module constants (RG-C5)
const FLAG = Object.freeze({ W: 300, H: 415 });
const SWAY_KF = Object.freeze([0, 1, -0.7, 0.42, -0.17, 0].map((k, i, a) => ({ rotate: `${(k * T.SWAY_DEG).toFixed(3)}deg`, offset: i / (a.length - 1), easing: 'ease-in-out' })));   // N3b B2: +-1.2 deg, damped, about 600 ms   // kit flag canvas; the rope loop is at (150, 1)
const fmt = micro => { const neg = micro < 0n; const a = neg ? -micro : micro; return `${neg ? '−' : ''}${(a / 1_000_000n).toString().replace(/\B(?=(\d{3})+$)/g, ',')}.${((a % 1_000_000n) / 10_000n).toString().padStart(2, '0')}`; };
const signed = micro => (micro > 0n ? '+' : '') + fmt(micro);
const mk = (tag, cls, html) => { const n = document.createElement(tag); if (cls) n.className = cls; if (html != null) n.innerHTML = html; return n; };
const RISK_LABEL = Object.freeze({ classic: 'Classic', low: 'Low', medium: 'Medium', high: 'High' });

/* ---------- DOM: the painted harbour and the pennants ---------- */
const yard = mk('div', 'lkn-yard'); yard.id = 'lknYard';            // z -1: above the water plate, BELOW the board
const tags = mk('div', 'lkn-tags'); tags.id = 'lknTags';            // z 2: the two tappable tags
const shore = mk('div', 'lkn-shore'); shore.setAttribute('aria-hidden', 'true');   // phone: the painted cove strip with the signal rope (art-s17/nautilus/nau-backdrop-phone.jpg)
const flagsEl = mk('ol', 'lkn-flags'); flagsEl.setAttribute('aria-label', 'Balls drawn this round');
const flags = [];
for (let k = 0; k < DRAW_COUNT; k++) { const f = mk('li', 'lkn-flag', '<b></b>'); f.dataset.k = String(k); flags.push(f); flagsEl.append(f); }
/* the slate is NOT in the DOM in look N: it stays as the detached text model of the paced draw readout (renderSlate writes it, the header line and FIRE read the same paced values) */
const slate = mk('div', 'lkn-slate'); slate.innerHTML = '<div class="lkn-big"><b></b></div><i class="lkn-l1"></i><i class="lkn-l2"></i>';
const sBig = slate.querySelector('.lkn-big b'), sL1 = slate.querySelector('.lkn-l1'), sL2 = slate.querySelector('.lkn-l2'), bigBox = slate.querySelector('.lkn-big');
const seal = mk('button', 'lkn-tag lkn-seal', '<span class="lkn-ico" aria-hidden="true"></span><span class="lkn-cap">Fair Check</span>'); seal.type = 'button'; seal.id = 'lknSeal';
seal.setAttribute('aria-label', 'Fair check: the locked draw and your receipt');
const buoy = mk('button', 'lkn-tag lkn-buoy', '<span class="lkn-ico" aria-hidden="true"></span><span class="lkn-cap">Play Safe</span>'); buoy.type = 'button'; buoy.id = 'lknSafe';
buoy.setAttribute('aria-haspopup', 'dialog'); buoy.setAttribute('aria-controls', 'lknSheet'); buoy.setAttribute('aria-label', 'Play safe: time, limits and calm motion');
yard.append(shore, flagsEl); tags.append(buoy, seal);
document.body.append(yard, tags);
/* the header plaque's one summary line: ours (V2's own line is hidden in look N), written from the same paced values as FIRE and the flags */
const plateEl = document.getElementById('v2Plate'); const hline = mk('div', 'lkn-line'); hline.setAttribute('aria-hidden', 'true'); if (plateEl) plateEl.append(hline);
const setLine = t => { if (hline.textContent !== t) hline.textContent = t; };


/* the play-safe card: the harbour master's card (paper on the quay), non-modal; Esc and Close shut it */
const sheet = mk('section', 'lkn-sheet lkn-paper'); sheet.id = 'lknSheet'; sheet.setAttribute('role', 'dialog'); sheet.setAttribute('aria-labelledby', 'lknSheetT'); sheet.hidden = true;
sheet.innerHTML = `<h2 id="lknSheetT">Play safe</h2>
<dl><div><dt>Playing for</dt><dd id="lknTime">0 min</dd></div><div><dt>Rounds</dt><dd id="lknRounds">0</dd></div><div><dt>Session</dt><dd id="lknNet">0.00</dd></div></dl>
<p class="lkn-unitline">Every amount here is demo credits. No real money is played.</p>
<button type="button" class="lkn-calm" id="lknCalm" aria-pressed="false"><span>Calm motion: off</span><i>Less movement, same game</i></button>
<p>Deposit limits, loss limits and time-outs arrive with cash play.</p>
<p>If it stops being fun, stop. <span class="lkn-nw">Free help: begambleaware.org</span></p>
<button type="button" class="lkn-close" id="lknClose">Close</button>`;
document.body.append(sheet);

/* ---------- DOM: the deck ---------- */
const v2 = $('v2');
const unit = mk('span', 'lkn-unit', 'Demo'); unit.title = 'Demo credits: no real money';   // the label above the balance names the unit (Credits); the chip names the mode (Demo)
const balSpan = document.querySelector('#v2 .v2-bar-txt > span'); if (balSpan) balSpan.append(unit);
/* the chart caption: what the figures are (credits back at this bet) and, on desktop, the return-to-player in plain words */
const chartU = mk('span', 'lkn-chartu'); const rtp = mk('span', 'lkn-rtp');
const chartHead = document.querySelector('#v2Chart .v2-chart-head'); if (chartHead) chartHead.append(chartU, rtp);
const pct1 = bps => { const t = Number(bps) / 100; return t.toFixed(1); };
let rtpText = '';
function renderRtp() { try { const d = payDisclosure(M, S.risk); rtpText = `${pct1(d.rtpMinBps)}–${pct1(d.rtpMaxBps)}%`; const t = `RTP ${rtpText}: paid back over many rounds`; if (rtp.textContent !== t) rtp.textContent = t; } catch { /* unknown risk: leave it */ } }
function renderChartUnit() { const t = S.picks ? `credits back on a ${fmt(S.wager)} bet` : ''; if (chartU.textContent !== t) chartU.textContent = t; }
/* the risk caption says what risk does */
const riskEl = $('v2Risk'); const riskWhy = mk('span', 'lkn-riskwhy', 'higher = rarer pays, bigger top'); riskWhy.setAttribute('aria-hidden', 'true');
if (riskEl) { riskEl.append(riskWhy); riskEl.setAttribute('aria-description', 'Higher risk pays on fewer hit counts and pays more at the top. Every table returns about 96.5 percent over many rounds.'); }
/* FIRE: our own label inside the wheel's text-safe circle (the word + one short line) */
const fireEl = $('v2Fire'); const fl = mk('span', 'lkn-fl', '<b></b><i></i>'); fl.setAttribute('aria-hidden', 'true');
if (fireEl) fireEl.append(fl);
const flB = fl.querySelector('b'), flI = fl.querySelector('i');
/* the draw panel: in the setup rows while the balls fly (what is being played, ten pegs = balls landed) */
const drawp = mk('div', 'lkn-drawp', '<span class="lkn-dp-t"></span><span class="lkn-pegs">' + '<i></i>'.repeat(DRAW_COUNT) + '</span><span class="lkn-dp-s"></span>');
drawp.setAttribute('aria-hidden', 'true'); if (v2) v2.append(drawp);
const dpT = drawp.querySelector('.lkn-dp-t'), dpS = drawp.querySelector('.lkn-dp-s'), pegs = [...drawp.querySelectorAll('.lkn-pegs i')];

/* the autoplay card: painted chips instead of the native selects (the selects stay the source the game reads), a visible Start, a plain hint */
const autoCfg = $('autoConfig');
const autoGo = mk('button', 'lkn-autogo', 'Start autoplay'); autoGo.type = 'button'; autoGo.id = 'lknAutoGo';
const autoHint = mk('p', 'lkn-autohint'); autoHint.id = 'lknAutoHint';
const autoClose = mk('button', 'lkn-autoclose', 'Close'); autoClose.type = 'button'; autoClose.id = 'lknAutoClose';
const CHIPS = Object.freeze({ autoRounds: { title: 'Rounds', fmt: v => (v === '0' ? 'Off' : v) }, autoLoss: { title: 'Loss limit, in bets', fmt: v => (v === '' ? null : v) },   // r4: one row per group on a phone
  autoStopWin: { title: 'Stop on a win of, × bet', fmt: v => (v === '0' ? 'Off' : `${v}×`) } });
const chipGroups = [];
if (autoCfg) {
  for (const [id, c] of Object.entries(CHIPS)) {
    const sel = $(id); if (!sel) continue;
    const g = mk('div', 'lkn-chips'); g.setAttribute('role', 'radiogroup'); const gid = `lknG-${id}`; g.dataset.for = id;
    g.innerHTML = `<span class="lkn-chips-t" id="${gid}">${c.title}</span><span class="lkn-chips-r"></span>`; g.setAttribute('aria-labelledby', gid);
    const row = g.querySelector('.lkn-chips-r');
    for (const o of sel.options) { const t = c.fmt(o.value); if (t == null) continue; const b = mk('button', 'lkn-chip', t); b.type = 'button'; b.setAttribute('role', 'radio'); b.dataset.v = o.value;
      b.addEventListener('click', () => { if (sel.disabled) return; sel.value = o.value; sel.dispatchEvent(new Event('change', { bubbles: true })); syncChips(); }); row.append(b); }
    chipGroups.push({ sel, g }); sel.closest('label')?.classList.add('lkn-selhost');
    autoCfg.insertBefore(g, autoCfg.querySelector('label.check') || autoCfg.firstChild);
  }
  /* N2 F1: the options scroll in .lkn-autobody, the Close / Start row stays pinned under them (the card never scrolls as a whole) */
  const row = mk('div', 'lkn-autorow'); row.append(autoClose, autoGo); autoCfg.append(autoHint);
  const body = mk('div', 'lkn-autobody'); while (autoCfg.firstChild) body.append(autoCfg.firstChild);
  const title = mk('h2', 'lkn-autotitle', 'Autoplay'); title.id = 'lknAutoT';   // N3 A4: the sheet names itself
  const more = mk('div', 'lkn-automore', 'Scroll for more'); more.setAttribute('aria-hidden', 'true');   // N3c F1: the cue shows only when a very short screen still has to scroll
  autoCfg.append(title, body, more, row);
}
function syncChips() { for (const { sel, g } of chipGroups) for (const b of g.querySelectorAll('.lkn-chip')) { const on = b.dataset.v === sel.value; b.setAttribute('aria-checked', String(on)); b.tabIndex = on || (!sel.value && b === g.querySelector('.lkn-chip')) ? 0 : -1; b.toggleAttribute('disabled', sel.disabled); } }

/* the receipt as two aligned columns (label | value, tabular numerals); the game's own text receipt stays in the DOM for copy and is hidden in this look */
const receiptSrc = $('receipt'); const receipt2 = mk('dl', 'lkn-receipt'); receipt2.setAttribute('aria-label', 'Receipt');
if (receiptSrc) receiptSrc.after(receipt2);
const RLAB = Object.freeze({ 'ROUND': 'Round', 'YOUR NUMBERS': 'Your numbers', 'BALLS DRAWN': 'Balls drawn', 'RISK': 'Risk', 'YOU HIT': 'You hit', 'BET / PAID': 'Bet / paid',
  'your seed': 'Your seed', 'server seed': 'Server seed', 'locked hash': 'Locked hash', 'game tag': 'Game tag', 'next hash': 'Next hash' });
function renderReceipt2() {
  if (!receiptSrc) return; const lines = receiptSrc.textContent.split('\n').map(s => s.replace(/\s+$/, '')).filter(Boolean); const rows = [];
  for (const ln of lines) {
    if (ln.startsWith('re-derived')) { const ok = /MATCH/.test(ln) && !/MISMATCH/.test(ln); rows.push(['Re-derived', ln.replace(/^re-derived\s+/, '').replace(/\s{2,}/g, ' · '), ok ? 'ok' : 'bad']); continue; }
    const k = ln.slice(0, 13).trim(); const v = ln.slice(13).trim();
    if (RLAB[k]) rows.push([RLAB[k], v.replace(/\s*\(just played\)\s*$/, ' · just played').replace(/\s{2,}/g, ' · ').replace(/(\d\.\d+)x(?![a-z])/g, '$1×'), '']);
    else rows.push(['', ln.trim(), '']);
  }
  receipt2.textContent = '';
  for (const [k, v, c] of rows) { const dt = mk('dt'); dt.textContent = k; const dd = mk('dd', c || null); dd.textContent = v; receipt2.append(dt, dd); }
}
if (receiptSrc) new MutationObserver(renderReceipt2).observe(receiptSrc, { childList: true, subtree: true, characterData: true });

/* ---------- state (presentation only) ---------- */
const S = { mode: 'pre', picks: 0, wager: 0n, low: false, risk: 'classic', landed: 0, hits: 0, roundPicks: 0, roundWager: 0n, roundRisk: 'classic', result: null, key: '', flown: new Set(), last: null,
  auto: false, autoPlayed: 0, autoPlanned: 0, note: '', note2: '', noteT: 0, endNote: null, planned: 0, canPlay: false, played: false, run: null };
const sess = { t0: performance.now(), rounds: 0, net: 0n };

/* ---------- copy (stop-slop pass: short, concrete, no hype) ---------- */
function riskFacts(n) {   // the facts the chart already shows, at this bet: the fewest hits that pay the bet back, and the top pay
  if (!n || !S.wager) return null;
  let first = null; for (let h = 1; h <= n; h++) { const p = settlePayout(S.wager, n, h, S.risk); if (p >= S.wager && p > 0n) { first = h; break; } }
  return { first, top: settlePayout(S.wager, n, n, S.risk), row: payRow(n, S.risk) };
}
let lastSig = '';
function slateSet(mode, big, small, l1, l2, tone) {
  const sig = [mode, big, small, l1, l2, tone].join('|'); if (sig === lastSig) return; lastSig = sig;
  slate.dataset.mode = mode; slate.dataset.tone = tone || '';
  const html = `${big}<small>${small}</small>`; if (sBig.innerHTML !== html) { sBig.innerHTML = html; fitBig(); }
  if (sL1.textContent !== l1) sL1.textContent = l1; if (sL2.textContent !== l2) sL2.textContent = l2;
  /* N3b B2: the slate is not in the DOM in look N, so its stamp and its delayed line fade (the dead aftershock) are gone; the settle stamp now plays on the header line (see 'settle') */
}
function fitBig() {   // the number box never resizes (CLS 0): a long figure is scaled down inside it, never wider
  sBig.style.scale = ''; const w = bigBox.clientWidth, s = sBig.scrollWidth; if (w > 0 && s > w) sBig.style.scale = String(Math.max(0.55, w / s));
}
/* N3 A1: during the draw the slate text follows the landing (see the pace block); N2's once-per-340-ms hold is gone */
function renderSlate() {
  markReach();
  if (S.mode === 'draw') {   // r4 (N17): every draw readout comes from the ONE paced counter (pace.shown / pace.hits), written in the same task as the flag
    const pay = S.roundPicks ? settlePayout(S.roundWager, S.roundPicks, hv.hits, S.roundRisk) : 0n;
    slateSet('draw', `${hv.hits}/${S.roundPicks}`, 'hit', pay > 0n ? `Pays ${fmt(pay)} credits now` : (hv.shown ? 'No pay yet' : 'Cannons away'), '', 'draw');
    setLine(`Ball ${hv.shown} of ${DRAW_COUNT} · ${hv.hits}/${S.roundPicks} hit`);
    renderDrawPanel(); renderFire(); return;
  }
  if (S.mode === 'result' && S.result) {
    const r = S.result, won = r.payout >= r.wager && r.payout > 0n, net = r.payout - r.wager;   // same rule as game.js `won`: a part-return is NOT a win
    const l1 = r.hits === 0 ? `None of your ${r.picks} hit` : `${r.hits} of your ${r.picks} hit`;
    const end = S.endNote;   // F7: when autoplay ends on a settled round, the end message takes the two lines (the number stays the last round's)
    slateSet('result', signed(net), 'credits', end ? end[0] : l1, end ? end[1] : `${fmt(r.payout)} back on a ${fmt(r.wager)} bet`, won ? 'won' : r.payout > 0n ? 'part' : 'none');
    setLine(end ? end[0] : `${r.hits === 0 ? 'None' : r.hits} of ${r.picks} hit · ${fmt(r.payout)} back`);
    renderFire(); return;
  }
  const n = S.picks, f = riskFacts(n);
  let l1, l2;
  if (S.note) { l1 = S.note; l2 = S.note2 || (f ? `Top pay ${fmt(f.top)} credits` : ''); }
  else if (S.endNote) { l1 = S.endNote[0]; l2 = S.endNote[1]; }
  else if (S.low) { l1 = 'Balance is below the bet.'; l2 = 'Lower the bet to play.'; }
  else if (!n) { l1 = `Pick up to ${MAX_PICKS} numbers.`; l2 = `${DRAW_COUNT} balls, one flag each.`; }
  else { l1 = f.first ? `${f.first} hit${f.first === 1 ? ' pays' : 's pay'} your bet back` : 'Pays below the bet'; l2 = `Top pay ${fmt(f.top)} credits`; }
  slateSet('pre', `${n}/${MAX_PICKS}`, n === MAX_PICKS ? 'full' : 'picked', l1, l2, n ? 'ready' : 'empty');
  setLine(!S.note && !S.endNote && !S.low ? `${n} of ${MAX_PICKS} picked${!n ? ' · tap a number' : n === MAX_PICKS ? ' · card full' : f && f.first ? ` · ${f.first}+ pay back` : ''}` : l1.replace(/\.$/, ''));   // N3 A4: the count is always on the plate while picking
  renderFire();
}
function note(text, text2 = '') { S.note = text; S.note2 = text2; clearTimeout(S.noteT); renderSlate(); S.noteT = setTimeout(() => { S.note = ''; S.note2 = ''; renderSlate(); }, T.NOTE_MS); }

/* ---------- FIRE label: the word and one short line, always inside the wheel's text-safe circle ---------- */
function renderFire() {
  /* look N: the word FIRE (Lilita 20) and at most ONE short Rubik 12 line, both inside the wheel dome's text-safe circle (209/1028 of the wheel canvas, _fire.json):
   * ready = the bet, draw = the paced ball count k/10, autoplay = STOP + k/N, nothing picked = the word and the bet (N2). Every line comes from the paced counter or the bet, never a result. */
  const word = (($('v2FireB') || {}).textContent || 'FIRE').trim();
  let b = word === 'START' ? 'START' : 'FIRE', i = '';
  if (S.auto) { b = 'STOP'; i = `${autoK()}/${S.autoPlanned}`; }
  else if (S.mode === 'draw') i = `${hv.shown}/${DRAW_COUNT}`;
  else if (S.low && S.picks) i = 'Low';
  else i = fmt(S.wager);
  if (b === 'START') i = '';
  if (!S.auto && S.mode !== 'draw' && !S.picks && b === 'FIRE') { b = 'PICK'; i = 'first'; }   // N3 A4: nothing picked: FIRE is off and says why (Pick first)
  if (flB.textContent !== b) flB.textContent = b; if (flI.textContent !== i) flI.textContent = i;
  fl.dataset.k = S.auto ? 'stop' : S.mode === 'draw' ? 'count' : b === 'START' ? 'start' : b === 'PICK' ? 'pick' : 'fire';
  if (S.mode === 'draw' && fireEl && fireEl.style.getPropertyValue('--lkc-n') !== String(pace.shown)) fireEl.style.setProperty('--lkc-n', String(pace.shown));   // N3 A1: the wheel turns with the same counter as the flags (looks.js wrote the raw landing count)
}
new MutationObserver(renderFire).observe($('v2FireB') || doc, { childList: true, characterData: true, subtree: true });

/* ---------- the draw panel ---------- */
const autoK = () => Math.min(S.autoPlanned || 0, (S.autoPlayed || 0) + (S.mode === 'draw' ? 1 : 0));   // r4 (N24): the round being played, the same on FIRE and the panel
function renderDrawPanel() {   // r4 (N17): pegs and words from the one counter, so they always match the flags and the slate
  const n = pace.shown;
  const t = S.auto ? `Autoplay ${autoK()}/${S.autoPlanned} · ball ${hv.shown}` : `Ball ${hv.shown} of ${DRAW_COUNT}`;
  if (dpT.textContent !== t) dpT.textContent = t;
  pegs.forEach((p, k) => p.classList.toggle('on', k < n));
  const s = `${S.roundPicks} number${S.roundPicks === 1 ? '' : 's'} · bet ${fmt(S.roundWager)} · ${RISK_LABEL[S.roundRisk] || ''}`;
  if (dpS.textContent !== s) dpS.textContent = s;
}

/* ---------- the flags: ten canvas pennants on the rope; a pending flag carries its ball's place (1-10) until the first round, then the drawn number ---------- */
function clearFlags() { S.flown.clear(); for (const f of flags) { f.className = 'lkn-flag'; f.querySelector('b').textContent = ''; f.removeAttribute('aria-label'); } flagsEl.dataset.state = 'furled'; }
function ordinalFlags() { flags.forEach(f => { f.className = 'lkn-flag ord'; f.querySelector('b').textContent = ''; }); }   // r4 (N26): blank canvas until a ball names it
/* N3 A1 (N17): ONE source of truth for every readout, driven straight from the landing. A ball the board shows (the .hit / .drawn class that game.js and chest-ceremony.js add on the landing)
 * goes into this queue from the board observer and is DRAINED IN THE SAME TASK, so in the very frame the cell lands the flag, the peg, the header line, FIRE, the wheel and the chart cell
 * move with it (lead 0 balls, normal, turbo, Calm and reduced motion alike). N2 held the readouts back at one step per 340 ms (the V61 3 Hz text rule); that put the board up to 2 balls
 * ahead in normal and 5-6 in turbo (game step 150 ms). The pacing is gone, the order is not: balls are taken in landing order. Pacing only, no outcome is touched. */
const pace = { q: [], shown: 0, hits: 0 };
/* the TEXT readouts (header line, FIRE count, draw panel) read this view. Normal motion: it is the live counter. Reduced motion at TURBO cadence only (game step 150 ms, 6.7 text changes a
 * second, V61 strict per pixel failed at 7): it takes every second ball, so the text changes at most 3.3 times a second and is never more than ONE ball behind. Flags, pegs, wheel and chart follow every ball. */
const hv = { shown: 0, hits: 0 };
function syncView() { if (!(rm() && doc.classList.contains('turbo')) || (pace.shown & 1) || pace.shown === 0) { hv.shown = pace.shown; hv.hits = pace.hits; } }
function paceReset() { pace.q.length = 0; pace.shown = 0; pace.hits = 0; hv.shown = 0; hv.hits = 0; }
/* N2 F10: one spoken line per ball, throttled (LIVE_MIN_MS) and written from the same step as the flag, so a screen reader hears what the rope shows. Text only; nothing flashes. */
const LIVE_MIN_MS = 700; let liveT = 0, livePend = '';
function liveBall(t) { const out = $('v2Live'); if (!out) return; livePend = t; if (liveT) return; out.textContent = t; livePend = ''; liveT = setTimeout(() => { liveT = 0; if (livePend) liveBall(livePend); }, LIVE_MIN_MS); }
function paceStep(e) { if (!hoist(e.n, e.hit)) return; pace.shown++; if (e.hit) pace.hits++; syncView(); liveBall(`Ball ${pace.shown}: ${e.n}, ${e.hit ? 'hit' : 'no hit'}`); renderSlate(); }
function paceTick() { while (pace.q.length) paceStep(pace.q.shift()); }
function paceFlush() { paceTick(); clearTimeout(liveT); liveT = 0; livePend = ''; }
function hoist(n, hit) {
  if (S.flown.has(n)) return false; const k = S.flown.size; if (k >= DRAW_COUNT) return false; S.flown.add(n); S.last = n;
  const f = flags[k]; f.className = 'lkn-flag up ' + (hit ? 'hit' : 'miss'); f.querySelector('b').textContent = String(n);
  f.setAttribute('aria-label', `${n}, ${hit ? 'hit' : 'no hit'}`); flagsEl.dataset.state = 'flying';
  if (!rm() && f.animate) f.animate([{ transform: 'translateY(-8px) scaleY(.7)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: T.HOIST_MS, easing: 'cubic-bezier(.2,.8,.2,1)' });   // one hoist, identical for hit and miss
  /* N3b B2: one damped sway about the rope loop after the hoist (the individual 'rotate' property, so it composes with the hoist transform). Module constants, the same for hit and miss, off under reduced motion / CALM */
  if (!rm() && f.animate) f.animate(SWAY_KF, { duration: T.SWAY_MS, delay: T.HOIST_MS, easing: 'linear' });
  return true;
}
const boardEl = $('board');
if (boardEl) new MutationObserver(list => {
  if (S.mode !== 'draw') return;
  for (const m of list) {
    const c = m.target; if (!c.classList || !c.classList.contains('cell')) continue;
    const was = m.oldValue || '', hitNow = c.classList.contains('hit') && !/\bhit\b/.test(was), drawnNow = c.classList.contains('drawn') && !/\bdrawn\b/.test(was);
    if (hitNow || drawnNow) { const n = Number(c.dataset.n); if (!pace.q.some(x => x.n === n) && !S.flown.has(n)) { pace.q.push({ n, hit: hitNow }); paceTick(); } }
  }
}).observe(boardEl, { subtree: true, attributes: true, attributeFilter: ['class'], attributeOldValue: true });
/* an 11th pick: the card is full; say so on the slate (the board refuses the pick itself) */
if (boardEl) boardEl.addEventListener('pointerdown', e => { const c = e.target.closest && e.target.closest('.cell'); if (!c || S.mode !== 'pre' || S.picks < MAX_PICKS || c.classList.contains('picked')) return; note('Card full.', 'Tap a ship to free it.'); }, true);

/* ---------- the frame budget: the ambient raft loops hold still while the cannons fire and the chests open ---------- */
let held = [];
function holdAmbient() { if (!isN()) return; held = document.getAnimations().filter(a => a.playState === 'running' && a.effect && a.effect.getTiming().iterations === Infinity && a.effect.target && boardEl && boardEl.contains(a.effect.target)); held.forEach(a => a.pause()); }
function releaseAmbient() { held.forEach(a => { if (a.playState === 'paused') a.play(); }); held = []; }

/* ---------- the balance mirror: one change per settle, a short crossfade, never a digit roll ---------- */
const balSrc = document.querySelector('#v2Strip .v2-bal-v');
let balT = 0;
let balWas = balSrc ? balSrc.textContent : '';
if (balSrc) new MutationObserver(() => {   // look N: the strip's own figure settles as ONE scale beat, the same for every amount (the text itself is V2's)
  if (!isN()) return; const t = balSrc.textContent; if (t === balWas) return; balWas = t;
  clearTimeout(balT); balT = setTimeout(() => { if (!rm() && balSrc.animate) balSrc.animate([{ transform: `scale(${T.CREDIT_SETTLE_SCALE})` }, { transform: 'scale(1)' }], { duration: T.CREDIT_SETTLE_MS, easing: 'cubic-bezier(.2,.8,.2,1)' }); }, T.MONEY_SETTLE_MS);
}).observe(balSrc, { childList: true, characterData: true, subtree: true });

/* ---------- game events ---------- */
const AUTO_END = Object.freeze({ 'COMPLETE': 'Autoplay done', 'LOSS LIMIT REACHED': 'Autoplay stopped: loss limit', 'STOP ON WIN': 'Autoplay stopped: win limit', 'BALANCE TARGET REACHED': 'Autoplay stopped: above start',
  'BALANCE BELOW BET': 'Autoplay stopped: balance low', 'PLAYER STOP': 'Autoplay stopped', 'TAB HIDDEN': 'Autoplay paused: tab hidden' });
function autoEnded() {
  const run = S.run; S.run = null; if (!run) return;
  setTimeout(() => {
    const st = (($('status') || {}).textContent || '').trim(), m = /^AUTO ([A-Z ]+?) ·/.exec(st);
    const head = (m && AUTO_END[m[1]]) || 'Autoplay stopped';
    S.endNote = [`${head}.`, `${run.rounds} round${run.rounds === 1 ? '' : 's'}, net ${signed(run.net)} credits`]; renderSlate();
  }, 450);
}
addEventListener('swoob:ui', e => {
  const d = e.detail || {};
  switch (d.type) {
    case 'state': {
      const key = `${d.picks.length}:${d.wager}:${d.risk}`, wasAuto = S.auto, riskWas = S.risk;
      Object.assign(S, { picks: d.picks.length, wager: BigInt(d.wager), low: !!d.low, risk: d.risk, auto: !!d.auto, autoPlayed: d.autoPlayed || 0, autoPlanned: d.autoPlanned || 0, planned: d.plannedRounds || 0, canPlay: !!d.canPlay });
      if (S.auto && !wasAuto) { S.run = { rounds: 0, net: 0n }; S.endNote = null; }
      if (!S.auto && wasAuto) autoEnded();
      if (S.mode === 'result' && key !== S.key && !d.busy) { S.mode = 'pre'; S.result = null; }
      if (key !== S.key && S.endNote && !S.auto && S.key) S.endNote = null;
      if (S.note && S.picks < MAX_PICKS && !S.note2.startsWith('over')) { S.note = ''; clearTimeout(S.noteT); }
      if (riskWas !== S.risk && S.key && isN()) { renderRtp(); queueMicrotask(() => note(`${RISK_LABEL[S.risk]}: ${rtpText} paid back`, 'over many rounds, not each one')); }
      S.key = key; doc.toggleAttribute('data-lkn-auto', S.auto); queueMicrotask(() => { renderSlate(); renderAuto(); markZeroCells(); renderRtp(); renderChartUnit(); syncChips(); }); break;
    }
    case 'round-start': S.mode = 'draw'; S.landed = 0; S.hits = 0; S.last = null; S.roundPicks = S.picks; S.roundWager = S.wager; S.roundRisk = S.risk; S.result = null; S.note = ''; S.endNote = null; S.played = true;
      clearFlags(); paceReset(); flagsEl.dataset.state = 'flying'; delete doc.dataset.lknNet;
      seal.querySelector('.lkn-cap').textContent = 'Fair Check'; doc.dataset.lknPhase = 'draw'; holdAmbient(); renderDrawPanel(); renderSlate(); break;
    case 'landing': S.landed++; S.hits = d.hits; break;   // r4: the readouts follow the paced counter, not the raw landing
    case 'settle': {
      paceFlush();
      S.mode = 'result'; S.result = { picks: d.picks, hits: d.hits, payout: BigInt(d.payout), wager: BigInt(d.wager) };
      const net = S.result.payout - S.result.wager; sess.rounds++; sess.net += net; if (S.run) { S.run.rounds++; S.run.net += net; }
      doc.dataset.lknNet = net < 0n ? 'loss' : 'even';   // a net loss settles plainly: no hit glow, no gold chart cell (hit markers stay as facts)
      doc.dataset.lknPhase = 'settle';
      seal.querySelector('.lkn-cap').textContent = 'Receipt'; renderSlate(); renderSheet();
      /* N3b B2: the settle stamp sits on the header line (where the eye is): 1.18 -> 1 over 160 ms, a NET WIN only (payout > bet), fixed constants, never scaled by the amount; off under reduced motion */
      if (net > 0n && !rm() && hline.animate) hline.animate([{ transform: `scale(${T.STAMP_SCALE})` }, { transform: 'scale(1)' }], { duration: T.STAMP_MS, easing: 'cubic-bezier(.2,.8,.2,1)' });
      break;
    }
    case 'count-end': if (isN()) queueMicrotask(() => {
      const wv = [...doc.querySelectorAll('#v2Strip .v2-win-v')];
      for (const n of wv) for (const a of n.getAnimations()) a.cancel();   // v2 pulses the win figure on every settle; look N stamps it on a net win only
      if (!rm() && S.result && S.result.payout > S.result.wager) for (const n of wv) if (n.offsetParent !== null && n.animate) n.animate([{ transform: `scale(${T.STAMP_SCALE})` }, { transform: 'scale(1)' }], { duration: T.STAMP_MS, easing: 'cubic-bezier(.2,.8,.2,1)' });
    }); break;
    case 'rearm': releaseAmbient(); doc.dataset.lknPhase = 'rest'; relayout(); if (d.recovered) { S.mode = 'pre'; renderSlate(); } break;
    default: break;
  }
});

/* the chart: a cell that pays 0.00 at this bet is left out on the phone (the caption says what pays), so 8 picks and up fit without clipping */
function markZeroCells() { let shown = 0; const all = [...document.querySelectorAll('#v2Chart .v2-cell')], hideZero = all.length > 7; for (const c of all) { const b = c.querySelector('b'); const z = hideZero && !!b && /^0\.00$/.test(b.textContent.trim()); c.classList.toggle('lkn-zero', z); if (!z) shown++; }
  const ch = $('v2Chart'); if (ch) ch.toggleAttribute('data-r4-dense', shown > 5 || (!PHONE_MQ.matches && shown > 8)); }   /* F8: a zero cell stays out at settle too (it popped in and shifted the row) */
const cellsEl = $('v2Cells');
/* N3 A3: on a phone, 7 or more columns go on TWO rows (columns = ceil(n / 2)) so the top prize is always on screen, never behind a scroll. The head line steps aside for those rows (data-rows on #v2Chart). */
function chartRows() { if (!cellsEl) return; const n = [...cellsEl.querySelectorAll('.v2-cell')].filter(c => !c.classList.contains('lkn-zero')).length, two = PHONE_MQ.matches && n > 6, ch = $('v2Chart'), cells = [...cellsEl.querySelectorAll('.v2-cell')].filter(c => !c.classList.contains('lkn-zero')), cols = Math.ceil(n / 2);
  cells.forEach((c, k) => c.classList.toggle('lkn-rs', two && k % cols === 0));
  if (two) { cellsEl.style.setProperty('--cols', String(Math.ceil(n / 2))); cellsEl.dataset.rows = '2'; if (ch) ch.dataset.rows = '2'; } else { cellsEl.style.removeProperty('--cols'); delete cellsEl.dataset.rows; if (ch) delete ch.dataset.rows; } }
if (cellsEl) { new MutationObserver(() => { markZeroCells(); chartRows(); renderChartUnit(); markReach(); chartMore(); }).observe(cellsEl, { childList: true, subtree: true, characterData: true }); addEventListener('resize', chartRows); chartRows(); }
/* look N: the reached chart cell follows the ONE paced counter (pace.hits in the draw, the round's hits after settle), not V2's raw landing hits, so it never leads the flags */
function markReach() {
  const rest = S.mode === 'pre' || (S.mode === 'result' && !S.result);
  const h = S.mode === 'draw' ? pace.hits : S.mode === 'result' && S.result ? S.result.hits : -1;
  for (const c of document.querySelectorAll('#v2Chart .v2-cell')) {
    const m = /(\d+)(?:–(\d+))?/.exec((c.querySelector('em') || {}).textContent || ''); let on = false;
    if (m && !rest && h >= 0) { const lo = +m[1], hi = m[2] != null ? +m[2] : lo; on = h >= lo && h <= hi; }
    c.classList.toggle('lkn-reach', on);
  }
}
/* r4 pass 1 (P2): the chart strip scrolls sideways when its figures do not fit; a chevron shows on the side with more, and the reached cell stays in view */
function chartMore() { const c = cellsEl, ch = $('v2Chart'); if (!c || !ch) return; const max = c.scrollWidth - c.clientWidth;
  const now = c.querySelector('.v2-cell.now, .v2-cell.got'); if (now && max > 1) { const a = now.offsetLeft - c.offsetLeft, b = a + now.offsetWidth; if (a < c.scrollLeft || b > c.scrollLeft + c.clientWidth) c.scrollLeft = Math.max(0, b - c.clientWidth); }
  const m = []; if (max > 1 && c.scrollLeft > 1) m.push('l'); if (max > 1 && c.scrollLeft < max - 1) m.push('r'); const t = m.join(' '); if ((ch.getAttribute('data-r4-more') || '') !== t) { if (t) ch.setAttribute('data-r4-more', t); else ch.removeAttribute('data-r4-more'); } }
if (cellsEl) { cellsEl.addEventListener('scroll', chartMore, { passive: true }); new MutationObserver(chartMore).observe(cellsEl, { subtree: true, attributes: true, attributeFilter: ['class'] }); addEventListener('resize', chartMore); }

/* ---------- buttons ---------- */
seal.addEventListener('click', () => { const b = $('openFair'); if (b) b.click(); });
function renderSheet() {
  const min = Math.floor((performance.now() - sess.t0) / 60000);
  $('lknTime').textContent = min < 1 ? 'under 1 min' : `${min} min`;
  $('lknRounds').textContent = String(sess.rounds);
  $('lknNet').textContent = signed(sess.net);
  const calm = $('rustig'), on = calm && calm.getAttribute('aria-pressed') === 'true';
  $('lknCalm').setAttribute('aria-pressed', String(!!on)); $('lknCalm').querySelector('span').textContent = on ? 'Calm motion: on' : 'Calm motion: off';
}
let lastFocus = null;
function openSheet() { lastFocus = document.activeElement; renderSheet(); sheet.hidden = false; buoy.setAttribute('aria-expanded', 'true'); $('lknClose').focus(); }
function closeSheet() { sheet.hidden = true; buoy.setAttribute('aria-expanded', 'false'); if (lastFocus && lastFocus.focus) lastFocus.focus(); }
buoy.setAttribute('aria-expanded', 'false');
for (const b of [buoy, seal]) b.addEventListener('pointerdown', () => { b.classList.add('pressed'); setTimeout(() => b.classList.remove('pressed'), 180); });
buoy.addEventListener('click', () => (sheet.hidden ? openSheet() : closeSheet()));
$('lknClose').addEventListener('click', closeSheet);
document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && !sheet.hidden) closeSheet(); });
$('lknCalm').addEventListener('click', () => { const c = $('rustig'); if (c) c.click(); setTimeout(renderSheet, 0); });
setInterval(() => { if (!sheet.hidden) renderSheet(); }, 30000);

/* autoplay card: Start is live once rounds and a loss limit are set and numbers are picked */
function renderAuto() {
  if (!autoCfg) return;
  const rounds = +($('autoRounds') || {}).value || 0, loss = ($('autoLoss') || {}).value || '';
  const why = !S.picks ? 'Pick numbers first.' : !rounds ? 'Choose how many rounds.' : !loss ? 'Choose a loss limit: autoplay stops there.' : `Runs ${rounds} rounds. FIRE turns into STOP.`;
  autoHint.textContent = why; const ok = !!(S.picks && rounds && loss);
  autoGo.setAttribute('aria-disabled', String(!ok));
  /* N3 A4: a disabled Start says what is missing (the first missing thing), an enabled one says what it will run */
  autoGo.textContent = ok ? `Start ${rounds} Rounds` : !S.picks ? 'Pick numbers first' : !rounds && !loss ? 'Pick rounds, loss limit' : !rounds ? 'Choose rounds' : 'Pick a loss limit';
}
for (const id of ['autoRounds', 'autoLoss', 'autoStopWin']) { const s = $(id); if (s) s.addEventListener('change', () => { renderAuto(); syncChips(); }); }
autoGo.addEventListener('click', () => { if (autoGo.getAttribute('aria-disabled') === 'true') return; const f = $('v2Fire'); if (f) f.click(); });
autoClose.addEventListener('click', () => { const a = $('auto'); if (a && autoCfg && !autoCfg.hidden) a.click(); const v = $('v2Auto'); if (v) v.focus(); });
renderAuto(); syncChips();
/* N3c F1: on a phone the autoplay card runs from the top of the screen down to the FIRE wheel and never over it, so Rounds, Loss limit, Stop on a win and the Stop-above checkbox are all on screen.
   The two px values are layout only (--lkn-auto-b the gap under the card, --lkn-auto-h its tallest height). If a very short screen still cannot hold the card, the body scrolls and a cue shows. */
const AUTO_FIRE_GAP = 14, AUTO_TOP_GAP = 4;
/* on a phone the status line ("Runs 10 rounds...") sits in the title row, so the card stays short; on a wider screen it keeps its place at the end of the body */
function homeHint() { const body = autoCfg && autoCfg.querySelector('.lkn-autobody'); if (!body) return; if (PHONE_MQ.matches) { if (autoHint.parentNode !== autoCfg) autoCfg.insertBefore(autoHint, body); } else if (autoHint.parentNode !== body) body.append(autoHint); }
homeHint(); PHONE_MQ.addEventListener('change', () => { homeHint(); placeAuto(); });
function placeAuto() {
  if (!autoCfg || autoCfg.hidden) return; const f = $('v2Fire'), body = autoCfg.querySelector('.lkn-autobody');
  if (PHONE_MQ.matches && f) {
    const t = f.getBoundingClientRect().top, plate = document.querySelector('#v2 .v2-plate'), autoSafeT = plate ? plate.getBoundingClientRect().bottom : 0;   // the card starts under the header plate
    autoCfg.style.setProperty('--lkn-auto-b', Math.max(0, Math.round(innerHeight - t + AUTO_FIRE_GAP)) + 'px');
    autoCfg.style.setProperty('--lkn-auto-h', Math.max(120, Math.round(t - AUTO_FIRE_GAP - autoSafeT - AUTO_TOP_GAP)) + 'px');
  } else { autoCfg.style.removeProperty('--lkn-auto-b'); autoCfg.style.removeProperty('--lkn-auto-h'); }
  if (body) autoCfg.toggleAttribute('data-more', body.scrollHeight > body.clientHeight + 2 && body.scrollTop + body.clientHeight < body.scrollHeight - 2);
}
if (autoCfg) { new MutationObserver(() => requestAnimationFrame(placeAuto)).observe(autoCfg, { attributes: true, attributeFilter: ['hidden'] }); addEventListener('resize', placeAuto); const ab = autoCfg.querySelector('.lkn-autobody'); if (ab) ab.addEventListener('scroll', placeAuto, { passive: true }); }
/* arrow keys move inside a chip group (radio pattern) */
if (autoCfg) autoCfg.addEventListener('keydown', ev => { const b = ev.target.closest && ev.target.closest('.lkn-chip'); if (!b || !['ArrowLeft', 'ArrowRight'].includes(ev.key)) return;
  const all = [...b.parentNode.children], k = all.indexOf(b) + (ev.key === 'ArrowRight' ? 1 : -1), n = all[(k + all.length) % all.length]; n.click(); n.focus(); ev.preventDefault(); });

/* ---------- N2 F5 / F9: every sheet takes focus when it opens, Tab stays inside it, and closing (button, backdrop or Esc) returns focus to the control that opened it ---------- */
const sideEl = $('sideDrawer'), sideToggle = $('layoutDrawerToggle');
const drawerX = mk('button', 'lkn-drawer-x', '<span aria-hidden="true">×</span>'); drawerX.type = 'button'; drawerX.id = 'lknDrawerX'; drawerX.setAttribute('aria-label', 'Close menu');
const drawerScrim = mk('div', 'lkn-drawer-scrim'); drawerScrim.setAttribute('aria-hidden', 'true');
if (sideEl) { sideEl.append(drawerX); document.body.append(drawerScrim); }
const closeSide = () => { if (sideEl && sideEl.classList.contains('open') && sideToggle) sideToggle.click(); };
drawerX.addEventListener('click', closeSide); drawerScrim.addEventListener('click', closeSide);
if (autoCfg) { autoCfg.setAttribute('role', 'dialog'); autoCfg.removeAttribute('aria-label'); autoCfg.setAttribute('aria-labelledby', 'lknAutoT'); }
const PANELS = [
  { el: $('dFair'), open: n => n.classList.contains('open'), first: n => n.querySelector('.close') },
  { el: $('dInfo'), open: n => n.classList.contains('open'), first: n => n.querySelector('.close') },
  { el: $('dHistory'), open: n => n.classList.contains('open'), first: n => n.querySelector('.close') },
  { el: $('dRank'), open: n => n.classList.contains('open'), first: n => n.querySelector('.close') },
  { el: sheet, open: n => !n.hidden, first: () => $('lknClose') },
  { el: autoCfg, open: n => !n.hidden, first: n => n.querySelector('.lkn-chip[tabindex="0"]') || n.querySelector('.lkn-chip') },
  { el: sideEl, open: n => n.classList.contains('open'), first: () => drawerX },
].filter(q => q.el);
const inAnyPanel = n => PANELS.some(q => q.el.contains(n));
const FOCUSABLE = 'a[href], button, input, select, textarea, [tabindex]';
const focusables = root => [...root.querySelectorAll(FOCUSABLE)].filter(e => !e.disabled && e.tabIndex >= 0 && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden' && !e.closest('[inert], [hidden]'));
const lastOpen = new Map(); let openerEl = null;
function noteOpener() { const a = document.activeElement; openerEl = window.__opener || (a && a !== document.body && !inAnyPanel(a) ? a : openerEl); window.__opener = null; }
function panelChanged(q) {
  const now = !!q.open(q.el), was = !!lastOpen.get(q.el); if (now === was) return; lastOpen.set(q.el, now);
  if (q.el === sideEl) drawerScrim.classList.toggle('on', now);
  if (now) { if (q.el !== sheet) noteOpener(); requestAnimationFrame(() => { const f = q.first(q.el); if (f && q.open(q.el)) f.focus({ preventScroll: true }); }); }
  else if (q.el !== sheet) { const a = document.activeElement, o = openerEl; if ((!a || a === document.body || q.el.contains(a)) && o && o.isConnected) { requestAnimationFrame(() => { if (!PANELS.some(r => r.open(r.el))) o.focus({ preventScroll: true }); }); } }
}
for (const q of PANELS) { lastOpen.set(q.el, !!q.open(q.el)); new MutationObserver(() => panelChanged(q)).observe(q.el, { attributes: true, attributeFilter: ['class', 'hidden'] }); }
document.addEventListener('keydown', ev => {
  if (ev.key !== 'Tab') return;
  const q = PANELS.find(r => r.open(r.el)); if (!q) return;
  const f = focusables(q.el); if (!f.length) return; const a = document.activeElement, i = f.indexOf(a);
  if (!q.el.contains(a) || i < 0) { ev.preventDefault(); f[ev.shiftKey ? f.length - 1 : 0].focus(); return; }
  if (ev.shiftKey && i === 0) { ev.preventDefault(); f[f.length - 1].focus(); } else if (!ev.shiftKey && i === f.length - 1) { ev.preventDefault(); f[0].focus(); }
}, true);
/* #mute is a toggle: the sound state is a pressed state (game.js writes the icon, this mirrors it) */
const muteEl = $('mute');
if (muteEl) { const syncMute = () => muteEl.setAttribute('aria-pressed', String(!muteEl.textContent.includes('\u{1F507}'))); syncMute(); new MutationObserver(syncMute).observe(muteEl, { childList: true, characterData: true, subtree: true }); }

/* ---------- layout: the pennants hang from the painted hook points; the tags sit by the header plaque. On layout events only (never during a draw). ---------- */
const set = (n, o) => { for (const k in o) n.style[k] = Math.round(o[k] * 10) / 10 + 'px'; };
/* hook points (backdrop px) from art-s17/nautilus/anchors.json: phone strip 1536 x 788, hooks at x = (i + .5) x 153.6; desktop 2752 x 1536 brass snap rings.
 * Desktop pennants run at scale 0.6 about their hook (bottom at image y 607 at the middle hooks) instead of moving the board; the choice is recorded in BUILD-LOG.md. */
const HOOK = Object.freeze({
  phone: { W: 1536, H: 788, pw: 138.2, ys: [373, 431, 476, 505, 521, 524, 503, 475, 435, 370] },
  desk: { pw: 105, scale: 0.6, min: 0.3, clear: 3, pts: [[876.5, 449], [995, 477.5], [1109, 497.5], [1233, 512.5], [1372, 520], [1510, 514], [1632.5, 502.5], [1758.5, 482.5], [1876.5, 454], [1991, 416]] } });
let lastLay = '', revealT = 0, geo = null;
function layout() {
  if (!isN() || !boardEl) return;
  if (doc.dataset.lknPhase === 'draw') return;   // never during a draw
  const vw = innerWidth, b = boardEl.getBoundingClientRect(), plate = $('v2Plate'), pr = plate ? plate.getBoundingClientRect() : { left: 58, right: vw - 58, top: 6, bottom: 66 };
  if (!(b.width > 0)) return;
  const phone = PHONE_MQ.matches;
  let pts, fw;
  if (phone) {
    const s = vw / HOOK.phone.W; fw = HOOK.phone.pw * s;
    pts = HOOK.phone.ys.map((y, i) => [(i + 0.5) * 153.6 * s, y * s]);
    set(shore, { left: 0, top: 0, width: vw, height: HOOK.phone.H * s }); yard.dataset.lay = 'phone';
  } else {
    const x = backdrop();
    pts = HOOK.desk.pts.map(([px, py]) => [x.ox + px * x.s, x.oy + py * x.s]);
    /* the pennants hang from the painted hooks and must clear the board: the scale is the largest (up to HOOK.desk.scale) at which the lowest pennant ends DESK_CLEAR_PX above the first cell row */
    const room = Math.min(...pts.map(([, py]) => b.top - HOOK.desk.clear - py)), kFit = room / (HOOK.desk.pw * x.s * FLAG.H / FLAG.W), k = Math.min(HOOK.desk.scale, Math.max(HOOK.desk.min, kFit));
    fw = HOOK.desk.pw * k * x.s;
    set(shore, { left: 0, top: 0, width: 0, height: 0 }); yard.dataset.lay = 'desk';
  }
  const fh = fw * FLAG.H / FLAG.W; geo = { phone, pts, fw, fh };
  set(flagsEl, { left: 0, top: 0, width: vw, height: 0 }); flagsEl.style.setProperty('--fw', fw.toFixed(2) + 'px'); flagsEl.style.setProperty('--fh', fh.toFixed(2) + 'px');
  flags.forEach((f, k) => { const [px, py] = pts[k]; f.style.left = (px - fw / 2).toFixed(1) + 'px'; f.style.top = (py - fh / FLAG.H).toFixed(1) + 'px'; });
  if (phone) { const ty = Math.max(Math.round(pr.bottom - 14), Math.min(Math.round(pr.bottom - 6), Math.floor(b.top - 44 - 0.5))), th = Math.max(34, Math.min(44, Math.floor(b.top - ty - 0.5)));   // N3 A5: 44 px tall where the board leaves the room (up to 8 px more overlap with the display-only plate)
    set(buoy, { left: vw / 2 - 116, top: ty, width: 112, height: th }); set(seal, { left: vw / 2 + 4, top: ty, width: 112, height: th }); }   // N2 F2: a tag hit box never reaches the first board row
  else { set(buoy, { left: pr.left - 12 - 112, top: pr.top + 8, width: 112, height: 44 }); set(seal, { left: pr.right + 12, top: pr.top + 8, width: 112, height: 44 }); }
  const sig = [Math.round(b.top), Math.round(b.left), vw, Math.round(pr.bottom)].join(',');
  if (sig !== lastLay) { lastLay = sig; clearTimeout(revealT); revealT = setTimeout(reveal, T.READY_QUIET_MS); }   // shown only after the board has been still for READY_QUIET_MS
}
/* load stability (r2 D10 / CLS): the yard stays hidden until two layout passes agree, so it never jumps after it is first shown */
function reveal() { if (!doc.hasAttribute('data-lkn-ready')) doc.setAttribute('data-lkn-ready', ''); }
setTimeout(() => { layout(); reveal(); }, T.READY_MAX_MS);
const relayout = () => requestAnimationFrame(layout);
addEventListener('resize', relayout);
addEventListener('swoob:board-layout', relayout);
addEventListener('swoob:board-lift', relayout);
document.fonts?.ready.then(() => { relayout(); setTimeout(relayout, 120); });
new MutationObserver(relayout).observe(doc, { attributes: true, attributeFilter: ['data-look'] });
requestAnimationFrame(layout); setTimeout(layout, 400); setTimeout(layout, 900);

/* ---------- the game's drawers in look D: the copy says what this screen shows, multipliers read "×", amounts are credits ---------- */
const COPY = Object.freeze({   // N3b B1: shortened; the rules that left the lead are in the list under it (RULES), the codes have their own plain lead (codesBox)
  fairH: 'Fair check',
  fairLead: 'The draw was locked before you pressed FIRE. This page works it out again from the codes below.',
  infoH: 'How it pays',
  infoLead: 'Pick 1 to 10 numbers and press FIRE. The cannons fire 10 balls at the 40 rafts.',
});
const ORIG = new Map();
function setCopy(sel, text) { const n = document.querySelector(sel); if (!n) return; if (!ORIG.has(sel)) ORIG.set(sel, n.textContent); const t = isN() ? text : ORIG.get(sel); if (n.textContent !== t) n.textContent = t; }
function applyCopy() { setCopy('#v2Strip > span:first-child em', 'Demo credits'); setCopy('#autoConfig label.check span', 'Stop above my start balance'); setCopy('#dFair h3', COPY.fairH); setCopy('#dFair .lead', COPY.fairLead); setCopy('#dInfo h3', COPY.infoH); setCopy('#dInfo .lead', COPY.infoLead); }
const timesX = root => { if (!isN() || !root) return; const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); for (let t; (t = w.nextNode());) { const v = t.nodeValue.replace(/(\d\.\d+)x(?![a-z])/g, '$1×'); if (v !== t.nodeValue) t.nodeValue = v; } };
for (const r of document.querySelectorAll('#dInfo .paytable, #sideDrawer .paytable')) new MutationObserver(() => timesX(r)).observe(r, { childList: true, subtree: true, characterData: true });
applyCopy(); renderReceipt2(); document.querySelectorAll('#dInfo .paytable, #sideDrawer .paytable').forEach(timesX);
new MutationObserver(applyCopy).observe(doc, { attributes: true, attributeFilter: ['data-look'] });

/* r4 feel: the BET value pulses 1 -> 1.08 -> 1 over 90 ms when - or + changes it (the same pulse for every value; off under reduced motion) */
const betV = $('v2BetV'); let betWas = betV ? betV.textContent : '';
if (betV) new MutationObserver(() => { const t = betV.textContent; if (t === betWas) return; betWas = t; if (!isN() || rm() || !betV.animate || S.mode === 'draw') return;
  betV.animate([{ transform: 'scale(1)' }, { transform: `scale(${T.BET_PULSE_SCALE})` }, { transform: 'scale(1)' }], { duration: T.BET_PULSE_MS, easing: 'ease-out' }); }).observe(betV, { childList: true, characterData: true, subtree: true });
clearFlags(); ordinalFlags(); renderSlate(); renderRtp(); doc.dataset.lknPhase = 'rest';
window.__lkn = { get geo() { return geo; }, get mode() { return S.mode; }, flags: () => flags.map(f => (f.classList.contains('hit') ? 'H' : f.classList.contains('miss') ? 'm' : '-')).join(''), slate: () => [sBig.textContent, sL1.textContent, sL2.textContent].join(' | '),
  fire: () => [flB.textContent, flI.textContent].join(' | '), held: () => held.length, layout,
  sync: () => ({ flags: flags.filter(f => f.classList.contains('up')).length, flagHits: flags.filter(f => f.classList.contains('hit')).length, pegs: pegs.filter(p => p.classList.contains('on')).length,
    panel: dpT.textContent, line: hline.textContent, reach: [...document.querySelectorAll('#v2Chart .v2-cell.lkn-reach em')].map(e => e.textContent).join('|'), slateBig: sBig.textContent, fire: [flB.textContent, flI.textContent].join(' | '), shown: pace.shown, hits: pace.hits, queued: pace.q.length, mode: S.mode }) };

/* =====================================================================================================================================================
 * N3b (presentation only). B1: the menu, the Fair Check / receipt, the rules and the play-safe toggle are rebuilt in the pearl + brass kit (CSS: look-n.css
 * "N3b KIT LAYER"); this block only adds word labels, accessible names, short copy and a few wrapper nodes. B2: Random / Clear get a label child to press.
 * Nothing here reads or changes an outcome, a payout or a timing of the draw.
 * ===================================================================================================================================================== */
/* B2: Random and Clear press like the other plates. The LABEL (a child span) scales; the button box and its hit area never move (N2 F3). v2.js rewrites their text on
 * every render, so the span is put back after each write (same text, so nothing else changes). */
for (const id of ['v2Random', 'v2Clear']) {
  const b = $(id); if (!b) continue;
  const wrap = () => { if (b.childNodes.length === 1 && b.firstChild.nodeType === 3) { const sp = mk('span', 'lkn-pl'); sp.textContent = b.firstChild.nodeValue; b.replaceChildren(sp); } };
  wrap(); new MutationObserver(wrap).observe(b, { childList: true });
}
/* B1 menu: every control is an icon plus a word. The game writes the sound emoji and "MUSIC A"; the look shows a word label (data-l, drawn by CSS) and sets a matching name. */
const UTIL = Object.freeze({ mute: 'Sound', rustig: 'Calm motion', openHistory: 'Your rounds', openFair: 'Fair check', openInfo: 'How it pays', musicAB: 'Music' });
function utilLabels() {
  if (!isN()) return;
  for (const [id, word] of Object.entries(UTIL)) {
    const b = $(id); if (!b) continue; let l = word, name = word;
    if (id === 'mute') { const on = b.getAttribute('aria-pressed') !== 'false'; l = `Sound: ${on ? 'on' : 'off'}`; }
    if (id === 'rustig') { const on = b.getAttribute('aria-pressed') === 'true'; l = `Calm: ${on ? 'on' : 'off'}`; name = 'Calm motion'; }
    if (id === 'musicAB') { const k = b.dataset.lknTrack || ((/MUSIC ([AB])/.exec(b.textContent || '') || [])[1]) || 'A'; b.dataset.lknTrack = k; l = `Music: ${k}`; name = `Music: ${k}, test switch`; }
    if (b.dataset.l !== l) b.dataset.l = l;
    if (b.getAttribute('aria-label') !== name) b.setAttribute('aria-label', name);
  }
}
for (const id of Object.keys(UTIL)) {
  const b = $(id); if (!b) continue;
  new MutationObserver(() => { if (id === 'musicAB') { const m = /MUSIC ([AB])/.exec(b.textContent || ''); if (m) b.dataset.lknTrack = m[1]; } utilLabels(); })
    .observe(b, { childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: ['aria-pressed'] });
}
/* the rank chip says what its points are, in one short line (points are not money and never touch the odds: framework/rank.js) */
const rankChip = $('rankchip');
if (rankChip) { const pn = mk('p', 'lkn-ptsnote', 'Points come from play. They earn titles, never better odds.'); pn.id = 'lknPtsNote'; rankChip.after(pn); rankChip.setAttribute('aria-describedby', 'lknPtsNote'); }
utilLabels();

/* B1 Fair Check: a demo label, a plain lead line, the receipt in two groups (this round | the codes that check it), Share in title case */
const fairEl = $('dFair');
if (fairEl) { const demo = mk('p', 'lkn-fairdemo', '<span class="lkn-pill">Demo</span><span>Demo credits, no real money.</span>'); const h = fairEl.querySelector('h3'); if (h) h.after(demo); }
const CODE_LAB = Object.freeze({ 'Your seed': 'Your seed', 'Server seed': 'Server seed', 'Locked hash': 'Lock (hash)', 'Game tag': 'Game tag', 'Next hash': 'Next lock' });
const codesBox = mk('div', 'lkn-codes'); codesBox.innerHTML = '<h4>Check this round yourself</h4><p>These codes rebuild the draw. Copy them and check anywhere: the receipt only matches the numbers you played.</p>';
const codesDl = mk('dl', 'lkn-receipt lkn-receipt-codes'); codesDl.setAttribute('aria-label', 'Codes that check this round'); codesBox.append(codesDl);
function receiptGroups() {
  const kids = [...receipt2.children]; codesDl.textContent = ''; let any = false;
  for (let i = 0; i + 1 < kids.length; i += 2) {
    const dt = kids[i], dd = kids[i + 1], k = dt.textContent;
    if (k === 'Re-derived') { dt.textContent = 'Check'; const parts = dd.textContent.split(' · ').map(s => s.replace(/^MATCH$/, 'Matches').replace(/^MISMATCH$/, 'Does not match'));
      dd.textContent = ''; for (const p of parts) dd.append(mk('span', 'lkn-seg', p)); }
    else if (dd.textContent.includes(' · ')) { const parts = dd.textContent.split(' · '); dd.textContent = ''; for (const p of parts) dd.append(mk('span', 'lkn-seg', p)); }
    if (CODE_LAB[k]) { dt.textContent = CODE_LAB[k]; dd.classList.add('lkn-code'); codesDl.append(dt, dd); any = true; }
  }
  if (any && !codesBox.isConnected) receipt2.after(codesBox); else if (!any && codesBox.isConnected) codesBox.remove();
}
/* runs after renderReceipt2 (that observer was attached first, so it fires first for the same mutation) */
if (receiptSrc) new MutationObserver(receiptGroups).observe(receiptSrc, { childList: true, subtree: true, characterData: true });
receiptGroups();

/* B1 rules: a short lead, then the rest of the same rules as a short list (the meaning is unchanged, it is only split) */
const infoEl = $('dInfo');
const RULES = Object.freeze([
  ['Hits', 'A ball on one of your numbers opens a chest: a hit.'],
  ['Flags', 'Each ball raises a flag on the rope: gold with a tick for a hit, grey and torn for a miss.'],
  ['Pays', 'The table shows what each hit count pays, as × your bet. 1.00× is your bet back.'],
  ['Risk', 'Risk picks the table. Higher risk pays on fewer hit counts and more at the top.'],
  ['RTP', 'Over a very large number of rounds the game pays back about 96 credits for every 100 bet. One round can land far above or below that.'],
  ['Credits', 'All amounts are demo credits.'],
]);
if (infoEl) { const dl = mk('dl', 'lkn-rules'); for (const [k, v] of RULES) { const dt = mk('dt'); dt.textContent = k; const dd = mk('dd'); dd.textContent = v; dl.append(dt, dd); } const lead = infoEl.querySelector('.lead'); if (lead) lead.after(dl); }

/* B1 copy for the rebuilt sheets (stop-slop + humanizer pass: short, concrete, sentence case; Share in title case) */
const COPY3B = Object.freeze({
  seedLabel: 'Your seed (change it between rounds)',
  histH: 'Your rounds', statsH: 'Your numbers', rankH: 'Your ranks',
  share: 'Share This Round',
  fairFoot: 'Before each round the server seed is locked as a hash and shown after. In this demo the seed is made on your device; a live host makes and locks it on its server.',
});
function applyCopy3b() { setCopy('#dFair .field label', COPY3B.seedLabel); setCopy('#share', COPY3B.share); setCopy('#dFair .footnote', COPY3B.fairFoot); setCopy('#dHistory h3:nth-of-type(1)', COPY3B.histH); setCopy('#dHistory h3:nth-of-type(2)', COPY3B.statsH); setCopy('#dRank h3', COPY3B.rankH); utilLabels(); }
applyCopy3b(); new MutationObserver(applyCopy3b).observe(doc, { attributes: true, attributeFilter: ['data-look'] });

/* B1 a11y: a sheet opened from INSIDE another open sheet (Your rounds / Fair check / How it pays from the menu) gives focus back to the control that opened it */
const innerOpener = new Map();
for (const q of PANELS) new MutationObserver(() => {
  if (q.open(q.el)) { const a = document.activeElement, host = PANELS.find(r => r !== q && r.open(r.el) && r.el.contains(a)); if (host && !innerOpener.has(q.el)) innerOpener.set(q.el, a); return; }
  const o = innerOpener.get(q.el); innerOpener.delete(q.el);
  if (o && o.isConnected) requestAnimationFrame(() => { const a = document.activeElement; if (PANELS.some(r => r.open(r.el) && r.el.contains(o)) && (!a || a === document.body || q.el.contains(a))) o.focus({ preventScroll: true }); });
}).observe(q.el, { attributes: true, attributeFilter: ['class', 'hidden'] });
