/* SWOOBZ ARCADE framework — cabinet components. DOM helpers every Original shares:
 * marquee bulbs · money formatting · plates (const timings) · toast · drawers · share card ·
 * receipt rendering · rank chip + showcase · history strip · stats grid.
 * No money math lives here. Formatting only. */

import * as R from './rank.js';
import { verifyReceipt } from './fair.js';
import { readTimings } from './timing.js';

const PRESENTATION_TIMING = readTimings(Object.freeze({
  plateDwell: '--plate-dwell-ms',
  plateIn: '--plate-in-ms',
  plateOut: '--plate-out-ms',
  toastDwell: '--toast-dwell-ms',
}));

/* ---------- formatting (display only) ---------- */
export function fmtMoney(micro) {
  const neg = micro < 0n; const a = neg ? -micro : micro;
  const whole = a / 1_000_000n, frac = (a % 1_000_000n) / 10_000n; // 2 decimals, floored
  return `${neg ? '-' : ''}${whole.toString()}.${frac.toString().padStart(2, '0')}`;
}
export function fmtX(bps) { const b = BigInt(bps); return `${(b / 10_000n).toString()}.${((b % 10_000n) / 100n).toString().padStart(2, '0')}x`; }
export function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }

/* ---------- marquee chasing bulbs ---------- */
export const BULB_STEP_MS = 140;
export function startBulbs(container, count = 22) {
  const rows = [el('div', 'bulbs'), el('div', 'bulbs bottom')];
  for (const row of rows) { for (let i = 0; i < count; i++) row.appendChild(el('i', 'bulb')); container.appendChild(row); }
  let t = 0;
  const bulbs = container.querySelectorAll('.bulb');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduced) { bulbs.forEach((b, i) => b.classList.toggle('on', i % 2 === 0)); return () => {}; }
  const id = setInterval(() => { t++; bulbs.forEach((b, i) => b.classList.toggle('on', (i + t) % 3 === 0)); }, BULB_STEP_MS);
  return () => clearInterval(id);
}

/* ---------- plates (RG-C5: same timings for every value) ---------- */
export const PLATE_DWELL_MS = PRESENTATION_TIMING.plateDwell;
export const PLATE_IN_MS = PRESENTATION_TIMING.plateIn;
export const PLATE_OUT_MS = PRESENTATION_TIMING.plateOut;
export function showPlate(node, kind, big, sub) {
  return new Promise(res => {
    node.className = `plate ${kind}`;
    node.querySelector('.big').textContent = big; node.querySelector('.sub').textContent = sub;
    requestAnimationFrame(() => node.classList.add('show'));
    setTimeout(() => { node.classList.remove('show'); node.classList.add('hide'); setTimeout(() => { node.className = 'plate'; res(); }, PLATE_OUT_MS); }, PLATE_IN_MS + PLATE_DWELL_MS);
  });
}

export const TOAST_MS = PRESENTATION_TIMING.toastDwell;
let toastT = null;
export function toast(node, text) { node.textContent = text; node.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => node.classList.remove('show'), TOAST_MS); }

export function bump(node) { node.classList.remove('bump'); void node.offsetWidth; node.classList.add('bump'); }

/* ---------- drawers ---------- */
export function makeDrawers(scrim) {
  const all = [...document.querySelectorAll('.drawer')];
  const setOpen = (drawer, open) => {
    drawer.classList.toggle('open', open);
    drawer.inert = !open;
    drawer.setAttribute('aria-hidden', String(!open));
  };
  const close = () => { all.forEach(d => setOpen(d, false)); scrim.classList.remove('open'); };
  const open = id => { close(); setOpen(document.getElementById(id), true); scrim.classList.add('open'); };
  close();
  scrim.addEventListener('click', close);
  all.forEach(d => d.querySelector('.close')?.addEventListener('click', close));
  document.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
  return { open, close };
}

/* ---------- share card (acquisition): text + verify link, no backend ---------- */
export function receiptToLink(o) {
  const payload = { n: o.nonce, c: o.clientSeed, s: o.serverSeedHex, h: o.serverSeedHashHex, t: o.tag, b: o.boardSize, k: o.count, p: o.picks, d: o.drawn, r: o.risk };   // r: the pay table (S16 O-risk); undefined is dropped by JSON
  const b64 = btoa(unescape(encodeURIComponent(JSON.stringify(payload)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const url = new URL(location.href); url.search = ''; url.hash = ''; url.searchParams.set('verify', b64);
  return url.toString();
}
const HEX64 = /^[0-9a-f]{64}$/, SAFE = /^[A-Za-z0-9:_./-]{1,64}$/;
const intArr = (a, max) => Array.isArray(a) && a.length <= max && a.every(x => Number.isInteger(x) && x >= 0 && x < 65536) ? a : null;
/** Parses a ?verify= link into a receipt. Every field is whitelisted; anything off-shape → null. */
export function linkToReceipt(search) {
  const b64 = new URLSearchParams(search).get('verify'); if (!b64) return null;
  try {
    const j = JSON.parse(decodeURIComponent(escape(atob(b64.replace(/-/g, '+').replace(/_/g, '/')))));
    if (!Number.isInteger(j.n) || j.n < 0 || !SAFE.test(j.c) || !HEX64.test(j.s) || !HEX64.test(j.h) || !SAFE.test(j.t)) return null;
    if (!Number.isInteger(j.b) || !Number.isInteger(j.k)) return null;
    const picks = intArr(j.p, 64), drawn = intArr(j.d, 64); if (!picks || !drawn) return null;
    if (j.r !== undefined && (typeof j.r !== 'string' || !/^[a-z]{1,16}$/.test(j.r))) return null;   // shape only; the game's math rejects an unknown name
    return { nonce: j.n, clientSeed: j.c, serverSeedHex: j.s, serverSeedHashHex: j.h, tag: j.t, boardSize: j.b, count: j.k, picks, drawn, ...(j.r !== undefined ? { risk: j.r } : {}) };
  } catch { return null; }
}
export async function shareOutcome(o, gameName, toastNode) {
  const text = `${gameName} · ${o.picks.length} picks · ${o.hits} hits · ${fmtX(o.multBps)}\nverify: ${receiptToLink(o)}`;
  try {
    if (navigator.share) { await navigator.share({ title: gameName, text }); return; }
    await navigator.clipboard.writeText(text); toast(toastNode, 'RECEIPT COPIED');
  } catch { toast(toastNode, 'COULD NOT SHARE'); }
}

/* ---------- receipt (boring by design; built from text nodes, never innerHTML) ---------- */
export async function renderReceipt(node, o, extra = {}) {
  node.textContent = '';
  const line = (k, v, cls) => { node.appendChild(document.createTextNode(k.padEnd(13))); node.appendChild(el('b', cls, v)); node.appendChild(document.createTextNode('\n')); };
  if (!o) { node.appendChild(document.createTextNode('no settled round yet\n')); line('next hash', extra.nextHash ?? ''); return; }
  const v = await verifyReceipt(o, extra.money ?? null);
  const oneBased = a => a.map(x => x + 1).join(' ');
  line('ROUND', `#${o.nonce + 1}${extra.justPlayed ? ' (just played)' : ''}`);
  line('YOUR NUMBERS', oneBased(o.picks)); line('BALLS DRAWN', oneBased(o.drawn));
  if (o.risk !== undefined) line('RISK', String(o.risk));
  line('YOU HIT', `${o.hits} of ${o.picks.length}   pays ${fmtX(o.multBps)} your bet`);
  if (o.wager !== undefined) line('BET / PAID', `${fmtMoney(o.wager)} / ${fmtMoney(o.payout)}`);
  line('your seed', o.clientSeed); line('server seed', o.serverSeedHex); line('locked hash', o.serverSeedHashHex); line('game tag', o.tag);
  node.appendChild(document.createTextNode('re-derived '));
  node.appendChild(el('span', v.ok ? 'ok' : 'bad', v.ok ? 'MATCH' : 'MISMATCH'));
  node.appendChild(document.createTextNode(`  hash ${v.hashOk ? 'ok' : 'BAD'}  draw ${v.drawOk ? 'ok' : 'BAD'}  money ${v.moneyOk ? 'ok' : 'BAD'}\n`));
  if (extra.nextHash) line('next hash', extra.nextHash);
}

/* ---------- rank chip + showcase ---------- */
export function renderRankChip(chip, points) {
  const r = R.computeRank(points);
  const next = R.RANK_THRESHOLDS[Math.min(r + 1, R.RANK_THRESHOLDS.length - 1)];
  chip.querySelector('.badge').textContent = String(r);
  const narrow = typeof matchMedia === 'function' && matchMedia('(max-width: 640px)').matches;
  chip.querySelector('.t').textContent = r >= R.RANK_THRESHOLDS.length - 1 ? `${R.rankTitle(r)} · max` : narrow ? `${R.rankTitle(r)}
${fmtMoney(points)} / ${fmtMoney(next).replace(/\.00$/, '')} pts` : `${R.rankTitle(r)} · ${fmtMoney(points)} / ${fmtMoney(next)} pts`;
  chip.querySelector('.bar i').style.transform = `scaleX(${R.progressPermille(points) / 1000})`;
}
export function renderShowcase(node, points) {
  const r = R.computeRank(points);
  node.innerHTML = '';
  const you = el('div', 'footnote', `you have ${fmtMoney(points)} pts · rank ${r} · ${R.rankTitle(r)}`); you.style.marginTop = '0'; you.style.marginBottom = '8px'; node.appendChild(you);
  R.RANK_THRESHOLDS.forEach((need, i) => {
    const row = el('div', 'r' + (i <= r ? ' earned' : i === r + 1 ? ' next' : ''));
    row.appendChild(el('span', 'n', String(i)));
    const mid = el('div'); mid.appendChild(el('div', 'title', R.RANK_TITLES[i]));
    mid.appendChild(el('div', 'need', `${fmtMoney(need)} pts`)); row.appendChild(mid);
    row.appendChild(el('span', 'tag', i <= r ? 'earned' : i === r + 1 ? 'next' : 'locked'));
    node.appendChild(row);
  });
}

/* ---------- history + stats ---------- */
export function renderHistory(node, history, onTap) {
  node.innerHTML = '';
  if (!history.length) { node.appendChild(el('span', 'ladder-hint', 'no rounds yet')); return; }
  history.forEach(o => {
    const won = o.payout >= o.wager && o.payout > 0n, net = o.payout - o.wager;
    const c = el('button', 'chip' + (won ? (o.multBps >= 100_000n ? ' big' : ' win') : ''), `#${o.nonce + 1} · ${o.hits}/${o.picks.length} · ${net >= 0n ? '+' : ''}${fmtMoney(net)}`);
    c.title = `${fmtX(o.multBps)}`; c.addEventListener('click', () => onTap(o)); node.appendChild(c);
  });
}
export function renderStats(node, s) {
  node.innerHTML = '';
  const add = (lbl, val) => { const d = el('div', 'stat'); d.appendChild(el('div', 'lbl', lbl)); d.appendChild(el('div', 'val', val)); node.appendChild(d); };
  add('rounds', String(s.rounds)); add('best hits', s.bestHits ? `${s.bestHits.hits}/${s.bestHits.picks}` : '-');
  add('best multiplier', s.bestMultBps ? fmtX(BigInt(s.bestMultBps)) : '-'); add('favourite number', s.rounds >= 5 && s.fav != null ? String(s.fav + 1) : '-');
}
