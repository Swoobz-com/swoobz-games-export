/* WACKER MOLE — DOES ANYTHING OUTSIDE THE COVER ANNOUNCE THE OUTCOME EARLY?
 *
 *   node _qa-outcomeleak.mjs [port]
 *
 * ── WHY THIS GATE EXISTS ────────────────────────────────────────────────────
 * The fight cloud is the cover for the swoob->fox swap, and `_qa-cloudcover.mjs`
 * proves the cloud covers the CREW in ink. It has now been caught three separate
 * times answering its own question instead of the question:
 *
 *   1. the offer PLAQUE flipped its text to "FOX" inside the swap callback —
 *      a sibling painted ABOVE the cloud, so the word sat legibly on screen for
 *      ~270ms while the puff was still playing. (HANDOFF learning 13a / 21)
 *   2. the same again for the plaque's sub-line.
 *   3. `syncMeters()` was called from the swap callback, which wrote the bank
 *      readout to 0.00x, the cash line to "worth 0.00", the collect hint to
 *      "take 0.00x" AND re-rendered the receipt — whose newest row already said
 *      FOX. Four separate announcements, none of them under the cover, all of
 *      them ~270ms early, in the BASE game, from the day the cloud shipped.
 *
 * Every one of those was invisible to the coverage gate, because the coverage
 * gate measures the crew's rectangle and each leak was in a different element.
 * Enumerating elements by hand is what failed three times, so this gate does not
 * enumerate: it asserts that WHILE THE COVER IS UP, NOTHING VISIBLE CHANGES.
 * Any future element gets checked for free the day it is added.
 *
 * ── THE WINDOW IS NOT "WHILE THE PUFF EXISTS" ───────────────────────────────
 * The last cloud frame is authored at alpha 0 and held 110ms, so for the final
 * stretch the puff is in the DOM and completely transparent — the fox is already
 * revealed. Keying the window off the element's existence would therefore demand
 * silence during 110ms when the game is legitimately showing the result, and the
 * gate would fail correct art. The window is keyed off the cover's measured
 * OPACITY instead: the cover is up while a .cloud is present and opaque.
 *
 * ── THE CONTROL IS THE POINT ────────────────────────────────────────────────
 * Part 2 injects a leak — it writes the outcome into the prompt on the swap
 * frame — and REQUIRES this gate to go red. A leak detector that cannot be made
 * to fire is not looking at anything. Both parts must pass for the gate to pass.
 */
import puppeteer from 'puppeteer-core';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const HERE = dirname(fileURLToPath(import.meta.url));
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PORT = Number(process.argv[2] || 5312);
const ROUNDS = 6;          // independent busts to inspect
const RECORD_MS = 900;

/* Everything a player can read that could carry the outcome. This list is a
 * convenience for the REPORT — the assertion itself compares a whole-page text
 * digest, so an element missing from this list is still caught. */
const WATCH = {
  bank: '#bank', cash: '#cash', collecthint: '#collecthint', prompt: '#prompt',
  beat: '#beat', meterhint: '#meterhint', receipt: '#receipt', overtitle: '#overtitle',
};

const srv = spawn(process.execPath, [join(HERE, 'serve.mjs'), String(PORT)], { cwd: HERE, stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 900));
const browser = await puppeteer.launch({
  executablePath: CHROME, headless: true,
  args: ['--no-sandbox', '--force-color-profile=srgb'],
});

const RECORDER = () => {
  /* Visible text only. `innerText` already excludes display:none subtrees, and
   * the whacked cell's own plaque is included ON PURPOSE — it is a sibling of
   * .crew painted above the cloud, i.e. NOT under the cover, and it is exactly
   * where leak #1 lived. */
  window.__leakRec = function (ms, watch) {
    return new Promise((resolve) => {
      const frames = [];
      const t0 = performance.now();
      const tick = () => {
        const t = performance.now() - t0;
        const puff = document.querySelector('.cloud');
        const coverOpacity = puff ? +getComputedStyle(puff).opacity : 0;
        const seen = {};
        for (const k in watch) {
          const e = document.querySelector(watch[k]);
          seen[k] = e ? (e.innerText || e.textContent || '') : null;
        }
        frames.push({
          t: +t.toFixed(1),
          cover: !!puff && coverOpacity > 0.5,
          coverOpacity: +coverOpacity.toFixed(3),
          /* the whole-page digest is the actual assertion surface */
          page: (document.querySelector('main.stage')?.innerText || '') + '\u0000' +
                (document.querySelector('#overlay')?.innerText || ''),
          seen,
        });
        if (t < ms) requestAnimationFrame(tick); else resolve(frames);
      };
      requestAnimationFrame(tick);
    });
  };
};

async function runOnce(page, injectLeak) {
  /* whack until this round busts, recording each attempt; return the bust one */
  for (let attempt = 0; attempt < 40; attempt++) {
    const over = await page.evaluate(() => document.getElementById('overlay').className.includes('on'));
    if (over) { await page.evaluate(() => document.getElementById('overbtn').click()); await new Promise((r) => setTimeout(r, 260)); continue; }
    const live = await page.evaluate(() => document.querySelectorAll('#board .hole.live').length);
    if (!live) { await new Promise((r) => setTimeout(r, 200)); continue; }

    const frames = await page.evaluate(async (ms, watch, leak) => {
      const rec = window.__leakRec(ms, watch);
      /* the injected defect: announce the outcome on the swap frame, i.e. from
       * UNDER the cover, in an element that is not under the cover */
      if (leak) window.setTimeout(() => {
        const p = document.getElementById('prompt');
        if (p) p.textContent = 'it was a fox';
      }, 270);
      /* pick the RICHEST offer on the board — the highest target is the longest
       * odds, so this busts fast and the gate stays quick */
      const cells = [...document.querySelectorAll('#board .hole.live')];
      cells[cells.length - 1].click();
      return rec;
    }, RECORD_MS, WATCH, injectLeak);

    if (frames.some((f) => f.cover)) return frames;   // a bust: the cloud played
    await new Promise((r) => setTimeout(r, 260));      // clean whack, go again
  }
  return null;
}

/* Compare every frame inside the cover window against the last frame BEFORE the
 * cover went up. That baseline is the correct reference: the whack is already
 * resolved in the engine by then, so anything that moves after it is the
 * presentation choosing to speak. */
function judge(frames) {
  const firstCover = frames.findIndex((f) => f.cover);
  if (firstCover < 0) return null;
  let lastCover = firstCover;
  for (let i = firstCover; i < frames.length; i++) if (frames[i].cover) lastCover = i;
  const base = frames[Math.max(0, firstCover - 1)];
  const leaks = [];
  for (let i = firstCover; i <= lastCover; i++) {
    const f = frames[i];
    if (f.page === base.page) continue;
    const which = [];
    for (const k in f.seen) if (f.seen[k] !== base.seen[k]) which.push(k + ': "' + String(base.seen[k]).replace(/\s+/g, ' ').slice(0, 40) + '" -> "' + String(f.seen[k]).replace(/\s+/g, ' ').slice(0, 40) + '"');
    leaks.push({ t: f.t, dt: +(f.t - base.t).toFixed(1), which: which.length ? which : ['(page text changed, no watched element did)'] });
  }
  /* the after-window control: SOMETHING must change once the cover drops, or
   * this instrument is comparing a page that never updates */
  const after = frames.slice(lastCover + 1);
  const changedAfter = after.some((f) => f.page !== base.page);
  return {
    coverStart: base.t, coverEnd: frames[lastCover].t,
    coverMs: +(frames[lastCover].t - base.t).toFixed(1),
    samples: lastCover - firstCover + 1, leaks, changedAfter,
  };
}

const page = await browser.newPage();
await page.evaluateOnNewDocument(RECORDER);
await page.setViewport({ width: 1280, height: 900 });
await page.goto(`http://localhost:${PORT}/`, { waitUntil: 'networkidle0' });
await page.evaluate(() => Promise.all([...document.images].map((i) => i.decode().catch(() => {}))));

console.log('\n════ WACKER MOLE — nothing outside the cover may announce the outcome ════\n');
let fails = 0;

/* ── PART 1: the real game ───────────────────────────────────────────────── */
for (let r = 0; r < ROUNDS; r++) {
  const frames = await runOnce(page, false);
  if (!frames) { console.log('  SKIP  round ' + (r + 1) + ' — no bust reached'); continue; }
  const v = judge(frames);
  const ok = v.leaks.length === 0 && v.changedAfter;
  if (!ok) fails++;
  console.log('  ' + (ok ? 'PASS' : 'FAIL') + '  bust ' + (r + 1) +
    '  cover up ' + v.coverMs + 'ms over ' + v.samples + ' frames' +
    '  · ' + (v.leaks.length ? v.leaks.length + ' LEAKING FRAMES' : 'page text frozen under cover') +
    '  · after-cover control: ' + (v.changedAfter ? 'page did change' : 'NOTHING CHANGED — instrument blind'));
  for (const l of v.leaks.slice(0, 4)) console.log('          +' + l.dt + 'ms early — ' + l.which.join(' | '));
}

/* ── PART 2: the mutation. This MUST go red. ─────────────────────────────── */
console.log('\n  ── CONTROL: inject a leak on the swap frame, the gate must catch it ──\n');
let caught = false;
for (let r = 0; r < 3 && !caught; r++) {
  const frames = await runOnce(page, true);
  if (!frames) continue;
  const v = judge(frames);
  if (v.leaks.length) {
    caught = true;
    console.log('  PASS  injected leak CAUGHT at +' + v.leaks[0].dt + 'ms — ' + v.leaks[0].which.join(' | '));
  }
}
if (!caught) { fails++; console.log('  FAIL  the injected leak was NOT caught — this gate proves nothing'); }

/* ── PART 3: the ACCESSIBLE label must conceal exactly what the plaque conceals ──
 *
 * A different way to leak the same secret. Inside THE CLIMB the plaque prints
 * `?.??x` because the running total is the thing the feature exists to hide —
 * but the cell's aria-label was built from `offer.target` unconditionally, so a
 * screen-reader player was read "whack the CLIMB crew for 2.80x" on every pop
 * and could reconstruct the total exactly. The visual and the accessible
 * representation have to carry the same information; if they disagree, the
 * feature does not exist for part of the audience.
 *
 * The invariant is comparative, not a string match: the multipliers announced in
 * the label must equal the multipliers printed on the plaque. That holds in the
 * base game (where both show the target) AND in the climb (where neither does),
 * so one rule covers both and there is no branch to get wrong.
 *
 * Its control is the BASE game: outside the climb the label MUST contain the
 * target. Without that, a label that had simply been emptied would score a
 * perfect pass. */
console.log('\n  ── PART 3: the aria-label conceals what the plaque conceals ──\n');
const MULT = /(\d+\.\d{2})x/g;
async function labelAudit(inClimb) {
  const cells = await page.evaluate(() => [...document.querySelectorAll('#board .hole.live')].map((c) => ({
    label: c.getAttribute('aria-label') || '',
    plaque: (c.querySelector('.mult')?.textContent || ''),
  })));
  const bad = [];
  for (const c of cells) {
    const inLabel = (c.label.match(MULT) || []).sort().join(',');
    const inPlaque = (c.plaque.match(MULT) || []).sort().join(',');
    if (inLabel !== inPlaque) bad.push('plaque "' + c.plaque + '" vs label "' + c.label + '"');
  }
  return { n: cells.length, bad, sample: cells[0] };
}
/* base game first — the control */
await page.evaluate(() => document.getElementById('newround').click());
await new Promise((r) => setTimeout(r, 500));
const base = await labelAudit(false);
const baseHasTarget = MULT.test(base.sample?.label || '');
MULT.lastIndex = 0;
console.log('  ' + (base.bad.length === 0 ? 'PASS' : 'FAIL') + '  base game: ' + base.n +
  ' offers, label and plaque agree on every multiplier');
console.log('  ' + (baseHasTarget ? 'PASS' : 'FAIL') + '  CONTROL: the base label really does announce a target — ' +
  '"' + (base.sample?.label || '').slice(0, 62) + '…"');
if (base.bad.length || !baseHasTarget) fails++;
for (const b of base.bad.slice(0, 3)) console.log('          ' + b);

/* now drive to the climb */
let reached = false;
for (let i = 0; i < 400 && !reached; i++) {
  const st = await page.evaluate(() => {
    if (document.getElementById('overlay').className.includes('on')) { document.getElementById('overbtn').click(); return 'round'; }
    const cb = document.getElementById('climbbtn');
    if (cb && !cb.hidden) { cb.click(); return 'entered'; }
    const live = document.querySelector('#board .hole.live');
    if (!live) return 'wait';
    live.click(); return 'whack';
  });
  if (st === 'entered') reached = true;
  await new Promise((r) => setTimeout(r, st === 'whack' ? 720 : 260));
}
if (!reached) { console.log('  SKIP  never reached the climb'); }
else {
  await new Promise((r) => setTimeout(r, 500));
  const climb = await labelAudit(true);
  const climbHidden = !/(\d+\.\d{2})x/.test((climb.sample?.label || '').replace(/\?\.\?\?x/g, ''));
  console.log('  ' + (climb.bad.length === 0 ? 'PASS' : 'FAIL') + '  in the climb: ' + climb.n +
    ' offers, label announces no multiplier the plaque hides');
  console.log('         label reads: "' + (climb.sample?.label || '') + '"');
  console.log('         plaque reads: "' + (climb.sample?.plaque || '') + '"');
  if (climb.bad.length) { fails++; for (const b of climb.bad.slice(0, 3)) console.log('          ' + b); }
  if (!climbHidden) { fails++; console.log('  FAIL  a multiplier survives in the climb label'); }
}

await page.close();
await browser.close();
srv.kill();
console.log('\n  outcomeleak: ' + (fails ? fails + ' FAILURE(S)' : 'ALL PASS') + '\n');
process.exit(fails ? 1 : 0);
