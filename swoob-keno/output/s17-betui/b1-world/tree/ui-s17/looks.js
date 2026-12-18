/* SWOOB KENO · S17 draft looks: the switch (?look=c | a | b | off, default c) and the few nodes the looks need. Presentation only.
 * It never decides an outcome, a payout or a timing. It reads the game's swoob:ui events and the V2 test hook (window.__v2.landed), and it writes:
 *   html[data-look]            the look (ui-s17/looks.css keys every rule on it; 'off' = no attribute = the S16 V2 console untouched)
 *   #v2[data-lk-mode]          'draw' from round-start to settle, else 'rest' (rule 5: the dim)
 *   the FIRE core layers       rest / off / draw, crossfaded by CSS
 *   the FIRE readout           "x / 10" while the balls land (10 = M.DRAW_COUNT, read from js/math.js, never typed)
 *   AUTO's sub-line            "12 left" while auto runs, "x10" when rounds are set (from the text V2 writes)
 * Every value is structure (landed count, rounds), never a win, a bet or a streak (RG-C5). Delete this file + looks.css + 3 lines in index.html = V2. */
import { DRAW_COUNT } from '../js/math.js';

const doc = document.documentElement;
const LOOKS = ['n', 'd', 'c', 'a', 'b', 'off'];   // S17 nautilus: look N (ui-s17/look-n.*) is the default and the chip's first stop
const LABEL = { n: 'LOOK N', d: 'LOOK D', c: 'LOOK C', a: 'LOOK A', b: 'LOOK B', off: 'NOW' };
const fromUrl = (new URLSearchParams(location.search).get('look') || 'n').toLowerCase();
let look = LOOKS.includes(fromUrl) ? fromUrl : 'n';

const root = document.getElementById('v2');
const fire = document.getElementById('v2Fire');

function apply() {
  if (look === 'off') delete doc.dataset.look; else doc.dataset.look = look;
  chip.firstChild.textContent = `${LABEL[look]} · switch`;
}

/* the FIRE core: three layers in the helm hub, under the shine, the flash and the brass collar */
const core = document.createElement('span');
core.className = 'lk-core'; core.setAttribute('aria-hidden', 'true');
core.innerHTML = '<i class="lkc-wheel"></i><i class="lk-rest"></i><i class="lk-off"></i><i class="lk-draw"></i><i class="lkc-prog"></i>';   // lkc-wheel / lkc-prog: look C's wheel behind the disc and its ten ticks (no background in A/B = invisible)
const hub = fire.querySelector('.hm-hub');
if (hub) hub.insertBefore(core, hub.querySelector('.hm-shine') || null); else fire.querySelector('.fv').prepend(core);

/* the draw readout */
const tCount = fire.querySelector('.t-count');
const read = document.createElement('b'); read.className = 'lk-read';
const readSub = document.createElement('i'); readSub.className = 'lk-read-sub'; readSub.textContent = 'drawn';
tCount.append(read, readSub);
const landed = () => (window.__v2 ? window.__v2.landed : 0);
const setRead = () => { const n = Math.min(DRAW_COUNT, landed()), v = `${n} / ${DRAW_COUNT}`; if (read.textContent !== v) read.textContent = v; fire.style.setProperty('--lkc-n', String(n)); };

/* rule 5 + the readout, keyed on the round's structure */
root.dataset.lkMode = 'rest';
addEventListener('swoob:ui', e => {
  const t = e.detail && e.detail.type;
  if (t === 'round-start') { root.dataset.lkMode = 'draw'; setRead(); }
  else if (t === 'landing') setRead();
  else if (t === 'settle') root.dataset.lkMode = 'rest';
  else if (t === 'rearm' && e.detail.recovered) root.dataset.lkMode = 'rest';
});
setRead();

/* AUTO: V2 writes "AUTO", "AUTO 10" (rounds set) or "3/10" (running). Keep the word AUTO on the button and move the number to a sub-line. */
const auto = document.getElementById('v2Auto');
function autoText() {
  if (!doc.dataset.look) return;
  const t = auto.textContent.trim();
  let m = /^(\d+)\/(\d+)$/.exec(t);
  if (m) { auto.dataset.sub = `${Math.max(0, +m[2] - +m[1])} left`; auto.textContent = 'AUTO'; return; }
  m = /^AUTO (\d+)$/.exec(t);
  if (m) { auto.dataset.sub = `x${m[1]}`; auto.textContent = 'AUTO'; return; }
  if (t === 'AUTO' && !auto.classList.contains('armed')) delete auto.dataset.sub;
}
new MutationObserver(autoText).observe(auto, { childList: true, characterData: true, subtree: true });
new MutationObserver(autoText).observe(auto, { attributes: true, attributeFilter: ['class'] });

/* ---- look C only (ui-s17/look-c.css): two presentation helpers. Both are inert in A / B / NOW (the CSS that shows them is keyed on data-look="c"). ----
 * 1. money mirrors: the bar's Balance / This round numbers with a thousands separator (1,000.00). V2 keeps writing its own node; the mirror copies the
 *    text and the .plus state (so a win is still coloured) on every change. Display only: no value is computed here.
 * 2. the dock lift (phone): C2 docks the whole console at the bottom (.v2-bar-bg = the dock panel, look-c.css). The board is placed with board-fx's own lever,
 *    the swoob:board-lift event (lift >= 0 = up from the pinned bottom, --board-pin), so that its bottom tile row sits DOCK_GAP px above the dock's top edge.
 *    V2 sends its own lift on every board layout; this listener answers right after it, in the same task, so no frame shows the V2 lift under look C.
 *    Our own event carries detail.lkc and is ignored here. Not look C, or not a phone: nothing is sent, V2's lift stands. */
const sep = t => t.replace(/\d+/, d => d.replace(/\B(?=(\d{3})+$)/g, ','));
for (const src of root.querySelectorAll('.v2-bar-txt .v2-bal-v, .v2-bar-txt .v2-win-v')) {
  const m = document.createElement('b'); m.setAttribute('aria-hidden', 'true'); src.after(m);
  const copy = () => { const t = sep(src.textContent); if (m.textContent !== t) m.textContent = t; const c = src.classList.contains('plus') ? 'lkc-m plus' : 'lkc-m'; if (m.className !== c) m.className = c; };   // never copy the V2 class: V2 writes every .v2-bal-v it finds
  new MutationObserver(() => { if ((look === 'd' || look === 'n') && src.classList.contains('v2-bal-v')) return; copy(); }).observe(src, { childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: ['class'] }); copy();
}
const boardEl = document.getElementById('board'), dockEl = root.querySelector('.v2-bar-bg');
const PHONE_MQ = matchMedia('(max-width: 1023px) and (orientation: portrait)'), DOCK_GAP = 10;
function dockLift(e) {
  if (e && e.detail && e.detail.lkc) return;
  if ((look !== 'c' && look !== 'd' && look !== 'n') || !PHONE_MQ.matches || !boardEl || !dockEl) return;
  const pin = parseFloat(boardEl.style.getPropertyValue('--board-pin')), top = (look === 'n' ? (document.getElementById('v2Risk') || dockEl) : dockEl).getBoundingClientRect().top;   // look N: the console's top is the RISK rail
  if (!(pin > 0) || !(top > 0)) return;
  dispatchEvent(new CustomEvent('swoob:board-lift', { detail: { lift: Math.max(0, +(pin - (top - (look === 'n' ? 20 : DOCK_GAP))).toFixed(2)), lkc: true } }));
}
addEventListener('swoob:board-lift', dockLift);   // registered after board-fx's own listener (game.js loads first), so ours lands last
document.fonts?.ready.then(() => dockLift()); dockLift();

/* dev affordance: a small chip that cycles C -> A -> B -> NOW (the S16 V2 console) and keeps the URL in step. Remove before any publication. */
const chip = document.createElement('button');
chip.id = 'lkChip'; chip.type = 'button'; chip.title = 'Draft look switch (dev only)';
chip.innerHTML = '<span></span>';
chip.addEventListener('click', () => {
  look = LOOKS[(LOOKS.indexOf(look) + 1) % LOOKS.length];
  const u = new URL(location.href); u.searchParams.set('look', look); history.replaceState(null, '', u);
  apply(); autoText();
  dispatchEvent(new Event('resize'));
});
document.body.appendChild(chip);
apply();
