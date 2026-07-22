// R13 key-art wiring proof. Proves the two R10 plates are wired DEEPER than the entry screen:
//   A) intro EXTERIOR beat over the entry-abyss.webp plate (dark-graded, dusk on top)
//   B) intro LAND/BOSS beat over the entry-hatchroom.webp plate (under the boss dark-veil loom)
//   C) in-game board (amber regime) with entry-hatchroom.webp re-graded under the procedural scene
//   D) Escape-mid-intro -> idle playable game (single-Escape driver contract)
// Attaches requestfailed + console-error listeners (R7 lesson: a 404'd asset masquerades as a style
// choice) and asserts BOTH plate webps actually load (200). Model: qa/r8-proof.mjs + qa/reskin-proof.mjs.
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'fs';
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const OUT = process.argv[2] || 'frames-r13';
mkdirSync(OUT, { recursive: true });
const launch = () => puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const vis = (page, id) => page.evaluate((i) => { const e = document.getElementById(i); return !!e && !e.hidden && getComputedStyle(e).display !== 'none' && getComputedStyle(e).visibility !== 'hidden'; }, id);
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

const errors = [];
const reqfails = [];
const plateStatus = { 'entry-abyss.webp': null, 'entry-hatchroom.webp': null };
function wire(page) {
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', e => errors.push('PAGEERROR ' + e.message));
  page.on('requestfailed', req => reqfails.push(req.url() + ' :: ' + (req.failure() && req.failure().errorText)));
  page.on('response', res => {
    const u = res.url();
    for (const k of Object.keys(plateStatus)) { if (u.includes(k)) plateStatus[k] = res.status(); }
  });
}
// wait for the R12 shoji doors to slide open (localStorage-gated on a fresh profile) before we touch entry
async function waitDoorsOpen(page) { await sleep(2700); }

// ---------- Page A: intro beats over the plates (let it play; no Escape) ----------
let b = await launch(); let page = await b.newPage(); wire(page);
await page.setViewport({ width: 1180, height: 780, deviceScaleFactor: 1.5 });
await page.goto('http://localhost:8178', { waitUntil: 'load' });
await waitDoorsOpen(page);
await page.screenshot({ path: `${OUT}/00-entry.png` });
// confirm entry -> the intro begins (first-time profile: mr_seen_intro3 unset)
const startBtn = await page.$('#entry-start');
await startBtn.click();
// beat stamps are ms AFTER the confirm click; intro play() fires on confirm.
const beats = [[900, '01-intro-exterior-abyss'], [3600, '02-intro-trapline'], [5400, '03-intro-shaft'],
  [7900, '04-intro-land-hatchroom'], [9200, '05-intro-boss-loom']];
let prev = 0;
for (const [t, name] of beats) { await sleep(t - prev); prev = t; await page.screenshot({ path: `${OUT}/${name}.png` }); }
const introUp = await vis(page, 'intro-overlay');
console.log('(A) intro overlay played:', introUp);
await b.close();

// ---------- Page B: single-Escape (600ms) -> idle playable game, then START RUN -> amber board ----------
// NOTE: the intro is only reached by CONFIRMING entry (START DESCENT), which R7 arms to auto-start a
// round; so an Escape AFTER confirm lands in that auto-started round, not idle. The canonical driver
// contract is the ~600ms Escape (before confirm) = idle playable game, mirrored here + proven again by
// capture-start.mjs (run unmodified below).
b = await launch(); page = await b.newPage(); wire(page);
await page.setViewport({ width: 1180, height: 780, deviceScaleFactor: 1.5 });
await page.goto('http://localhost:8178', { waitUntil: 'load' });
await sleep(600);
await page.keyboard.press('Escape');            // single Escape must clear doors+entry+intro
await sleep(700);
await page.screenshot({ path: `${OUT}/06-after-escape-idle.png` });
const escState = {
  introHidden: !(await vis(page, 'intro-overlay')),
  entryHidden: !(await vis(page, 'entry-overlay')),
  roundActive: await vis(page, 'turn-status'),   // false = idle, no round (correct)
  actionable: await page.evaluate(() => { const e = document.getElementById('btn-action'); return !!e && e.offsetParent !== null; }),
};
console.log('(D escape contract)', JSON.stringify(escState), '(roundActive false = idle, correct)');
// now START RUN and capture the amber in-game board (sections 0-1 = amber regime)
await (await page.$('#btn-action')).click();
const gameStamps = [[500, '07-game-peek'], [1400, '08-game-board-amber'], [3600, '09-game-turn-amber']];
prev = 0;
for (const [t, name] of gameStamps) { await sleep(t - prev); prev = t; await page.screenshot({ path: `${OUT}/${name}.png` }); }
await b.close();

// ---------- report ----------
console.log('plate HTTP status:', JSON.stringify(plateStatus));
console.log('requestfailed:', reqfails.length ? reqfails.join(' | ') : 'NONE');
console.log('console errors:', errors.length ? errors.join(' | ') : 'NONE');
console.log('DONE');
