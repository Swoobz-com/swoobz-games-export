// qa-friend-audio (AUDIO-SPEC r3 G2, WI-5): the fight must never depend on the audio layer. Real HEADFUL Chrome against a
// running DEV server (the relay rides it), trusted mouse / keyboard input only (page.mouse / page.keyboard, never el.click()).
//
// Scenarios (default: all three):
//   friend        two browser contexts on one origin, CREATOR (CREATE ROOM) and JOINER (JOIN with the creator's code), play one
//                 VS FRIEND match to the receipt with random moves. REQUIRED: both contexts reach the receipt and the two receipts
//                 disagree (one WINS, one does not). REPORTED (WI-6, not gating here): each context's cue log should hold exactly one
//                 of victory / defeat matching its own receipt, opposite between the two; today the provider plays `victory` for
//                 BOTH sides and there is no `defeat` (A7: that is WI-6's fix), so this line documents the defect it will close.
//   friend-throw  the same match with `&audiofault=throw` on BOTH contexts: every audio backend call throws. REQUIRED: the fault
//                 drill is live (the page reports fault 'throw' and the scheduler counted errors), and both contexts reach the
//                 receipt within the normal phase timings (+-1 s per phase is not measurable here; the match must simply finish
//                 within the same wall-clock budget as the clean run), with no uncaught page error.
//   cpu-noctx     a VERSUS CPU match with window.AudioContext and window.webkitAudioContext DELETED before any script runs.
//                 REQUIRED: the match reaches the receipt, no uncaught page error, and the engine reports no running context.
//
// Exit 0: every REQUIRED term holds. 1: a required term failed. 2: the driver could not judge (no server, the build marker
// `__standoffAudio` missing, the relay never paired): NOT a pass.
//
// Usage: node scripts/qa-friend-audio.mjs [--port 5344] [--scenario friend|friend-throw|cpu-noctx|all] [--json out.json]
//        node scripts/qa-friend-audio.mjs --selftest        (the phase judge against known logs, no browser; also run by qa-sync-selftest
//                                                            with its mutants, so a disabled judge cannot pass: WI-5b fix round 3)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { launchBrowser, sleep, trustedClick } from './lib/syncDriver.mjs';

const argv = process.argv.slice(2);
const opt = (n, d) => {
  const i = argv.indexOf('--' + n);
  return i === -1 ? d : argv[i + 1];
};
const PORT = Number(opt('port', '5344'));
const SCENARIO = opt('scenario', 'all');
const JSON_OUT = opt('json', null);
const MATCH_BUDGET_MS = 240000;
const IS_MAIN = typeof process.argv[1] === 'string' && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

const results = [];
const req = (name, ok, detail) => {
  results.push({ name, ok, detail, required: true });
  console.log(`${ok ? '[ PASS ]' : '[ FAIL ]'} ${name} :: ${detail}`);
};
const info = (name, detail) => {
  results.push({ name, ok: null, detail, required: false });
  console.log(`[ INFO ] ${name} :: ${detail}`);
};
const abort = (msg) => {
  console.log(`[ ABORT ] ${msg} (exit 2: no verdict, NOT a pass)`);
  process.exit(2);
};

async function openPage(browser, query, { noAudioContext = false } = {}) {
  const context = await browser.createBrowserContext();
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e.message || e)));
  await page.setViewport({ width: 1280, height: 800, deviceScaleFactor: 1 });
  // the phase timeline (FightExperience's read-only data-phase): every change with its performance.now()
  await page.evaluateOnNewDocument(() => {
    window.__phaseLog = [];
    const note = (p) => {
      const last = window.__phaseLog[window.__phaseLog.length - 1];
      if (p && (!last || last.p !== p)) window.__phaseLog.push({ p, t: performance.now() });
    };
    const arm = () => {
      new MutationObserver((ms) => {
        for (const m of ms) if (m.target && m.target.getAttribute) note(m.target.getAttribute('data-phase'));
        for (const m of ms) for (const n of m.addedNodes || []) if (n.querySelector) { const el = n.matches && n.matches('[data-phase]') ? n : n.querySelector('[data-phase]'); if (el) note(el.getAttribute('data-phase')); }
      }).observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-phase'] });
    };
    if (document.documentElement) arm(); else document.addEventListener('DOMContentLoaded', arm);
  });
  if (noAudioContext) {
    await page.evaluateOnNewDocument(() => {
      try {
        delete window.AudioContext;
        delete window.webkitAudioContext;
      } catch {
        // a non-configurable global would survive; the check below reports it
      }
    });
  }
  await page.goto(`http://127.0.0.1:${PORT}/${query}`, { waitUntil: 'networkidle2', timeout: 180000 });
  await sleep(800);
  const marker = await page.evaluate(() => ({ api: !!window.__standoffAudio, ctx: typeof window.AudioContext, wctx: typeof window.webkitAudioContext }));
  if (!marker.api) abort(`build marker __standoffAudio missing on ${query}`);
  return { context, page, errors, marker };
}

/** The receipt of a quick duel / friend match: `.fr-receipt` with its result line. */
const readReceipt = (page) =>
  page.evaluate(() => {
    const r = document.querySelector('.fr-receipt');
    if (!r || r.offsetParent === null) return null;
    const res = r.querySelector('.fr-receipt-victory, .fr-receipt-defeat');
    return { win: r.classList.contains('fr-receipt-win'), result: (res?.textContent || '').trim(), text: (r.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 160) };
  });

async function pickRandomMove(page) {
  const box = await page.evaluate(() => {
    const btns = [...document.querySelectorAll('.fr-pickbar button')].filter((b) => b.offsetParent !== null && !b.disabled && /^(STRIKE|THROW|BLOCK)/i.test((b.getAttribute('aria-label') || b.textContent || '').trim()));
    if (!btns.length) return null;
    const r = btns[Math.floor(Math.random() * btns.length)].getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  });
  if (!box) return false;
  await page.mouse.click(box.x, box.y);
  return true;
}

/** Drive one page until its receipt shows (or the budget runs out). Clicks only what is on screen. */
async function playToReceipt(page, budgetMs, advance = ['NEXT ROUND', 'CONTINUE', 'FIGHT ON']) {
  const t0 = Date.now();
  while (Date.now() - t0 < budgetMs) {
    const r = await readReceipt(page);
    if (r) return { ...r, ms: Date.now() - t0 };
    if (await pickRandomMove(page)) {
      await sleep(400);
      continue;
    }
    let acted = false;
    for (const n of advance) {
      if (await trustedClick(page, n, { wait: 300 })) {
        acted = true;
        break;
      }
    }
    if (!acted) await sleep(150);
  }
  return null;
}

/** Title -> mode select (the first TRUSTED gesture also unlocks audio where it can). */
async function toModeSelect(page) {
  if (!(await trustedClick(page, 'PRESS TO BEGIN', { wait: 900 }))) throw new Error('no PRESS TO BEGIN');
}

async function confirmAndStake(page) {
  if (!(await trustedClick(page, 'CONFIRM', { wait: 900 }))) throw new Error('no CONFIRM on character select');
  if (!(await trustedClick(page, '+ FIGHT', { wait: 900 }))) throw new Error('no stake commit button');
}

const audioState = (page) =>
  page.evaluate(() => {
    const api = window.__standoffAudio;
    let stats = null;
    try {
      stats = api && api.stats ? api.stats() : null;
    } catch {
      stats = 'threw';
    }
    let log = [];
    try {
      log = api && api.cueLog ? api.cueLog() : [];
    } catch {
      log = [];
    }
    return { fault: api ? api.fault ?? null : null, stats, log };
  });

async function friendMatch(browser, label, query) {
  console.log(`\n=== ${label} (${query}) ===`);
  const A = await openPage(browser, query);
  const B = await openPage(browser, query);
  const t0 = Date.now();
  try {
    await A.page.bringToFront();
    await toModeSelect(A.page);
    if (!(await trustedClick(A.page, 'CREATE ROOM', { wait: 900 }))) throw new Error('no CREATE ROOM');
    await confirmAndStake(A.page);
    let code = null;
    for (let k = 0; k < 60 && !code; k += 1) {
      code = await A.page.evaluate(() => {
        const t = (document.querySelector('.fr-roomcode')?.textContent || '').trim();
        return /^[A-Z0-9]{3,6}$/.test(t) ? t : null;
      });
      if (!code) await sleep(250);
    }
    if (!code) abort(`${label}: the creator never received a room code (is the relay attached to this server?)`);
    console.log(`  room ${code}`);
    await B.page.bringToFront();
    await toModeSelect(B.page);
    const input = await B.page.$('.fr-input');
    if (!input) throw new Error('no room code input');
    const ib = await input.boundingBox();
    await B.page.mouse.click(ib.x + ib.width / 2, ib.y + ib.height / 2);
    await B.page.keyboard.type(code, { delay: 40 });
    if (!(await trustedClick(B.page, 'JOIN', { wait: 900 }))) throw new Error('no JOIN');
    await confirmAndStake(B.page);
    // both play concurrently until each shows its receipt
    const [ra, rb] = await Promise.all([playToReceipt(A.page, MATCH_BUDGET_MS), playToReceipt(B.page, MATCH_BUDGET_MS)]);
    const [sa, sb] = await Promise.all([audioState(A.page), audioState(B.page)]);
    const [ta, tb] = await Promise.all([phaseTimings(A.page), phaseTimings(B.page)]);
    return { ra, rb, sa, sb, ta, tb, errors: [...A.errors.map((e) => `creator: ${e}`), ...B.errors.map((e) => `joiner: ${e}`)], wallMs: Date.now() - t0 };
  } finally {
    await A.context.close();
    await B.context.close();
  }
}

// PHASE TIMINGS (WI-5b fix round): the fixed-length phases must last their module const +-1 s, whatever the audio did. The resolve
// window is per exchange (RESOLVE_MS / RESOLVE_HIT_MS / RESOLVE_KO_MS): read off the debug exchange record whose begin matches the
// resolve start. The other constants are fightProvider.ts's (frozen by the G5 diff guard, rule 5).
export const FIXED_PHASES = { reveal: 550, vsIntro: 1800, fightBanner: 900 };
export const PHASE_TOL_MS = 1000;
/** PURE (fix round 3): the phase judge over a recorded phase log [{p, t}] and the probe's exchange records. */
export function judgePhases(log, ex) {
  const out = { checked: 0, bad: [], resolve: [], counts: {} };
  for (let k = 0; k + 1 < log.length; k += 1) {
    const { p, t } = log[k];
    const dur = log[k + 1].t - t;
    let want = null;
    if (p === 'resolve') {
      const rec = ex.find((r) => Math.abs(r.beginPerf - t) < 200);
      want = rec ? rec.windowMs : null;
      if (want === null) { out.bad.push(`resolve at ${Math.round(t)}: no exchange record`); continue; }
      out.resolve.push(Math.round(dur - want));
    } else if (p in FIXED_PHASES) want = FIXED_PHASES[p];
    if (want === null) continue;
    out.checked += 1;
    out.counts[p] = (out.counts[p] ?? 0) + 1;
    if (Math.abs(dur - want) > PHASE_TOL_MS) out.bad.push(`${p} lasted ${Math.round(dur)} ms (want ${want} +- ${PHASE_TOL_MS})`);
  }
  return out;
}
async function phaseTimings(page) {
  const { log, ex } = await page.evaluate(() => ({ log: window.__phaseLog || [], ex: window.__standoffSync ? window.__standoffSync.exchanges() : [] }));
  return judgePhases(log, ex);
}
/** The phase judge's own positive controls (known logs; each "must flag" case has a twin that must pass). Returns the failure count. */
export function selftest(say = console.log) {
  let bad = 0;
  const check = (name, ok) => {
    say(`${ok ? '[ PASS ]' : '[ FAIL ]'} friend phase judge: ${name}`);
    if (!ok) bad += 1;
  };
  const log = (steps) => {
    let t = 1000;
    const out = [];
    for (const [p, dur] of steps) {
      out.push({ p, t });
      t += dur;
    }
    out.push({ p: 'matchEnd', t });
    return out;
  };
  const ex = [{ beginPerf: 1000 + 1800 + 1200 + 900 + 550, windowMs: 2000 }];
  const clean = judgePhases(log([['vsIntro', 1800], ['roundIntro', 1200], ['fightBanner', 900], ['reveal', 550], ['resolve', 2000]]), ex);
  check('a clean log judges 4 phases and flags nothing', clean.checked === 4 && clean.bad.length === 0 && clean.resolve.length === 1 && clean.resolve[0] === 0);
  const slowReveal = judgePhases(log([['vsIntro', 1800], ['roundIntro', 1200], ['fightBanner', 900], ['reveal', 2000], ['resolve', 2000]]), [{ ...ex[0], beginPerf: ex[0].beginPerf + 1450 }]);
  check('a reveal of 2000 ms (want 550 +- 1000) is flagged by name', slowReveal.bad.length === 1 && /^reveal lasted 2000 ms/.test(slowReveal.bad[0]));
  const edgeOk = judgePhases(log([['vsIntro', 1800 + PHASE_TOL_MS], ['roundIntro', 1200], ['fightBanner', 900], ['reveal', 550], ['resolve', 2000]]), [{ ...ex[0], beginPerf: ex[0].beginPerf + PHASE_TOL_MS }]);
  const edgeBad = judgePhases(log([['vsIntro', 1800 + PHASE_TOL_MS + 1], ['roundIntro', 1200], ['fightBanner', 900], ['reveal', 550], ['resolve', 2000]]), [{ ...ex[0], beginPerf: ex[0].beginPerf + PHASE_TOL_MS + 1 }]);
  check(`the tolerance is exact: vsIntro at +${PHASE_TOL_MS} passes, +${PHASE_TOL_MS + 1} is flagged`, edgeOk.bad.length === 0 && edgeBad.bad.length === 1 && /^vsIntro/.test(edgeBad.bad[0]));
  const slowResolve = judgePhases(log([['vsIntro', 1800], ['roundIntro', 1200], ['fightBanner', 900], ['reveal', 550], ['resolve', 3100]]), ex);
  check('a resolve 1100 ms past its own exchange window is flagged (the window comes from the exchange record)', slowResolve.bad.length === 1 && /^resolve lasted 3100 ms \(want 2000/.test(slowResolve.bad[0]) && slowResolve.resolve[0] === 1100);
  const noRecord = judgePhases(log([['vsIntro', 1800], ['roundIntro', 1200], ['fightBanner', 900], ['reveal', 550], ['resolve', 2000]]), []);
  check('a resolve phase with NO exchange record is a finding, not a skip', noRecord.bad.length === 1 && /no exchange record/.test(noRecord.bad[0]) && noRecord.checked === 3);
  const empty = judgePhases([], []);
  check('an empty log judges nothing (checked 0: the callers require checked > 0)', empty.checked === 0 && empty.bad.length === 0);
  return bad;
}
const timingDetail = (x) => `${x.checked} phases judged ${JSON.stringify(x.counts)}; resolve minus its window: ${x.resolve.length ? `min ${Math.min(...x.resolve)} max ${Math.max(...x.resolve)} ms` : 'n/a'}${x.bad.length ? `; OUT OF RANGE: ${x.bad.slice(0, 3).join(' | ')}` : ''}`;

const stingsOf = (log) => {
  const ids = log.map((e) => String(e.cueId).split('#')[0]);
  return { victory: ids.filter((x) => x === 'victory').length, defeat: ids.filter((x) => x === 'defeat').length };
};

async function main() {
const browser = await launchBrowser();
try {
  const all = SCENARIO === 'all';
  let cleanWall = null;
  if (all || SCENARIO === 'friend') {
    const m = await friendMatch(browser, 'VS FRIEND, clean audio', '?audiodebug=1');
    cleanWall = m.wallMs;
    req('friend: the CREATOR reaches the receipt', !!m.ra, m.ra ? `${m.ra.result || (m.ra.win ? 'win' : 'loss')} after ${Math.round(m.ra.ms / 1000)} s` : 'no receipt within the budget');
    req('friend: the JOINER reaches the receipt', !!m.rb, m.rb ? `${m.rb.result || (m.rb.win ? 'win' : 'loss')} after ${Math.round(m.rb.ms / 1000)} s` : 'no receipt within the budget');
    if (m.ra && m.rb) req('friend: the two receipts are opposite (one side won)', m.ra.win !== m.rb.win, `creator win=${m.ra.win}, joiner win=${m.rb.win}`);
    req('friend: no uncaught page error', m.errors.length === 0, m.errors.length ? m.errors.slice(0, 3).join(' | ') : 'none');
    req('friend: every fixed phase (resolve, reveal, vsIntro, fightBanner) lasted its module const +-1 s, on BOTH clients', m.ta.checked > 0 && m.tb.checked > 0 && !m.ta.bad.length && !m.tb.bad.length, `creator ${timingDetail(m.ta)}; joiner ${timingDetail(m.tb)}`);
    const a = stingsOf(m.sa.log);
    const b = stingsOf(m.sb.log);
    const wi6ok = m.ra && m.rb && a.victory + a.defeat === 1 && b.victory + b.defeat === 1 && (a.victory === 1) === m.ra.win && (b.victory === 1) === m.rb.win;
    info('friend: WI-6 sting check (NOT gating in WI-5)', `creator ${JSON.stringify(a)} (receipt win=${m.ra?.win}), joiner ${JSON.stringify(b)} (receipt win=${m.rb?.win}) -> ${wi6ok ? 'consistent' : 'NOT consistent: the loser hears victory and no defeat exists; WI-6 (A7) fixes this'}`);
    info('friend: impact cues on each side (the conductor path is live in friend mode)', `creator ${m.sa.log.filter((e) => /contact-|clash/.test(e.cueId)).length}, joiner ${m.sb.log.filter((e) => /contact-|clash/.test(e.cueId)).length} exchange cues logged`);
  }
  if (all || SCENARIO === 'friend-throw') {
    const m = await friendMatch(browser, 'VS FRIEND, audiofault=throw on both', '?audiodebug=1&audiofault=throw');
    req('friend-throw: the fault drill is live on both (fault=throw, scheduler errors counted)', m.sa.fault === 'throw' && m.sb.fault === 'throw' && m.sa.stats?.errors > 0 && m.sb.stats?.errors > 0, `creator fault=${m.sa.fault} errors=${m.sa.stats?.errors}, joiner fault=${m.sb.fault} errors=${m.sb.stats?.errors}`);
    req('friend-throw: the CREATOR reaches the receipt', !!m.ra, m.ra ? `${m.ra.result || (m.ra.win ? 'win' : 'loss')} after ${Math.round(m.ra.ms / 1000)} s` : 'no receipt within the budget');
    req('friend-throw: the JOINER reaches the receipt', !!m.rb, m.rb ? `${m.rb.result || (m.rb.win ? 'win' : 'loss')} after ${Math.round(m.rb.ms / 1000)} s` : 'no receipt within the budget');
    if (m.ra && m.rb) req('friend-throw: the two receipts are opposite (the match itself was untouched)', m.ra.win !== m.rb.win, `creator win=${m.ra.win}, joiner win=${m.rb.win}`);
    req('friend-throw: no uncaught page error (every throw was absorbed)', m.errors.length === 0, m.errors.length ? m.errors.slice(0, 3).join(' | ') : 'none');
    req('friend-throw: every fixed phase (resolve, reveal, vsIntro, fightBanner) lasted its module const +-1 s under the throwing backend, on BOTH clients', m.ta.checked > 0 && m.tb.checked > 0 && !m.ta.bad.length && !m.tb.bad.length, `creator ${timingDetail(m.ta)}; joiner ${timingDetail(m.tb)}`);
    info('friend-throw: wall clock vs the clean match', `${Math.round(m.wallMs / 1000)} s${cleanWall ? ` (clean ${Math.round(cleanWall / 1000)} s; random picks make the round count differ, so this is reported, not judged)` : ''}`);
  }
  if (all || SCENARIO === 'cpu-noctx') {
    console.log('\n=== VERSUS CPU with window.AudioContext deleted ===');
    const P = await openPage(browser, '?audiodebug=1', { noAudioContext: true });
    try {
      req('cpu-noctx: AudioContext and webkitAudioContext are really absent on the page', P.marker.ctx === 'undefined' && P.marker.wctx === 'undefined', `typeof AudioContext=${P.marker.ctx}, webkitAudioContext=${P.marker.wctx}`);
      await toModeSelect(P.page);
      if (!(await trustedClick(P.page, 'WARDEN', { wait: 900 }))) throw new Error('no VERSUS CPU plaque');
      await confirmAndStake(P.page);
      const r = await playToReceipt(P.page, MATCH_BUDGET_MS, ['NEXT ROUND', 'CONTINUE', 'FIGHT ON']);
      const s = await audioState(P.page);
      req('cpu-noctx: the CPU match reaches the receipt', !!r, r ? `${r.result || (r.win ? 'win' : 'loss')} after ${Math.round(r.ms / 1000)} s` : 'no receipt within the budget');
      req('cpu-noctx: the engine never ran a context', !s.stats || s.stats === 'threw' || s.stats.state !== 'running', `stats.state=${s.stats && s.stats !== 'threw' ? s.stats.state : String(s.stats)}`);
      req('cpu-noctx: no uncaught page error', P.errors.length === 0, P.errors.length ? P.errors.slice(0, 3).join(' | ') : 'none');
      const tn = await phaseTimings(P.page);
      req('cpu-noctx: every fixed phase lasted its module const +-1 s with no AudioContext', tn.checked > 0 && !tn.bad.length, timingDetail(tn));
      info('cpu-noctx: exchange cues still scheduled (and dropped, no context)', `${s.log.filter((e) => /contact-|clash/.test(e.cueId)).length} exchange cues in the log; dispositions ${JSON.stringify(s.log.reduce((o, e) => ((o[e.disposition] = (o[e.disposition] ?? 0) + 1), o), {}))}`);
    } finally {
      await P.context.close();
    }
  }
} catch (e) {
  await browser.close();
  abort(`driver error: ${e.message}`);
}
await browser.close();
if (JSON_OUT) fs.writeFileSync(JSON_OUT, JSON.stringify(results, null, 1));
const required = results.filter((r) => r.required);
const failed = required.filter((r) => !r.ok);
console.log(`\n=== qa-friend-audio: ${required.length - failed.length}/${required.length} required terms PASS ===`);
process.exit(failed.length ? 1 : 0);
}

if (IS_MAIN) {
  if (argv.includes('--selftest')) {
    const bad = selftest();
    console.log(`\n=== qa-friend-audio --selftest: ${bad} failure(s) ===`);
    process.exit(bad ? 1 : 0);
  }
  await main();
}
