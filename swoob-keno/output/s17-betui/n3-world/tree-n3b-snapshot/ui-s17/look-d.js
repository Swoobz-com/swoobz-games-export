/* SWOOB KENO · S17 r3 look D "the signal yard", painted after mock A (r1-world/concepts/mockA-signal-yard.png). Presentation only: it never decides an
 * outcome, a payout or a timing of the draw, and it is inert unless html[data-look="d"].
 * r3 (Tim after r2: "every element looks ugly", the CSS-gradient controls, flags, chart and sheets): the yard and the deck are now painted art from the r3 kit
 * (art-s17/kit-*.png): a timber beam with iron bands across the screen (d-beam-strip), the chalk slate hanging from it (d-slate, 9-slice), a rope with ten
 * numbered canvas pennants over the dead water above the board (kit-flag-plain / -hit / -miss, the number printed by the game), the deck console on painted
 * wood plates with brass rims (kit-btn-plate, kit-btn-round, kit-risk-bar, kit-panel) and a brass ship-wheel FIRE (kit-fire-ring over kit-fire-core) whose
 * label sits inside the text-safe circle. During the draw the deck keeps a labelled draw panel (what is being played + ten pegs), so it never goes empty.
 * Sources (read only): swoob:ui events, the board cells' hit / drawn classes, js/math.js pay tables (payRow / settlePayout: the same facts the chart shows).
 * RG-C5: every beat is a module constant and identical for every result; colour by "paid at least the bet" (game.js `won`), never by the size of a win.
 * A net-loss round settles plainly negative: the slate is neutral, the hit glow on the board goes out, the chart's reached cell drops its gold. */
import * as M from '../js/math.js';
import { payDisclosure } from '../js/pay-disclosure.js';
const { DRAW_COUNT, MAX_PICKS, payRow, settlePayout } = M;

const doc = document.documentElement;
const isD = () => doc.dataset.look === 'd';
const rm = () => doc.dataset.rm === '1' || matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = id => document.getElementById(id);
const PHONE_MQ = matchMedia('(max-width: 1023px) and (orientation: portrait)');
const T = Object.freeze({ DRAW_TEXT_MIN_MS: 340, HOIST_MS: 240, SLATE_FADE_MS: 160, MONEY_SETTLE_MS: 140, MONEY_FADE_MS: 220, NOTE_MS: 1800, READY_MAX_MS: 2500, READY_QUIET_MS: 350,
  BET_PULSE_MS: 90, BET_PULSE_SCALE: 1.08, CREDIT_SETTLE_MS: 220, CREDIT_SETTLE_SCALE: 1.06, STAMP_MS: 160, STAMP_SCALE: 1.18, STAMP_LINES_DELAY_MS: 165 });   // module constants (RG-C5); r4 feel beats are the same for every value   // module constants (RG-C5)
const FLAG = Object.freeze({ W: 300, H: 415 });   // kit flag canvas; the rope loop is at (150, 1)
const fmt = micro => { const neg = micro < 0n; const a = neg ? -micro : micro; return `${neg ? '−' : ''}${(a / 1_000_000n).toString().replace(/\B(?=(\d{3})+$)/g, ',')}.${((a % 1_000_000n) / 10_000n).toString().padStart(2, '0')}`; };
const signed = micro => (micro > 0n ? '+' : '') + fmt(micro);
const mk = (tag, cls, html) => { const n = document.createElement(tag); if (cls) n.className = cls; if (html != null) n.innerHTML = html; return n; };
const RISK_LABEL = Object.freeze({ classic: 'Classic', low: 'Low', medium: 'Medium', high: 'High' });

/* ---------- DOM: the yard ---------- */
const yard = mk('div', 'lkd-yard'); yard.id = 'lkdYard';            // z -1: above the water plate, BELOW the board
const tags = mk('div', 'lkd-tags'); tags.id = 'lkdTags';            // z 2: the two tappable tags
const shore = mk('div', 'lkd-shore'); shore.setAttribute('aria-hidden', 'true');   // phone: the painted cove strip (art-s17/kit-backdrop-phone.jpg)
const beam = mk('div', 'lkd-beam'); beam.setAttribute('aria-hidden', 'true');      // the timber beam with iron bands across the screen
const SVGNS = 'http://www.w3.org/2000/svg';
const rope = document.createElementNS(SVGNS, 'svg'); rope.setAttribute('class', 'lkd-rope'); rope.setAttribute('aria-hidden', 'true');
rope.innerHTML = '<path class="r0"/><path class="r1"/><path class="r2"/>';
const flagsEl = mk('ol', 'lkd-flags'); flagsEl.setAttribute('aria-label', 'Balls drawn this round');
const flags = [];
for (let k = 0; k < DRAW_COUNT; k++) { const f = mk('li', 'lkd-flag', '<b></b>'); f.dataset.k = String(k); flags.push(f); flagsEl.append(f); }
const slate = mk('div', 'lkd-slate'); slate.setAttribute('aria-hidden', 'true');   // V2's live region announces every phase in words
slate.innerHTML = '<div class="lkd-big"><b></b></div><i class="lkd-l1"></i><i class="lkd-l2"></i>';
const sBig = slate.querySelector('.lkd-big b'), sL1 = slate.querySelector('.lkd-l1'), sL2 = slate.querySelector('.lkd-l2'), bigBox = slate.querySelector('.lkd-big');
const seal = mk('button', 'lkd-tag lkd-seal', '<span class="lkd-ico" aria-hidden="true"></span><span class="lkd-cap">Fair Check</span>'); seal.type = 'button'; seal.id = 'lkdSeal';
seal.setAttribute('aria-label', 'Fair check: the locked draw and your receipt');
const buoy = mk('button', 'lkd-tag lkd-buoy', '<span class="lkd-ico" aria-hidden="true"></span><span class="lkd-cap">Play Safe</span>'); buoy.type = 'button'; buoy.id = 'lkdSafe';
buoy.setAttribute('aria-haspopup', 'dialog'); buoy.setAttribute('aria-controls', 'lkdSheet'); buoy.setAttribute('aria-label', 'Play safe: time, limits and calm motion');
yard.append(shore, rope, beam, flagsEl, slate); tags.append(buoy, seal);
document.body.append(yard, tags);

/* the play-safe card: the harbour master's card (paper on the quay), non-modal; Esc and Close shut it */
const sheet = mk('section', 'lkd-sheet lkd-paper'); sheet.id = 'lkdSheet'; sheet.setAttribute('role', 'dialog'); sheet.setAttribute('aria-labelledby', 'lkdSheetT'); sheet.hidden = true;
sheet.innerHTML = `<h2 id="lkdSheetT">Play safe</h2>
<dl><div><dt>Playing for</dt><dd id="lkdTime">0 min</dd></div><div><dt>Rounds</dt><dd id="lkdRounds">0</dd></div><div><dt>Session</dt><dd id="lkdNet">0.00</dd></div></dl>
<p class="lkd-unitline">Every amount here is demo credits. No real money is played.</p>
<button type="button" class="lkd-calm" id="lkdCalm" aria-pressed="false"><span>Calm motion: off</span><i>Less movement, same game</i></button>
<p>Deposit limits, loss limits and time-outs arrive with cash play.</p>
<p>If it stops being fun, stop. Free help: begambleaware.org</p>
<button type="button" class="lkd-close" id="lkdClose">Close</button>`;
document.body.append(sheet);

/* ---------- DOM: the deck ---------- */
const v2 = $('v2');
const unit = mk('span', 'lkd-unit', 'Demo'); unit.title = 'Demo credits: no real money';   // the label above the balance names the unit (Credits); the chip names the mode (Demo)
const balSpan = document.querySelector('#v2 .v2-bar-txt > span'); if (balSpan) balSpan.append(unit);
/* the chart caption: what the figures are (credits back at this bet) and, on desktop, the return-to-player in plain words */
const chartU = mk('span', 'lkd-chartu'); const rtp = mk('span', 'lkd-rtp');
const chartHead = document.querySelector('#v2Chart .v2-chart-head'); if (chartHead) chartHead.append(chartU, rtp);
const pct1 = bps => { const t = Number(bps) / 100; return t.toFixed(1); };
let rtpText = '';
function renderRtp() { try { const d = payDisclosure(M, S.risk); rtpText = `${pct1(d.rtpMinBps)}–${pct1(d.rtpMaxBps)}%`; const t = `RTP ${rtpText}: paid back over many rounds`; if (rtp.textContent !== t) rtp.textContent = t; } catch { /* unknown risk: leave it */ } }
function renderChartUnit() { const t = S.picks ? `credits back on a ${fmt(S.wager)} bet` : ''; if (chartU.textContent !== t) chartU.textContent = t; }
/* the risk caption says what risk does */
const riskEl = $('v2Risk'); const riskWhy = mk('span', 'lkd-riskwhy', 'higher = rarer pays, bigger top'); riskWhy.setAttribute('aria-hidden', 'true');
if (riskEl) { riskEl.append(riskWhy); riskEl.setAttribute('aria-description', 'Higher risk pays on fewer hit counts and pays more at the top. Every table returns about 96.5 percent over many rounds.'); }
/* FIRE: our own label inside the wheel's text-safe circle (the word + one short line) */
const fireEl = $('v2Fire'); const fl = mk('span', 'lkd-fl', '<b></b><i></i>'); fl.setAttribute('aria-hidden', 'true');
if (fireEl) fireEl.append(fl);
const flB = fl.querySelector('b'), flI = fl.querySelector('i');
/* the draw panel: in the setup rows while the balls fly (what is being played, ten pegs = balls landed) */
const drawp = mk('div', 'lkd-drawp', '<span class="lkd-dp-t"></span><span class="lkd-pegs">' + '<i></i>'.repeat(DRAW_COUNT) + '</span><span class="lkd-dp-s"></span>');
drawp.setAttribute('aria-hidden', 'true'); if (v2) v2.append(drawp);
const dpT = drawp.querySelector('.lkd-dp-t'), dpS = drawp.querySelector('.lkd-dp-s'), pegs = [...drawp.querySelectorAll('.lkd-pegs i')];

/* the autoplay card: painted chips instead of the native selects (the selects stay the source the game reads), a visible Start, a plain hint */
const autoCfg = $('autoConfig');
const autoGo = mk('button', 'lkd-autogo', 'Start autoplay'); autoGo.type = 'button'; autoGo.id = 'lkdAutoGo';
const autoHint = mk('p', 'lkd-autohint'); autoHint.id = 'lkdAutoHint';
const autoClose = mk('button', 'lkd-autoclose', 'Close'); autoClose.type = 'button'; autoClose.id = 'lkdAutoClose';
const CHIPS = Object.freeze({ autoRounds: { title: 'Rounds', fmt: v => (v === '0' ? 'Off' : v) }, autoLoss: { title: 'Loss limit, in bets', fmt: v => (v === '' ? null : v) },   // r4: one row per group on a phone
  autoStopWin: { title: 'Stop on a win of, × bet', fmt: v => (v === '0' ? 'Off' : `${v}×`) } });
const chipGroups = [];
if (autoCfg) {
  for (const [id, c] of Object.entries(CHIPS)) {
    const sel = $(id); if (!sel) continue;
    const g = mk('div', 'lkd-chips'); g.setAttribute('role', 'radiogroup'); const gid = `lkdG-${id}`; g.dataset.for = id;
    g.innerHTML = `<span class="lkd-chips-t" id="${gid}">${c.title}</span><span class="lkd-chips-r"></span>`; g.setAttribute('aria-labelledby', gid);
    const row = g.querySelector('.lkd-chips-r');
    for (const o of sel.options) { const t = c.fmt(o.value); if (t == null) continue; const b = mk('button', 'lkd-chip', t); b.type = 'button'; b.setAttribute('role', 'radio'); b.dataset.v = o.value;
      b.addEventListener('click', () => { if (sel.disabled) return; sel.value = o.value; sel.dispatchEvent(new Event('change', { bubbles: true })); syncChips(); }); row.append(b); }
    chipGroups.push({ sel, g }); sel.closest('label')?.classList.add('lkd-selhost');
    autoCfg.insertBefore(g, autoCfg.querySelector('label.check') || autoCfg.firstChild);
  }
  const row = mk('div', 'lkd-autorow'); row.append(autoClose, autoGo); autoCfg.append(autoHint, row);
}
function syncChips() { for (const { sel, g } of chipGroups) for (const b of g.querySelectorAll('.lkd-chip')) { const on = b.dataset.v === sel.value; b.setAttribute('aria-checked', String(on)); b.tabIndex = on || (!sel.value && b === g.querySelector('.lkd-chip')) ? 0 : -1; b.toggleAttribute('disabled', sel.disabled); } }

/* the receipt as two aligned columns (label | value, tabular numerals); the game's own text receipt stays in the DOM for copy and is hidden in this look */
const receiptSrc = $('receipt'); const receipt2 = mk('dl', 'lkd-receipt'); receipt2.setAttribute('aria-label', 'Receipt');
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
  const sig = [mode, big, small, l1, l2, tone].join('|'); if (sig === lastSig) return; const modeChanged = !lastSig.startsWith(mode + '|'); lastSig = sig;
  slate.dataset.mode = mode; slate.dataset.tone = tone || '';
  const html = `${big}<small>${small}</small>`; if (sBig.innerHTML !== html) { sBig.innerHTML = html; fitBig(); }
  if (sL1.textContent !== l1) sL1.textContent = l1; if (sL2.textContent !== l2) sL2.textContent = l2;
  const stamp = modeChanged && mode === 'result' && tone === 'won' && !!S.result && S.result.payout > S.result.wager && !rm() && !!bigBox.animate;   // r4: a net win only (tone 'won' = net > 0), never a loss or an even round
  if (stamp) bigBox.animate([{ transform: `scale(${T.STAMP_SCALE})` }, { transform: 'scale(1)' }], { duration: T.STAMP_MS, easing: 'cubic-bezier(.2,.8,.2,1)' });
  if (modeChanged && !rm() && slate.animate) for (const n of [sL1, sL2]) n.animate([{ opacity: 0 }, { opacity: 1 }], { duration: T.SLATE_FADE_MS, delay: stamp ? T.STAMP_LINES_DELAY_MS : 0, fill: 'backwards', easing: 'cubic-bezier(.2,.8,.2,1)' });
}
function fitBig() {   // the number box never resizes (CLS 0): a long figure is scaled down inside it, never wider
  sBig.style.scale = ''; const w = bigBox.clientWidth, s = sBig.scrollWidth; if (w > 0 && s > w) sBig.style.scale = String(Math.max(0.55, w / s));
}
/* r2 fix pass F5 (kept): during the draw the slate text changes at most once per DRAW_TEXT_MIN_MS, with a trailing write, so a glyph pixel flips at most 3 times a second */
function renderSlate() {
  if (S.mode === 'draw') {   // r4 (N17): every draw readout comes from the ONE paced counter (pace.shown / pace.hits), written in the same task as the flag
    const pay = S.roundPicks ? settlePayout(S.roundWager, S.roundPicks, pace.hits, S.roundRisk) : 0n;
    slateSet('draw', `${pace.hits}/${S.roundPicks}`, 'hit', pay > 0n ? `Pays ${fmt(pay)} credits now` : (pace.shown ? 'No pay yet' : 'Cannons away'), '', 'draw');
    renderDrawPanel(); renderFire(); return;
  }
  if (S.mode === 'result' && S.result) {
    const r = S.result, won = r.payout >= r.wager && r.payout > 0n, net = r.payout - r.wager;   // same rule as game.js `won`: a part-return is NOT a win
    const l1 = r.hits === 0 ? `None of your ${r.picks} hit` : `${r.hits} of your ${r.picks} hit`;
    const end = S.endNote;   // F7: when autoplay ends on a settled round, the end message takes the two lines (the number stays the last round's)
    slateSet('result', signed(net), 'credits', end ? end[0] : l1, end ? end[1] : `${fmt(r.payout)} back on a ${fmt(r.wager)} bet`, won ? 'won' : r.payout > 0n ? 'part' : 'none');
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
  renderFire();
}
function note(text, text2 = '') { S.note = text; S.note2 = text2; clearTimeout(S.noteT); renderSlate(); S.noteT = setTimeout(() => { S.note = ''; S.note2 = ''; renderSlate(); }, T.NOTE_MS); }

/* ---------- FIRE label: the word and one short line, always inside the wheel's text-safe circle ---------- */
function renderFire() {
  const word = ($('v2FireB') || {}).textContent || 'FIRE';
  let b = word, i;
  /* r4 pass 1: one word on the wheel (FIRE / START / STOP); only STOP carries a line, the run counter "3/10" (the same figure as the draw panel).
   * The bet lives on the BET plate beside the wheel and "pick first" / "low balance" on the slate, so no line ever leaves the text-safe circle. */
  i = '';
  if (S.auto) { b = 'STOP'; i = `${autoK()}/${S.autoPlanned}`; }
  else if (S.mode === 'draw') b = 'FIRE';
  if (flB.textContent !== b) flB.textContent = b; if (flI.textContent !== i) flI.textContent = i;
  fl.dataset.k = S.auto ? 'stop' : S.mode === 'draw' ? 'count' : b === 'START' ? 'start' : 'fire';
}
new MutationObserver(renderFire).observe($('v2FireB') || doc, { childList: true, characterData: true, subtree: true });

/* ---------- the draw panel ---------- */
const autoK = () => Math.min(S.autoPlanned || 0, (S.autoPlayed || 0) + (S.mode === 'draw' ? 1 : 0));   // r4 (N24): the round being played, the same on FIRE and the panel
function renderDrawPanel() {   // r4 (N17): pegs and words from the one paced counter, so they always match the flags and the slate
  const n = pace.shown;
  const t = S.auto ? `Autoplay ${autoK()}/${S.autoPlanned} · ball ${n}` : `Ball ${n} of ${DRAW_COUNT}`;
  if (dpT.textContent !== t) dpT.textContent = t;
  pegs.forEach((p, k) => p.classList.toggle('on', k < n));
  const s = `${S.roundPicks} number${S.roundPicks === 1 ? '' : 's'} · bet ${fmt(S.roundWager)} · ${RISK_LABEL[S.roundRisk] || ''}`;
  if (dpS.textContent !== s) dpS.textContent = s;
}

/* ---------- the flags: ten canvas pennants on the rope; a pending flag carries its ball's place (1-10) until the first round, then the drawn number ---------- */
function clearFlags() { S.flown.clear(); for (const f of flags) { f.className = 'lkd-flag'; f.querySelector('b').textContent = ''; f.removeAttribute('aria-label'); } flagsEl.dataset.state = 'furled'; }
function ordinalFlags() { flags.forEach(f => { f.className = 'lkd-flag ord'; f.querySelector('b').textContent = ''; }); }   // r4 (N26): blank canvas until a ball names it
/* r4 (N17): ONE paced source of truth. Every ball the board shows goes into a queue; a single pacer takes at most one ball per DRAW_TEXT_MIN_MS (the V61
 * 3 Hz rule) and, in the same task, raises its flag, lights its peg and writes the panel, the slate and FIRE. So the rope, the pegs and every number agree
 * in every frame, in normal, turbo, reduced motion and Calm alike. At settle the queue is flushed in one task. Pacing only: no outcome is touched. */
const pace = { q: [], shown: 0, hits: 0, t: 0, at: -1e9 };
function paceReset() { clearTimeout(pace.t); pace.t = 0; pace.q.length = 0; pace.shown = 0; pace.hits = 0; pace.at = -1e9; }
function paceStep(e) { if (!hoist(e.n, e.hit)) return; pace.shown++; if (e.hit) pace.hits++; renderSlate(); }
function paceTick() {
  if (pace.t || !pace.q.length) return;
  const wait = pace.at + T.DRAW_TEXT_MIN_MS - performance.now();
  if (wait > 0) { pace.t = setTimeout(() => { pace.t = 0; paceTick(); }, wait); return; }
  pace.at = performance.now(); paceStep(pace.q.shift()); paceTick();
}
function paceFlush() { clearTimeout(pace.t); pace.t = 0; while (pace.q.length) paceStep(pace.q.shift()); }
function hoist(n, hit) {
  if (S.flown.has(n)) return false; const k = S.flown.size; if (k >= DRAW_COUNT) return false; S.flown.add(n); S.last = n;
  const f = flags[k]; f.className = 'lkd-flag up ' + (hit ? 'hit' : 'miss'); f.querySelector('b').textContent = String(n);
  f.setAttribute('aria-label', `${n}, ${hit ? 'hit' : 'no hit'}`); flagsEl.dataset.state = 'flying';
  if (!rm() && f.animate) f.animate([{ transform: 'translateY(-8px) scaleY(.7)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: T.HOIST_MS, easing: 'cubic-bezier(.2,.8,.2,1)' });   // one hoist, identical for hit and miss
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
function holdAmbient() { if (!isD()) return; held = document.getAnimations().filter(a => a.playState === 'running' && a.effect && a.effect.getTiming().iterations === Infinity && a.effect.target && boardEl && boardEl.contains(a.effect.target)); held.forEach(a => a.pause()); }
function releaseAmbient() { held.forEach(a => { if (a.playState === 'paused') a.play(); }); held = []; }

/* ---------- the balance mirror: one change per settle, a short crossfade, never a digit roll ---------- */
const balSrc = document.querySelector('#v2 .v2-bar-txt .v2-bal-v');
let balT = 0;
function balanceMirror() { return document.querySelector('#v2 .v2-bar-txt .v2-bal-v + .lkc-m'); }
if (balSrc) new MutationObserver(() => {
  if (!isD()) return; clearTimeout(balT);
  balT = setTimeout(() => { const m = balanceMirror(); if (!m) return; const t = balSrc.textContent.replace(/\d+/, d => d.replace(/\B(?=(\d{3})+$)/g, ','));
    if (m.dataset.lkd === t) return; m.dataset.lkd = t; m.textContent = t;
    if (!rm() && m.animate) m.animate([{ transform: `scale(${T.CREDIT_SETTLE_SCALE})` }, { transform: 'scale(1)' }], { duration: T.CREDIT_SETTLE_MS, easing: 'cubic-bezier(.2,.8,.2,1)' }); }, T.MONEY_SETTLE_MS);   // r4: settle as a scale, the same for every amount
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
      if (riskWas !== S.risk && S.key && isD()) { renderRtp(); queueMicrotask(() => note(`${RISK_LABEL[S.risk]}: ${rtpText} paid back`, 'over many rounds, not each one')); }
      S.key = key; doc.toggleAttribute('data-lkd-auto', S.auto); queueMicrotask(() => { renderSlate(); renderAuto(); markZeroCells(); renderRtp(); renderChartUnit(); syncChips(); }); break;
    }
    case 'round-start': S.mode = 'draw'; S.landed = 0; S.hits = 0; S.last = null; S.roundPicks = S.picks; S.roundWager = S.wager; S.roundRisk = S.risk; S.result = null; S.note = ''; S.endNote = null; S.played = true;
      clearFlags(); paceReset(); flagsEl.dataset.state = 'flying'; delete doc.dataset.lkdNet;
      seal.querySelector('.lkd-cap').textContent = 'Fair Check'; doc.dataset.lkdPhase = 'draw'; holdAmbient(); renderDrawPanel(); renderSlate(); break;
    case 'landing': S.landed++; S.hits = d.hits; break;   // r4: the readouts follow the paced counter, not the raw landing
    case 'settle': {
      paceFlush();
      S.mode = 'result'; S.result = { picks: d.picks, hits: d.hits, payout: BigInt(d.payout), wager: BigInt(d.wager) };
      const net = S.result.payout - S.result.wager; sess.rounds++; sess.net += net; if (S.run) { S.run.rounds++; S.run.net += net; }
      doc.dataset.lkdNet = net < 0n ? 'loss' : 'even';   // a net loss settles plainly: no hit glow, no gold chart cell (hit markers stay as facts)
      doc.dataset.lkdPhase = 'settle';
      seal.querySelector('.lkd-cap').textContent = 'Receipt'; renderSlate(); renderSheet(); break;
    }
    case 'rearm': releaseAmbient(); doc.dataset.lkdPhase = 'rest'; relayout(); if (d.recovered) { S.mode = 'pre'; renderSlate(); } break;
    default: break;
  }
});

/* the chart: a cell that pays 0.00 at this bet is left out on the phone (the caption says what pays), so 8 picks and up fit without clipping */
function markZeroCells() { let shown = 0; for (const c of document.querySelectorAll('#v2Chart .v2-cell')) { const b = c.querySelector('b'); const z = !!b && /^0\.00$/.test(b.textContent.trim()); c.classList.toggle('lkd-zero', z); if (!z) shown++; }
  const ch = $('v2Chart'); if (ch) ch.toggleAttribute('data-r4-dense', shown > 6 || (!PHONE_MQ.matches && shown > 8)); }   /* F8: a zero cell stays out at settle too (it popped in and shifted the row) */
const cellsEl = $('v2Cells'); if (cellsEl) new MutationObserver(() => { markZeroCells(); renderChartUnit(); chartMore(); }).observe(cellsEl, { childList: true, subtree: true, characterData: true });
/* r4 pass 1 (P2): the chart strip scrolls sideways when its figures do not fit; a chevron shows on the side with more, and the reached cell stays in view */
function chartMore() { const c = cellsEl, ch = $('v2Chart'); if (!c || !ch) return; const max = c.scrollWidth - c.clientWidth;
  const now = c.querySelector('.v2-cell.now, .v2-cell.got'); if (now && max > 1) { const a = now.offsetLeft - c.offsetLeft, b = a + now.offsetWidth; if (a < c.scrollLeft || b > c.scrollLeft + c.clientWidth) c.scrollLeft = Math.max(0, b - c.clientWidth); }
  const m = []; if (max > 1 && c.scrollLeft > 1) m.push('l'); if (max > 1 && c.scrollLeft < max - 1) m.push('r'); const t = m.join(' '); if ((ch.getAttribute('data-r4-more') || '') !== t) { if (t) ch.setAttribute('data-r4-more', t); else ch.removeAttribute('data-r4-more'); } }
if (cellsEl) { cellsEl.addEventListener('scroll', chartMore, { passive: true }); new MutationObserver(chartMore).observe(cellsEl, { subtree: true, attributes: true, attributeFilter: ['class'] }); addEventListener('resize', chartMore); }

/* ---------- buttons ---------- */
seal.addEventListener('click', () => { const b = $('openFair'); if (b) b.click(); });
function renderSheet() {
  const min = Math.floor((performance.now() - sess.t0) / 60000);
  $('lkdTime').textContent = min < 1 ? 'under 1 min' : `${min} min`;
  $('lkdRounds').textContent = String(sess.rounds);
  $('lkdNet').textContent = signed(sess.net);
  const calm = $('rustig'), on = calm && calm.getAttribute('aria-pressed') === 'true';
  $('lkdCalm').setAttribute('aria-pressed', String(!!on)); $('lkdCalm').querySelector('span').textContent = on ? 'Calm motion: on' : 'Calm motion: off';
}
let lastFocus = null;
function openSheet() { lastFocus = document.activeElement; renderSheet(); sheet.hidden = false; buoy.setAttribute('aria-expanded', 'true'); $('lkdClose').focus(); }
function closeSheet() { sheet.hidden = true; buoy.setAttribute('aria-expanded', 'false'); if (lastFocus && lastFocus.focus) lastFocus.focus(); }
buoy.setAttribute('aria-expanded', 'false');
for (const b of [buoy, seal]) b.addEventListener('pointerdown', () => { b.classList.add('pressed'); setTimeout(() => b.classList.remove('pressed'), 180); });
buoy.addEventListener('click', () => (sheet.hidden ? openSheet() : closeSheet()));
$('lkdClose').addEventListener('click', closeSheet);
document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && !sheet.hidden) closeSheet(); });
$('lkdCalm').addEventListener('click', () => { const c = $('rustig'); if (c) c.click(); setTimeout(renderSheet, 0); });
setInterval(() => { if (!sheet.hidden) renderSheet(); }, 30000);

/* autoplay card: Start is live once rounds and a loss limit are set and numbers are picked */
function renderAuto() {
  if (!autoCfg) return;
  const rounds = +($('autoRounds') || {}).value || 0, loss = ($('autoLoss') || {}).value || '';
  const why = !S.picks ? 'Pick numbers first.' : !rounds ? 'Choose how many rounds.' : !loss ? 'Choose a loss limit: autoplay stops there.' : `Runs ${rounds} rounds. FIRE turns into STOP.`;
  autoHint.textContent = why; const ok = !!(S.picks && rounds && loss);
  autoGo.setAttribute('aria-disabled', String(!ok)); autoGo.textContent = ok ? `Start ${rounds} Rounds` : 'Start Autoplay';
}
for (const id of ['autoRounds', 'autoLoss', 'autoStopWin']) { const s = $(id); if (s) s.addEventListener('change', () => { renderAuto(); syncChips(); }); }
autoGo.addEventListener('click', () => { if (autoGo.getAttribute('aria-disabled') === 'true') return; const f = $('v2Fire'); if (f) f.click(); });
autoClose.addEventListener('click', () => { const a = $('auto'); if (a && autoCfg && !autoCfg.hidden) a.click(); const v = $('v2Auto'); if (v) v.focus(); });
renderAuto(); syncChips();
/* arrow keys move inside a chip group (radio pattern) */
if (autoCfg) autoCfg.addEventListener('keydown', ev => { const b = ev.target.closest && ev.target.closest('.lkd-chip'); if (!b || !['ArrowLeft', 'ArrowRight'].includes(ev.key)) return;
  const all = [...b.parentNode.children], k = all.indexOf(b) + (ev.key === 'ArrowRight' ? 1 : -1), n = all[(k + all.length) % all.length]; n.click(); n.focus(); ev.preventDefault(); });

/* ---------- layout: from the board's rest rect and the title plate, on layout events only (never during a draw), so nothing moves between phases ---------- */
const set = (n, o) => { for (const k in o) n.style[k] = Math.round(o[k] * 10) / 10 + 'px'; };
let lastLay = '', revealT = 0;
function layout() {
  if (!isD() || !boardEl) return;
  if (doc.dataset.lkdPhase === 'draw') return;   // never during a draw
  const vw = innerWidth, b = boardEl.getBoundingClientRect(), plate = $('v2Plate'), pb = plate ? plate.getBoundingClientRect().bottom : 70;
  if (!(b.width > 0)) return;
  const cell = boardEl.querySelector('.cell'), cr = cell ? cell.getBoundingClientRect() : b, sail = cr.height * 0.5;   // top-row sails overhang the tile by about half a tile
  const phone = PHONE_MQ.matches;
  const pad = phone ? 6 : Math.max(8, b.left + b.width / 2 - 330), gap = phone ? 3 : 10;
  const span = phone ? vw - 2 * pad : Math.min(660, vw - 2 * pad);
  const x0 = phone ? pad : b.left + b.width / 2 - span / 2;
  const fw = Math.floor(Math.min(phone ? 40 : 54, (span - 9 * gap) / 10)), fh = Math.round(fw * FLAG.H / FLAG.W);
  const sag = Math.round(fh * (phone ? 0.34 : 0.3));
  const lowBottom = b.top - sail - (phone ? 4 : 8);           // the lowest flag (centre of the rope) clears the top sails
  const ropeC = lowBottom - fh, ropeE = ropeC - sag;
  const beamH = phone ? 44 : 56, beamTop = ropeE + 7 - beamH;
  /* the rope: a parabola from screen edge to screen edge (or the flag span on desktop), the ends tucked under the beam */
  const rx0 = phone ? -4 : x0 - 40, rx1 = phone ? vw + 4 : x0 + span + 40, rmid = (rx0 + rx1) / 2, half = (rx1 - rx0) / 2;
  const ropeAt = x => ropeC - sag * ((x - rmid) / half) ** 2;
  const rTop = ropeE - 4, rH = ropeC - rTop + 8;
  set(rope, { left: 0, top: rTop, width: vw, height: rH }); rope.setAttribute('viewBox', `0 0 ${vw} ${rH.toFixed(1)}`);
  const dPath = `M ${rx0} ${ropeE - rTop} Q ${rmid} ${ropeC + sag - rTop} ${rx1} ${ropeE - rTop}`;
  for (const p of rope.querySelectorAll('path')) p.setAttribute('d', dPath);
  set(flagsEl, { left: 0, top: 0, width: vw, height: 0 }); flagsEl.style.setProperty('--fw', fw + 'px'); flagsEl.style.setProperty('--fh', fh + 'px');
  flags.forEach((f, k) => { const cx = x0 + k * (fw + gap) + fw / 2, y = ropeAt(cx), slope = -2 * sag * (cx - rmid) / (half * half);
    f.style.left = (cx - fw / 2).toFixed(1) + 'px'; f.style.top = (y - 1).toFixed(1) + 'px'; f.style.rotate = (Math.atan(slope) * 180 / Math.PI * 0.5).toFixed(2) + 'deg'; });
  set(beam, { left: phone ? -6 : -24, top: beamTop, width: vw + (phone ? 12 : 48), height: beamH });
  /* the slate hangs in front of the beam, centred, its feet just over the rope */
  const sw = phone ? Math.min(240, vw - 2 * 86) : 440, sh = phone ? 104 : 124;
  const sTop = Math.min(beamTop + beamH - 10, ropeC + 2 - sh);
  set(slate, { left: vw / 2 - sw / 2, top: sTop, width: sw, height: sh });
  const tagW = phone ? 76 : 84, edge = phone ? 8 : 0;
  if (phone) {
    const tagY = pb + 4;
    set(buoy, { left: edge, top: tagY, width: tagW, height: 70 });
    set(seal, { left: vw - edge - tagW, top: tagY, width: tagW, height: 70 });
    const shH = beamTop + beamH * 0.55;   // the cove strip runs from the top edge down under the beam (the beam hides the seam)
    set(shore, { left: 0, top: 0, width: vw, height: shH }); shore.style.backgroundSize = `max(100%, ${(shH * 1536 / 788).toFixed(1)}px) auto`;
    yard.dataset.lay = 'phone';
  } else {
    set(buoy, { left: vw / 2 - sw / 2 - 16 - tagW, top: sTop + 6, width: tagW, height: 72 });
    set(seal, { left: vw / 2 + sw / 2 + 16, top: sTop + 6, width: tagW, height: 72 });
    set(shore, { left: 0, top: 0, width: 0, height: 0 });
    yard.dataset.lay = 'desk';
  }
  fitBig();
  const sig = [Math.round(b.top), Math.round(b.left), vw, Math.round(pb)].join(',');
  if (sig !== lastLay) { lastLay = sig; clearTimeout(revealT); revealT = setTimeout(reveal, T.READY_QUIET_MS); }   // F8: shown only after the board has been still for READY_QUIET_MS
}
/* load stability (r2 D10 / CLS): the yard stays hidden until two layout passes agree, so it never jumps after it is first shown */
function reveal() { if (!doc.hasAttribute('data-lkd-ready')) doc.setAttribute('data-lkd-ready', ''); }
setTimeout(() => { layout(); reveal(); }, T.READY_MAX_MS);
const relayout = () => requestAnimationFrame(layout);
addEventListener('resize', relayout);
addEventListener('swoob:board-layout', relayout);
addEventListener('swoob:board-lift', relayout);
document.fonts?.ready.then(() => { relayout(); setTimeout(relayout, 120); });
new MutationObserver(relayout).observe(doc, { attributes: true, attributeFilter: ['data-look'] });
requestAnimationFrame(layout); setTimeout(layout, 400); setTimeout(layout, 900);

/* ---------- the game's drawers in look D: the copy says what this screen shows, multipliers read "×", amounts are credits ---------- */
const COPY = Object.freeze({
  fairH: 'Fairness receipt',
  fairLead: 'The draw was locked before you pressed FIRE: the server seed was committed as a hash and is shown after the round. This page works the draw out again from the seeds, the round number and your numbers, so a receipt only checks out for the numbers you played. Copy it and check it anywhere.',
  infoH: 'How to play · pay table',
  infoLead: 'Pick 1 to 10 numbers and press FIRE. The cannons fire 10 balls at the 40 rafts. A ball on one of your numbers opens a chest: a hit. Each ball also raises a flag on the rope: gold with a tick for a hit, grey and torn for a miss. The table shows what each hit count pays, as × your bet (1.00× is your bet back). Risk picks the table: higher risk pays on fewer hit counts and more at the top. RTP is what the game pays back over a very large number of rounds, about 96 credits for every 100 bet. One round can land far above or below that. All amounts are demo credits.',
});
const ORIG = new Map();
function setCopy(sel, text) { const n = document.querySelector(sel); if (!n) return; if (!ORIG.has(sel)) ORIG.set(sel, n.textContent); const t = isD() ? text : ORIG.get(sel); if (n.textContent !== t) n.textContent = t; }
function applyCopy() { setCopy('#v2 .v2-bar-txt > span:first-child em', 'Demo credits'); setCopy('#autoConfig label.check span', 'Stop above my start balance'); setCopy('#dFair h3', COPY.fairH); setCopy('#dFair .lead', COPY.fairLead); setCopy('#dInfo h3', COPY.infoH); setCopy('#dInfo .lead', COPY.infoLead); }
const timesX = root => { if (!isD() || !root) return; const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); for (let t; (t = w.nextNode());) { const v = t.nodeValue.replace(/(\d\.\d+)x(?![a-z])/g, '$1×'); if (v !== t.nodeValue) t.nodeValue = v; } };
for (const r of document.querySelectorAll('#dInfo .paytable')) new MutationObserver(() => timesX(r)).observe(r, { childList: true, subtree: true, characterData: true });
applyCopy(); renderReceipt2(); document.querySelectorAll('#dInfo .paytable').forEach(timesX);
new MutationObserver(applyCopy).observe(doc, { attributes: true, attributeFilter: ['data-look'] });

/* r4 feel: the BET value pulses 1 -> 1.08 -> 1 over 90 ms when - or + changes it (the same pulse for every value; off under reduced motion) */
const betV = $('v2BetV'); let betWas = betV ? betV.textContent : '';
if (betV) new MutationObserver(() => { const t = betV.textContent; if (t === betWas) return; betWas = t; if (!isD() || rm() || !betV.animate || S.mode === 'draw') return;
  betV.animate([{ transform: 'scale(1)' }, { transform: `scale(${T.BET_PULSE_SCALE})` }, { transform: 'scale(1)' }], { duration: T.BET_PULSE_MS, easing: 'ease-out' }); }).observe(betV, { childList: true, characterData: true, subtree: true });
clearFlags(); ordinalFlags(); renderSlate(); renderRtp(); doc.dataset.lkdPhase = 'rest';
window.__lkd = { get mode() { return S.mode; }, flags: () => flags.map(f => (f.classList.contains('hit') ? 'H' : f.classList.contains('miss') ? 'm' : '-')).join(''), slate: () => [sBig.textContent, sL1.textContent, sL2.textContent].join(' | '),
  fire: () => [flB.textContent, flI.textContent].join(' | '), held: () => held.length, layout,
  sync: () => ({ flags: flags.filter(f => f.classList.contains('up')).length, flagHits: flags.filter(f => f.classList.contains('hit')).length, pegs: pegs.filter(p => p.classList.contains('on')).length,
    panel: dpT.textContent, slateBig: sBig.textContent, fire: [flB.textContent, flI.textContent].join(' | '), shown: pace.shown, hits: pace.hits, queued: pace.q.length, mode: S.mode }) };
