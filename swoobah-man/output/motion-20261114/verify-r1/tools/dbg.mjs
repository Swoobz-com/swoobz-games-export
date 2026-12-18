import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
const HERE = dirname(fileURLToPath(import.meta.url));
const LIB = readFileSync(join(HERE, 'vlib.js'), 'utf8');
const ports = { after: 5851, before: 5852 };
const outs = {};
for (const build of ['after', 'before', 'after2']) {
  const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--no-sandbox'] });
  const page = await browser.newPage();
  await page.evaluateOnNewDocument(LIB);
  await page.setViewport({ width: 1600, height: 900, deviceScaleFactor: 1 });
  await page.goto('http://127.0.0.1:' + ports[build.replace('2', '')] + '/boardxl.html', { waitUntil: 'networkidle0' });
  await page.waitForFunction('window.BOARD_XL_READY===true', { timeout: 90000 });
  await page.waitForFunction('window.SwoobahXLPlay.__artReady().all === true', { timeout: 90000 });
  await page.evaluate(() => window.__V.install());
  outs[build] = await page.evaluate(async () => { const V = window.__V; await V.runSynthetic(11, 16.667, 3, 0); return V.logicStr(); });
  await browser.close();
}
const sp = (s) => s.split('|');
const A = sp(outs.after), B = sp(outs.before), A2 = sp(outs.after2);
console.log('lens', A.length, B.length, A2.length);
for (let i = 0; i < Math.max(A.length, B.length); i++) if (A[i] !== B[i]) console.log('A!=B', i, JSON.stringify(A[i] || '').slice(0, 200), '||', JSON.stringify(B[i] || '').slice(0, 200));
for (let i = 0; i < A.length; i++) if (A[i] !== A2[i]) console.log('A!=A2', i, JSON.stringify(A[i]).slice(0, 200), '||', JSON.stringify(A2[i]).slice(0, 200));
