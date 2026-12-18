import { createRequire } from 'module';
const require = createRequire('C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/package.json');
const puppeteer = require('puppeteer-core');
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--use-gl=angle', '--use-angle=gl'] });
try {
  const p = await b.newPage(); await p.setViewport({ width: 1600, height: 900 });
  await p.goto('http://localhost:5470/boardxl.html', { waitUntil: 'load' });
  await p.waitForFunction(() => window.SwoobahXLPlay && SwoobahXLPlay.__artReady().all, { timeout: 120000 });
  const r = await p.evaluate(() => { const B = SwoobahBoardXL; const C = B.MOVE.cols, R = B.MOVE.rows; let s = '';
    for (let y = 0; y < R; y++) { let l = (y < 10 ? ' ' : '') + y + ' '; for (let x = 0; x < C; x++) l += B.laneAt(x, y) ? '.' : '#'; s += l + '\n'; } return C + 'x' + R + '\n' + s; });
  console.log(r);
} finally { await b.close(); }
