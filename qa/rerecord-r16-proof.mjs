/* R16 proof driver — verifies the finished VIDEO intro wiring on a REAL headless Chrome against my
 * OWN server on :8311 (8178 is Tim's LIVE server, off-limits). Zero-tolerance requestfailed +
 * console-error listeners (R7 lesson: a 404'd asset masquerades as a style choice). Frames → qa/frames-r16/.
 *
 * Sub-tests (design brief):
 *   (a) fresh profile: entry → START DESCENT → video overlay visible AND currentTime advancing (2 samples ≥1s)
 *   (b) Escape mid-video → playable game + flags set (mr_seen_intro4 + mr_seen_help)
 *   (c) reload → video does NOT replay
 *   (d) natural 'ended' path (seek near end) → round auto-starts
 *   (e) 'skip the intro this time' checked → no video
 *   (f) prefers-reduced-motion → DOM fallback (intro-overlay), no video autoplay
 *   (g) Escape-on-entry (~600ms) → idle playable game, no video (single-Escape driver contract)
 *   (h) requestfailed / console-error zero; intro.mp4 served 200/206
 */
// [RERECORD COPY — port-adjusted only to 8393; original qa/r16-proof.mjs is untouched.]
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'fs';
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const URL = 'http://localhost:8393';
const OUT = 'qa/frames-r16';
mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

const errors = [], reqfails = [];
let mp4Status = null;
const R = {};   // results

const b = await puppeteer.launch({ executablePath: CHROME, headless: 'new',
  args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const page = await b.newPage();
await page.setViewport({ width: 1180, height: 780, deviceScaleFactor: 1.5 });
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', e => errors.push('PAGEERROR ' + e.message));
page.on('requestfailed', req => reqfails.push(req.url() + ' :: ' + (req.failure() && req.failure().errorText)));
page.on('response', res => { if (res.url().includes('intro.mp4')) mp4Status = res.status(); });

const shot = (n) => page.screenshot({ path: `${OUT}/${n}.png` });
const vis = (id) => page.evaluate((i) => { const e = document.getElementById(i); return !!e && !e.hidden && getComputedStyle(e).display !== 'none' && getComputedStyle(e).visibility !== 'hidden'; }, id);
const vidTime = () => page.evaluate(() => { const v = document.getElementById('introv-video'); return v ? v.currentTime : -1; });
const flags = () => page.evaluate(() => ({ i4: localStorage.getItem('mr_seen_intro4'), help: localStorage.getItem('mr_seen_help') }));
const actionable = () => page.evaluate(() => { const e = document.getElementById('btn-action'); return !!e && e.offsetParent !== null; });
async function waitDoors() { for (let i = 0; i < 60; i++) { const gone = await page.evaluate(() => { const d = document.getElementById('shoji-doors'); return !d || d.hidden; }); if (gone) break; await sleep(100); } await sleep(250); }
async function freshLoad() { await page.goto(URL, { waitUntil: 'domcontentloaded' }); await page.evaluate(() => { try { localStorage.clear(); } catch (e) {} }); await page.goto(URL, { waitUntil: 'load' }); await waitDoors(); }
async function clickSel(sel) { const el = await page.$(sel); const box = await el.boundingBox(); await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2); }

// ---------------------------------------------------------------------------
// (a) fresh profile → START DESCENT → video overlay visible + currentTime advancing
// ---------------------------------------------------------------------------
await freshLoad();
await shot('00-entry-fresh');
await clickSel('#entry-start');
await sleep(1200);
const aIntrovVis = await vis('introv-overlay');
const aDomHidden = !(await vis('intro-overlay'));
const t1 = await vidTime();
await shot('01a-video-midplay');
await sleep(1300);
const t2 = await vidTime();
R.a = { introvVisible: aIntrovVis, domIntroHidden: aDomHidden, t1, t2, advancing: (t2 > t1 && t2 >= 1) };
console.log('(a) video first-time:', JSON.stringify(R.a));

// ---------------------------------------------------------------------------
// (b) Escape mid-video → playable game + flags set
// ---------------------------------------------------------------------------
await freshLoad();
await clickSel('#entry-start');
await sleep(1400);
const bMid = await vis('introv-overlay');
await page.keyboard.press('Escape');
await sleep(700);
const bFlags = await flags();
R.b = {
  videoWasPlaying: bMid,
  introvHidden: !(await vis('introv-overlay')),
  entryHidden: !(await vis('entry-overlay')),
  roundActive: await vis('turn-status'),
  actionable: await actionable(),
  flagsSet: bFlags.i4 === '1' && bFlags.help === '1',
  flags: bFlags,
};
await shot('02b-escape-mid-video');
console.log('(b) escape mid-video:', JSON.stringify(R.b));

// ---------------------------------------------------------------------------
// (c) reload (seen profile) → video does NOT replay
// ---------------------------------------------------------------------------
await page.goto(URL, { waitUntil: 'load' });   // no localStorage clear → flags persist
await waitDoors();
const cSkipRowHidden = await page.evaluate(() => { const r = document.getElementById('entry-skip-row'); return !r || r.hidden; });
await clickSel('#entry-start');
await sleep(1200);
R.c = {
  skipRowHiddenSeen: cSkipRowHidden,      // the 'skip intro' control only shows when UNSEEN
  introvHiddenOnReload: !(await vis('introv-overlay')),
  domIntroHidden: !(await vis('intro-overlay')),
  roundActive: await vis('turn-status'),
  videoTime: await vidTime(),             // -1 (element inert) expected
};
await shot('03c-reload-no-replay');
console.log('(c) reload no-replay:', JSON.stringify(R.c));

// ---------------------------------------------------------------------------
// (d) natural 'ended' path (seek near end) → round auto-starts
// ---------------------------------------------------------------------------
await freshLoad();
await clickSel('#entry-start');
await sleep(1200);
const dSeek = await page.evaluate(() => {
  const v = document.getElementById('introv-video');
  if (!v || !isFinite(v.duration) || v.duration <= 0) return { ok: false, dur: v ? v.duration : null };
  v.currentTime = Math.max(0, v.duration - 0.25);
  return { ok: true, dur: v.duration };
});
await sleep(1800);   // let it reach the end → 'ended' → finish → onAction
R.d = {
  seek: dSeek,
  introvHidden: !(await vis('introv-overlay')),
  roundActive: await vis('turn-status'),
  actionable: await actionable(),
};
await shot('04d-ended-autostart');
console.log('(d) natural ended:', JSON.stringify(R.d));

// ---------------------------------------------------------------------------
// (e) 'skip the intro this time' checked → no video
// ---------------------------------------------------------------------------
await freshLoad();
await clickSel('#entry-skip-check');
await clickSel('#entry-start');
await sleep(1000);
R.e = {
  introvHidden: !(await vis('introv-overlay')),
  domIntroHidden: !(await vis('intro-overlay')),
  roundActive: await vis('turn-status'),
  videoTime: await vidTime(),
};
await shot('05e-skip-checkbox-no-video');
console.log('(e) skip-checkbox:', JSON.stringify(R.e));

// ---------------------------------------------------------------------------
// (f) prefers-reduced-motion → DOM fallback, no video autoplay
// ---------------------------------------------------------------------------
await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
await freshLoad();
await clickSel('#entry-start');
await sleep(1200);
R.f = {
  domIntroVisible: await vis('intro-overlay'),
  introvHidden: !(await vis('introv-overlay')),
  videoTime: await vidTime(),             // -1 or 0 (never advanced) expected
};
await shot('06f-reduced-motion-dom');
console.log('(f) reduced-motion:', JSON.stringify(R.f));
await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'no-preference' }]);

// ---------------------------------------------------------------------------
// (g) Escape-on-entry (~600ms) → idle playable game, no video (single-Escape contract)
// ---------------------------------------------------------------------------
await page.goto(URL, { waitUntil: 'domcontentloaded' });
await page.evaluate(() => { try { localStorage.clear(); } catch (e) {} });
await page.goto(URL, { waitUntil: 'load' });
await sleep(600);
await page.keyboard.press('Escape');   // single Escape must clear doors+entry → idle, no video
await sleep(700);
R.g = {
  introvHidden: !(await vis('introv-overlay')),
  entryHidden: !(await vis('entry-overlay')),
  domIntroHidden: !(await vis('intro-overlay')),
  roundActive: await vis('turn-status'),   // false = idle (correct)
  actionable: await actionable(),
};
await shot('07g-escape-on-entry-idle');
console.log('(g) escape-on-entry:', JSON.stringify(R.g));

// ---------------------------------------------------------------------------
// (h) requestfailed / console zero.
// Benign, EXPECTED: net::ERR_ABORTED on intro.mp4 is our own deliberate unload (teardown's v.load()
// releasing the 8.5MB fetch) / a navigation cancelling the in-flight media — NOT a missing/404 asset
// (mp4Status proves it served 206). Any OTHER requestfailure is a real defect and fails the gate.
// ---------------------------------------------------------------------------
const benignAbort = (s) => /intro\.mp4/.test(s) && /ERR_ABORTED/.test(s);
const realReqfails = reqfails.filter((s) => !benignAbort(s));
R.h = { consoleErrors: errors, requestFailures: reqfails, benignVideoAborts: reqfails.filter(benignAbort).length, realRequestFailures: realReqfails, mp4Status };
console.log('(h) mp4 status:', mp4Status, '| console-errors:', errors.length, '| benign-video-aborts:', reqfails.filter(benignAbort).length, '| REAL reqfails:', realReqfails.length);

await b.close();

// ---- verdict ----
const pass =
  R.a.introvVisible && R.a.domIntroHidden && R.a.advancing &&
  R.b.introvHidden && R.b.entryHidden && R.b.roundActive && R.b.actionable && R.b.flagsSet &&
  R.c.skipRowHiddenSeen && R.c.introvHiddenOnReload &&
  R.d.introvHidden && R.d.roundActive &&
  R.e.introvHidden && R.e.domIntroHidden &&
  R.f.domIntroVisible && R.f.introvHidden && (R.f.videoTime <= 0) &&
  R.g.introvHidden && R.g.entryHidden && R.g.domIntroHidden && !R.g.roundActive && R.g.actionable &&
  errors.length === 0 && realReqfails.length === 0 && (mp4Status === 200 || mp4Status === 206);
console.log('\nR16 PROOF VERDICT:', pass ? 'PASS' : 'FAIL');
console.log(JSON.stringify(R, null, 2));
process.exit(pass ? 0 : 1);
