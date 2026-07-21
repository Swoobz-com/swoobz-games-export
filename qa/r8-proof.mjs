// R8 season-register entry proof: (a) restyled entry + full-shell crop, (b) active-chip cyan accent,
// (c) Anton font loaded check, (d) path b: chip 5 -> START DESCENT -> intro -> Escape -> round auto-starts,
// (e) single Escape -> idle playable game, no round (driver contract).
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'fs';
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const OUT = process.argv[2] || 'frames-r8';
mkdirSync(OUT, { recursive: true });
const launch = () => puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const vis = (page, id) => page.evaluate((i) => { const e = document.getElementById(i); return !!e && !e.hidden && getComputedStyle(e).display !== 'none'; }, id);
const txt = (page, id) => page.evaluate((i) => { const e = document.getElementById(i); return e ? e.textContent.trim() : null; }, id);

let b = await launch(); let page = await b.newPage();
await page.setViewport({ width: 1180, height: 780, deviceScaleFactor: 1.5 });
await page.goto('http://localhost:8178', { waitUntil: 'load' });
await new Promise(r => setTimeout(r, 1200));   // let Anton + procedural loop settle
await page.screenshot({ path: `${OUT}/a-entry-full.png` });
const shell = await page.$('.entry-shell');
if (shell) await shell.screenshot({ path: `${OUT}/a-entry-shell.png` });

// Anton loaded + computed style probes
const probe = await page.evaluate(() => {
  const w = document.querySelector('.entry-wordmark');
  const cta = document.getElementById('entry-start');
  const kanji = document.querySelector('.entry-kanji');
  const cine = document.querySelector('.entry-cine');
  const cs = getComputedStyle(w);
  return {
    antonReady: document.fonts ? document.fonts.check('40px Anton') : 'no-fonts-api',
    wordmarkFont: cs.fontFamily, wordmarkSize: cs.fontSize, wordmarkColor: cs.color,
    ctaBg: getComputedStyle(cta).backgroundColor, ctaColor: getComputedStyle(cta).color,
    kanjiChar: kanji ? kanji.textContent : null, kanjiColor: kanji ? getComputedStyle(kanji).color : null,
    cineBorder: cine ? getComputedStyle(cine).borderColor : null,
    cap: document.querySelector('.entry-cine-cap') ? document.querySelector('.entry-cine-cap').textContent : null,
  };
});
console.log('(probe)', JSON.stringify(probe));

// active-chip: click the 20 chip -> should get cyan active accent
await (await page.$('.entry-chip[data-bet="2000"]')).click();
await new Promise(r => setTimeout(r, 250));
if (shell) await shell.screenshot({ path: `${OUT}/b-active-chip20.png` });
const chipState = await page.evaluate(() => {
  const c = document.querySelector('.entry-chip[data-bet="2000"]');
  const cs = getComputedStyle(c);
  return { active: c.classList.contains('is-active'), color: cs.color, border: cs.borderColor, bg: cs.backgroundColor };
});
console.log('(active chip 20)', JSON.stringify(chipState), '| stake=', await txt(page, 'entry-stake'));

// path b: reset to 5 then START DESCENT -> intro -> Escape -> round
await (await page.$('.entry-chip[data-bet="500"]')).click();
const betAfterChip = await txt(page, 'entry-stake');
await (await page.$('#entry-start')).click();
await new Promise(r => setTimeout(r, 1500));
const introUp = await vis(page, 'intro-overlay');
await page.screenshot({ path: `${OUT}/c1-intro.png` });
await page.keyboard.press('Escape');
await new Promise(r => setTimeout(r, 1100));
await page.screenshot({ path: `${OUT}/c2-round.png` });
console.log('(path b) chip set stake:', betAfterChip, '| intro played:', introUp, '| after skip bet-val:', await txt(page, 'bet-val'), '| entry hidden:', !(await vis(page, 'entry-overlay')), '| round active(turn-status):', await vis(page, 'turn-status'));
await b.close();

// single-Escape driver contract: Escape at 600ms -> idle, no round
b = await launch(); page = await b.newPage();
await page.setViewport({ width: 1180, height: 780, deviceScaleFactor: 1.5 });
await page.goto('http://localhost:8178', { waitUntil: 'load' });
await new Promise(r => setTimeout(r, 600));
await page.keyboard.press('Escape');
await new Promise(r => setTimeout(r, 500));
await page.screenshot({ path: `${OUT}/d-escape-idle.png` });
console.log('(escape contract) entry hidden:', !(await vis(page, 'entry-overlay')), '| intro hidden:', !(await vis(page, 'intro-overlay')), '| round active(turn-status):', await vis(page, 'turn-status'), '(false = no round, correct)');
await b.close();

// mobile viewport capture
b = await launch(); page = await b.newPage();
await page.setViewport({ width: 412, height: 820, deviceScaleFactor: 2 });
await page.goto('http://localhost:8178', { waitUntil: 'load' });
await new Promise(r => setTimeout(r, 1100));
await page.screenshot({ path: `${OUT}/e-mobile.png` });
console.log('(mobile) entry visible:', await vis(page, 'entry-overlay'));
await b.close();
console.log('DONE');
