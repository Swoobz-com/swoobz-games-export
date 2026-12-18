/* S37f · look at the rope's contact shadow at 2x and 4x. Read-only, no assertions. */
import puppeteer from 'puppeteer-core';
import { writeFileSync, mkdirSync } from 'node:fs';
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = Number(process.env.CAM_PORT || 5199);
const OUT = 'output/s37f/';
mkdirSync(OUT, { recursive: true });
const b = await puppeteer.launch({ executablePath: CHROME, headless: false,
  args: ['--no-sandbox', '--window-size=1620,1000', '--force-device-scale-factor=1'], defaultViewport: null });
try {
  const p = (await b.pages())[0];
  await p.setViewport({ width: 1600, height: 900, deviceScaleFactor: 1 });
  await p.goto('http://127.0.0.1:' + PORT + '/boardxl.html', { waitUntil: 'networkidle0' });
  await p.waitForFunction('window.BOARD_XL_READY === true', { timeout: 40000 });
  await p.waitForFunction('window.SwoobahXLPlay.__artReady().all === true', { timeout: 60000 });
  await p.evaluate('window.SwoobahXLPlay.__setManual(true); window.pinDrift(0);');
  const shots = await p.evaluate(async () => {
    const P = window.SwoobahXLPlay, R = window.SwoobahXLRound, B = window.SwoobahBoardXL;
    const cv = document.getElementById('screen');
    const orig = crypto.getRandomValues.bind(crypto);
    let seed = null;
    crypto.getRandomValues = function (a) {
      if (seed !== null && a.length === 32) { const s = new Uint8Array(32); s[31] = seed & 255; s[30] = (seed >> 8) & 255; a.set(s); seed = null; return a; }
      if (a.length === 8) { a.fill(0); return a; } return orig(a);
    };
    const st = P.roundState();
    if (st.phase.kind !== 'bet-entry') R.newRound(st);
    st.balanceLamports = R.INITIAL_BALANCE; R.setFakeBusts(st, false);
    seed = 70; await R.commit(st);
    P.__ghostsVisible(false);
    P.__placeAt(28, 23); P.setWant('right');
    for (let i = 0; i < 900 && !P.ropeDropped(); i++) { P.update(16); if (P.__play().stalled) await R.pumpTapes(st); }
    const cell = P.ropeCell();
    for (let i = 0; i < 90; i++) P.update(16);
    P.__placeAt(0, 13); P.repaint();
    const xy = B.cellToScreen(cell[0], cell[1]);
    const out = {};
    for (const [name, w, zoom] of [['rope-dead-2x', 220, 2], ['rope-dead-4x', 110, 4]]) {
      const c = document.createElement('canvas'); c.width = w * zoom; c.height = w * zoom;
      const k = c.getContext('2d'); k.imageSmoothingEnabled = false;
      k.drawImage(cv, Math.round(xy[0] - w / 2), Math.round(xy[1] - w / 2), w, w, 0, 0, w * zoom, w * zoom);
      out[name] = c.toDataURL('image/png');
    }
    return { shots: out, cell };
  });
  for (const [n, d] of Object.entries(shots.shots)) writeFileSync(OUT + n + '.png', Buffer.from(d.split(',')[1], 'base64'));
  console.log('rope cell [' + shots.cell + '] · wrote ' + Object.keys(shots.shots).length + ' crops to ' + OUT);
} finally { await b.close(); }
