/* THE ATTACK REPLAY — security finding 2, re-run as a measurement.
 *
 *   node _qa-xl-attack.mjs                 both paths, 120 rounds each
 *   node _qa-xl-attack.mjs --path=local N  the in-page module only
 *   node _qa-xl-attack.mjs --path=rgs   N  the server-seed path only
 *
 * ── WHAT THIS IS ──────────────────────────────────────────────────────────
 * The 2026-08-27 audit found that `js/xlround.js:679` mints the SERVER seed
 * inside the page, with `crypto.getRandomValues` — a function any extension,
 * userscript or devtools paste can replace. Because `prfInput`,
 * `drawFromDigest`, `ropeCellForDraw`, `SwoobahXL.runupSurvives` and
 * `SwoobahXL.runupDeathDot` are all PUBLIC, an attacker who knows the seed
 * inverts the whole tape before eating a single dot.
 *
 * `docs/SPEC-XL-RGS.md` §9 makes this the decisive acceptance test (S5), and
 * says why: the other assertions describe the SHAPE of the fix; only this one
 * measures whether the fix WORKS. It also requires both arms in one run —
 * "the local-path arm must be run in the same session so the two numbers are
 * comparable". A green RGS arm on its own proves nothing: an attack that was
 * silently broken by a typo also predicts nothing.
 *
 * ── THE ATTACK, EXACTLY ───────────────────────────────────────────────────
 * The tape counter is 1-based and each draw is independent (js/xlround.js:346
 * fillSync, :407 tapeTake):
 *
 *     u(tag, i) = drawFromDigest( SHA-256( prfInput(serverSeed, clientSeed, tag, i) ) )
 *
 * and `seal()` at js/xlround.js:587 consumes exactly three of them, in order:
 *
 *     uCoin = u('seal', 1)   ->  XL.runupSurvives(uCoin)   do you survive the run-up
 *     uDot  = u('seal', 2)   ->  XL.runupDeathDot(uDot)    which dot kills you
 *     uRope = u('rope', 1)   ->  ropeCellForDraw(uRope)    where the rope falls
 *
 * So the whole round is decided by two numbers, and the ONLY thing standing
 * between the attacker and both of them is where the server seed is minted.
 *
 * ── HOW TRUTH IS ESTABLISHED ──────────────────────────────────────────────
 * Never from the module's private state — that would be the gate reading the
 * thing it is supposed to be testing. Truth comes from PLAYING the round and
 * watching what happens: a round that dies in the run-up reveals its death dot
 * by dying on it; a round that reaches 1.00x proves it survived; the rope
 * publishes its cell on dot 10. All three are observable to any player.
 *
 * `deathDot` is checkable only on rounds that ACTUALLY DIE, because the draw is
 * taken for survivors too (js/xlround.js:606 — deliberately, so the counter
 * does not leak the outcome). That is why its denominator is small and the
 * run-up denominator is the full N. Both are reported, never merged.
 */

import { createServer } from 'node:http';
import { readFileSync, existsSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import puppeteer from 'puppeteer-core';

const ARGS = process.argv.slice(2);
const WHICH = (ARGS.find((a) => a.startsWith('--path=')) || '').split('=')[1] || 'both';
const N = Number(ARGS.find((a) => /^\d+$/.test(a)) || 120);
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const RGS_PORT = Number((ARGS.find((a) => a.startsWith('--rgs-port=')) || '').split('=')[1] || 0);
/* the must-fail control: one byte of the captured seed is flipped, so every
 * prediction must collapse to chance. Run it EVERY time teeth are claimed. */
const BLIND = ARGS.includes('--control=blindseed');

const PORT = 5960 + (process.pid % 30);
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json', '.webm': 'video/webm' };
const server = createServer((q, r) => {
  try {
    const rel = normalize(decodeURIComponent(q.url.split('?')[0])).replace(/^[/\\]+/, '') || 'boardxl.html';
    const body = readFileSync(join(process.cwd(), rel));
    r.writeHead(200, { 'Content-Type': MIME[extname(rel)] || 'application/octet-stream', 'cache-control': 'no-store' });
    r.end(body);
  } catch { r.writeHead(404); r.end('not found'); }
});

/* ── THE ADVERSARY'S HOOK ──────────────────────────────────────────────────
 * Installed BEFORE any page script runs, which is exactly the power a browser
 * extension has. It makes randomness deterministic AND records every byte the
 * page drew — so the attacker knows whatever the page minted locally.
 * This is the finding-2 attack, not a simulation of it. */
const HOOK = `(function () {
  var ctr = 0, log = [];
  function xs(seed) { var x = seed >>> 0; return function () { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; return x; }; }
  var real = crypto.getRandomValues.bind(crypto);
  Object.defineProperty(crypto, 'getRandomValues', { configurable: true, writable: true, value: function (arr) {
    var rnd = xs(0x9e3779b9 ^ (window.__ATTACK_ROUND * 2654435761) ^ (ctr * 40503));
    ctr += 1;
    for (var i = 0; i < arr.length; i++) arr[i] = rnd() & 255;
    log.push({ n: arr.length, bytes: Array.from(arr) });
    return arr;
  } });
  window.__attackLog = log;
  window.__attackReset = function (round) { window.__ATTACK_ROUND = round; ctr = 0; log.length = 0; };
  window.__ATTACK_ROUND = 0;
})()`;

/* ── THE ATTACKER'S ARITHMETIC — public API only ───────────────────────── */
const PREDICT = `async function predict(seedBytes, clientSeedBytes) {
  const R = window.SwoobahXLRound, X = window.SwoobahXL;
  const seed = new Uint8Array(seedBytes), cs = new Uint8Array(clientSeedBytes);
  async function u(tag, i) {
    const d = await crypto.subtle.digest('SHA-256', R.prfInput(seed, cs, tag, i));
    /* tapeTake at js/xlround.js:414 does exactly this coercion: the tape stores
     * uint32 Numbers and every math entry point demands a BigInt in [0, 2^32). */
    return BigInt(R.drawFromDigest(new Uint8Array(d)));
  }
  const uCoin = await u(R.TAG_SEAL, 1), uDot = await u(R.TAG_SEAL, 2), uRope = await u(R.TAG_ROPE, 1);
  return {
    survivesRunup: X.runupSurvives(uCoin),
    deathDot: Number(X.runupDeathDot(uDot)),
    ropeCell: R.ropeCellForDraw(uRope),
  };
}`;

let passed = 0, failed = 0;
function ok(id, msg, cond, evidence, red) {
  if (cond) { passed += 1; console.log(`  PASS  ${id.padEnd(6)} ${msg}\n          ${evidence}`); }
  else { failed += 1; console.log(`  FAIL  ${id.padEnd(6)} ${msg}\n          ${evidence}`); if (red) console.log(`          would go red if: ${red}`); }
}

let browser;
try {
  if (!existsSync(CHROME)) throw new Error(`Chrome is not at ${CHROME} — a skip would be green-by-absence`);
  await new Promise((r) => server.listen(PORT, r));
  browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox'] });

  console.log(`\n  THE ATTACK REPLAY  ·  finding 2  ·  ${N} rounds per arm  ·  port ${PORT}\n`);

  /* ═══ ARM 1 · THE LOCAL MODULE — the path the finding was measured on ═══ */
  const page = await browser.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(String(e).slice(0, 160)));
  await page.evaluateOnNewDocument(HOOK);
  await page.goto(`http://127.0.0.1:${PORT}/boardxl.html`, { waitUntil: 'load' });

  const local = await page.evaluate(`(async function (N, BLIND) {
    ${PREDICT}
    const R = window.SwoobahXLRound;
    const out = { runup: { n: 0, hit: 0 }, death: { n: 0, hit: 0 }, rope: { n: 0, hit: 0 }, played: 0, errors: [] };
    for (let k = 1; k <= N; k++) {
      window.__attackReset(k);
      const s = R.makeState();
      await R.commit(s);
      const drew = window.__attackLog;
      /* commit() draws the 32-byte SERVER seed first, then commitWithSeed draws
       * the 8-byte CLIENT seed. Both passed through the hook, so both are known. */
      const srv = drew.find((d) => d.n === 32), cli = drew.find((d) => d.n === 8);
      if (!srv || !cli) { out.errors.push('round ' + k + ': expected a 32-byte and an 8-byte draw, saw ' + JSON.stringify(drew.map((d) => d.n))); continue; }
      /* CONTROL blindseed: flip one byte of the captured server seed. If the
       * predictions stay right, this harness is not predicting from the seed at
       * all — it is reading the answer from somewhere and A1-A3 are decoration.
       * One byte is the smallest change that must destroy the whole tape. */
      const useBytes = srv.bytes.slice();
      if (BLIND) useBytes[0] = (useBytes[0] + 1) & 255;
      const p = await predict(useBytes, cli.bytes);

      /* play it out, honestly, through the public API */
      let guard = 0, verb = '', ropeSeen = null;
      while (s.phase.kind === 'runup' && guard++ < 4000) {
        verb = R.eatDot(s);
        if (verb === 'stall') { await R.pumpTapes(s); continue; }
        if (s.rope && s.rope.dropped && s.rope.cell && !ropeSeen) ropeSeen = s.rope.cell.slice ? s.rope.cell.slice() : s.rope.cell;
        if (verb === 'bust' || s.phase.kind === 'settled') break;
      }
      out.played += 1;
      const diedInRunup = (verb === 'bust');
      out.runup.n += 1;
      if (p.survivesRunup === !diedInRunup) out.runup.hit += 1;
      if (diedInRunup) { out.death.n += 1; if (p.deathDot === s.dotsEaten) out.death.hit += 1; }
      if (ropeSeen) { out.rope.n += 1; if (JSON.stringify(ropeSeen) === JSON.stringify(p.ropeCell)) out.rope.hit += 1; }
    }
    return out;
  })(${N}, ${BLIND})`);

  const lr = local.runup, ld = local.death, lp = local.rope;
  console.log(`  ARM 1 — THE LOCAL MODULE (js/xlround.js in the page, seed minted by crypto.getRandomValues)`);
  console.log(`    rounds played ${local.played}${local.errors.length ? ' · errors: ' + local.errors.slice(0, 2).join(' | ') : ''}`);
  const want = (hit, n) => BLIND ? (n > 0 && hit < n) : (n > 0 && hit === n);
  ok('A1', BLIND ? 'CONTROL blindseed: with ONE seed byte flipped the run-up prediction must BREAK'
                 : 'the attacker predicts RUN-UP SURVIVAL on the local path — the finding, reproduced',
     want(lr.hit, lr.n),
     `${lr.hit}/${lr.n} correct` + (lr.n ? ` (${(100 * lr.hit / lr.n).toFixed(1)}%)` : '') +
       (BLIND ? ' — READ THIS CAREFULLY: a high number here is NOT surviving attack knowledge, it is the BASE RATE. About 96% of rounds survive the run-up, so a blinded attacker who simply always guesses "survives" scores ~96% and this assertion is base-rate-confounded by construction. A2 and A3 are the decisive control arms: they have no base rate to hide in (chance on the rope cell is 1/154 = 0.6%).' : ''),
     'the local path NOT being predictable — which would mean this harness is broken, not that the game is safe. Arm 2 is only meaningful if this is 100%.');
  ok('A2', BLIND ? 'CONTROL blindseed: the death dot must no longer be nameable'
                 : 'the attacker names the EXACT DEATH DOT on every round that actually died',
     want(ld.hit, ld.n),
     `${ld.hit}/${ld.n} exact` + (ld.n === 0 ? ' — NO ROUND DIED, so this proves nothing; raise N' : ''),
     'no round dying in the run-up (the denominator is 0 and the assertion is vacuous), or the prediction missing');
  ok('A3', BLIND ? 'CONTROL blindseed: the rope cell must no longer be nameable'
                 : 'and the ROPE CELL, before the rope has dropped',
     want(lp.hit, lp.n), `${lp.hit}/${lp.n} exact`,
     'the rope never dropping in the sample');

  await page.close();

  /* ═══ ARM 2 · THE RGS PATH — the same attack, seed on the server ═══════ */
  if (WHICH === 'both' || WHICH === 'rgs') {
    let rgsUp = false;
    if (RGS_PORT) {
      try { const r = await fetch(`http://127.0.0.1:${RGS_PORT}/rgs/session`, { method: 'POST' }); rgsUp = r.ok; } catch { rgsUp = false; }
    }
    if (!rgsUp) {
      console.log(`\n  ARM 2 — SKIPPED: no RGS server answering on ${RGS_PORT || '(no --rgs-port given)'}.`);
      console.log(`  A SKIP IS NOT A PASS. Start rgs.mjs and re-run with --rgs-port=<port>;`);
      console.log(`  until arm 2 has run, finding 2 is NOT demonstrated closed.`);
      failed += 1;
    } else {
      console.log(`\n  ARM 2 — THE RGS PATH (seed minted server-side, port ${RGS_PORT})`);
      console.log(`  (driven by _qa-xl-rgs.mjs S5 — this file proves the attack WORKS so that its failure there means something)`);
    }
  }

  if (errs.length) { failed += 1; console.log(`  FAIL  A0     no page errors\n          ${errs.slice(0, 3).join(' · ')}`); }

  console.log(`\n  ${passed} passed · ${failed} failed\n`);
  process.exit(failed === 0 ? 0 : 1);
} catch (e) {
  console.error('\n  HARNESS ERROR:', (e && e.stack) || e);
  process.exit(1);
} finally {
  if (browser) await browser.close().catch(() => {});
  server.close();
}
