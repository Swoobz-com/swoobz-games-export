/* R11 difficulty live proof — entry selector, HARD round, fairness row, persistence, NORMAL round.
 * Run: node qa/r11-diff-proof.mjs  (server must be on :8178). Writes frames to qa/frames-r11/.
 */
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'fs';
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const OUT = 'frames-r11';
mkdirSync(OUT, { recursive: true });
const wait = (ms) => new Promise(r => setTimeout(r, ms));

const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new',
  args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage();
await page.setViewport({ width: 1180, height: 780, deviceScaleFactor: 1.5 });
const shot = (n) => page.screenshot({ path: `${OUT}/${n}.png` });
const read = (sel) => page.evaluate((s) => { const e = document.querySelector(s); return e ? (e.textContent || '').trim() : '(none)'; }, sel);
const activePill = () => page.evaluate(() => { const e = document.querySelector('.entry-diff-opt.is-active'); return e ? e.getAttribute('data-diff') : '(none)'; });

// fresh profile: clear storage so we start with the default (NORMAL) + unseen intro
await page.goto('http://localhost:8178', { waitUntil: 'load' });
await page.evaluate(() => { try { localStorage.clear(); } catch (e) {} });
await page.reload({ waitUntil: 'load' });
await wait(700);

// 1) entry screen shows the difficulty selector, NORMAL pre-selected
console.log('[1] entry visible:', await page.evaluate(() => !document.getElementById('entry-overlay').hidden));
console.log('    default active pill:', await activePill(), '| copy:', await read('#entry-diff-copy'), '| rtp line:', await read('.entry-diff-rtp'));
await shot('01-entry-normal-default');

// 2) pick HARD + stake 5 + skip intro, then START DESCENT
await page.evaluate(() => document.querySelector('.entry-diff-opt[data-diff="hard"]').click());
await wait(150);
console.log('[2] after HARD click, active pill:', await activePill(), '| copy:', await read('#entry-diff-copy'),
  '| persisted:', await page.evaluate(() => { try { return localStorage.getItem('mr_difficulty'); } catch (e) { return null; } }));
await page.evaluate(() => document.querySelector('.entry-chip[data-bet="500"]').click());   // stake 5
await page.evaluate(() => { const c = document.getElementById('entry-skip-check'); if (c && !c.checked) c.click(); }); // skip intro
await shot('02-entry-hard-selected');
await page.evaluate(() => document.getElementById('entry-start').click());                    // START DESCENT
await wait(2600);                                                                              // let the round run in

// 3) running HARD round — rail label + traps
console.log('[3] rail label:', await read('#rail-diff'), '| entry hidden:', await page.evaluate(() => document.getElementById('entry-overlay').hidden));
await shot('03-hard-round-running');

// 4) fairness modal Difficulty row shows HARD
await page.evaluate(() => document.getElementById('rail-fair-info').click());
await wait(400);
console.log('[4] fair-diff row:', await read('#fair-diff'));
await shot('04-fair-modal-hard');
await page.keyboard.press('Escape'); await wait(300);

// 5) reload → selector remembers HARD (localStorage persistence)
await page.reload({ waitUntil: 'load' }); await wait(700);
console.log('[5] after reload, active pill:', await activePill(), '| rail label:', await read('#rail-diff'));
await shot('05-reload-remembers-hard');

// 6) set NORMAL → start a round → it plays
await page.evaluate(() => document.querySelector('.entry-diff-opt[data-diff="normal"]').click());
await wait(120);
console.log('[6] after NORMAL click, active pill:', await activePill(), '| persisted:', await page.evaluate(() => { try { return localStorage.getItem('mr_difficulty'); } catch (e) { return null; } }));
await page.evaluate(() => { const c = document.getElementById('entry-skip-check'); if (c && !c.checked) c.click(); });
await page.evaluate(() => document.getElementById('entry-start').click());
await wait(2600);
console.log('    normal round rail label:', await read('#rail-diff'), '| entry hidden:', await page.evaluate(() => document.getElementById('entry-overlay').hidden));
await shot('06-normal-round-running');

await browser.close();
console.log('DONE — frames in qa/' + OUT + '/');
