/* S45 round 6 - item 11 control: does ?touch=off actually turn the residency off?
 * Loads the working tree twice and reports touch.off / totalDraws after 2 s of play in each. */
import { spawn } from 'node:child_process';
import puppeteer from 'puppeteer-core';
const G = 'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man';
const PORT = 5212, CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const srv = spawn(process.execPath, [(process.argv[2] || G) + '/serve.mjs', String(PORT)], { cwd: process.argv[2] || G, stdio: 'ignore' });
let browser; const out = {};
try {
  for (let i = 0; i < 60; i++) { try { if ((await fetch('http://127.0.0.1:' + PORT + '/boardxl.html')).ok) break; } catch (e) {} await new Promise(r => setTimeout(r, 100)); }
  for (const q of ['', '&touch=off']) {
    browser = await puppeteer.launch({ executablePath: CHROME, headless: false, defaultViewport: { width: 1600, height: 900, deviceScaleFactor: 1 }, args: ['--window-size=1620,980'] });
    const page = (await browser.pages())[0];
    await page.goto('http://127.0.0.1:' + PORT + '/boardxl.html?cast=s38' + q, { waitUntil: 'load' });
    await page.waitForFunction('window.SwoobahXLPlay && SwoobahXLPlay.__artReady().all', { timeout: 180000 });
    out[q || '(none)'] = await page.evaluate(async () => {
      const P = SwoobahXLPlay; P.startRound();
      let k = 0; const s = setInterval(() => { const pl = P.__play(); if (pl.stalled || !pl.dir) P.setWant(['right','down','left','up'][k++ % 4]); }, 20);
      await new Promise(r => setTimeout(r, 2000)); clearInterval(s);
      const t = P.__artReady().touch; return { off: t.off, set: t.set, totalDraws: t.totalDraws, paints: t.paints };
    });
    await browser.close(); browser = null;
  }
  console.log(JSON.stringify(out, null, 1));
} finally { if (browser) await browser.close(); srv.kill(); }
