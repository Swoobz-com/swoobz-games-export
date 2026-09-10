/* S45 spike hunt — how many 1536x1280 sheets does ONE canvas keep decoded before it re-decodes? */
import { spawn } from 'node:child_process';
import puppeteer from 'puppeteer-core';
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = 5189, RATE = Number(process.argv[2] || 4), N = Number(process.argv[3] || 24);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const server = spawn(process.execPath, ['serve.mjs', String(PORT)], { stdio: 'ignore' });
await sleep(800);
const browser = await puppeteer.launch({ executablePath: CHROME, headless: false, args: ['--window-size=1616,1020'], defaultViewport: { width: 1600, height: 900, deviceScaleFactor: 1 } });
try {
  const page = (await browser.pages())[0];
  const cdp = await page.createCDPSession();
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: RATE });
  await page.goto(`http://127.0.0.1:${PORT}/output/perf-s45/spike/bench.html`, { waitUntil: 'load' });
  const o = await page.evaluate(`window.runBudget(${N})`);
  console.log(`N=${o.N} sheets x ${o.mbEach} MB = ${(o.N * o.mbEach).toFixed(0)} MB decoded, rate ${RATE}x`);
  console.log('first draw  (draw+flush ms): ' + o.first.join(' '));
  console.log('redraw      (draw+flush ms): ' + o.again.join(' '));
  console.log('redraw w/ 16MB plate/frame : ' + o.third.join(' '));
} finally { await browser.close().catch(() => {}); server.kill(); }
