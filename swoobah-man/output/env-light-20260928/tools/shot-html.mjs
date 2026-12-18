/* screenshot LIGHT-COMPARE.html (file://) for a self-check; own Chrome, closed in finally */
import puppeteer from 'puppeteer-core';
import { pathToFileURL } from 'node:url';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const W = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--allow-file-access-from-files'] });
try {
  const p = await b.newPage(); await p.setViewport({ width: 1500, height: 1000 });
  await p.goto(pathToFileURL(resolve(W, process.env.HTML_NAME || 'LIGHT-COMPARE.html')).href, { waitUntil: 'load' });
  await p.screenshot({ path: resolve(process.env.SHOT_OUT), fullPage: true });
} finally { await b.close(); }
