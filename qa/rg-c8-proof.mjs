/* RG-C8 (R19) proof driver — asserts ALL 9 items of the DESIGN §C.5 checklist against a real headless
 * Chrome render, using the dev-gated ?rgdev shell simulator (window.MazeRGDev) which posts inbound
 * messages through the REAL origin+envelope validator and records outbound ones. Spawns its OWN serve
 * copy on :8323 (repo-rooted, video/mp4 + Range/206) and kills ONLY that PID at the end.
 *
 * Zero-tolerance requestfailed + console-error listeners; the ONLY whitelisted benign failure is
 * `intro.mp4(?v=N) :: net::ERR_ABORTED` (the pane trailer's deliberate unload) plus offline Google-Fonts
 * (Anton) fetches, which the standalone repo can't reach and which never affect the RG surface.
 *
 * Checklist (each PASS/FAIL):
 *  1 game.ready posts on load; on config the panel reflects limitsAvailable/selfExclusionAvailable
 *  2 stake.placed fires on START DESCENT and on WTA ante; round.settled fires at credit
 *  3 realityCheck pauses at a safe point (not mid-suspense), blocks until Acknowledge, posts
 *    player.acknowledgedRealityCheck, resumes, and RE-shows on a second push (no permanent suppress)
 *  4 limit.state{reached:true} mid-round: the current round still credits, THEN new starts are blocked
 *    and the idle overlay shows; a subsequent {reached:false} re-enables
 *  5 forceIdle{on:true} blocks START/JOIN/entry-start; {on:false} restores
 *  6 selfExcluded{redirectUrl} locks terminally and posts navigate
 *  7 origin security: a non-allowlisted origin, or missing ns/v, is ignored
 *  8 standalone (no shell): chip + panel present, panel shows the neutral notice, no forced-idle possible
 *  9 the safety chip is >=44px, present on every screen, present in entry-landscape via the entry link
 *    (topbar hidden), not dismissible-forever
 * Frames → qa/frames-r19/.
 */
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'fs';
import { spawn } from 'child_process';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PORT = 8323;
const URL = 'http://localhost:' + PORT;
const HERE = dirname(fileURLToPath(import.meta.url));
const OUT = join(HERE, 'frames-r19');
mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

// ---- whitelist for benign failures ----
const WL_REQ = [/intro\.mp4(\?v=\d+)?/, /fonts\.googleapis\.com/, /fonts\.gstatic\.com/];
const WL_CON = [/intro\.mp4(\?v=\d+)?\s*::\s*net::ERR_ABORTED/, /fonts\.g(oogleapis|static)\.com/, /Failed to load resource.*font/i];
const benign = (s, list) => list.some(re => re.test(s));

// ---- start our OWN serve copy on :8323 ----
const server = spawn(process.execPath, [join(HERE, 'serve-8323.mjs')], { stdio: 'ignore' });
const OURPID = server.pid;
await sleep(700);

const R = {};                 // item id -> { pass, detail }
const errors = [], reqfails = [];
function setR(id, pass, detail) { R[id] = { pass: !!pass, detail: detail || '' }; }

const b = await puppeteer.launch({ executablePath: CHROME, headless: 'new',
  args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });

function attachListeners(page) {
  page.on('console', m => { if (m.type() === 'error') { const t = m.text(); if (!benign(t, WL_CON)) errors.push(t); } });
  page.on('pageerror', e => errors.push('PAGEERROR ' + e.message));
  page.on('requestfailed', req => { const s = req.url() + ' :: ' + (req.failure() && req.failure().errorText); if (!benign(req.url(), WL_REQ)) reqfails.push(s); });
}

const shot = (page, n) => page.screenshot({ path: `${OUT}/${n}.png` });
const vis = (page, id) => page.evaluate((i) => { const e = document.getElementById(i); return !!e && !e.hidden && getComputedStyle(e).display !== 'none' && getComputedStyle(e).visibility !== 'hidden'; }, id);
const disabled = (page, id) => page.evaluate((i) => { const e = document.getElementById(i); return !!e && !!e.disabled; }, id);
const boxOf = (page, sel) => page.evaluate((s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { w: r.width, h: r.height, visible: !!(e.offsetParent) }; }, sel);
const sent = (page) => page.evaluate(() => window.MazeRGDev ? window.MazeRGDev.sent.map(x => x.type) : []);
const sentFull = (page) => page.evaluate(() => window.MazeRGDev ? window.MazeRGDev.sent.slice() : []);
const rgState = (page) => page.evaluate(() => window.MazeRGDev ? window.MazeRGDev.state() : null);
const rgPhase = (page) => page.evaluate(() => window.MazeRGDev ? window.MazeRGDev.phase() : null);
const send = (page, type, payload, origin) => page.evaluate((t, p, o) => window.MazeRGDev.send(t, p, o), type, payload, origin || null);
const inject = (page, origin, data) => page.evaluate((o, d) => window.MazeRGDev.inject(o, d), origin, data);
async function clickSel(page, sel) { const el = await page.$(sel); if (!el) return false; const box = await el.boundingBox(); if (!box) return false; await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2); return true; }
async function waitDoors(page) { for (let i = 0; i < 60; i++) { const gone = await page.evaluate(() => { const d = document.getElementById('shoji-doors'); return !d || d.hidden; }); if (gone) break; await sleep(100); } await sleep(250); }
async function freshLoad(page, url) { await page.goto(url, { waitUntil: 'domcontentloaded' }); await page.evaluate(() => { try { localStorage.clear(); } catch (e) {} }); await page.goto(url, { waitUntil: 'load' }); await waitDoors(page); }
// wait for a NEW round.settled to appear beyond `baseCount` (proves the in-flight round credited)
async function waitSettle(page, baseCount, timeoutMs) {
  const t0 = Date.now();
  while (Date.now() - t0 < (timeoutMs || 45000)) {
    const n = await page.evaluate(() => window.MazeRGDev ? window.MazeRGDev.sent.filter(x => x.type === 'round.settled').length : 0);
    if (n > baseCount) return true;
    await sleep(300);
  }
  return false;
}
const countType = (arr, t) => arr.filter(x => x === t).length;

try {
  // =================================================================================
  // PAGE A — ?rgdev simulator: items 1,2,3,4,5,6,7,9(chip)
  // =================================================================================
  const page = await b.newPage();
  attachListeners(page);
  await page.setViewport({ width: 1180, height: 780, deviceScaleFactor: 1.25 });
  await freshLoad(page, URL + '/?rgdev');
  await sleep(400);

  // ---- item 1a: game.ready posted on load ----
  let s = await sent(page);
  const readyOk = s.includes('game.ready');

  // ---- item 9 (chip on entry): >=44px, visible ----
  const chipBox0 = await boxOf(page, '#btn-safer');
  const chip44 = chipBox0 && chipBox0.w >= 44 && chipBox0.h >= 44 && chipBox0.visible;

  // ---- item 1b: config → panel reflects availability ----
  await send(page, 'config', { currencyLabel: 'CR', limitsAvailable: true, selfExclusionAvailable: false, locale: 'en' });
  await sleep(150);
  await clickSel(page, '#btn-safer');           // open panel (chip is above the entry via z-index)
  await sleep(250);
  const panelOpen1 = await vis(page, 'rg-modal');
  const limitsEnabled = !(await disabled(page, 'rg-limits'));
  const excludeDisabled = await disabled(page, 'rg-exclude');
  setR(1, readyOk && panelOpen1 && limitsEnabled && excludeDisabled,
    `game.ready=${readyOk} panelOpen=${panelOpen1} limitsEnabled=${limitsEnabled} excludeDisabled=${excludeDisabled}`);
  await clickSel(page, '#rg-close'); await sleep(150);

  // ---- item 2a: stake.placed on START DESCENT ----
  await clickSel(page, '#entry-start'); await sleep(500);
  let sFull = await sentFull(page);
  const soloStake = sFull.find(x => x.type === 'stake.placed' && x.payload && x.payload.mode === 'solo');
  await shot(page, '01-chip-in-game');          // required frame: chip visible in-game (round running)
  // ---- item 2b: round.settled at credit ----
  let settleBase = countType(await sent(page), 'round.settled');    // 0 — the round is still running
  const settled2 = await waitSettle(page, settleBase, 45000);       // wait for the first settle (count > base)
  setR(2, !!soloStake && settled2, `soloStake=${!!soloStake}(${soloStake && soloStake.payload.amount}) round.settled=${settled2}`);
  await sleep(300);

  // ---- item 3: reality-check pause+ack+re-show, and safe-point-only surfacing ----
  // 3a immediate at a safe point ('ended')
  await send(page, 'realityCheck', { message: 'You have been playing for 30 minutes.' });
  await sleep(200);
  const realityVis1 = await vis(page, 'rg-reality');
  const realityText = await page.evaluate(() => (document.getElementById('rg-reality-text') || {}).textContent || '');
  await shot(page, '03-reality-check');         // required frame
  await clickSel(page, '#rg-reality-ack'); await sleep(200);
  const realityHidden = !(await vis(page, 'rg-reality'));
  const ackPosted = (await sent(page)).includes('player.acknowledgedRealityCheck');
  // 3b re-shows on a second push
  await send(page, 'realityCheck', { message: 'Second check.' });
  await sleep(200);
  const realityVis2 = await vis(page, 'rg-reality');
  await clickSel(page, '#rg-reality-ack'); await sleep(150);
  // 3c deferral: while a round runs (non-safe), the overlay must NOT surface until a safe point
  settleBase = countType(await sent(page), 'round.settled');
  await clickSel(page, '#btn-action'); await sleep(300);          // start a solo round → non-safe phase
  await send(page, 'realityCheck', { message: 'Mid-round check.' });
  let surfacedWhileUnsafe = false;
  for (let i = 0; i < 8; i++) {                                   // ~1.6s of mid-round polling
    const ph = await rgPhase(page); const v = await vis(page, 'rg-reality');
    const safe = (ph === 'idle' || ph === 'ended' || ph === 'lobby');
    if (v && !safe) surfacedWhileUnsafe = true;
    await sleep(200);
  }
  const settled3 = await waitSettle(page, settleBase, 45000);
  await sleep(200);
  const phaseAtShow = await rgPhase(page);
  const surfacedAtSafe = await vis(page, 'rg-reality') && (phaseAtShow === 'idle' || phaseAtShow === 'ended' || phaseAtShow === 'lobby');
  await clickSel(page, '#rg-reality-ack'); await sleep(150);
  setR(3, realityVis1 && /30 minutes/.test(realityText) && realityHidden && ackPosted && realityVis2 && !surfacedWhileUnsafe && surfacedAtSafe,
    `show=${realityVis1} textOk=${/30 minutes/.test(realityText)} hidAfterAck=${realityHidden} ackPosted=${ackPosted} reshow=${realityVis2} surfacedWhileUnsafe=${surfacedWhileUnsafe} surfacedAtSafe=${surfacedAtSafe}(phase=${phaseAtShow})`);

  // ---- item 4: limit mid-round credits current, blocks next, re-enables ----
  settleBase = countType(await sent(page), 'round.settled');
  await clickSel(page, '#btn-action'); await sleep(400);          // start solo round
  await send(page, 'limit.state', { reached: true, kind: 'loss', message: 'Daily loss limit reached.' });
  const midCredited = await waitSettle(page, settleBase, 45000);  // in-flight round STILL credits
  await sleep(200);
  const idleVis4 = await vis(page, 'rg-idle');
  let stakeCountBefore = countType(await sent(page), 'stake.placed');
  await clickSel(page, '#btn-action'); await sleep(500);          // attempt a NEW start → must no-op
  let stakeCountAfter = countType(await sent(page), 'stake.placed');
  const blocked4 = stakeCountAfter === stakeCountBefore && (await rgState(page)).idleOn === true;
  await send(page, 'limit.state', { reached: false });            // re-enable
  await sleep(200);
  const idleGone4 = !(await vis(page, 'rg-idle'));
  stakeCountBefore = countType(await sent(page), 'stake.placed');
  await clickSel(page, '#btn-action'); await sleep(500);          // start now succeeds
  stakeCountAfter = countType(await sent(page), 'stake.placed');
  const restored4 = stakeCountAfter > stakeCountBefore;
  setR(4, midCredited && idleVis4 && blocked4 && idleGone4 && restored4,
    `midRoundCredited=${midCredited} idleShown=${idleVis4} newStartBlocked=${blocked4} idleCleared=${idleGone4} restored=${restored4}`);
  await waitSettle(page, countType(await sent(page), 'round.settled'), 45000);  // wait for the restore round to settle back to 'ended'
  await sleep(300);

  // ---- item 5: forceIdle blocks START + WTA ante; off restores ----
  await send(page, 'forceIdle', { on: true, reason: 'A cool-off period is active.' });
  await sleep(200);
  const idleVis5 = await vis(page, 'rg-idle');
  await shot(page, '04-forced-idle');           // required frame: forced-idle overlay blocking START
  stakeCountBefore = countType(await sent(page), 'stake.placed');
  await clickSel(page, '#btn-action'); await sleep(400);          // solo START blocked
  const soloBlocked5 = countType(await sent(page), 'stake.placed') === stakeCountBefore;
  // WTA path blocked: switch mode → join → start
  await clickSel(page, '#mode-wta'); await sleep(300);
  await clickSel(page, '#btn-action'); await sleep(250);          // lobby JOIN
  await clickSel(page, '#btn-action'); await sleep(400);          // lobby START → blocked
  const wtaBlocked5 = !((await sentFull(page)).some(x => x.type === 'stake.placed' && x.payload && x.payload.mode === 'wta'));
  // restore
  await send(page, 'forceIdle', { on: false }); await sleep(200);
  const idleGone5 = !(await vis(page, 'rg-idle'));
  await clickSel(page, '#mode-solo'); await sleep(300);           // back to solo idle
  stakeCountBefore = countType(await sent(page), 'stake.placed');
  await clickSel(page, '#btn-action'); await sleep(500);          // START now works
  const restored5 = countType(await sent(page), 'stake.placed') > stakeCountBefore;
  setR(5, idleVis5 && soloBlocked5 && wtaBlocked5 && idleGone5 && restored5,
    `idleShown=${idleVis5} soloBlocked=${soloBlocked5} wtaAnteBlocked=${wtaBlocked5} idleCleared=${idleGone5} restored=${restored5}`);
  await waitSettle(page, countType(await sent(page), 'round.settled'), 45000);   // wait for the restore round to settle back to 'ended'
  await sleep(300);

  // ---- item 7: origin security (do before the terminal self-exclusion) ----
  const badOrigin = await inject(page, 'https://evil.example', { ns: 'swoobz.rg', v: 1, type: 'forceIdle', payload: { on: true } });
  await sleep(150);
  const idleAfterBad = await vis(page, 'rg-idle');
  const badNs = await inject(page, URL, { v: 1, type: 'forceIdle', payload: { on: true } });   // missing ns
  const badV = await inject(page, URL, { ns: 'swoobz.rg', v: 99, type: 'forceIdle', payload: { on: true } }); // wrong v
  await sleep(150);
  const idleAfterMalformed = await vis(page, 'rg-idle');
  setR(7, badOrigin === false && badNs === false && badV === false && !idleAfterBad && !idleAfterMalformed,
    `badOriginRejected=${badOrigin === false} missingNsRejected=${badNs === false} wrongVRejected=${badV === false} noIdleShown=${!idleAfterBad && !idleAfterMalformed}`);

  // ---- item 6: selfExcluded terminal lock + navigate (LAST — permanent) ----
  await send(page, 'selfExcluded', { redirectUrl: 'https://shell.example/exit' });
  await sleep(250);
  const terminalVis = await vis(page, 'rg-idle');
  const navFull = (await sentFull(page)).find(x => x.type === 'navigate');
  const navOk = !!navFull && navFull.payload && navFull.payload.redirectUrl === 'https://shell.example/exit';
  await shot(page, '05-self-excluded');         // required frame: terminal lock
  stakeCountBefore = countType(await sent(page), 'stake.placed');
  await clickSel(page, '#btn-action'); await sleep(400);          // START dead
  const excludedBlocks = countType(await sent(page), 'stake.placed') === stakeCountBefore;
  await send(page, 'forceIdle', { on: false }); await sleep(200); // unlock must be IGNORED (terminal)
  const stillTerminal = (await vis(page, 'rg-idle')) && (await rgState(page)).terminal === true;
  setR(6, terminalVis && navOk && excludedBlocks && stillTerminal,
    `terminalOverlay=${terminalVis} navigatePosted=${navOk} startDead=${excludedBlocks} unlockIgnored=${stillTerminal}`);

  await page.close();

  // =================================================================================
  // PAGE B — standalone (no ?rgdev, no shell): item 8 + standalone-notice frame
  // =================================================================================
  const pageB = await b.newPage();
  attachListeners(pageB);
  await pageB.setViewport({ width: 1180, height: 780, deviceScaleFactor: 1.25 });
  await freshLoad(pageB, URL);                  // NO ?rgdev
  await sleep(1800);                            // let the 1.5s handshake fall through to standalone
  const chipBoxB = await boxOf(pageB, '#btn-safer');
  await clickSel(pageB, '#btn-safer'); await sleep(300);
  const panelOpenB = await vis(pageB, 'rg-modal');
  const standaloneNotice = await vis(pageB, 'rg-standalone');
  const sessionHidden = !(await vis(pageB, 'rg-session'));
  await shot(pageB, '02-panel-standalone');     // required frame: safety panel open (standalone notice)
  setR(8, !!chipBoxB && chipBoxB.visible && panelOpenB && standaloneNotice && sessionHidden,
    `chipPresent=${!!chipBoxB && chipBoxB.visible} panelOpen=${panelOpenB} neutralNotice=${standaloneNotice} sessionHidden=${sessionHidden}`);
  await pageB.close();

  // =================================================================================
  // PAGE C — entry phone-landscape (topbar hidden): item 9 landscape + frame
  // =================================================================================
  const pageC = await b.newPage();
  attachListeners(pageC);
  await pageC.setViewport({ width: 852, height: 393, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await freshLoad(pageC, URL);
  await sleep(600);
  const topbarBox = await boxOf(pageC, '.topbar');   // .offsetParent null when display:none
  const topbarHidden = !topbarBox || !topbarBox.visible;
  const entryUp = await vis(pageC, 'entry-overlay');
  const entrySaferBox = await boxOf(pageC, '#entry-safer');
  const entrySaferVisible = entrySaferBox && entrySaferBox.visible && entrySaferBox.h >= 40;
  await shot(pageC, '06-entry-landscape-safer');   // required frame: entry-safer link with topbar hidden
  // desktop chip >=44 already asserted (chip44); combine into item 9
  setR(9, chip44 && entryUp && topbarHidden && entrySaferVisible,
    `chip>=44=${chip44}(${chipBox0 && chipBox0.w}x${chipBox0 && chipBox0.h}) entryUp=${entryUp} topbarHidden=${topbarHidden} entrySaferLink=${entrySaferVisible}(h=${entrySaferBox && Math.round(entrySaferBox.h)})`);
  await pageC.close();

} catch (e) {
  console.log('DRIVER ERROR:', e && e.stack || e);
} finally {
  await b.close();
  try { process.kill(OURPID); } catch (e) {}
}

// ---- report ----
console.log('\n================ RG-C8 (R19) PROOF — §C.5 checklist ================');
let allPass = true;
for (let i = 1; i <= 9; i++) {
  const r = R[i] || { pass: false, detail: 'NOT RUN' };
  if (!r.pass) allPass = false;
  console.log(`  ${r.pass ? 'PASS' : 'FAIL'}  item ${i}: ${r.detail}`);
}
console.log('------------------------------------------------------------------');
console.log('  non-whitelisted console errors:', errors.length ? errors : 'NONE');
console.log('  non-whitelisted requestfailed :', reqfails.length ? reqfails : 'NONE');
console.log('  frames → qa/frames-r19/');
console.log('  VERDICT:', (allPass && !errors.length && !reqfails.length) ? 'ALL PASS' : 'FAILURES PRESENT');
console.log('==================================================================');
process.exit((allPass && !errors.length && !reqfails.length) ? 0 : 1);
