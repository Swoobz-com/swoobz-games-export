// Standalone check over file://: PLAY FLOW + VOORBEELDTREKKING, reports page errors and failed requests.
import { createRequire } from 'node:module';
const puppeteer = createRequire(new URL('../package.json', import.meta.url))('puppeteer-core');
import { mkdtemp, rm } from 'node:fs/promises'; import { tmpdir } from 'node:os'; import { join } from 'node:path'; import { pathToFileURL } from 'node:url';
const profile = await mkdtemp(join(tmpdir(), 'swoob-keno-s8-'));
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', userDataDir: profile, args: ['--no-sandbox'] });
try {
  const page = await browser.newPage(); await page.setViewport({ width: 1440, height: 900 });
  const errs = []; page.on('pageerror', e => errs.push(String(e))); page.on('requestfailed', r => errs.push('reqfail ' + r.url().slice(0, 90)));
  page.on('console', m => { if (m.type() === 'error') errs.push('console ' + m.text().slice(0, 120)); });
  await page.goto(pathToFileURL(process.cwd() + '/preview-s8/keno-s8-motions.html').href, { waitUntil: 'load' });
  await new Promise(r => setTimeout(r, 1500)); await page.screenshot({ path: 'preview-s8/_frames/standalone_load.png' });
  const ids = await page.evaluate(() => [...document.querySelectorAll('button')].map(b => b.id + ':' + b.textContent.trim().slice(0, 20)));
  console.log('buttons', ids.join(' | '));
  const drawId = await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find(b => /VOORBEELD/i.test(b.textContent)); return b && b.id; });
  if (drawId) { await page.click('#' + drawId); await new Promise(r => setTimeout(r, 2600)); await page.screenshot({ path: 'preview-s8/_frames/standalone_draw_mid.png' }); await new Promise(r => setTimeout(r, 5000)); await page.screenshot({ path: 'preview-s8/_frames/standalone_draw_end.png' }); }
  await page.click('#play'); await new Promise(r => setTimeout(r, 9000)); await page.screenshot({ path: 'preview-s8/_frames/standalone_flow.png' });
  console.log('errors:', errs.length ? errs : 'none');
} finally { await browser.close(); await rm(profile, { recursive: true, force: true }); }
