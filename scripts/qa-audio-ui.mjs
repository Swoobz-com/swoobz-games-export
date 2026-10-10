// AUDIO WI-7 UI DRIVER (AUDIO-SPEC H row 7) — real HEADFUL Chrome on the real audio device against a running dev server.
//
// EVERYTHING is measured on the masterTap (an AnalyserNode AFTER master -> limiter, so it sees exactly what reaches the destination),
// through `?audiodebug=1` (`__standoffAudio.masterPeak()`: peak, limiter reduction, poll count and the graph's gain params).
// Every click is a TRUSTED page.mouse click (never el.click()).
//
//   L   LIVENESS     the sound control is on the page ONCE, visible, >= 44 px, reachable (nothing covers it) on every screen, with
//                    aria-pressed="false" before any gesture; its three sliders exist; the meter polls; the build is the WI-7 build.
//   P   POSITIVE CONTROL FIRST: unmuted, a trusted STRIKE click starts the script; the 2 s WINDOW is centred on the first contact-family cue
//                    (contact / counter / clash / parry / shieldAbsorb / koSweet) it schedules, i.e. [contact - 1 s, contact + 1 s], so it
//                    always spans >= 1 contact. The masterTap peak INSIDE the window (read from the meter's timestamped peak log) is > -30 dBFS.
//   M   MUTE         a trusted click flips aria-pressed false -> true; the master gain param reads 0; THE SAME SCRIPT (a STRIKE click, the
//                    same window rule, again >= 1 contact-family cue scheduled AND started) peaks < -90 dBFS: both inside the window AND over
//                    the whole run from the click to the window's end (the meter has no noise floor). Muting does not stop scheduling:
//                    the cue log and the source starts continue (the mute is downstream).
//   F   FAST PATH    24 trusted mute toggles: the click handler (window capture -> window bubble, so it contains the React handler,
//                    the prefs write and the graph write) has p95 <= 5 ms and the scheduler counted 0 errors.
//   V   LEVELS       master slider on the masterTap: a known cue at master 100 % vs 50 % differs by -6.0 +- 1 dB, at 0 % it is < -90 dBFS;
//                    the music and ambience sliders reach their bus params (BUS_GAIN.music / .ambience x the slider).
//                    WI-8: the beds are silenced through the prefs store for V1-V4 (V0 proves a cue-free window silent), so a reading is the cue alone.
//   R   PERSISTENCE  after a RELOAD: aria-pressed is true on the first paint (no gesture yet), the sliders show the stored levels, and
//                    once the first trusted click builds the audio graph it is built MUTED (master gain 0, the cue is scheduled and
//                    silent on the tap); unmuting restores it (the cue peaks > -30 dBFS).
//   W   WI-6b HOOKS  (live, on the cue log) at the select screen: nothing sounds a per-fighter hook before a selection changes; a trusted click on
//                    another fighter tile sounds THAT fighter's select hook exactly once (kind ui, scheduled, synth); the arrow key sounds the next
//                    fighter's once; a re-click of the selected tile is silent; CONFIRM sounds the selected fighter's confirm hook once; BACK
//                    (wager -> select) sounds none and the next CONFIRM sounds one again. After the match: one victory foley per victory sting
//                    (the local fighter's id, on the provider's existing victory point) and none after a defeat.
//   G0  LIMITER      positive control of the limiter READING: 12 known impact cues at one instant drive the limiter (reduction > 1 dB, so the
//                    meter can read a reduction at all). The post-chain peak of that deliberate over-stack is reported, not judged: the limiter is
//                    Chrome's DynamicsCompressorNode (2 ms attack), not a true-peak brickwall, and a 12-fold stack (17 dB over the worst stack the
//                    game can make, see scripts/qa-audio-mix.mjs) overshoots a little past 0 dBFS.
//   G   MATCH        over a match of >= 3 rounds, unmuted at default levels: sample peak <= -1 dBFS and limiter reduction <= 6 dB.
//                    (The meter must have polled for at least half of the match's duration, and the peak must have been audible.)
//   G3  WIN STACK    (WI-7-R4) the win stack fired directly through the real facade (playVictory + playPayout at one instant) 24 times:
//                    masterTap peak <= -1 dBFS and every stack scheduled in full (G2 alone sees a win stack only when the match is won).
//   L4  LIGHT-DISMISS the open level panel stays open on a tap inside it and closes on a tap outside it; Escape from a SLIDER closes it and
//                    hands focus to the disclosure button; Escape with focus on a game button closes it and leaves the focus there.
//   VP  VIEWPORTS    (WI-7-R3/R4, scripts/lib/controlLayout.mjs) in a fresh context, title -> mode -> campaignMap -> charSelect -> stake ->
//                    picking -> matchEnd, each at 844x390, 915x412, 740x360, 667x375, 640x300, 1024x768 (touch emulated), 1366x768,
//                    1920x1080 (mouse) and the 390x844 / 412x915 portraits (touch: the rotate curtain is up), closed and open: an
//                    element-at-point 5 x 5 grid under each part of the control. Closed: nothing pressable, text or money under it anywhere
//                    (art only where accepted per element). Open: nothing pressable, text or money under it during stake and picking;
//                    elsewhere only the covers accepted PER ELEMENT. Both buttons and every slider hit box >= 44 x 44, in view, on top.
//                    VP1 counts against the driver's own list of viewports and phases; VP6 checks the portrait curtain (control topmost
//                    and tappable over it). The probe has a positive control (a planted button and money label under the chevron).
//   L5  AUTO-CLOSE   the open panel closes on a phase change alone: a keyboard commit of the stake (focus moved without a pointer, so
//                    the light-dismiss cannot be the cause) and the shot clock running out with no input at all (open 1 s later first).
//
// Exit 0 all pass, 1 any FAIL, 2 cannot measure (build marker missing, page never visible, no match reached).
//
// Usage: node scripts/qa-audio-ui.mjs [--port 5344] [--difficulty WARDEN] [--max-matches 8] [--json out.json] [--shots dir] [--vp-only]
// (--vp-only runs the identity check, VP0-VP5, L5 and Z only: the fast loop for layout work and the layout mutants; the full run is the gate.)
import fs from 'node:fs';
import { boostPriority, launchBrowser, sleep, trustedClick } from './lib/syncDriver.mjs';
import { COVER_ACCEPTED, GATE_PHASES, GATE_VIEWPORTS, TIMED_PHASES, probePositiveControl, runViewportGate } from './lib/controlLayout.mjs';

const argv = process.argv.slice(2);
const opt = (n, d) => { const i = argv.indexOf('--' + n); return i === -1 ? d : argv[i + 1]; };
const PORT = opt('port', '5344');
const DIFFICULTY = opt('difficulty', 'WARDEN');
const MAX_MATCHES = Number(opt('max-matches', '8'));
const JSON_OUT = opt('json', null);
const SHOTS = opt('shots', null);
const VP_ONLY = argv.includes('--vp-only');
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const WINDOW_MS = 2000;
// the bus table of the SERVED build (read below from webAudioBackend.ts): the driver follows MASTER_GAIN / BUS_GAIN, never a copy of them
const BUS = { master: NaN, music: NaN, ambience: NaN };
const IMPACT = new Set(['contact', 'counter', 'clash', 'parry', 'shieldAbsorb', 'koSweet']);
const results = [];
const rec = (n, p, d) => { results.push({ n, p, d }); console.log(`${p ? '[ PASS ]' : '[ FAIL ]'} ${n} :: ${d}`); };
const info = (s) => console.log(`[ INFO ] ${s}`);
const dbStr = (x) => (Number.isFinite(x) ? `${x.toFixed(1)} dBFS` : 'silent (-inf)');
/** dBFS of a linear peak. (puppeteer serialises -Infinity as null, so every dB here is recomputed from the linear value.) */
const dbOfLin = (lin) => (typeof lin === 'number' && lin > 0 ? 20 * Math.log10(lin) : -Infinity);
const numbers = {};

const abort = async (browser, msg) => {
  console.log(`[ ABORT ] ${msg}. Exit 2: this is NOT a pass and NOT a failure of the audio.`);
  try { await browser.close(); } catch { /* closing */ }
  process.exit(2);
};

const browser = await launchBrowser();
const context = await browser.createBrowserContext();
const page = await context.newPage();
await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });
const pageErrors = [];
page.on('pageerror', (e) => pageErrors.push(String(e.message || e)));
page.on('console', (m) => { if (m.type() === 'error') pageErrors.push('console: ' + m.text()); });
await page.evaluateOnNewDocument(() => {
  window.__visLog = [];
  document.addEventListener('visibilitychange', () => window.__visLog.push({ t: Math.round(performance.now()), v: document.visibilityState }));
});
const boost = boostPriority(browser);
info(`browser ${boost}`);

const url = `http://127.0.0.1:${PORT}/?audiodebug=1`;
await page.goto(url, { waitUntil: 'networkidle2', timeout: 180000 });
await sleep(900);

// Reads before the first trusted click go through raw CDP with userGesture:false (page.evaluate would grant activation and let the
// context start without the click this driver is supposed to be measuring).
const cdp = await page.createCDPSession();
const cdpEval = async (expression) => (await cdp.send('Runtime.evaluate', { expression, userGesture: false, awaitPromise: true, returnByValue: true })).result?.value;

// ---- identity -----------------------------------------------------------------------------------
const identity = JSON.parse(await cdpEval(`(async () => {
  const be = await fetch('/src/audio/webAudioBackend.ts').then((r) => (r.ok ? r.text() : '')).catch(() => '');
  const ctl = await fetch('/src/audio/AudioPrefsControl.tsx').then((r) => (r.ok ? r.text() : '')).catch(() => '');
  const api = window.__standoffAudio;
  return JSON.stringify({ backend: be.includes('limiterReductionDb') && be.includes('PREFS_RAMP_S'), control: ctl.includes('aria-pressed') && ctl.includes('phaseWatch'), marker: !!api, debug: !!api?.debug,
    meter: typeof api?.masterPeak === 'function', hasCtl: document.querySelectorAll('.fr-audio').length, activation: navigator.userActivation ? navigator.userActivation.hasBeenActive : null });
})()`));
if (!identity.backend || !identity.control || !identity.marker || !identity.debug || !identity.meter) await abort(browser, `:${PORT} is not serving the WI-7 audio build ${JSON.stringify(identity)}`);
info(`build identity ${JSON.stringify(identity)}`);
{
  const c = JSON.parse(await cdpEval(`(async () => { const be = await import('/src/audio/webAudioBackend.ts'); return JSON.stringify({ master: be.MASTER_GAIN, music: be.BUS_GAIN.music, ambience: be.BUS_GAIN.ambience }); })()`));
  Object.assign(BUS, c);
  info(`bus table of the served build ${JSON.stringify(BUS)}`);
}

// ---- helpers ----------------------------------------------------------------------------------------
const ensureVisible = async () => {
  for (let k = 0; k < 40; k += 1) {
    await page.bringToFront();
    if ((await page.evaluate(() => document.visibilityState)) === 'visible') return true;
    await sleep(150);
  }
  return false;
};
const phase = () => page.evaluate(() => document.querySelector('.fr-viewport')?.getAttribute('data-phase') ?? null);
const peak = () => page.evaluate(() => window.__standoffAudio.masterPeak());
const resetPeak = () => page.evaluate(() => window.__standoffAudio.resetMasterPeak());
const cueLog = () => page.evaluate(() => window.__standoffAudio.cueLog());
const stats = () => page.evaluate(() => window.__standoffAudio.stats());
const perfNow = () => page.evaluate(() => performance.now());
const pressed = () => page.evaluate(() => document.querySelector('.fr-audio-mute')?.getAttribute('aria-pressed') ?? null);
const storedPrefs = () => page.evaluate(() => { try { return JSON.parse(localStorage.getItem('standoff.audio.v1') ?? 'null'); } catch { return 'unparseable'; } });
const shot = async (n) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/${n}.png` }); };
const near = (a, b, tol = 1e-3) => Math.abs(a - b) <= tol;

/** A trusted click at the centre of the first element matching `selector`. */
async function clickSel(selector, wait = 120) {
  const box = await page.evaluate((s) => {
    const el = document.querySelector(s);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }, selector);
  if (!box) return false;
  await page.mouse.click(box.x, box.y);
  if (wait) await sleep(wait);
  return true;
}

/** The control is present once, >= 44 px, inside the viewport and NOT covered at its centre (elementFromPoint is the control itself). */
async function controlReport() {
  return page.evaluate(() => {
    const root = document.querySelectorAll('.fr-audio');
    const btn = document.querySelector('.fr-audio-mute');
    if (!btn) return { count: root.length, ok: false, why: 'no mute button' };
    const r = btn.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    const top = document.elementFromPoint(cx, cy);
    const inView = r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight;
    const reachable = !!top && (top === btn || btn.contains(top));
    // WI-7 fix round (verifier minor P3/P4): visible means visible THROUGH every ancestor (an ancestor's opacity / filter / visibility hides
    // the button as surely as its own), and BOTH buttons are the topmost element at their centre (a sibling cover reaches neither).
    let effective = 1;
    let shown = true;
    for (let e = btn; e; e = e.parentElement) {
      const s = getComputedStyle(e);
      if (s.display === 'none' || s.visibility === 'hidden' || s.contentVisibility === 'hidden' || (s.filter && /brightness\(0\)|opacity\(0\)/.test(s.filter))) shown = false;
      effective *= Number(s.opacity);
    }
    const more = document.querySelector('.fr-audio-more');
    const mr = more ? more.getBoundingClientRect() : null;
    const moreTop = mr ? document.elementFromPoint(mr.left + mr.width / 2, mr.top + mr.height / 2) : null;
    const moreReachable = !!more && !!moreTop && (moreTop === more || more.contains(moreTop));
    const visible = shown && effective > 0.5 && (typeof btn.checkVisibility !== 'function' || btn.checkVisibility({ opacityProperty: true, visibilityProperty: true }));
    return { count: root.length, w: Math.round(r.width), h: Math.round(r.height), inView, reachable, moreReachable, visible, effective: Math.round(effective * 100) / 100, ok: root.length === 1 && r.width >= 44 && r.height >= 44 && inView && reachable && moreReachable && visible, topIs: top ? top.className || top.tagName : null };
  });
}
const reachableOn = {};
async function noteControl(screen) {
  const c = await controlReport();
  reachableOn[screen] = c;
  return c;
}

// --vp-only (mutant runs and layout work): skip L1-L4 / P / M / F / V / R / W / G / L3 and run only the viewport gate + auto-close below.
if (!VP_ONLY) {
// ---- L: liveness before any gesture -------------------------------------------------------------------
{
  const pre = JSON.parse(await cdpEval(`JSON.stringify({ pressed: document.querySelector('.fr-audio-mute')?.getAttribute('aria-pressed') ?? null, label: document.querySelector('.fr-audio-mute')?.getAttribute('aria-label') ?? null,
    stored: localStorage.getItem('standoff.audio.v1'), more: document.querySelector('.fr-audio-more')?.getAttribute('aria-expanded') ?? null, state: window.__standoffAudio.stats()?.state ?? null })`));
  const c = await noteControl('title');
  rec('L1 the sound control is on the title screen ONCE, >= 44 px, in view, visible and not covered; unpressed before any gesture; the stored prefs are empty',
    c.ok && pre.pressed === 'false' && pre.label === 'Mute sound' && pre.stored === null && pre.more === 'false' && pre.state !== 'running',
    `control = ${JSON.stringify(c)}, aria-pressed = ${pre.pressed}, label = ${pre.label}, stored = ${pre.stored}, levels aria-expanded = ${pre.more}, audio state = ${pre.state}`);
}
if (!(await ensureVisible())) await abort(browser, 'the page never became visible');
await shot('01-title');

// ---- unlock: a TRUSTED click ------------------------------------------------------------------------
if (!(await trustedClick(page, 'PRESS TO BEGIN', { wait: 900 }))) await abort(browser, 'no PRESS TO BEGIN');
for (let k = 0; k < 40; k += 1) {
  const s = await stats();
  if (s && s.state === 'running') break;
  await sleep(150);
}
{
  const s = await stats();
  if (!s || s.state !== 'running') await abort(browser, `audio not running after a trusted click (${s && s.state})`);
  await sleep(200);
  const a = await peak();
  await sleep(200);
  const b = await peak();
  rec('L2 after the unlock the masterTap meter polls and the graph holds the default gains', !!a && !!b && b.polls > a.polls && !!b.gains && near(b.gains.master, BUS.master) && near(b.gains.music, BUS.music) && near(b.gains.ambience, BUS.ambience) && near(b.gains.duckMusic, 1),
    `polls ${a?.polls} -> ${b?.polls}, gains = ${JSON.stringify(b?.gains)}`);
}

// ---- navigate to a fight ---------------------------------------------------------------------------
async function clickText(needle, wait = 900) { return trustedClick(page, needle, { wait }); }
await clickText(DIFFICULTY);
await sleep(500);
await noteControl('charSelect');
await shot('02-charselect');

// ---- W: the WI-6b per-fighter hooks, live ------------------------------------------------------------------
const hookCues = async (slot) => (await cueLog()).filter((e) => new RegExp(`^[a-z0-9-]+/${slot}#`).test(e.cueId));
const selectedId = () => page.evaluate(() => { const m = /\/enemies\/([a-z0-9-]+)-pfp\.webp/.exec(document.querySelector('.fr-select-tile.fr-select-selected img')?.getAttribute('src') ?? ''); return m ? m[1] : null; });
const hookOk = (e, slot, id) => e && e.cueId.startsWith(`${id}/${slot}#`) && e.kind === 'ui' && (e.disposition === 'schedule' || e.disposition === 'late-play') && e.via === 'synth';
{
  const idA = await selectedId();
  const before = (await hookCues('select')).length;
  rec('W1 at the select screen no per-fighter hook has sounded yet (the initial highlight is not a selection) and the highlighted fighter is known from its tile', before === 0 && !!idA, `highlighted = ${idA}, select hooks so far = ${before}`);
  await trustedClick(page, 'LICH SCYTHE', { wait: 500 });
  const idB = await selectedId();
  const afterClick = await hookCues('select');
  rec('W2 a trusted click on ANOTHER fighter tile sounds that fighter\'s select hook exactly once (kind ui, scheduled, synth)', !!idB && idB !== idA && afterClick.length === 1 && hookOk(afterClick[0], 'select', idB), `new fighter = ${idB}, select cues = ${JSON.stringify(afterClick.map((e) => `${e.cueId}:${e.kind}:${e.disposition}:${e.via}`))}`);
  await page.keyboard.press('ArrowRight');
  await sleep(500);
  const idC = await selectedId();
  const afterKey = await hookCues('select');
  rec('W3 the arrow key sounds the NEXT fighter\'s select hook exactly once (the same transition as a click)', !!idC && idC !== idB && afterKey.length === 2 && hookOk(afterKey[1], 'select', idC), `next fighter = ${idC}, select cues = ${JSON.stringify(afterKey.map((e) => e.cueId))}`);
  const clickedSelected = await page.evaluate(() => { const el = document.querySelector('.fr-select-tile.fr-select-selected'); const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  await page.mouse.click(clickedSelected.x, clickedSelected.y);
  await sleep(500);
  const afterRe = await hookCues('select');
  rec('W4 a re-click on the already selected tile is silent (no new select hook)', afterRe.length === 2, `select cues = ${afterRe.length}`);
  const c0 = (await hookCues('confirm')).length;
  await clickText('CONFIRM', 600);
  const conf1 = await hookCues('confirm');
  rec('W5 CONFIRM sounds the selected fighter\'s confirm hook exactly once', c0 === 0 && conf1.length === 1 && hookOk(conf1[0], 'confirm', idC), `selected = ${idC}, confirm cues = ${JSON.stringify(conf1.map((e) => `${e.cueId}:${e.kind}:${e.disposition}`))}`);
  await noteControl('stake');
  await clickText('BACK', 600);
  const conf2 = await hookCues('confirm');
  rec('W6 BACK from the wager screen to the select screen sounds no confirm; the next CONFIRM sounds one again', (await phase()) === 'charSelect' && conf2.length === 1, `phase = ${await phase()}, confirm cues = ${conf2.length}`);
  await clickText('CONFIRM', 600);
  const conf3 = await hookCues('confirm');
  rec('W7 the second CONFIRM sounds the second confirm hook', conf3.length === 2 && hookOk(conf3[1], 'confirm', idC), `confirm cues = ${JSON.stringify(conf3.map((e) => e.cueId))}`);
  numbers.hooks = { idA, idB, idC, select: afterRe.map((e) => e.cueId), confirm: conf3.map((e) => e.cueId) };
}
await clickText('STAKE', 300);

async function waitForPick(maxMs = 40000) {
  const t0 = Date.now();
  while (Date.now() - t0 < maxMs) {
    const ph = await phase();
    if (ph === 'picking') {
      const ok = await page.evaluate(() => [...document.querySelectorAll('button')].some((b) => b.offsetParent !== null && /STRIKE/i.test(b.textContent || '') && !b.disabled));
      if (ok) return true;
    }
    if (ph === 'matchEnd') return false;
    await sleep(120);
  }
  return false;
}
if (!(await waitForPick())) await abort(browser, 'no picking phase reached');
await noteControl('picking');
await shot('03-picking');

/**
 * THE scripted window. Reset the meter, a trusted STRIKE click, wait for the exchange's first contact-family cue (its intended time is
 * `c`), then read the masterTap. The 2 s WINDOW is [c - 1 s, c + 1 s] (so it always spans >= 1 contact); the whole run is read too
 * (the meter is reset at the click, so its peak covers click .. end, a superset of the window).
 */
async function scriptedWindow(label) {
  if (!(await ensureVisible())) await abort(browser, `${label}: the page is not visible`);
  await resetPeak();
  const before = await stats();
  const t0 = await perfNow();
  const clicked = await trustedClick(page, 'STRIKE', { wait: 0 });
  let contact = null;
  for (let k = 0; k < 160 && contact === null; k += 1) {
    const hit = (await cueLog()).find((e) => e.intendedPerf >= t0 && IMPACT.has(e.kind) && (e.disposition === 'schedule' || e.disposition === 'late-play') && e.via === 'synth');
    if (hit) contact = hit;
    else await sleep(50);
  }
  if (contact === null) return { label, clicked, contact: null };
  const wEnd = Math.max(contact.intendedPerf + 1000, t0 + WINDOW_MS);
  for (let k = 0; k < 200 && (await perfNow()) < wEnd + 120; k += 1) await sleep(40);
  const t1 = await perfNow();
  const pk = await peak();
  const plog = await page.evaluate(() => window.__standoffAudio.masterPeakLog());
  const after = await stats();
  const inWindow = plog.filter((e) => e.atPerf >= contact.intendedPerf - 1000 && e.atPerf <= contact.intendedPerf + 1000);
  const winLin = inWindow.reduce((m, e) => Math.max(m, e.peak), 0);
  const log = (await cueLog()).filter((e) => e.intendedPerf >= t0 - 30 && e.intendedPerf <= t1);
  const impact = log.filter((e) => IMPACT.has(e.kind) && (e.disposition === 'schedule' || e.disposition === 'late-play') && e.via === 'synth' && e.intendedPerf >= contact.intendedPerf - 1000 && e.intendedPerf <= contact.intendedPerf + 1000);
  return {
    label, clicked, contact: `${contact.cueId.split('#')[0]}:${contact.kind}@+${Math.round(contact.intendedPerf - t0)}ms`, runMs: Math.round(t1 - t0), windowMs: 2000,
    wPeakDb: dbOfLin(winLin), wAudible: inWindow.length, runPeakDb: dbOfLin(pk?.peak), runPeakLin: pk?.peak ?? null, polls: pk?.polls ?? 0, limiterDb: pk?.limiterReductionDb ?? null,
    impact: impact.map((e) => `${e.cueId.split('#')[0]}:${e.kind}@${Math.round(e.intendedPerf - contact.intendedPerf)}ms`),
    cues: log.length, started: log.filter((e) => e.ctxStart !== null).length, errorsTotal: after?.errors, errors: (after?.errors ?? 0) - (before?.errors ?? 0),
  };
}

// ---- P: the unmuted positive control, FIRST ------------------------------------------------------------
const w1 = await scriptedWindow('unmuted');
numbers.unmutedWindow = w1;
rec('P1 UNMUTED positive control: a trusted STRIKE; the 2 s window centred on its first contact-family cue spans >= 1 contact and the masterTap peaks above -30 dBFS INSIDE it',
  w1.clicked && !!w1.contact && w1.impact.length >= 1 && w1.wPeakDb > -30 && w1.polls >= 40,
  `contact = ${w1.contact}, contact-family cues in the window = ${JSON.stringify(w1.impact)}, peak inside the window = ${dbStr(w1.wPeakDb)} (${w1.wAudible} audible polls), whole run ${w1.runMs} ms peak = ${dbStr(w1.runPeakDb)}, polls = ${w1.polls}, limiter reduction = ${w1.limiterDb?.toFixed?.(2)} dB`);

// ---- M: mute ---------------------------------------------------------------------------------------------
const before = await pressed();
await clickSel('.fr-audio-mute', 150);
const afterPressed = await pressed();
const pkAfterClick = await peak();
const st1 = await stats();
rec('M1 a TRUSTED click on the control flips aria-pressed false -> true, the prefs store it, and the master gain param reads 0',
  before === 'false' && afterPressed === 'true' && st1?.muted === true && near(pkAfterClick?.gains?.master ?? 1, 0, 1e-6) && (await storedPrefs())?.muted === true,
  `aria-pressed ${before} -> ${afterPressed}, stats().muted = ${st1?.muted}, master gain = ${pkAfterClick?.gains?.master}, stored = ${JSON.stringify(await storedPrefs())}`);
if (!(await waitForPick())) await abort(browser, 'no second picking phase reached for the muted window');
const w2 = await scriptedWindow('muted');
numbers.mutedWindow = w2;
rec('M2 MUTED: THE SAME SCRIPT (a trusted STRIKE, the same window rule, >= 1 contact-family cue scheduled and its source started) peaks below -90 dBFS on the masterTap, inside the window AND over the whole run',
  w2.clicked && !!w2.contact && w2.impact.length >= 1 && w2.started >= 1 && w2.wPeakDb < -90 && w2.runPeakDb < -90 && w2.polls >= 40,
  `contact = ${w2.contact}, contact-family cues in the window = ${JSON.stringify(w2.impact)}, sources started = ${w2.started}, peak inside the window = ${dbStr(w2.wPeakDb)}, whole run ${w2.runMs} ms peak = ${dbStr(w2.runPeakDb)} (linear ${w2.runPeakLin}), polls = ${w2.polls}`);
rec('M3 muting never stalls scheduling: the unmuted and the muted scripts both scheduled and started their cues the same way, with 0 scheduler errors',
  !!w1.contact && !!w2.contact && w1.impact.length >= 1 && w2.impact.length >= 1 && w1.started >= 1 && w2.started >= 1 && (w2.errorsTotal ?? 1) === 0,
  `unmuted: ${w1.cues} cues / ${w1.started} started; muted: ${w2.cues} cues / ${w2.started} started; scheduler errors = ${w2.errorsTotal}`);
await shot('04-muted');

// ---- F: the mute fast path ----------------------------------------------------------------------------
{
  await page.evaluate(() => {
    window.__mt = [];
    let t = 0;
    const onCapture = (e) => { if (e.target instanceof Element && e.target.closest('.fr-audio-mute')) t = performance.now(); else t = 0; };
    const onBubble = () => { if (t) window.__mt.push(performance.now() - t); t = 0; };
    window.addEventListener('click', onCapture, true);
    window.addEventListener('click', onBubble, false);
  });
  for (let k = 0; k < 24; k += 1) await clickSel('.fr-audio-mute', 40);
  const ms = (await page.evaluate(() => window.__mt)).sort((a, b) => a - b);
  const p95 = ms[Math.min(ms.length - 1, Math.floor(ms.length * 0.95))];
  const st = await stats();
  numbers.muteToggleMs = { n: ms.length, median: ms[Math.floor(ms.length / 2)], p95, max: ms[ms.length - 1] };
  rec('F1 the mute fast path is cheap: 24 trusted toggles, the click handler (React + prefs + graph write) p95 <= 5 ms, 0 scheduler errors, and an even number of toggles leaves the state as it was',
    ms.length === 24 && p95 <= 5 && (st?.errors ?? 1) === 0 && (await pressed()) === 'true',
    `n = ${ms.length}, median ${numbers.muteToggleMs.median.toFixed(2)} ms, p95 ${p95.toFixed(2)} ms, max ${ms[ms.length - 1].toFixed(2)} ms, scheduler errors = ${st?.errors}, aria-pressed = ${await pressed()}`);
}

// ---- V: levels, on the masterTap -------------------------------------------------------------------------
// WI-8: a reading counts only if the test cue was the ONLY source started in its window (from 0.5 s before it to the read): the level rows
// run during a live match, where the shot clock's ticks and the exchange cues can land in a 350 ms window and pass for the cue (run 2 of
// the WI-8 round read -0.85 dB where -6.02 was due). The start log is the backend's own record of every source it started; a window with
// any other start is discarded and the cue re-fired (up to 8 times; no clean window at all reads as null and fails its row).
const testCue = async () => {
  for (let k = 0; k < 8; k += 1) {
    const t0 = await page.evaluate(() => window.__standoffAudio.ctxTime());
    await resetPeak();
    await page.evaluate(() => window.__standoffAudio.fireTestCue());
    await sleep(350);
    const t1 = await page.evaluate(() => window.__standoffAudio.ctxTime());
    // a short UI tick rings out in well under 0.5 s; anything else (an impact, a sting of up to 2.5 s) disqualifies the window for 3 s
    const others = (await page.evaluate(() => window.__standoffAudio.startLog())).filter((e) => e.startCtx >= t0 - (e.kind === 'ui' ? 0.5 : 3) && e.startCtx <= t1 && !String(e.cueId ?? '').startsWith('pickTick#'));
    const p = await peak();
    if (others.length === 0) return { ...p, cleanAfter: k + 1 };
    await sleep(450);
  }
  return null;
};
await clickSel('.fr-audio-mute', 200); // unmute
{
  // WI-8: the beds (music + ambience) now play under every screen. The level rows below compare ONE known cue at two master levels, so they
  // must hear the cue alone: the beds are silenced through the prefs store (the same store the sliders write) for V1-V4, proven silent by a
  // cue-free window (V0), and restored before V5. Without this, a louder moment of the bed in one window passed for the cue (run 1: -2.77 dB
  // where -6.02 was due, a bed peak in the 50 % window).
  // the APP's own prefsStore instance (after a dev-server HMR update the app imports it as ...prefsStore.ts?t=<stamp>; a bare import would be a
  // second instance whose levels the app's control overwrites on its next write: measured in the WI-8 round, V3 run 2-4)
  const setBeds = (level) => page.evaluate(async (l) => { const m = await import(performance.getEntriesByType('resource').map((e) => e.name).find((n) => /\/src\/audio\/prefsStore\.ts(\?|$)/.test(n)) ?? '/src/audio/prefsStore.ts'); m.updateAudioPrefs({ music: l, ambience: l }); }, level);
  // and in a QUIET scene: the level rows used to run mid-match, where the shot clock and the exchanges keep sounding (run 3 of the WI-8
  // round read -2.69 dB where -6.02 was due with no foreign start in the window: a sting's tail started > 0.5 s before it). The match is
  // left to run out (the shot clock auto-picks) until no source has started for 3 s; the panel opened in V2 then lives in that one phase.
  {
    const tq = Date.now();
    let quiet = false;
    while (Date.now() - tq < 300000 && !quiet) {
      const ph = await phase();
      // play the match out with trusted STRIKE clicks (left to the 5 s shot clock alone it took 150 s in one run and > 180 s in the next)
      if (ph === 'picking') await trustedClick(page, 'STRIKE', { wait: 300, within: '.fr-pickbar' });
      const q = await page.evaluate(() => { const a = window.__standoffAudio; const now = a.ctxTime(); const last = a.startLog().reduce((m, e) => Math.max(m, e.startCtx), -1); return { now, last }; });
      // matchEnd is the one quiet scene that stays: a roundEnd can be silent for 3 s and then the next round starts (run 5)
      quiet = q.now - q.last >= 3 && ph === 'matchEnd';
      if (!quiet) await sleep(500);
    }
    rec('V0a (WI-8) the level rows run in a quiet scene: the match was played out to matchEnd (trusted STRIKE clicks) and no source started for >= 3 s', quiet, `phase ${await phase()}, waited ${((Date.now() - tq) / 1000).toFixed(1)} s`);
  }
  await setBeds(0);
  await sleep(200);
  await resetPeak();
  await sleep(500);
  const floor = await peak();
  rec('V0 (WI-8) the beds are silenced for the level rows (music = ambience = 0 through the prefs store), so a cue reading is the cue alone: a cue-free 500 ms window reads < -90 dBFS',
    dbOfLin(floor?.peak) < -90 && (floor?.polls ?? 0) >= 10 && near(floor?.gains?.music ?? -1, 0, 1e-3) && near(floor?.gains?.ambience ?? -1, 0, 1e-3),
    `floor ${dbStr(dbOfLin(floor?.peak))} over ${floor?.polls} polls, music bus ${floor?.gains?.music}, ambience bus ${floor?.gains?.ambience}`);
  const full = await testCue();
  rec('V1 unmuted again: aria-pressed is false, and a known UI cue peaks above -30 dBFS (the instrument hears it)', (await pressed()) === 'false' && dbOfLin(full?.peak) > -30 && near(full?.gains?.master ?? 0, BUS.master),
    `aria-pressed = ${await pressed()}, test cue peak = ${dbStr(dbOfLin(full?.peak))}, master gain = ${full?.gains?.master}`);
  numbers.testCueFullDb = dbOfLin(full?.peak);
  await clickSel('.fr-audio-more', 200);
  const panel = await page.evaluate(() => ({ expanded: document.querySelector('.fr-audio-more')?.getAttribute('aria-expanded'), rows: [...document.querySelectorAll('.fr-audio-row')].map((r) => r.textContent?.trim()), sliders: document.querySelectorAll('.fr-audio-slider').length }));
  rec('V2 the levels disclosure opens (aria-expanded true) with exactly MASTER, MUSIC, AMBIENCE sliders', panel.expanded === 'true' && panel.sliders === 3 && JSON.stringify(panel.rows) === JSON.stringify(['MASTER', 'MUSIC', 'AMBIENCE']), `expanded = ${panel.expanded}, rows = ${JSON.stringify(panel.rows)}`);
  await shot('05-levels-open');
  const sliderCentre = async (label) => page.evaluate((l) => { const r = document.querySelector(`input[aria-label="${l} level"]`).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, label);
  // master to ~50 % with a trusted click at the middle of its track
  const mc = await sliderCentre('MASTER');
  await page.mouse.click(mc.x, mc.y);
  await sleep(150);
  const masterPct = await page.evaluate(() => Number(document.querySelector('input[aria-label="MASTER level"]').value));
  const half = await testCue();
  const diff = dbOfLin(half?.peak) - dbOfLin(full?.peak);
  const wantDb = 20 * Math.log10(masterPct / 100);
  rec('V3 MASTER slider at its middle: the same cue is quieter on the masterTap by the slider ratio (20 log10(level)) +- 1 dB, and the stored level matches',
    masterPct >= 40 && masterPct <= 60 && Math.abs(diff - wantDb) <= 1 && near((await storedPrefs())?.master ?? -1, masterPct / 100, 1e-6),
    `slider = ${masterPct} %, cue ${dbStr(dbOfLin(full?.peak))} -> ${dbStr(dbOfLin(half?.peak))} (${diff.toFixed(2)} dB, want ${wantDb.toFixed(2)} +- 1), master gain = ${half?.gains?.master?.toFixed?.(4)}, stored master = ${(await storedPrefs())?.master}; clean windows after ${full?.cleanAfter} / ${half?.cleanAfter} attempt(s)`);
  // master to 0 with the keyboard (Home): silent although NOT muted
  await page.focus('input[aria-label="MASTER level"]');
  await page.keyboard.press('Home');
  await sleep(150);
  const zero = await testCue();
  rec('V4 MASTER slider at 0 (keyboard Home): the cue is scheduled and the masterTap is silent (< -90 dBFS) while the mute toggle is NOT pressed', (await pressed()) === 'false' && dbOfLin(zero?.peak) < -90 && (zero?.polls ?? 0) >= 10,
    `aria-pressed = ${await pressed()}, peak = ${dbStr(dbOfLin(zero?.peak))} (linear ${zero?.peak}), polls = ${zero?.polls}`);
  await page.keyboard.press('End');
  await sleep(150);
  await setBeds(1); // WI-8: the beds back on before the music / ambience sliders are exercised
  await sleep(150);
  // music and ambience: the proof is that the slider reaches the bus PARAM (post-ramp); the beds' own silencing is qa-audio-director M
  const mu = await sliderCentre('MUSIC');
  await page.mouse.click(mu.x, mu.y);
  const am = await sliderCentre('AMBIENCE');
  await page.mouse.click(am.x - 40, am.y); // about 15 % of the track
  await sleep(250);
  const lv = await page.evaluate(() => Object.fromEntries([...document.querySelectorAll('.fr-audio-slider')].map((s) => [s.getAttribute('aria-label'), Number(s.value)])));
  const pg = await peak();
  const mus = lv['MUSIC level'] / 100;
  const amb = lv['AMBIENCE level'] / 100;
  rec('V5 MUSIC and AMBIENCE sliders reach their bus params (music = BUS_GAIN.music x level, ambience = BUS_GAIN.ambience x level, after the 10 ms ramp); master back at 100 % = MASTER_GAIN',
    near(pg?.gains?.music ?? -1, BUS.music * mus, 2e-3) && near(pg?.gains?.ambience ?? -1, BUS.ambience * amb, 2e-3) && near(pg?.gains?.master ?? -1, BUS.master, 1e-3),
    `sliders = ${JSON.stringify(lv)}, gains = ${JSON.stringify(pg?.gains)} (want music ${(BUS.music * mus).toFixed(4)}, ambience ${(BUS.ambience * amb).toFixed(4)})`);
  numbers.levelsBeforeReload = { lv, stored: await storedPrefs() };
}
// leave the state we want persisted: muted, with the levels above
await clickSel('.fr-audio-mute', 200);
const toPersist = await storedPrefs();
rec('V6 the state to persist is stored: muted true and the three slider levels', toPersist?.muted === true && toPersist?.master === 1 && near(toPersist?.music ?? -1, numbers.levelsBeforeReload.lv['MUSIC level'] / 100, 1e-6) && near(toPersist?.ambience ?? -1, numbers.levelsBeforeReload.lv['AMBIENCE level'] / 100, 1e-6), JSON.stringify(toPersist));

// ---- R: persistence across a reload ---------------------------------------------------------------------
await page.reload({ waitUntil: 'networkidle2', timeout: 180000 });
await sleep(900);
{
  const first = JSON.parse(await cdpEval(`JSON.stringify({ pressed: document.querySelector('.fr-audio-mute')?.getAttribute('aria-pressed') ?? null, stored: JSON.parse(localStorage.getItem('standoff.audio.v1') ?? 'null'),
    state: window.__standoffAudio.stats()?.state ?? null, activation: navigator.userActivation ? navigator.userActivation.hasBeenActive : null })`));
  rec('R1 after a RELOAD, before any gesture: aria-pressed is already true (the first paint reads the stored setting) and the audio is not running',
    first.pressed === 'true' && first.stored?.muted === true && first.state !== 'running' && first.activation === false,
    `aria-pressed = ${first.pressed}, stored = ${JSON.stringify(first.stored)}, audio state = ${first.state}, userActivation = ${first.activation}`);
}
if (!(await ensureVisible())) await abort(browser, 'the page is not visible after the reload');
await trustedClick(page, 'PRESS TO BEGIN', { wait: 900 });
for (let k = 0; k < 40; k += 1) { const s = await stats(); if (s && s.state === 'running') break; await sleep(150); }
{
  const rc = await testCue();
  const st = await stats();
  const l = numbers.levelsBeforeReload.lv;
  rec('R2 the graph is BUILT MUTED from the stored prefs: master gain 0, music / ambience at their stored levels, stats().muted true; a UI cue is scheduled and the masterTap is silent (< -90 dBFS)',
    st?.muted === true && near(rc?.gains?.master ?? 1, 0, 1e-6) && near(rc?.gains?.music ?? -1, BUS.music * l['MUSIC level'] / 100, 2e-3) && near(rc?.gains?.ambience ?? -1, BUS.ambience * l['AMBIENCE level'] / 100, 2e-3) && dbOfLin(rc?.peak) < -90 && (rc?.polls ?? 0) >= 10,
    `muted = ${st?.muted}, gains = ${JSON.stringify(rc?.gains)}, peak = ${dbStr(dbOfLin(rc?.peak))} (linear ${rc?.peak}), polls = ${rc?.polls}`);
  await clickSel('.fr-audio-more', 200);
  const shown = await page.evaluate(() => Object.fromEntries([...document.querySelectorAll('.fr-audio-slider')].map((s) => [s.getAttribute('aria-label'), Number(s.value)])));
  rec('R3 the sliders show the stored levels after the reload', JSON.stringify(shown) === JSON.stringify(l), `shown = ${JSON.stringify(shown)}, before = ${JSON.stringify(l)}`);
  await clickSel('.fr-audio-more', 100);
  await clickSel('.fr-audio-mute', 200);
  const loud = await testCue();
  rec('R4 unmuting after the reload: aria-pressed false and the same cue peaks above -30 dBFS (the positive control of the reloaded page)', (await pressed()) === 'false' && dbOfLin(loud?.peak) > -30,
    `aria-pressed = ${await pressed()}, peak = ${dbStr(dbOfLin(loud?.peak))}, master gain = ${loud?.gains?.master}`);
  // back to defaults for the match
  await clickSel('.fr-audio-more', 150);
  for (const label of ['MASTER', 'MUSIC', 'AMBIENCE']) {
    await page.focus(`input[aria-label="${label} level"]`);
    await page.keyboard.press('End');
  }
  await sleep(250);
  await clickSel('.fr-audio-more', 150);
  const d = await peak();
  rec('R5 sliders back at 100 %, unmuted: the graph is at the default gains again', near(d?.gains?.master ?? 0, BUS.master) && near(d?.gains?.music ?? 0, BUS.music) && near(d?.gains?.ambience ?? 0, BUS.ambience) && (await storedPrefs())?.muted === false,
    `gains = ${JSON.stringify(d?.gains)}, stored = ${JSON.stringify(await storedPrefs())}`);
}

// ---- G0: the limiter reading has a positive control ------------------------------------------------------------
{
  await resetPeak();
  await page.evaluate(() => { for (let i = 0; i < 12; i += 1) window.__standoffAudio.calCue('impact', 300); });
  await sleep(1000);
  const st = await peak();
  numbers.limiterStack = { reductionDb: st?.limiterReductionDb, peakDb: dbOfLin(st?.peak) };
  rec('G0 positive control of the limiter reading: 12 known impact cues at one instant drive the limiter (reduction > 1 dB), so the meter CAN read a reduction (the match reading of 0.00 dB below is then a real zero)',
    (st?.limiterReductionDb ?? 0) > 1 && (st?.polls ?? 0) >= 20,
    `limiter reduction = ${st?.limiterReductionDb?.toFixed?.(2)} dB, post-chain peak of this deliberate over-stack = ${dbStr(dbOfLin(st?.peak))} (${st?.peak?.toFixed?.(4)}; reported, not judged: the limiter is not a true-peak brickwall), polls = ${st?.polls}`);
}

// ---- G: a >= 3-round match, unmuted, defaults --------------------------------------------------------------
{
  await clickText(DIFFICULTY);
  await sleep(500);
  const gFighter = await selectedId(); // after the reload the highlighted fighter is the default one again
  await clickText('CONFIRM');
  await clickText('STAKE', 300);
  await resetPeak();
  const tStart = await perfNow();
  const MOVES = ['STRIKE', 'THROW', 'BLOCK'];
  let move = 0;
  let matches = 0;
  let qualified = null;
  const roundCues = new Set();
  const stings = { victory: new Set(), defeat: new Set(), foley: new Set() };
  const matchRounds = [];
  let curRounds = new Set();
  let seenEnd = false;
  const tLimit = Date.now() + 14 * 60 * 1000;
  while (Date.now() < tLimit && !qualified) {
    const ph = await phase();
    for (const e of await cueLog()) {
      if (e.cueId.startsWith('roundBanner#') && !roundCues.has(e.cueId)) { roundCues.add(e.cueId); curRounds.add(e.cueId); }
      if (e.cueId.startsWith('victory#')) stings.victory.add(e.cueId);
      else if (e.cueId.startsWith('defeat#')) stings.defeat.add(e.cueId);
      else if (/^[a-z0-9-]+\/victory#/.test(e.cueId)) stings.foley.add(e.cueId);
    }
    if (ph === 'matchEnd') {
      if (!seenEnd) {
        seenEnd = true;
        matches += 1;
        matchRounds.push(curRounds.size);
        if (curRounds.size >= 3) { qualified = { matches, rounds: curRounds.size }; break; }
        if (matches >= MAX_MATCHES) break;
        curRounds = new Set();
        await sleep(1500);
        await clickText('REMATCH', 1200);
      }
    } else seenEnd = false;
    if (ph === 'stake') await clickText('STAKE', 300);
    if (ph === 'picking') { if (await trustedClick(page, MOVES[move % 3], { wait: 0 })) move += 1; await sleep(1000); } else await sleep(250);
  }
  const tEnd = await perfNow();
  await sleep(600);
  for (const e of await cueLog()) {
    if (e.cueId.startsWith('victory#')) stings.victory.add(e.cueId);
    else if (e.cueId.startsWith('defeat#')) stings.defeat.add(e.cueId);
    else if (/^[a-z0-9-]+\/victory#/.test(e.cueId)) stings.foley.add(e.cueId);
  }
  await ensureVisible();
  const pk = await peak();
  await noteControl('matchEnd');
  await shot('06-matchend');
  const durMs = tEnd - tStart;
  const matchPeakDb = dbOfLin(pk?.peak);
  numbers.match = { matches, matchRounds, qualified, durMs: Math.round(durMs), peakDb: matchPeakDb, limiterReductionDb: pk?.limiterReductionDb, polls: pk?.polls };
  rec('W8 one victory foley per victory sting (the local fighter\'s id, from the provider\'s existing victory point) and none after a defeat; the match end sounded exactly one sting',
    stings.foley.size === stings.victory.size && stings.victory.size + stings.defeat.size === matches && [...stings.foley].every((c) => c.startsWith(`${gFighter}/victory#`)),
    `matches = ${matches}, victory stings = ${stings.victory.size}, defeat stings = ${stings.defeat.size}, local fighter = ${gFighter}, victory foleys = ${JSON.stringify([...stings.foley])}`);
  numbers.stings = { victory: stings.victory.size, defeat: stings.defeat.size, foley: stings.foley.size };
  if (!qualified) rec('G1 a match of >= 3 rounds was played within the budget', false, `matches = ${matches}, rounds per match = ${JSON.stringify(matchRounds)} - INCONCLUSIVE, not a pass`);
  else {
    rec('G1 a match of >= 3 rounds was played', true, `${matches} match(es), rounds per match = ${JSON.stringify(matchRounds)}, ${Math.round(durMs / 1000)} s`);
    rec('G2 over the match (unmuted, default levels): sample peak <= -1 dBFS, limiter reduction <= 6 dB; the meter polled for at least half the match and heard something above -30 dBFS',
      matchPeakDb <= -1 && matchPeakDb > -30 && (pk?.limiterReductionDb ?? 99) <= 6 && (pk?.polls ?? 0) >= (durMs / 20) * 0.5 && pk?.gains && near(pk.gains.master, BUS.master),
      `sample peak = ${dbStr(matchPeakDb)} (${pk?.peak?.toFixed?.(4)}), limiter reduction = ${pk?.limiterReductionDb?.toFixed?.(2)} dB, polls = ${pk?.polls} over ${Math.round(durMs)} ms (expected >= ${Math.round(durMs / 40)}), master gain = ${pk?.gains?.master}`);
  }
}

// ---- G3 (WI-7-R4 mix headroom): THE WIN STACK, asserted directly instead of by the luck of one match ------------------------------------------
// G2 sees a win stack only when the sampled match happens to be won, and the round-2 defect (a one-sample transient on a late-played start)
// showed in ~1 of 20 matches. So the stack is fired here through the REAL facade the provider calls (playVictory(): the victory sting + the
// local fighter's victory foley; playPayout(): the bank note), in one task, i.e. at one instant, G3_FIRES times, unmuted at default levels, and
// read on the masterTap. The deterministic guard of the start phase is qa-audio-mix S1 / H (every quantum start, offline); this is the live
// confirmation that the real graph keeps the stack under -1 dBFS.
const G3_FIRES = 24;
const G3_GAP_MS = 1100;
if (!VP_ONLY) {
  await ensureVisible();
  await resetPeak();
  const t0 = await perfNow();
  // only the facade is imported: the local fighter is read back from the foley cue ids the facade itself scheduled (a separate import of
  // fighterCues.ts can resolve to a second module instance under the dev server, whose remembered fighter is empty)
  await page.evaluate(async (n, gap) => {
    const fa = await import('/src/audio/fightAudio.ts');
    for (let i = 0; i < n; i += 1) {
      fa.playVictory();
      fa.playPayout();
      await new Promise((r) => setTimeout(r, gap));
    }
  }, G3_FIRES, G3_GAP_MS);
  await sleep(300);
  const st = await peak();
  const fired = (await cueLog()).filter((e) => e.intendedPerf >= t0);
  const count = (re) => fired.filter((e) => re.test(e.cueId)).length;
  const n = { victory: count(/^victory#/), foley: count(/^[a-z0-9-]+\/victory#/), bankNote: count(/^bankNote#/) };
  const foleyFighters = [...new Set(fired.filter((e) => /^[a-z0-9-]+\/victory#/.test(e.cueId)).map((e) => e.cueId.split('/')[0]))];
  const who = foleyFighters.length === 1 ? foleyFighters[0] : null;
  const g3Db = dbOfLin(st?.peak);
  numbers.winStack = { fires: G3_FIRES, peakDb: g3Db, limiterReductionDb: st?.limiterReductionDb, cues: n, localFighter: who };
  rec(`G3 the win stack (victory sting + the local fighter's victory foley + bank note at one instant, through the real facade) x${G3_FIRES}, unmuted at default levels: masterTap peak <= -1 dBFS, every stack scheduled in full`,
    g3Db <= -1 && g3Db > -30 && who !== null && n.victory === G3_FIRES && n.foley === G3_FIRES && n.bankNote === G3_FIRES,
    `peak = ${dbStr(g3Db)} (${st?.peak?.toFixed?.(4)}), limiter reduction = ${st?.limiterReductionDb?.toFixed?.(2)} dB, cues = ${JSON.stringify(n)}, local fighter = ${who}, polls = ${st?.polls}`);
}

// ---- L4 (WI-7 fix round, verifier MAJOR; WI-7-R3): the open level panel is light-dismissed (outside tap, Escape), a tap inside keeps it ----
{
  const expanded = () => page.evaluate(() => document.querySelector('.fr-audio-more')?.getAttribute('aria-expanded') ?? null);
  const active = () => page.evaluate(() => { const a = document.activeElement; return a && a !== document.body ? (a.getAttribute('aria-label') || (a.textContent || '').trim().slice(0, 30) || a.tagName) : null; });
  const phaseBefore = await phase();
  await clickSel('.fr-audio-more', 200);
  const opened = await expanded();
  await clickSel('.fr-audio-label', 200); // inside the panel: the positive control (it must NOT close)
  const afterInside = await expanded();
  const outside = await page.evaluate(() => ({ x: Math.round(innerWidth / 2), y: 2 }));
  await page.mouse.click(outside.x, outside.y); // a neutral spot at the top edge of the page
  await sleep(200);
  const afterOutside = await expanded();
  // Escape from INSIDE: focus starts on a SLIDER, not on the chevron (a focus hand-back that never ran cannot pass by staying put)
  await clickSel('.fr-audio-more', 200);
  const reopened = await expanded();
  await page.focus('input[aria-label="MASTER level"]');
  const focusStart = await active();
  await page.keyboard.press('Escape');
  await sleep(200);
  const afterEsc = await expanded();
  const focusAfter = await active();
  // Escape with focus OUTSIDE (a game button focused without a pointer, so the panel is still open): it closes, the focus stays put
  await clickSel('.fr-audio-more', 200);
  const reopened2 = await expanded();
  const outsideFocus = await page.evaluate(() => {
    const b = [...document.querySelectorAll('.fr-viewport button')].find((e) => !e.closest('.fr-audio') && e.offsetParent !== null && !e.disabled);
    if (!b) return null;
    b.focus();
    return document.activeElement === b ? (b.getAttribute('aria-label') || (b.textContent || '').trim().slice(0, 30) || b.tagName) : null;
  });
  const openWhileOutside = await expanded();
  await page.keyboard.press('Escape');
  await sleep(200);
  const afterEsc2 = await expanded();
  const focusAfter2 = await active();
  const phaseAfter = await phase();
  rec('L4 the open level panel stays open on a tap inside it and closes on a tap outside it; Escape from a SLIDER closes it and puts focus on the disclosure button; Escape with focus on a game button closes it and leaves the focus there; the game phase is unchanged',
    opened === 'true' && afterInside === 'true' && afterOutside === 'false' && reopened === 'true' && focusStart === 'MASTER level' && afterEsc === 'false' && focusAfter === 'Sound levels'
      && reopened2 === 'true' && !!outsideFocus && openWhileOutside === 'true' && afterEsc2 === 'false' && focusAfter2 === outsideFocus && phaseAfter === phaseBefore,
    `opened = ${opened}, after inside tap = ${afterInside}, after outside tap at ${JSON.stringify(outside)} = ${afterOutside}; reopened = ${reopened}, focus "${focusStart}" -> Escape -> ${afterEsc}, focus "${focusAfter}"; reopened = ${reopened2}, focus moved to the game's "${outsideFocus}" (panel ${openWhileOutside}) -> Escape -> ${afterEsc2}, focus "${focusAfter2}"; phase ${phaseBefore} -> ${phaseAfter}`);
}

} // end of the !VP_ONLY sections

// ---- VP + L5 (WI-7-R3): the viewport gate and the auto-close, in a FRESH context (a new title screen, default prefs) -------------------
{
  const vctx = await browser.createBrowserContext();
  const vpage = await vctx.newPage();
  vpage.on('pageerror', (e) => pageErrors.push(`VP page: ${String(e).slice(0, 200)}`));
  await vpage.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });
  await vpage.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'networkidle2', timeout: 180000 });
  await vpage.bringToFront();
  await sleep(1200);
  const pc = await probePositiveControl(vpage);
  rec('VP0 positive control of the element-at-point probe: a button and a money label planted under the chevron are both seen (the grid can see)',
    pc.pressable && pc.money && pc.points >= 50, JSON.stringify(pc));
  const vp = await runViewportGate(vpage, { trustedClick, difficulty: DIFFICULTY, shots: SHOTS, log: info });
  await vctx.close();
  await page.bringToFront();
  // WI-7-R4: VP1 counts against an INDEPENDENT list (the rulings' viewports and phases, written out here), never against the module's own
  // list: dropping a viewport or a phase from GATE_VIEWPORTS / GATE_PHASES must fail VP1, not shrink what it expects.
  const REQUIRED_VIEWPORTS = ['844x390', '915x412', '740x360', '667x375', '640x300', '1024x768', '1366x768', '1920x1080', '390x844', '412x915'];
  const REQUIRED_PHASES = ['title', 'mode', 'campaignMap', 'charSelect', 'stake', 'picking', 'matchEnd'];
  const want = REQUIRED_VIEWPORTS.length * REQUIRED_PHASES.length;
  const seen = new Set(vp.rows.map((r) => `${r.vp}|${r.phase}`));
  const unmeasured = REQUIRED_VIEWPORTS.flatMap((v) => REQUIRED_PHASES.filter((p) => !seen.has(`${v}|${p}`)).map((p) => `${v} ${p}`));
  const sameLists = JSON.stringify([...GATE_VIEWPORTS.map((v) => v.key)].sort()) === JSON.stringify([...REQUIRED_VIEWPORTS].sort()) && JSON.stringify(GATE_PHASES) === JSON.stringify(REQUIRED_PHASES);
  rec(`VP1 every required viewport x phase was measured, closed and open (${REQUIRED_VIEWPORTS.length} viewports x ${REQUIRED_PHASES.length} phases = ${want}, counted against the driver's own list, not the module's)`,
    unmeasured.length === 0 && seen.size === want && vp.rows.length === want && sameLists && vp.missing.length === 0 && vp.rows.every((r) => r.closed && r.open),
    `rows = ${vp.rows.length}, distinct = ${seen.size}, unmeasured = ${JSON.stringify(unmeasured)}, module lists agree = ${sameLists}, missing = ${JSON.stringify(vp.missing)}`);
  const list = (rows, st) => rows.filter((r) => r[st].bad.length).map((r) => `${r.vp} ${r.phase}: ${r[st].bad.join('; ')}`);
  const closedBad = list(vp.rows, 'closed');
  const closedArt = vp.rows.filter((r) => r.closed.accepted.length).map((r) => `${r.vp} ${r.phase}: ${r.closed.accepted.join(', ')}`);
  rec('VP2 CLOSED: nothing pressable, text or money under the mute or the chevron (art only where accepted per element, WI-7-R4 2), both >= 44 x 44, in view and on top, curtain up exactly on the portrait viewports, on every viewport and phase',
    closedBad.length === 0, closedBad.length ? closedBad.slice(0, 6).join(' | ') : `${vp.rows.length} closed samples clean; accepted art covers: ${closedArt.join(' | ') || 'none'}`);
  const timed = vp.rows.filter((r) => TIMED_PHASES.includes(r.phase));
  const timedBad = list(timed, 'open');
  rec('VP3 OPEN during stake and picking: nothing pressable, text or money under any part of the control, on every viewport',
    timed.length === GATE_VIEWPORTS.length * TIMED_PHASES.length && timedBad.length === 0, timedBad.length ? timedBad.slice(0, 6).join(' | ') : `${timed.length} timed open samples clean`);
  const rest = vp.rows.filter((r) => !TIMED_PHASES.includes(r.phase));
  const restBad = list(rest, 'open');
  const acceptedSeen = rest.filter((r) => r[`open`].accepted.length).map((r) => `${r.vp} ${r.phase}: ${r.open.accepted.join(', ')}`);
  rec(`VP4 OPEN in the other phases: clean except the ${COVER_ACCEPTED.filter((e) => e.state === 'open').length} measured covers accepted PER ELEMENT (state + phase + viewport + part + kind + element)`,
    restBad.length === 0, restBad.length ? restBad.slice(0, 6).join(' | ') : `clean elsewhere; accepted covers: ${acceptedSeen.join(' | ') || 'none'}`);
  // VP6 (WI-7-R4): the PORTRAIT CURTAIN. On every portrait viewport (touch emulated, so the rotate curtain is really up) in every phase, the
  // control is the topmost element over the curtain at the centre of each button and takes real taps (mute flips and flips back; the
  // chevron opens a panel whose sliders are on top, then closes it). A control lowered under the curtain (V9) fails here.
  const portraitKeys = GATE_VIEWPORTS.filter((v) => v.portrait).map((v) => v.key);
  const cur = vp.rows.filter((r) => portraitKeys.includes(r.vp));
  const curBad = cur.filter((r) => !r.curtainCheck || !r.curtainCheck.ok).map((r) => `${r.vp} ${r.phase}: ${JSON.stringify(r.curtainCheck ?? null)}`);
  rec(`VP6 PORTRAIT CURTAIN: on ${portraitKeys.join(' / ')} (touch emulated) in every phase the curtain is up, the control is topmost over it and takes real taps (mute toggles and restores, the panel opens with its sliders on top and closes)`,
    portraitKeys.length >= 2 && cur.length === portraitKeys.length * GATE_PHASES.length && curBad.length === 0,
    curBad.length ? curBad.slice(0, 4).join(' | ') : `${cur.length} curtain checks clean (${cur.length} x 2 mute taps, ${cur.length} x 2 chevron taps)`);
  const small = [];
  for (const r of vp.rows) {
    for (const st of ['closed', 'open']) for (const n of ['mute', 'more']) { const b = r[st].boxes[n]; if (!b || b.w < 44 || b.h < 44) small.push(`${r.vp} ${r.phase} ${st} ${n} ${b ? `${b.w}x${b.h}` : 'missing'}`); }
    if (r.open.sliders.length !== 3) small.push(`${r.vp} ${r.phase} ${r.open.sliders.length} sliders`);
    for (const sl of r.open.sliders) if (sl.box.w < 44 || sl.box.h < 44) small.push(`${r.vp} ${r.phase} ${sl.label} ${sl.box.w}x${sl.box.h}`);
  }
  const minSlider = Math.min(...vp.rows.flatMap((r) => r.open.sliders.map((sl) => Math.min(sl.box.w, sl.box.h))));
  rec('VP5 every slider hit box (and both buttons) is >= 44 x 44 on every viewport and phase', small.length === 0 && Number.isFinite(minSlider),
    small.length ? small.slice(0, 6).join(' | ') : `smallest slider side ${minSlider} px over ${vp.rows.length * 3} slider samples`);
  const kc = vp.autoClose.keyboardCommit;
  const sc = vp.autoClose.shotClock;
  rec('L5 the open panel AUTO-CLOSES on a phase change alone: a keyboard commit of the stake (open before, focus moved without a pointer) and the shot clock running out with no input (open and picking 1 s in)',
    !!kc && !!kc.focused && kc.before.open && kc.before.phase === 'stake' && !!kc.after && kc.after.phase !== 'stake' && !kc.after.open && kc.after.expanded === 'false'
      && !!sc && sc.held.open && sc.held.phase === 'picking' && !!sc.after && sc.after.phase !== 'picking' && !sc.after.open && sc.after.expanded === 'false',
    `keyboard commit = ${JSON.stringify(kc)}, shot clock = ${JSON.stringify(sc)}`);
  numbers.viewportGate = { rows: vp.rows.length, accepted: acceptedSeen, findings: vp.rows.flatMap((r) => [...r.closed.findings, ...r.open.findings]), sliderOwnership: vp.rows.flatMap((r) => r.open.sliders.map((sl) => `${r.vp} ${r.phase} ${sl.label} ${sl.owned}/${sl.ownedOf}`)).filter((s) => !s.endsWith(' 25/25')), panels: Object.fromEntries(vp.rows.filter((r) => r.phase === 'stake').map((r) => [r.vp, r.open.boxes.panel])) };
}

// ---- reachability of the control on every screen we visited ----------------------------------------------------
if (!VP_ONLY) {
  const bad = Object.entries(reachableOn).filter(([, c]) => !c.ok);
  rec(`L3 the control was present once, >= 44 px, in view, visible and uncovered on every screen visited (${Object.keys(reachableOn).join(', ')})`, bad.length === 0 && Object.keys(reachableOn).length >= 5, bad.length ? JSON.stringify(bad) : JSON.stringify(Object.fromEntries(Object.entries(reachableOn).map(([k, c]) => [k, `${c.w}x${c.h}`]))));
}
{
  const st = await stats();
  rec('Z zero page errors / console errors and zero scheduler errors across the whole run', pageErrors.length === 0 && (st?.errors ?? 1) === 0, pageErrors.length ? JSON.stringify(pageErrors.slice(0, 5)) : `none; scheduler errors = ${st?.errors}`);
  info(`visibility transitions ${JSON.stringify(await page.evaluate(() => window.__visLog))}`);
}

await browser.close();
const fails = results.filter((r) => !r.p);
console.log(`\n=== ${results.length - fails.length}/${results.length} PASS ===`);
console.log(`NUMBERS ${JSON.stringify(numbers)}`);
if (JSON_OUT) fs.writeFileSync(JSON_OUT, JSON.stringify({ results, numbers }, null, 2));
if (fails.length) { fails.forEach((f) => console.log(' - ' + f.n + ' :: ' + f.d)); process.exit(1); }
process.exit(0);
