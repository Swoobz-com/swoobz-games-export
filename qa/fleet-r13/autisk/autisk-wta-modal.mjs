import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'fs';
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const OUT = 'frames-extra';
mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const errors = []; const reqfails = [];
function wire(page) {
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('requestfailed', req => reqfails.push(req.url()));
}
const b = await puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const page = await b.newPage();
wire(page);
await page.setViewport({ width: 1280, height: 900, deviceScaleFactor: 1 });
await page.goto('http://localhost:8303', { waitUntil: 'load' });
await sleep(2700);
await page.keyboard.press('Escape');
await sleep(700);
// switch to WTA mode
const wtaBtn = await page.$('#mode-wta, [data-mode="wta"], .mode-toggle button:nth-child(2)');
if (wtaBtn) { await wtaBtn.click(); await sleep(600); await page.screenshot({ path: OUT + '/wta-lobby.png' }); }
else { console.log('WTA button not found via selector guesses'); }
// open help modal
const helpBtn = await page.$('#btn-help, [aria-label*="help" i], [aria-label*="How"]');
if (helpBtn) { await helpBtn.click(); await sleep(400); await page.screenshot({ path: OUT + '/help-modal.png' }); const esc = await page.keyboard.press('Escape'); await sleep(300); }
await b.close();
console.log('reqfails', reqfails.length ? reqfails.join(' | ') : 'NONE');
console.log('errors', errors.length ? errors.join(' | ') : 'NONE');
