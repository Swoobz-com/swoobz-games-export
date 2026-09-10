/* S45 spike hunt — WHICH loader-side preparation removes the raster-time decode of a 1536x1280 lit
 * sheet Image under 4x CPU throttle? Runs output/perf-s45/spike/bench.html on the game's own server
 * (same-origin assets/rope/*.png) and prints, per variant, drawImage ms + forced-flush ms for a fixed
 * list of source sub-rects (first draw, repeat, new sub-rects, the 256x85.33 bounce bands). */
import { spawn } from 'node:child_process';
import puppeteer from 'puppeteer-core';
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = 5189, RATE = Number(process.argv[2] || 4);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const server = spawn(process.execPath, ['serve.mjs', String(PORT)], { stdio: 'ignore' });
await sleep(800);
const browser = await puppeteer.launch({ executablePath: CHROME, headless: false, args: ['--window-size=1616,1020'], defaultViewport: { width: 1600, height: 900, deviceScaleFactor: 1 } });
try {
  const page = (await browser.pages())[0];
  const cdp = await page.createCDPSession();
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: RATE });
  await page.goto(`http://127.0.0.1:${PORT}/output/perf-s45/spike/bench.html`, { waitUntil: 'load' });
  const out = await page.evaluate('window.runBench()');
  for (const v of out) {
    console.log(`\n${v.name}  (prep ${v.prepMs} ms; sum of draw+flush over ${v.rows.length} draws: ${v.total} ms)`);
    console.log('  [sx,sy,sw,sh] drawImage ms / flush ms: ' + v.rows.map((r) => `[${r[0]},${r[1]},${r[2]}x${r[3]}] ${r[4]}/${r[5]}`).join('  '));
  }
} finally { await browser.close().catch(() => {}); server.kill(); }
