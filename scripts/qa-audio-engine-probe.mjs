// AUDIO WI-2 ENGINE PROBE — real Chrome against a running dev server.
//
// Proves, with TRUSTED input (page.mouse.click, never el.click()) and WITHOUT the autoplay flag:
//   P1  before any gesture the engine has no running context (control: the click is what unlocks it)
//   P2  an UNTRUSTED synthetic pointerdown is ignored (no context), and a cue fired then is drop-suspended
//   P2b a TRUSTED but non-activating Escape keydown creates the context but it stays suspended (resume pending),
//       and a cue fired in that state is drop-suspended, not queued (the stuck-pending backlog case)
//   P2c negative control: hidden → visible WITHOUT an unlock does not resume (still not running)
//   P3  after a trusted click, stats().state === 'running'
//   P4  one exchange plays sound: an impact-family cue is logged as schedule/late-play via synth
//   P5  ... and the masterTap (after master → limiter) sees a peak above −60 dBFS around it
//   P6  page hidden → stats().state === 'suspended'
//   P7  page visible again → 'running' (resume only because a gesture unlocked it earlier)
//   P8  zero console errors and zero page errors across the run
// Exit 1 on any FAIL, exit 2 if the server is not serving the WI-2 build (no __standoffAudio).
//
// Usage: node scripts/qa-audio-engine-probe.mjs [--port 5343] [--headful]
// Run it HEADFUL for the record: headless Chrome does not apply the autoplay gesture rule to an AudioContext at all
// (measured: an untrusted, activation-free pointerdown gave 'running' even with --autoplay-policy=user-gesture-required),
// so in headless P2 fails and P3 proves nothing about the gesture.
import puppeteer from 'puppeteer-core';

const CHROME = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const argv = process.argv.slice(2);
const opt = (n, d) => { const i = argv.indexOf('--' + n); return i === -1 ? d : argv[i + 1]; };
const PORT = opt('port', '5343');
const HEADFUL = argv.includes('--headful');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const results = [];
const rec = (n, p, d) => { results.push({ n, p, d }); console.log(`${p ? '[ PASS ]' : '[ FAIL ]'} ${n} :: ${d}`); };
const IMPACT = new Set(['contact', 'counter', 'clash', 'parry', 'shieldAbsorb', 'koSweet']);

// NOTE: the OPPOSITE of the other drivers' --autoplay-policy=no-user-gesture-required. The policy is pinned to Chrome's
// desktop default, document-user-activation-required. Measured in a side experiment (fresh profile, AudioContext created
// with no activation): default and document-user-activation-required -> 'suspended'; user-gesture-required (the
// media-element policy) -> 'running'; headless -> 'running' whatever the flag. So only HEADFUL + this policy can tell a
// trusted click from any event.
const browser = await puppeteer.launch({ executablePath: CHROME, headless: HEADFUL ? false : 'new', args: ['--no-sandbox', '--autoplay-policy=document-user-activation-required',
  // A headful window behind other windows is marked hidden by Windows occlusion tracking, which would turn every cue
  // into drop-hidden (measured on the first headful run). Hidden is driven ONLY by P6's tab switch.
  '--disable-features=CalculateNativeWinOcclusion', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding'] });
const page = await browser.newPage();
await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });
const consoleErrors = [];
const consoleWarnings = [];
page.on('console', (m) => {
  if (m.type() === 'error') consoleErrors.push(m.text());
  else if (m.type() === 'warn' || m.type() === 'warning') consoleWarnings.push(m.text());
});
page.on('pageerror', (e) => consoleErrors.push(`pageerror: ${e.message}`));
// Record every visibility transition, so an occlusion-driven 'hidden' can never pass silently for a sound failure.
await page.evaluateOnNewDocument(() => {
  window.__visLog = [];
  document.addEventListener('visibilitychange', () => window.__visLog.push({ t: Math.round(performance.now()), v: document.visibilityState }));
});

const stats = () => page.evaluate(() => window.__standoffAudio?.stats?.() ?? null);
const pollState = async (want, ms = 4000) => {
  const t0 = Date.now();
  let s = null;
  while (Date.now() - t0 < ms) {
    s = await stats();
    if (s && s.state === want) return { ok: true, s, waitedMs: Date.now() - t0 };
    await sleep(50);
  }
  return { ok: false, s, waitedMs: Date.now() - t0 };
};

// TRUSTED click on the first visible element whose text/aria-label contains `needle`.
async function trustedClick(needle, wait = 900) {
  const box = await page.evaluate((n) => {
    const el = [...document.querySelectorAll('button,[role=button],.fr-btn,.fr-map-node')]
      .filter((e) => e.offsetParent !== null)
      .find((e) => (e.getAttribute('aria-label') || e.textContent || '').toUpperCase().includes(n.toUpperCase()));
    if (!el) return null;
    el.scrollIntoView({ block: 'center' });
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }, needle);
  if (!box) return false;
  await page.mouse.click(box.x, box.y);
  await sleep(wait);
  return true;
}

await page.goto(`http://127.0.0.1:${PORT}/?audiodebug=1`, { waitUntil: 'networkidle2', timeout: 180000 });
await sleep(800);

// Every read BEFORE the trusted click goes through raw CDP with userGesture: false. puppeteer's page.evaluate runs
// with userGesture: true, which grants the page STICKY user activation and would let the context start without any
// real gesture (measured: P2 read 'running' while those reads used page.evaluate).
const cdp = await page.createCDPSession();
const cdpEval = async (expression) => {
  const r = await cdp.send('Runtime.evaluate', { expression, userGesture: false, awaitPromise: true, returnByValue: true });
  return r.result?.value;
};
const cdpStats = () => cdpEval('JSON.stringify(window.__standoffAudio?.stats?.() ?? null)').then((x) => JSON.parse(x ?? 'null'));
const activation = () => cdpEval('JSON.stringify({ hasBeenActive: navigator.userActivation?.hasBeenActive ?? null, isActive: navigator.userActivation?.isActive ?? null })').then((x) => JSON.parse(x));

// ---- build identity -------------------------------------------------------------------------
const identity = JSON.parse(await cdpEval(`(async () => {
  const src = await fetch('/src/audio/webAudioBackend.ts').then((r) => (r.ok ? r.text() : '')).catch(() => '');
  const api = window.__standoffAudio;
  return JSON.stringify({ backend: src.includes('resetMasterPeak') && src.includes('createDynamicsCompressor'), marker: !!api, debug: !!api?.debug, hasLog: typeof api?.cueLog === 'function' });
})()`));
if (!identity.backend || !identity.marker || !identity.debug || !identity.hasLog) {
  console.log(`[ ABORT ] :${PORT} is not serving the WI-2 audio build ${JSON.stringify(identity)}`);
  await browser.close();
  process.exit(2);
}
console.log(`[ INFO ] build identity ${JSON.stringify(identity)}`);

// ---- P1 / P2: controls ------------------------------------------------------------------------
const pre = await cdpStats();
const act0 = await activation();
rec('P1 before any gesture: no running context, and the page has never been user-activated', pre && pre.state !== 'running' && act0.hasBeenActive === false,
  `state = ${pre?.state}, userActivation = ${JSON.stringify(act0)}`);

const fireTestCue = () => cdpEval('window.__standoffAudio.fireTestCue(); JSON.stringify(window.__standoffAudio.cueLog().slice(-1)[0] ?? null)').then((x) => JSON.parse(x));

await cdpEval("window.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); true");
await sleep(400);
const synth = await cdpStats();
const act1 = await activation();
const cue1 = await fireTestCue();
rec('P2 an UNTRUSTED synthetic pointerdown is ignored (no running context), and a cue fired then is drop-suspended',
  synth && synth.state !== 'running' && act1.hasBeenActive === false && cue1?.disposition === 'drop-suspended',
  `state = ${synth?.state}, userActivation = ${JSON.stringify(act1)}, cue = ${cue1?.cueId}:${cue1?.disposition}`);

// P2b: a TRUSTED keydown that grants no activation (Escape is excluded by the HTML activation rules).
await page.keyboard.press('Escape');
await sleep(400);
const esc = await cdpStats();
const act2 = await activation();
const cue2 = await fireTestCue();
rec('P2b a trusted, NON-activating Escape: context exists but stays suspended, and a cue is drop-suspended (not queued)',
  act2.hasBeenActive === false && esc && esc.state === 'suspended' && cue2?.disposition === 'drop-suspended' && esc.live === 0,
  `state = ${esc?.state}, live = ${esc?.live}, userActivation = ${JSON.stringify(act2)}, cue = ${cue2?.cueId}:${cue2?.disposition}`);

// P2c: hidden → visible without an unlock must not resume.
{
  const away = await browser.newPage();
  await away.bringToFront();
  await sleep(300);
  const hiddenNow = await cdpEval('document.visibilityState');
  await page.bringToFront();
  await sleep(500);
  const back = await cdpStats();
  const act3 = await activation();
  await away.close();
  rec('P2c negative control: hidden → visible WITHOUT an unlock does not resume', hiddenNow === 'hidden' && back && back.state !== 'running' && act3.hasBeenActive === false,
    `visibility went ${hiddenNow} → visible, state after = ${back?.state}, unlocked = ${back?.unlocked}`);
}

// ---- P3: trusted click unlocks ----------------------------------------------------------------
// WI-2 residual, closed in WI-3: a hidden page turns the click into drop-hidden / a suspended context, so P3 would
// read a window-manager accident as an audio defect. Assert visible through raw CDP BEFORE the click; retry by
// bringing the page to the front; abort (exit 2, "cannot measure", not a failure of the audio) if it never shows.
{
  let visibility = await cdpEval('document.visibilityState');
  let tries = 0;
  while (visibility !== 'visible' && tries < 25) {
    tries += 1;
    await page.bringToFront();
    await sleep(200);
    visibility = await cdpEval('document.visibilityState');
  }
  if (visibility !== 'visible') {
    console.log(`[ ABORT ] the page is still '${visibility}' after ${tries} bring-to-front retries: P3 cannot be measured (Windows occlusion?). Exit 2: this is NOT a pass and NOT a failure of the audio.`);
    await browser.close();
    process.exit(2);
  }
  console.log(`[ INFO ] visibilityState === 'visible' before P3 (${tries} retr${tries === 1 ? 'y' : 'ies'})`);
}
const clicked = await trustedClick('PRESS TO BEGIN');
const p3 = await pollState('running');
rec('P3 after a TRUSTED click (page.mouse.click): state === running', clicked && p3.ok, `clicked = ${clicked}, state = ${p3.s?.state} after ${p3.waitedMs} ms, unlocked = ${p3.s?.unlocked}`);

// ---- P4 / P5: one exchange plays sound --------------------------------------------------------
await trustedClick('CONQUEST MAP');
await trustedClick('KUROHAMA');
await trustedClick('STAKE', 3500);
let picked = false;
for (let i = 0; i < 20 && !picked; i++) {
  picked = await page.evaluate(() => [...document.querySelectorAll('button')].some((b) => b.offsetParent !== null && /STRIKE/i.test(b.textContent || '') && !b.disabled));
  if (!picked) await sleep(300);
}
await page.bringToFront();
await sleep(300);
const logBefore = (await page.evaluate(() => window.__standoffAudio.cueLog())).length;
await page.evaluate(() => window.__standoffAudio.resetMasterPeak());
const strikeClicked = await trustedClick('STRIKE', 3000);
const after = await page.evaluate(() => ({ log: window.__standoffAudio.cueLog(), peak: window.__standoffAudio.masterPeak() }));
const fresh = after.log.slice(logBefore);
const impacts = fresh.filter((e) => IMPACT.has(e.kind));
const sounded = impacts.filter((e) => (e.disposition === 'schedule' || e.disposition === 'late-play') && e.via === 'synth');
rec('P4 one exchange logs an impact-family cue that was scheduled (synth)', strikeClicked && sounded.length >= 1,
  `STRIKE clicked = ${strikeClicked}; new cues = ${JSON.stringify(fresh.map((e) => `${e.cueId}:${e.kind}:${e.disposition}`))}`);
const peakDb = after.peak?.peakDb ?? -Infinity;
rec('P5 masterTap (after the limiter) peaks above -60 dBFS during the exchange', peakDb > -60,
  `peak = ${after.peak?.peak?.toFixed?.(4)} (${Number.isFinite(peakDb) ? peakDb.toFixed(1) : peakDb} dBFS)`);

// ---- P6: hidden → suspended ----------------------------------------------------------------------
let hideMethod = 'tab-switch';
const other = await browser.newPage();
await other.bringToFront();
await sleep(300);
let vis = await page.evaluate(() => document.visibilityState);
if (vis !== 'hidden') {
  // Headless may keep every tab "visible"; fall back to emulating the page lifecycle event.
  hideMethod = 'emulated (visibilityState override + visibilitychange event)';
  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  vis = await page.evaluate(() => document.visibilityState);
}
const p6 = await pollState('suspended');
rec('P6 page hidden → state === suspended', vis === 'hidden' && p6.ok, `method = ${hideMethod}, visibilityState = ${vis}, state = ${p6.s?.state} after ${p6.waitedMs} ms`);

// ---- P7: visible → running again ------------------------------------------------------------
if (hideMethod === 'tab-switch') {
  await other.close();
  await page.bringToFront();
} else {
  await page.evaluate(() => {
    delete document.visibilityState;
    delete document.hidden;
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await other.close();
}
const p7 = await pollState('running');
rec('P7 page visible again → state === running (resume only because it was unlocked)', p7.ok, `state = ${p7.s?.state} after ${p7.waitedMs} ms`);

console.log(`[ INFO ] visibility transitions ${JSON.stringify(await page.evaluate(() => window.__visLog))}`);
const final = await stats();
console.log(`[ INFO ] final stats ${JSON.stringify(final)}`);
if (consoleWarnings.length) console.log(`[ INFO ] console warnings (${consoleWarnings.length}): ${JSON.stringify(consoleWarnings.slice(0, 5))}`);
rec('P8 zero console errors / page errors', consoleErrors.length === 0, consoleErrors.length ? JSON.stringify(consoleErrors.slice(0, 5)) : 'none');

await browser.close();
const fails = results.filter((r) => !r.p).length;
console.log(`\n${results.length - fails}/${results.length} PASS`);
process.exit(fails ? 1 : 0);
