const puppeteer = require('puppeteer-core');
const path = require('path');
const OUT = path.join(__dirname, 'frames-assess');
(async () => {
  const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    headless: 'new', args: ['--no-sandbox'], defaultViewport: { width: 1180, height: 780, deviceScaleFactor: 1.5 } });
  const p = await b.newPage();
  await p.goto('http://127.0.0.1:8178', { waitUntil: 'networkidle2' });
  await new Promise(r => setTimeout(r, 800));
  // start a run
  await p.evaluate(() => { const el = document.getElementById('btn-action'); if (el) el.click(); });
  const canvas = await p.$('#maze');
  const box = await canvas.boundingBox();
  let shot = 0;
  const snap = async (tag) => { await p.screenshot({ path: path.join(OUT, `anim-${String(shot).padStart(2,'0')}-${tag}.png`) }); shot++; };
  // helper: read phase
  const phase = () => p.evaluate(() => window.__S ? window.__S.phase : null);
  // drive: whenever it's my turn, tap a central tile; capture a dense burst right after
  let taps = 0, frames = 0;
  while (frames < 220 && taps < 8) {
    const st = await p.evaluate(() => {
      // expose minimal state via globals if available; else infer from DOM
      const btn = document.getElementById('turn-status');
      return { status: btn ? btn.textContent : '', action: (document.getElementById('btn-action')||{}).textContent };
    });
    if (st.status && st.status.indexOf('YOUR TURN') >= 0) {
      // tap a tile in the active row: click canvas center-ish
      await p.mouse.click(box.x + box.width * 0.42, box.y + box.height * 0.46);
      taps++;
      // dense capture of the reveal->resolve
      for (let k = 0; k < 7; k++) { await snap('t' + taps + 'k' + k); await new Promise(r => setTimeout(r, 70)); }
    } else {
      await new Promise(r => setTimeout(r, 60));
    }
    frames++;
  }
  // try a cash-out to capture the win moment
  const act = await p.evaluate(() => (document.getElementById('btn-action')||{}).textContent || '');
  if (act.indexOf('CASH OUT') >= 0) {
    await p.evaluate(() => document.getElementById('btn-action').click());
    for (let k = 0; k < 8; k++) { await snap('win' + k); await new Promise(r => setTimeout(r, 80)); }
  }
  await b.close();
  console.log('done, shots=' + shot);
})().catch(e => { console.error(e); process.exit(1); });
