// r4c: which URLs 404 on the final CA (sound on vs off), desktop env page, with one PLAY gesture
import puppeteer from 'puppeteer-core';
for (const sfx of ['1', '0']) {
  const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--no-sandbox'] });
  const p = await b.newPage(); const bad = [];
  p.on('response', (r) => { if (r.status() >= 400) bad.push(r.status() + ' ' + r.url()); });
  p.on('requestfailed', (r) => bad.push('FAILED ' + r.url()));
  await p.evaluateOnNewDocument((v) => { try { localStorage.setItem('swoobah.sfx', v); } catch (e) {} }, sfx);
  await p.setViewport({ width: 1600, height: 900 });
  await p.goto('http://127.0.0.1:5491/boardxl.html?env=new', { waitUntil: 'networkidle0' });
  await p.waitForFunction('window.SwoobahXLSfx', { timeout: 30000 });
  await p.keyboard.press('Space'); await new Promise((r) => setTimeout(r, 1500));
  console.log('sfx', sfx, JSON.stringify(bad));
  await b.close();
}
