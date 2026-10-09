// Shared browser side of the WI-3 sync drivers (qa-visual-sync.mjs, qa-audio-sync.mjs).
//
// Real Chrome, HEADFUL, on the machine's real audio device, with Chrome's desktop autoplay rule
// (`document-user-activation-required`) so an AudioContext can only start inside a TRUSTED click.
// Every input is `page.mouse.click` (a trusted pointer event), never `element.click()`; reads made
// before the first click go through raw CDP with `userGesture: false` (puppeteer's page.evaluate
// grants user activation and would unlock the context by itself).
//
// A session = one fresh browser context (clean origin storage) seeded with an unlocked roster
// (all ten campaign nodes beaten, so all twelve fighters are selectable), one VERSUS CPU run with the
// chosen fighter as p1, played with random moves until a target exchange count.

import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import { execFile, execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { loadDecision, CPU_BEFORE_MAX_PCT, LOAD_RETRIES } from './syncAnalysis.mjs';

export const CHROME = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export const ARGS = [
  '--no-sandbox',
  '--autoplay-policy=document-user-activation-required',
  // Windows occlusion tracking hides a headful window that sits behind another one; hidden = every cue drop-hidden.
  '--disable-features=CalculateNativeWinOcclusion',
  '--disable-backgrounding-occluded-windows',
  '--disable-renderer-backgrounding',
  '--disable-background-timer-throttling',
  '--window-size=1500,1000',
];

export function parseArgs(argv, defaults) {
  const opt = (n, d) => {
    const i = argv.indexOf('--' + n);
    return i === -1 ? d : argv[i + 1];
  };
  const out = {};
  for (const [k, v] of Object.entries(defaults)) out[k] = typeof v === 'number' ? Number(opt(k, v)) : opt(k, v);
  out.flags = new Set(argv.filter((a) => a.startsWith('--') && !(a.slice(2) in defaults)).map((a) => a.slice(2)));
  return out;
}

/** Total CPU load of the machine over ~1 s, percent (null when it cannot be read). Reported with every session. */
export function cpuLoadPercent() {
  try {
    const out = execFileSync('powershell', ['-NoProfile', '-Command', "(Get-Counter '\\Processor(_Total)\\% Processor Time' -SampleInterval 1 -MaxSamples 1).CounterSamples[0].CookedValue"], { encoding: 'utf8', timeout: 15000 });
    const v = Number(out.trim().replace(',', '.'));
    return Number.isFinite(v) ? Math.round(v * 10) / 10 : null;
  } catch {
    return null;
  }
}

/**
 * The box is shared with other projects' browsers (measured: one headless swiftshader Chrome at 8+ cores while
 * this driver ran), and a starved 2x VP9-alpha decode stalls the videos this driver measures. Raise OUR browser
 * tree (and only it) to High priority. Best effort; returns what happened so the report can state it.
 */
export function boostPriority(browser) {
  try {
    const pid = browser.process()?.pid;
    if (!pid) return 'no pid';
    const script = `$ids=@(${pid}); $q=@(${pid}); while($q.Count){ $n=$q[0]; $q=$q[1..($q.Count)]; $k=Get-CimInstance Win32_Process -Filter "ParentProcessId=$n" | ForEach-Object ProcessId; foreach($c in $k){ $ids+=$c; $q+=$c } }; $done=0; foreach($i in $ids){ try { (Get-Process -Id $i -ErrorAction Stop).PriorityClass='High'; $done++ } catch {} }; $done`;
    const out = execFileSync('powershell', ['-NoProfile', '-Command', script], { encoding: 'utf8', timeout: 20000 });
    return `High priority on ${out.trim()} processes`;
  } catch (e) {
    return `not boosted (${String(e.message || e).slice(0, 60)})`;
  }
}

export async function launchBrowser() {
  return puppeteer.launch({ executablePath: CHROME, headless: false, args: ARGS, defaultViewport: null });
}

/** Click the first visible, enabled control whose aria-label / text contains `needle`, with a REAL mouse click. */
export async function trustedClick(page, needle, { wait = 700, within = null } = {}) {
  const box = await page.evaluate(
    (n, root) => {
      const scope = root ? document.querySelector(root) : document;
      if (!scope) return null;
      const el = [...scope.querySelectorAll('button,[role=button],.fr-btn,.fr-map-node,.fr-select-tile')]
        .filter((e) => e.offsetParent !== null && !e.disabled)
        .find((e) => (e.getAttribute('aria-label') || e.textContent || '').toUpperCase().includes(n.toUpperCase()));
      if (!el) return null;
      el.scrollIntoView({ block: 'center' });
      const r = el.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    },
    needle,
    within,
  );
  if (!box) return false;
  await page.mouse.click(box.x, box.y);
  if (wait) await sleep(wait);
  return true;
}

/** Exact aria-label match (fighter tiles). */
async function clickByLabel(page, label, wait = 600) {
  const box = await page.evaluate((l) => {
    const el = [...document.querySelectorAll('.fr-select-tile')].find((e) => e.offsetParent !== null && e.getAttribute('aria-label') === l);
    if (!el) return null;
    el.scrollIntoView({ block: 'center' });
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }, label);
  if (!box) return false;
  await page.mouse.click(box.x, box.y);
  await sleep(wait);
  return true;
}

async function pickRandomMove(page, bias = null) {
  const picked = await page.evaluate((want) => {
    const btns = [...document.querySelectorAll('.fr-pickbar button')].filter((b) => b.offsetParent !== null && !b.disabled && /^(STRIKE|THROW|BLOCK)/i.test((b.getAttribute('aria-label') || b.textContent || '').trim()));
    if (!btns.length) return null;
    // `want` (a move name) is taken 85 % of the time, so a session can steer toward a multi-contact take; the rest is random.
    const preferred = want ? btns.find((b) => new RegExp('^' + want, 'i').test((b.getAttribute('aria-label') || b.textContent || '').trim())) : null;
    const b = preferred && Math.random() < 0.85 ? preferred : btns[Math.floor(Math.random() * btns.length)];
    const r = b.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2, label: (b.getAttribute('aria-label') || b.textContent || '').slice(0, 12) };
  }, bias);
  if (!picked) return null;
  await page.mouse.click(picked.x, picked.y);
  return picked.label;
}

/** The build identity read BEFORE the first gesture, through raw CDP with userGesture:false. */
export async function readIdentity(page) {
  const cdp = await page.createCDPSession();
  const r = await cdp.send('Runtime.evaluate', {
    userGesture: false,
    awaitPromise: true,
    returnByValue: true,
    expression: `(async () => {
      const get = (u) => fetch(u).then((r) => (r.ok ? r.text() : '')).catch(() => '');
      const [probe, taps, backend] = await Promise.all([get('/src/audio/debug/syncProbe.ts'), get('/src/audio/debug/onsetTaps.ts'), get('/src/audio/webAudioBackend.ts')]);
      const api = window.__standoffAudio;
      return {
        probeSrc: probe.includes('requestVideoFrameCallback'),
        tapsSrc: taps.includes('registerProcessor'),
        backendSrc: backend.includes('syncBiasMs'),
        marker: !!api,
        debug: api && api.debug === true,
        hasTaps: !!api && typeof api.tapReadout === 'function' && typeof api.calCue === 'function',
        syncApi: !!window.__standoffSync && window.__standoffSync.version === 1,
        syncBias: api ? api.syncBiasMs : null,
        activation: navigator.userActivation ? navigator.userActivation.hasBeenActive : null,
      };
    })()`,
  });
  await cdp.detach();
  return r.result?.value ?? {};
}

export function identityOk(id) {
  return !!(id.probeSrc && id.tapsSrc && id.backendSrc && id.marker && id.debug && id.hasTaps && id.syncApi);
}

/**
 * Play one session. Returns everything the analysis needs. Throws on a hard environment failure
 * (hidden page, no taps); the caller maps that to exit 2.
 */
export async function runSession(browser, o) {
  const { port, bias = 0, fighterName, reduced = false, moveBias = null, maxExchanges = 14, maxMs = 150000, label = fighterName, calibrate = true, log = console.log } = o;
  const t0 = Date.now();
  const cpuBefore = cpuLoadPercent();
  const context = await browser.createBrowserContext();
  const page = await context.newPage();
  const pageErrors = [];
  page.on('pageerror', (e) => pageErrors.push(String(e.message || e)));
  page.on('console', (m) => {
    if (m.type() === 'error') pageErrors.push('console: ' + m.text());
  });
  await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });
  await page.evaluateOnNewDocument(() => {
    try {
      if (localStorage.getItem('frozen-requiem.campaign.v1') === null) {
        localStorage.setItem('frozen-requiem.campaign.v1', JSON.stringify({ v: 2, beaten: Array(10).fill(true) }));
      }
    } catch {
      // seeding is best effort; the liveness terms catch a roster that did not seed
    }
    window.__visLog = [];
    document.addEventListener('visibilitychange', () => window.__visLog.push({ t: Math.round(performance.now()), v: document.visibilityState }));
  });
  if (reduced) await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  await page.goto(`http://127.0.0.1:${port}/?audiodebug=1${bias ? `&syncbias=${bias}` : ''}`, { waitUntil: 'networkidle2', timeout: 180000 });
  await sleep(900);
  await page.bringToFront();
  // renderer / utility / gpu processes of THIS context exist only now: raise them too (the browser-level boost at launch misses them)
  const boost = boostPriority(browser);

  const identity = await readIdentity(page);
  if (!identityOk(identity)) {
    await context.close();
    const e = new Error(`build identity missing ${JSON.stringify(identity)}`);
    e.code = 'IDENTITY';
    throw e;
  }
  if (bias && identity.syncBias !== bias) {
    await context.close();
    const e = new Error(`syncbias=${bias} requested but the page reports ${identity.syncBias}`);
    e.code = 'IDENTITY';
    throw e;
  }

  // Every read before the first trusted click goes through raw CDP with userGesture:false: puppeteer's page.evaluate grants
  // user activation, which would unlock the AudioContext before the click this driver is supposed to be measuring.
  const cdp = await page.createCDPSession();
  const cdpEval = async (expression) => (await cdp.send('Runtime.evaluate', { expression, userGesture: false, returnByValue: true })).result?.value;
  if (identity.activation !== false) {
    await context.close();
    throw Object.assign(new Error(`the page was already user-activated before the first trusted click (${identity.activation})`), { code: 'IDENTITY' });
  }
  const ensureVisible = async () => {
    for (let k = 0; k < 40; k += 1) {
      await page.bringToFront();
      const v = await cdpEval('document.visibilityState');
      if (v === 'visible') return true;
      await sleep(150);
    }
    return false;
  };
  if (!(await ensureVisible())) {
    await context.close();
    const e = new Error('page never became visible');
    e.code = 'HIDDEN';
    throw e;
  }

  // 1. the unlock: a TRUSTED click on the title. `trustedClick` reads the button position with page.evaluate, which activates the page,
  //    so the pre-click activation state is recorded here, after the CDP reads above and before it.
  const activationBeforeClick = await cdpEval('navigator.userActivation ? navigator.userActivation.hasBeenActive : null');
  if (activationBeforeClick !== false) {
    await context.close();
    throw Object.assign(new Error(`user activation before the first trusted click: ${activationBeforeClick}`), { code: 'IDENTITY' });
  }
  if (!(await trustedClick(page, 'PRESS TO BEGIN', { wait: 900 }))) throw Object.assign(new Error('no PRESS TO BEGIN'), { code: 'NAV' });
  let tapsReady = false;
  for (let k = 0; k < 60 && !tapsReady; k += 1) {
    tapsReady = await page.evaluate(() => window.__standoffAudio.tapsReady());
    if (!tapsReady) await sleep(150);
  }
  const state = await page.evaluate(() => window.__standoffAudio.stats());
  if (!tapsReady || !state || state.state !== 'running') {
    await context.close();
    throw Object.assign(new Error(`audio not live: tapsReady=${tapsReady} state=${state && state.state}`), { code: 'AUDIO' });
  }

  // 2. calibration cues: known-truth cues through the same scheduler and clock map
  const calCues = [];
  if (calibrate) {
    for (let k = 0; k < 10; k += 1) {
      calCues.push(await page.evaluate(() => window.__standoffAudio.calCue('impact', 300)));
      await sleep(430);
    }
    for (let k = 0; k < 8; k += 1) {
      calCues.push(await page.evaluate(() => window.__standoffAudio.calCue('swing', 300)));
      await sleep(430);
    }
    // the WI-5 block pattern: a tink and, 90 ms later, a smack, both scheduled ahead (the baseline provider's own pair sounds only ~42 ms apart)
    for (let k = 0; k < 8; k += 1) {
      calCues.push(await page.evaluate(() => window.__standoffAudio.calCue('block', 300)));
      await sleep(620);
    }
  }

  // 3. navigate: VERSUS CPU -> the chosen fighter -> confirm -> stake
  await trustedClick(page, 'WARDEN', { wait: 900 });
  if (fighterName) {
    if (!(await clickByLabel(page, fighterName))) {
      await context.close();
      throw Object.assign(new Error(`fighter tile "${fighterName}" not selectable (roster seed failed?)`), { code: 'ROSTER' });
    }
  }
  await trustedClick(page, 'CONFIRM', { wait: 900 });

  // 4. play
  const cueMap = new Map();
  const pollCues = async () => {
    const entries = await page.evaluate(() => window.__standoffAudio.cueLog());
    for (const e of entries) cueMap.set(`${e.cueId}|${e.loggedPerf}|${e.disposition}|${e.recommitted}`, e);
  };
  const exchangeCount = () => page.evaluate(() => window.__standoffSync.exchanges().length);
  let picks = 0;
  let lastPoll = Date.now();
  let lastProgress = Date.now();
  let lastCount = 0;
  while (Date.now() - t0 < maxMs) {
    const n = await exchangeCount();
    if (n !== lastCount) {
      lastCount = n;
      lastProgress = Date.now();
    }
    if (n >= maxExchanges) break;
    if (Date.now() - lastProgress > 45000) throw Object.assign(new Error('no progress for 45 s'), { code: 'STALL' });
    if (!(await ensureVisible())) throw Object.assign(new Error('page went hidden mid-run'), { code: 'HIDDEN' });
    if (Date.now() - lastPoll > 8000) {
      await pollCues();
      lastPoll = Date.now();
    }
    const m = await pickRandomMove(page, moveBias);
    if (m) {
      picks += 1;
      await sleep(350);
      continue;
    }
    // not picking: advance whatever screen is up
    let acted = false;
    for (const needle of ['REMATCH', '+ FIGHT', 'CONTINUE', 'NEXT ROUND', 'FIGHT ON', 'CONFIRM']) {
      if (await trustedClick(page, needle, { wait: 350 })) {
        acted = true;
        break;
      }
    }
    if (!acted) await sleep(120);
  }
  // let the last exchange finish and every tap event resolve its clock window
  await sleep(2600);
  await pollCues();
  const cpuAfter = cpuLoadPercent();
  const data = await page.evaluate(() => ({
    exchanges: window.__standoffSync.exchanges(),
    taps: window.__standoffAudio.tapReadout(),
    starts: typeof window.__standoffAudio.startLog === 'function' ? window.__standoffAudio.startLog() : null,
    stats: window.__standoffAudio.stats(),
    visLog: window.__visLog,
  }));
  await context.close();
  return {
    label,
    fighterName,
    bias,
    reduced,
    picks,
    cpuBefore,
    cpuAfter,
    boost,
    wallMs: Date.now() - t0,
    cueLog: [...cueMap.values()],
    calCues,
    exchanges: data.exchanges,
    taps: data.taps,
    starts: data.starts,
    stats: data.stats,
    visLog: data.visLog,
    pageErrors,
  };
}

/** The default session plan: fighters whose takes cover multi-contact strings, specials, blocks and clashes. */
export const DEFAULT_PLAN = [
  { fighterName: 'THORN WARDEN', maxExchanges: 16 },
  { fighterName: 'IR-37 PINK TESSEN', maxExchanges: 16 },
  { fighterName: 'ECLIPSE OFUDA', maxExchanges: 16 },
  { fighterName: 'GARGOYLE SPEAR', maxExchanges: 14 },
  { fighterName: 'SORA YARI', maxExchanges: 14 },
  { fighterName: 'ONI TETSUBO', maxExchanges: 12 },
  { fighterName: 'LICH SCYTHE', maxExchanges: 12 },
  // steered toward the multi-contact takes (thorn throws are always strings; gargoyle strike-b is [583, 2500]): more i >= 1 contacts per minute
  { fighterName: 'THORN WARDEN', maxExchanges: 16, moveBias: 'THROW', label: 'THORN WARDEN (steered: throw)' },
  { fighterName: 'THORN WARDEN', maxExchanges: 16, moveBias: 'THROW', label: 'THORN WARDEN (steered: throw) #2' },
  { fighterName: 'THORN WARDEN', maxExchanges: 16, moveBias: 'THROW', label: 'THORN WARDEN (steered: throw) #3' },
  { fighterName: 'GARGOYLE SPEAR', maxExchanges: 16, moveBias: 'STRIKE', label: 'GARGOYLE SPEAR (steered: strike)' },
  { fighterName: 'GARGOYLE SPEAR', maxExchanges: 8, reduced: true, label: 'reduced-motion' },
];

/** Extra sessions, appended one at a time while a liveness term is still missing. */
export const TOP_UP_FIGHTERS = ['THORN WARDEN', 'ECLIPSE OFUDA', 'IR-37 PINK TESSEN', 'GARGOYLE SPEAR', 'HOLLOW PALE', 'LADY KUROTACHI'];

/** How long to let the box settle before a session discarded for load is re-run. */
export const LOAD_WAIT_MS = 20000;

/**
 * WI-5b-R8 (item 5): WHEN-QUIET mode (`--when-quiet`). Before EVERY session start (each load re-run included), wait until `consecutive`
 * CPU samples IN A ROW read below `belowPct` (one sample per `intervalMs`), at most `maxWaitMs`; then start. It only delays a start: the
 * load rule is untouched (a session above CPU_BEFORE_MAX_PCT at its start or end is still discarded, and LOAD_RETRIES discards still exit
 * 2). It exists because foreign load on the shared box (other projects' Blender / puppeteer) discarded whole runs (round 5-7 MISSING).
 */
export const WHEN_QUIET_DEFAULTS = Object.freeze({ belowPct: 50, consecutive: 3, intervalMs: 5000, maxWaitMs: 2 * 60 * 60 * 1000 });
let whenQuietOpts = null;
/** Switch when-quiet on (an options object, merged over the defaults) or off (null) for every later runPlan. */
export function setWhenQuiet(opts) {
  whenQuietOpts = opts ? { ...WHEN_QUIET_DEFAULTS, ...opts } : null;
}
/** One CPU sample WITHOUT blocking the event loop (an async powershell, killed after `timeoutMs`): null when unreadable or late. */
export function cpuLoadPercentAsync(timeoutMs = 15000) {
  return new Promise((resolve) => {
    let child = null;
    const timer = setTimeout(() => {
      try {
        child?.kill();
      } catch {
        // already gone
      }
      resolve(null);
    }, timeoutMs);
    try {
      child = execFile('powershell', ['-NoProfile', '-Command', "(Get-Counter '\\Processor(_Total)\\% Processor Time' -SampleInterval 1 -MaxSamples 1).CounterSamples[0].CookedValue"], { encoding: 'utf8' }, (err, out) => {
        clearTimeout(timer);
        const v = err ? NaN : Number(String(out).trim().replace(',', '.'));
        resolve(Number.isFinite(v) ? Math.round(v * 10) / 10 : null);
      });
    } catch {
      clearTimeout(timer);
      resolve(null);
    }
  });
}

/** A sample that cannot hang the wait: a sampler that does not answer within `ms` reads as unreadable (null). */
export function sampleWithin(sample, ms) {
  return Promise.race([Promise.resolve().then(() => sample()).catch(() => null), new Promise((r) => setTimeout(() => r(null), ms))]);
}

/**
 * Wait until the box is quiet (see WHEN_QUIET_DEFAULTS). Injected sampler / sleep / clock for the self-test. Never throws, and never hangs:
 * the default sampler is ASYNC with its own kill timeout, and every sample is raced against `sampleTimeoutMs` (round 8, first live use: a
 * driver in when-quiet mode stalled 58 min after a load discard with no sampler child alive; the blocking execFileSync sampler was the only
 * call that could have held it, so the wait no longer uses it).
 */
export async function waitUntilQuiet(opts, { sample = () => cpuLoadPercentAsync(), sleep: sl = sleep, now = Date.now, sampleTimeoutMs = 20000 } = {}) {
  const o = { ...WHEN_QUIET_DEFAULTS, ...opts };
  const t0 = now();
  let streak = 0;
  let samples = 0;
  for (;;) {
    let v = null;
    try {
      v = await sampleWithin(sample, sampleTimeoutMs);
    } catch {
      v = null;
    }
    samples += 1;
    if (typeof v === 'number' && v < o.belowPct) streak += 1;
    else streak = 0; // an unreadable sample is not a quiet one
    if (streak >= o.consecutive) return { quiet: true, waitedMs: now() - t0, samples };
    if (now() - t0 >= o.maxWaitMs) return { quiet: false, waitedMs: now() - t0, samples };
    await sl(o.intervalMs);
  }
}

/**
 * Run sessions in order. A recoverable failure (stall, a hidden page, a navigation miss) is retried once;
 * a build-identity failure is fatal and rethrown so the driver can exit 2.
 *
 * THE LOAD RULE (WI-4 addition 6, WI-5a): a session whose cpuBefore is above CPU_BEFORE_MAX_PCT (or unreadable) is DISCARDED, never
 * analysed, and re-run after LOAD_WAIT_MS, up to LOAD_RETRIES times; the next failure throws code LOAD, which the drivers map to exit 2
 * (no verdict that depends on another agent's load). Every discard is appended to `loadLog` so the report can state it.
 * `deps` lets the self-test replace the browser session and the sleep.
 */
export async function runPlan(browser, plan, { port, bias = 0, calibrate = true, log = console.log, loadLog = [], deps = {} }) {
  const d = { runSession, sleep, waitQuiet: (o) => waitUntilQuiet(o), ...deps };
  const wq = 'whenQuiet' in deps ? deps.whenQuiet : whenQuietOpts;
  const sessions = [];
  for (const step of plan) {
    for (let attempt = 1; attempt <= 2; attempt += 1) {
      try {
        log(`  session ${sessions.length + 1}: ${step.label ?? step.fighterName}${step.reduced ? ' [reduced motion]' : ''}${bias ? ` [syncbias ${bias}]` : ''} (target ${step.maxExchanges} exchanges)`);
        let s = null;
        for (let load = 0; s === null; load += 1) {
          if (wq) {
            const q = await d.waitQuiet(wq);
            log(`    .. when-quiet: ${q.quiet ? 'quiet' : `NOT quiet after ${Math.round(q.waitedMs / 60000)} min (starting anyway; the load rule still applies)`} (${q.samples} sample(s), ${wq.consecutive} in a row < ${wq.belowPct}%)`);
          }
          const got = await d.runSession(browser, { port, bias, calibrate, ...step, log });
          const dec = loadDecision(got.cpuBefore, got.cpuAfter);
          if (dec.ok) {
            s = got;
            break;
          }
          loadLog.push({ label: got.label ?? step.label ?? step.fighterName, cpuBefore: got.cpuBefore, cpuAfter: got.cpuAfter, reason: dec.reason });
          log(`    -- DISCARDED for load (${dec.reason}; limit ${CPU_BEFORE_MAX_PCT}%)${load < LOAD_RETRIES ? `: re-run ${load + 1} of ${LOAD_RETRIES}` : ''}`);
          if (load >= LOAD_RETRIES) throw Object.assign(new Error(`the box was too loaded to measure: ${load + 1} sessions in a row were above ${CPU_BEFORE_MAX_PCT}% CPU at their start or end (last: before ${got.cpuBefore}%, after ${got.cpuAfter}%)`), { code: 'LOAD' });
          await d.sleep(LOAD_WAIT_MS);
        }
        log(`    -> ${s.exchanges.length} exchanges, ${s.cueLog.length} cues, ${s.taps.onsets.length} onsets, ${Math.round(s.wallMs / 1000)} s, cpu ${s.cpuBefore}% -> ${s.cpuAfter ?? 'n/a'}%`);
        // exchange ids are a per-PAGE counter: make them unique across the whole run before anything groups by id
        for (const e of s.exchanges) e.id = (sessions.length + 1) * 1000 + e.id;
        sessions.push(s);
        break;
      } catch (e) {
        if (e.code === 'IDENTITY' || e.code === 'LOAD') throw e;
        log(`    !! ${e.code ?? 'ERR'}: ${e.message}${attempt === 1 ? ' (retrying once)' : ' (giving up on this session)'}`);
      }
    }
  }
  return sessions;
}

/**
 * The highest contact count of any take registered in src/characters (a text scan of the manifests: the drivers are plain .mjs and
 * do not import TypeScript). WI-4 addition 8: i = 2 rows exist only if some take has 3 contacts; this says whether one does.
 */
// SYNC_CHARACTERS_DIR points the scan at another folder: the self-test uses it to prove that a scan which finds nothing aborts the driver.
export function registeredContactStats(root = process.env.SYNC_CHARACTERS_DIR ? pathToFileURL(`${process.env.SYNC_CHARACTERS_DIR}/`) : new URL('../../src/characters/', import.meta.url)) {
  let max = 0;
  const threeContact = [];
  for (const f of fs.readdirSync(root)) {
    if (!f.endsWith('.ts') || f.includes('.test.')) continue;
    const text = fs.readFileSync(new URL(f, root), 'utf8');
    for (const m of text.matchAll(/contacts:\s*\[([^\]]*)\]/g)) {
      const n = m[1].split(',').filter((x) => x.trim()).length;
      if (n > max) max = n;
      if (n >= 3) threeContact.push(`${f}: ${m[0]}`);
    }
  }
  return { max, threeContact };
}
