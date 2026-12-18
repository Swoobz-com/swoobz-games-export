/* r2 debug (temporary instrument): node dbg.mjs <seed> — prints the pounce stamps pushed by a TEMPORARY debug line */
import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const LIB = readFileSync(new URL('./vlib.js', import.meta.url), 'utf8');
const seed = Number(process.argv[2] || 20);
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--no-sandbox'] });
const p = await b.newPage(); await p.evaluateOnNewDocument(LIB); await p.setViewport({ width: 1600, height: 900 });
await p.goto('http://127.0.0.1:5474/boardxl.html', { waitUntil: 'networkidle0' });
await p.waitForFunction('window.BOARD_XL_READY===true'); await p.waitForFunction('window.SwoobahXLPlay.__artReady().all === true');
await p.evaluate(() => { window.__V.install(); window.__r2dbg = []; });
await p.evaluate((s) => window.__V.runSynthetic(s, 16.667, 16000, 10), seed);
const d = await p.evaluate(() => window.__r2dbg);
for (const x of d) console.log(JSON.stringify(x));
await b.close();
