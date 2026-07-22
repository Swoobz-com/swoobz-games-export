/* R17 proof driver — verifies Tim's trailer is now the ENTRY-PANE video (plays where you choose the
 * stake), the START DESCENT → round-direct path, the coal-glass VOLUME control, and the help-modal
 * fullscreen replay. Real headless Chrome against my OWN server on :8312 (8178 is Tim's LIVE server).
 * Zero-tolerance requestfailed + console-error listeners; the ONLY whitelisted failure is
 * `intro.mp4 :: net::ERR_ABORTED` (our deliberate video unload / a navigation aborting in-flight media).
 * Frames → qa/frames-r17/.
 *
 * Sub-tests (work order):
 *   (a) fresh desktop 1280x900 → trailer PLAYING in the pane (currentTime advances, 2 samples), caption visible
 *   (b) 'ended' (seek near end) → title-card resting frame held in the pane
 *   (c) unmute chip toggles video.muted (sample before/after)
 *   (d) START DESCENT → round starts DIRECTLY (no fullscreen video, no DOM intro)
 *   (e) Escape-on-entry ~600ms → idle game, pane video paused + unloaded (single-Escape contract)
 *   (f) mobile portrait Pixel7 + landscape-compact iPhone14Pro → pane composes, CTA tappable, topbar rule intact
 *   (g) reduced-motion → NO autoplay, poster + play chip; the play chip then starts it (user gesture)
 *   (h) help-modal replay → fullscreen video WITH sound plays, Escape skips
 *   (i) zero non-whitelisted reqfails / console errors
 *   (j) slider changes video.volume (before/after), persists across reload, applies to the replay overlay
 */
// [RERECORD COPY — port-adjusted only to 8393; original qa/r17-proof.mjs is untouched.]
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'fs';
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const URL = 'http://localhost:8393';
const OUT = 'qa/frames-r17';
mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

const errors = [], reqfails = [];
let mp4Status = null;
const R = {};

const b = await puppeteer.launch({ executablePath: CHROME, headless: 'new',
  args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const page = await b.newPage();
await page.setViewport({ width: 1280, height: 900, deviceScaleFactor: 1.25 });
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', e => errors.push('PAGEERROR ' + e.message));
page.on('requestfailed', req => reqfails.push(req.url() + ' :: ' + (req.failure() && req.failure().errorText)));
page.on('response', res => { if (res.url().includes('intro.mp4')) mp4Status = res.status(); });

const shot = (n) => page.screenshot({ path: `${OUT}/${n}.png` });
const vis = (id) => page.evaluate((i) => { const e = document.getElementById(i); return !!e && !e.hidden && getComputedStyle(e).display !== 'none' && getComputedStyle(e).visibility !== 'hidden'; }, id);
const visClass = (cls) => page.evaluate((c) => { const e = document.querySelector('.' + c); return !!e && !e.hidden && getComputedStyle(e).display !== 'none' && getComputedStyle(e).visibility !== 'hidden'; }, cls);
const paneTime = () => page.evaluate(() => { const v = document.getElementById('entry-cine-video'); return v ? v.currentTime : -1; });
const paneMuted = () => page.evaluate(() => { const v = document.getElementById('entry-cine-video'); return v ? v.muted : null; });
const paneVol = () => page.evaluate(() => { const v = document.getElementById('entry-cine-video'); return v ? v.volume : -1; });
const introvTime = () => page.evaluate(() => { const v = document.getElementById('introv-video'); return v ? v.currentTime : -1; });
const actionable = () => page.evaluate(() => { const e = document.getElementById('btn-action'); return !!e && e.offsetParent !== null; });
const hasClass = (id, c) => page.evaluate((i, cc) => { const e = document.getElementById(i); return !!e && e.classList.contains(cc); }, id, c);
async function waitDoors() { for (let i = 0; i < 60; i++) { const gone = await page.evaluate(() => { const d = document.getElementById('shoji-doors'); return !d || d.hidden; }); if (gone) break; await sleep(100); } await sleep(250); }
async function freshLoad() { await page.goto(URL, { waitUntil: 'domcontentloaded' }); await page.evaluate(() => { try { localStorage.clear(); } catch (e) {} }); await page.goto(URL, { waitUntil: 'load' }); await waitDoors(); }
async function clickSel(sel) { const el = await page.$(sel); const box = await el.boundingBox(); await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2); }

// ---------------------------------------------------------------------------
// (a) fresh desktop → trailer PLAYING in the pane, caption visible
// ---------------------------------------------------------------------------
await freshLoad();
await sleep(900);
const aPaneVis = await vis('entry-cine-video');
const aOwnsPane = await hasClass('entry-cine', 'is-cine-video');
const aCap = await vis('entry-cine-cap');
const t1 = await paneTime();
await shot('00a-entry-trailer-midplay');
await sleep(1300);
const t2 = await paneTime();
const aIntrovHidden = !(await vis('introv-overlay'));
const aDomHidden = !(await vis('intro-overlay'));
R.a = { paneVideoVisible: aPaneVis, trailerOwnsPane: aOwnsPane, captionVisible: aCap, t1, t2, advancing: (t2 > t1 && t2 >= 1), introvHidden: aIntrovHidden, domIntroHidden: aDomHidden };
console.log('(a) entry-pane trailer:', JSON.stringify(R.a));

// ---------------------------------------------------------------------------
// (b) 'ended' (seek near end) → title-card resting frame held in the pane
// ---------------------------------------------------------------------------
const bSeek = await page.evaluate(() => {
  const v = document.getElementById('entry-cine-video');
  if (!v || !isFinite(v.duration) || v.duration <= 0) return { ok: false, dur: v ? v.duration : null };
  v.currentTime = Math.max(0, v.duration - 0.15);
  return { ok: true, dur: v.duration };
});
await sleep(1500);
const bEnded = await page.evaluate(() => { const v = document.getElementById('entry-cine-video'); return v ? { ended: v.ended, paused: v.paused, ct: v.currentTime, dur: v.duration } : null; });
await shot('01b-titlecard-resting');
R.b = { seek: bSeek, state: bEnded, restingOnEnd: !!(bEnded && (bEnded.ended || bEnded.ct >= bEnded.dur - 0.3)) };
console.log('(b) ended/title-card:', JSON.stringify(R.b));

// ---------------------------------------------------------------------------
// (c) unmute chip toggles video.muted
// ---------------------------------------------------------------------------
await freshLoad();
await sleep(700);
const cMutedBefore = await paneMuted();
await clickSel('#entry-cine-mute');
await sleep(200);
const cMutedAfter = await paneMuted();
const cChipLabel = await page.evaluate(() => { const b = document.getElementById('entry-cine-mute'); return b ? b.textContent.trim() : null; });
await shot('02c-unmute-chip');
R.c = { mutedBefore: cMutedBefore, mutedAfter: cMutedAfter, toggled: cMutedBefore === true && cMutedAfter === false, chipLabel: cChipLabel };
console.log('(c) unmute chip:', JSON.stringify(R.c));

// ---------------------------------------------------------------------------
// (d) START DESCENT → round starts DIRECTLY (no fullscreen video, no DOM intro)
// ---------------------------------------------------------------------------
await freshLoad();
await sleep(500);
await clickSel('#entry-start');
await sleep(900);
R.d = {
  entryHidden: !(await vis('entry-overlay')),
  introvHidden: !(await vis('introv-overlay')),
  domIntroHidden: !(await vis('intro-overlay')),
  roundActive: await vis('turn-status'),
  actionable: await actionable(),
  paneUnloaded: await page.evaluate(() => { const v = document.getElementById('entry-cine-video'); return !!v && !v.getAttribute('src') && v.paused; }),
};
await shot('03d-start-descent-direct');
console.log('(d) start-descent direct:', JSON.stringify(R.d));

// ---------------------------------------------------------------------------
// (e) Escape-on-entry ~600ms → idle game, pane video paused + unloaded
// ---------------------------------------------------------------------------
await page.goto(URL, { waitUntil: 'domcontentloaded' });
await page.evaluate(() => { try { localStorage.clear(); } catch (e) {} });
await page.goto(URL, { waitUntil: 'load' });
await sleep(600);
await page.keyboard.press('Escape');   // single Escape must clear doors+entry → idle, unload the pane video
await sleep(700);
R.e = {
  entryHidden: !(await vis('entry-overlay')),
  introvHidden: !(await vis('introv-overlay')),
  domIntroHidden: !(await vis('intro-overlay')),
  roundActive: await vis('turn-status'),   // false = idle (correct)
  actionable: await actionable(),
  paneUnloaded: await page.evaluate(() => { const v = document.getElementById('entry-cine-video'); return !!v && !v.getAttribute('src') && v.paused; }),
};
await shot('04e-escape-idle');
console.log('(e) escape-on-entry:', JSON.stringify(R.e));

// ---------------------------------------------------------------------------
// (f) mobile portrait Pixel7 + landscape-compact iPhone14Pro → composes, CTA tappable, topbar rule
// ---------------------------------------------------------------------------
async function mobileCheck(name, w, h, expectTopbarHidden) {
  await page.setViewport({ width: w, height: h, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await freshLoad();
  await sleep(700);
  const paneVis = await vis('entry-cine-video');
  const ctaBox = await page.evaluate(() => { const e = document.getElementById('entry-start'); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, bottom: r.bottom }; });
  const ctaTappable = !!(ctaBox && ctaBox.w >= 44 && ctaBox.h >= 40 && ctaBox.y >= 0 && ctaBox.bottom <= h + 1 && ctaBox.x >= 0);
  const topbarHidden = !(await visClass('topbar'));
  const ownsPane = await hasClass('entry-cine', 'is-cine-video');
  await shot(`05f-${name}`);
  return { paneVideoVisible: paneVis, ctaBox, ctaTappable, topbarHidden, topbarRuleOk: topbarHidden === expectTopbarHidden, trailerOwnsPane: ownsPane };
}
R.f_portrait = await mobileCheck('portrait-pixel7', 412, 915, false);   // portrait: topbar stays visible
console.log('(f) portrait Pixel7:', JSON.stringify(R.f_portrait));
R.f_landscape = await mobileCheck('landscape-iphone14pro', 852, 393, true);   // landscape-compact: topbar yields to the overlay
console.log('(f) landscape iPhone14Pro:', JSON.stringify(R.f_landscape));
await page.setViewport({ width: 1280, height: 900, deviceScaleFactor: 1.25, isMobile: false, hasTouch: false });

// ---------------------------------------------------------------------------
// (g) reduced-motion → NO autoplay, poster + play chip; the chip then starts it
// ---------------------------------------------------------------------------
await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
await freshLoad();
await sleep(1000);
const gNeedsPlay = await hasClass('entry-cine', 'needs-play');
const gPlayVis = await vis('entry-cine-play');
const gTimeIdle = await paneTime();   // 0 (never autoplayed) expected
await shot('06g-reduced-motion-poster');
await clickSel('#entry-cine-play');   // explicit user start is allowed
await sleep(1400);
const gTimeAfter = await paneTime();
R.g = { needsPlay: gNeedsPlay, playChipVisible: gPlayVis, idleTime: gTimeIdle, noAutoplay: gTimeIdle <= 0.05, afterChip: gTimeAfter, chipStarts: gTimeAfter > 0.3 };
await shot('06g-reduced-motion-afterchip');
console.log('(g) reduced-motion:', JSON.stringify(R.g));
await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'no-preference' }]);

// ---------------------------------------------------------------------------
// (h) help-modal replay → fullscreen video WITH sound plays, Escape skips
// ---------------------------------------------------------------------------
await freshLoad();
await sleep(400);
await clickSel('#entry-start');       // dismiss entry → into the game
await sleep(700);
await clickSel('#btn-help');          // open the how-to modal
await sleep(300);
await clickSel('#help-replay');       // replay the intro → MazeIntroV fullscreen
await sleep(1300);
const hIntrovVis = await vis('introv-overlay');
const hT1 = await introvTime();
await sleep(1000);
const hT2 = await introvTime();
const hSound = await page.evaluate(() => { const v = document.getElementById('introv-video'); return v ? { muted: v.muted, volume: v.volume } : null; });
await shot('07h-help-replay-fullscreen');
await page.keyboard.press('Escape');  // Escape skips the replay
await sleep(600);
R.h = { introvVisible: hIntrovVis, t1: hT1, t2: hT2, advancing: (hT2 > hT1 && hT2 >= 1), withSound: !!(hSound && hSound.muted === false), sound: hSound, introvHiddenAfterEsc: !(await vis('introv-overlay')) };
console.log('(h) help replay:', JSON.stringify(R.h));

// ---------------------------------------------------------------------------
// (j) slider changes video.volume, persists across reload, applies to the replay overlay
// ---------------------------------------------------------------------------
await freshLoad();
await sleep(700);
const jVolBefore = await paneVol();
await page.evaluate(() => { const s = document.getElementById('entry-cine-vol'); s.value = '0.35'; s.dispatchEvent(new Event('input', { bubbles: true })); });
await sleep(200);
const jVolAfter = await paneVol();
const jStored = await page.evaluate(() => { try { return localStorage.getItem('mr_vid_vol'); } catch (e) { return null; } });
await shot('08j-slider-set');
// persists across a reload
await page.goto(URL, { waitUntil: 'load' });
await waitDoors();
await sleep(700);
const jVolReload = await paneVol();
const jSliderReload = await page.evaluate(() => { const s = document.getElementById('entry-cine-vol'); return s ? parseFloat(s.value) : -1; });
// applies to the replay overlay
await clickSel('#entry-start');
await sleep(600);
await clickSel('#btn-help');
await sleep(300);
await clickSel('#help-replay');
await sleep(900);
const jReplayVol = await introvTime() >= 0 ? await page.evaluate(() => { const v = document.getElementById('introv-video'); return v ? v.volume : -1; }) : -1;
await shot('09j-replay-volume');
await page.keyboard.press('Escape');
await sleep(400);
const near = (a, x) => Math.abs(a - x) < 0.02;
R.j = {
  volBefore: jVolBefore, volAfter: jVolAfter, sliderApplied: near(jVolAfter, 0.35),
  stored: jStored, persistedKey: jStored != null && near(parseFloat(jStored), 0.35),
  volReload: jVolReload, sliderReload: jSliderReload, persistedAcrossReload: near(jVolReload, 0.35) && near(jSliderReload, 0.35),
  replayVol: jReplayVol, appliesToReplay: near(jReplayVol, 0.35),
};
console.log('(j) volume slider:', JSON.stringify(R.j));

// ---------------------------------------------------------------------------
// (i) requestfailed / console zero (whitelist EXACTLY intro.mp4 ERR_ABORTED — our unloads / nav aborts)
// ---------------------------------------------------------------------------
const benignAbort = (s) => /intro\.mp4/.test(s) && /ERR_ABORTED/.test(s);
const realReqfails = reqfails.filter((s) => !benignAbort(s));
R.i = { consoleErrors: errors, requestFailures: reqfails, benignVideoAborts: reqfails.filter(benignAbort).length, realRequestFailures: realReqfails, mp4Status };
console.log('(i) mp4 status:', mp4Status, '| console-errors:', errors.length, '| benign-video-aborts:', reqfails.filter(benignAbort).length, '| REAL reqfails:', realReqfails.length);

await b.close();

// ---- verdict ----
const pass =
  R.a.paneVideoVisible && R.a.trailerOwnsPane && R.a.captionVisible && R.a.advancing && R.a.introvHidden && R.a.domIntroHidden &&
  R.b.restingOnEnd &&
  R.c.toggled &&
  R.d.entryHidden && R.d.introvHidden && R.d.domIntroHidden && R.d.roundActive && R.d.actionable && R.d.paneUnloaded &&
  R.e.entryHidden && R.e.introvHidden && R.e.domIntroHidden && !R.e.roundActive && R.e.actionable && R.e.paneUnloaded &&
  R.f_portrait.paneVideoVisible && R.f_portrait.ctaTappable && R.f_portrait.topbarRuleOk &&
  R.f_landscape.paneVideoVisible && R.f_landscape.ctaTappable && R.f_landscape.topbarRuleOk &&
  R.g.needsPlay && R.g.playChipVisible && R.g.noAutoplay && R.g.chipStarts &&
  R.h.introvVisible && R.h.advancing && R.h.withSound && R.h.introvHiddenAfterEsc &&
  R.j.sliderApplied && R.j.persistedKey && R.j.persistedAcrossReload && R.j.appliesToReplay &&
  errors.length === 0 && realReqfails.length === 0 && (mp4Status === 200 || mp4Status === 206);
console.log('\nR17 PROOF VERDICT:', pass ? 'PASS' : 'FAIL');
console.log(JSON.stringify(R, null, 2));
process.exit(pass ? 0 : 1);
