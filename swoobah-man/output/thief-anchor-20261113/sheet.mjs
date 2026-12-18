/* before|after contact sheets from the per-shot PNGs: node sheet.mjs */
import { createRequire } from 'module';
import fs from 'fs';
const require = createRequire('C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/package.json');
const puppeteer = require('puppeteer-core');
const HERE = 'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/thief-anchor-20261113/';
const tags = ['down-on', 'down-half', 'up-on', 'up-half', 'right-on', 'right-half', 'left-on', 'left-half', 'clip-hit', 'clip-celebrate', 'clip-idle_break'];
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new' });
try {
  for (const u of ['env', 'def']) {
    const cell = (f) => fs.existsSync(HERE + f) ? `<img src="data:image/png;base64,${fs.readFileSync(HERE + f).toString('base64')}">` : '<i>missing</i>';
    const rows = tags.map((t) => `<div class=t>${t}</div>` + ['before', 'after'].map((l) => `<div>${cell(l + '/' + u + '-' + t + '.png')}</div>`).join('')).join('');
    const html = `<html><body style="margin:0;background:#111;color:#ddd;font:14px sans-serif"><h3 style="margin:6px">${u === 'env' ? '?env=new' : 'default URL'} · left BEFORE (lift 0.320 / drop 1.18) · right AFTER (lift 1.500 / drop 0) · crosshair-free, cell = crop centre-x, 1.35 h above crop centre</h3>
      <div style="display:grid;grid-template-columns:110px 300px 300px;gap:4px;align-items:center">${rows}</div>
      <style>img{width:300px;display:block}.t{padding:4px}</style></body></html>`;
    const p = await b.newPage(); await p.setViewport({ width: 730, height: 400 });
    await p.setContent(html, { waitUntil: 'load' });
    await p.screenshot({ path: HERE + 'sheet-' + u + '.png', fullPage: true });
    await p.close();
  }
} finally { await b.close(); }
