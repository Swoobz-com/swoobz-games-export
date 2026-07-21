// R7 stake-first entry proof: (a) entry+cinematic on fresh load, (b) preset 5 -> START DESCENT -> intro
// -> Escape -> round auto-starts at BET 5.00, (c) single Escape at ~600ms -> idle playable game, no round.
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'fs';
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const OUT = process.argv[2] || 'frames-r7';
mkdirSync(OUT, { recursive: true });
const launch = () => puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const vis = (page, id) => page.evaluate((i) => { const e = document.getElementById(i); return !!e && !e.hidden && getComputedStyle(e).display !== 'none'; }, id);
const txt = (page, id) => page.evaluate((i) => { const e = document.getElementById(i); return e ? e.textContent.trim() : null; }, id);

let b = await launch(); let page = await b.newPage();
await page.setViewport({ width: 1180, height: 780, deviceScaleFactor: 1.5 });
await page.goto('http://localhost:8178', { waitUntil: 'load' });
await new Promise(r => setTimeout(r, 900));
await page.screenshot({ path: `${OUT}/a-entry.png` });
console.log('(a) entry visible:', await vis(page, 'entry-overlay'), '| cinematic pane visible:', await vis(page, 'entry-cine'), '| stake shown:', await txt(page, 'entry-stake'));

await (await page.$('.entry-chip[data-bet="500"]')).click();
const betAfterChip = await txt(page, 'entry-stake');
await (await page.$('#entry-start')).click();
await new Promise(r => setTimeout(r, 1500));
const introUp = await vis(page, 'intro-overlay');
await page.screenshot({ path: `${OUT}/b1-intro.png` });
await page.keyboard.press('Escape');
await new Promise(r => setTimeout(r, 1100));
await page.screenshot({ path: `${OUT}/b2-round.png` });
console.log('(b) chip set stake:', betAfterChip, '| intro played:', introUp, '| after skip bet-val:', await txt(page, 'bet-val'), '| entry hidden:', !(await vis(page, 'entry-overlay')), '| intro hidden:', !(await vis(page, 'intro-overlay')), '| round active(turn-status):', await vis(page, 'turn-status'));
await b.close();

b = await launch(); page = await b.newPage();
await page.setViewport({ width: 1180, height: 780, deviceScaleFactor: 1.5 });
await page.goto('http://localhost:8178', { waitUntil: 'load' });
await new Promise(r => setTimeout(r, 600));
await page.keyboard.press('Escape');
await new Promise(r => setTimeout(r, 500));
await page.screenshot({ path: `${OUT}/c-escape-idle.png` });
console.log('(c) entry hidden:', !(await vis(page, 'entry-overlay')), '| intro hidden:', !(await vis(page, 'intro-overlay')), '| btn-action:', JSON.stringify(await txt(page, 'btn-action')), '| round active(turn-status):', await vis(page, 'turn-status'), '(false = no round, correct)');
await b.close();
console.log('DONE');
