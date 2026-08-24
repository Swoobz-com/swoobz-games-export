/**
 * _qa-phases.mjs — the HAUL card in every phase it can be in, at phone size.
 * Not part of the build (gitignored via `**\/_qa-*.mjs`).
 *
 * The ladder has four states a player will actually meet — before the bet,
 * mid-climb, busted, banked — and three of them are reachable only by playing.
 * Each is captured as its own PNG so they can be judged side by side rather
 * than one at a time through a live run.
 */
import puppeteer from 'puppeteer-core';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const PORT = process.argv[2] || '5188';
const OUT = process.argv[3] || 'shots-phases';
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await puppeteer.launch({
  executablePath: CHROME, headless: true,
  args: ['--no-sandbox', '--disable-lcd-text', '--force-color-profile=srgb', '--hide-scrollbars'],
});
const page = await browser.newPage();
await page.setViewport({ width: 412, height: 915, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
const cdp = await page.createCDPSession();
await cdp.send('Emulation.setEmulatedMedia', {
  features: [{ name: 'hover', value: 'none' }, { name: 'pointer', value: 'coarse' }],
});
await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'load' });
await sleep(700);
mkdirSync(OUT, { recursive: true });

const SET = (phase) => `(() => {
  const S = SwoobahGame.state(), R = SwoobahRound, M = SwoobahMath;
  S.paused = true;
  SwoobahUI.cancelMotes();
  const r = S.round;
  r.wagerLamports = 10000000n;
  r.profile = 'medium';
  if ('${phase}' === 'idle') { r.phase = { kind: 'bet-entry' }; r.rung = 0; r.outcome = null; }
  if ('${phase}' === 'live') { r.phase = { kind: 'active' }; r.rung = 23; r.survived = 100000; r.outcome = null; }
  if ('${phase}' === 'bust') {
    r.rung = 23;
    r.outcome = { won: false, rung: 23, multiplierBps: 0n, payoutLamports: 0n, wagerLamports: r.wagerLamports, cappedOut: false, forced: false };
    r.survived = 23; r.phase = { kind: 'settled', outcome: r.outcome };
  }
  if ('${phase}' === 'banked') {
    r.rung = 23;
    const mul = M.multiplierBps(23, r.profile);
    r.outcome = { won: true, rung: 23, multiplierBps: mul, payoutLamports: M.settleLamports(r.wagerLamports, mul), wagerLamports: r.wagerLamports, cappedOut: false, forced: false };
    r.phase = { kind: 'settled', outcome: r.outcome };
  }
  SwoobahUI.render();
  return [...document.querySelectorAll('.rung')].map((e) => e.className + '  [' +
    e.querySelector('.x').textContent + '] [' + e.querySelector('.t').textContent + '] [' +
    e.querySelector('.v').textContent + ']');
})()`;

for (const phase of ['idle', 'live', 'bust', 'banked']) {
  const rows = await page.evaluate(SET(phase));
  await sleep(250);
  const card = await page.$('#ladder');
  const box = await card.evaluateHandle((e) => e.closest('.card'));
  await box.asElement().screenshot({ path: join(OUT, `haul-${phase}.png`) });
  console.log(`\n  ${phase.toUpperCase()}`);
  rows.forEach((r) => console.log('    ' + r));
}

await browser.close();
writeFileSync(join(OUT, 'ok.txt'), 'captured\n');
