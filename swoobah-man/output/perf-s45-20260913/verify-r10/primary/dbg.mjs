import { spawn } from 'node:child_process';
import puppeteer from 'puppeteer-core';
const ROOT = process.argv[2], PORT = Number(process.argv[3]);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const srv = spawn(process.execPath, ['serve.mjs', String(PORT)], { cwd: ROOT, stdio: 'ignore' });
let b = null;
try {
  await sleep(2500);
  b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: false,
    args: ['--window-size=1616,1020', '--no-first-run'], defaultViewport: { width: 1600, height: 900 } });
  const p = (await b.pages())[0];
  p.on('pageerror', (e) => console.log('PAGEERROR', e.message.slice(0, 300)));
  p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.log('CONSOLE', m.type(), m.text().slice(0, 300)); });
  p.on('requestfailed', (r) => console.log('REQFAIL', r.url().slice(-60), r.failure() && r.failure().errorText));
  p.on('response', (r) => { if (r.status() >= 400) console.log('HTTP', r.status(), r.url().slice(-70)); });
  await p.goto('http://127.0.0.1:' + PORT + '/boardxl.html?cast=s41&drawn=on', { waitUntil: 'load' });
  await sleep(12000);
  console.log('READY flag:', await p.evaluate('String(window.BOARD_XL_READY)'));
  console.log('has XLPlay:', await p.evaluate('typeof window.SwoobahXLPlay'));
  console.log('artReady:', await p.evaluate('(function(){try{return JSON.stringify(window.SwoobahXLPlay.__artReady());}catch(e){return "ERR "+e.message;}})()'));
} finally { if (b) await b.close(); srv.kill(); }
