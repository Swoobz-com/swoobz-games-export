// AUDIO CONCEPT S9 A-vs-B capture: the same PLAY FLOW twice (demo draw seed 43, QUICK seeded), only the music track differs.
// Records the real master mix (MediaStreamDestination + MediaRecorder) in headless Chrome. Nobody listened in this box.
import { createRequire } from 'node:module';
import { mkdtemp, rm, writeFile } from 'node:fs/promises'; import { tmpdir } from 'node:os'; import { join, dirname } from 'node:path'; import { pathToFileURL, fileURLToPath } from 'node:url';
const HERE = dirname(fileURLToPath(import.meta.url)), ROOT = join(HERE, '..');
const puppeteer = createRequire(join(ROOT, '..', '..', 'package.json'))('puppeteer-core');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const URL0 = pathToFileURL(join(ROOT, 'preview-audio', 'index.html')).href;
const SEED = 20260925;
const result = {};
for (const tr of ['A', 'B']) {
  const profile = await mkdtemp(join(tmpdir(), 's9ab-'));
  const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', userDataDir: profile, protocolTimeout: 240000, args: ['--no-sandbox'] });
  const page = await browser.newPage(); await page.setViewport({ width: 1920, height: 1080 });
  await page.evaluateOnNewDocument((seed) => {            // harness only: seed Math.random so QUICK picks the same tiles in A and B
    let a = seed | 0; Math.random = function () { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }, SEED);
  await page.goto(URL0, { waitUntil: 'load' }); await sleep(1500);
  const tog = await page.$('.s9-tog'); await tog.click(); await tog.click();
  for (let i = 0; i < 60 && !(await page.evaluate(() => S9A.state().ready)); i++) await sleep(100);
  await page.evaluate((tr) => S9A.setTrack(tr), tr); await sleep(800);
  await page.evaluate(() => {
    const st = S9A.capture(); window.__chunks = []; const r = window.__rec = new MediaRecorder(st, { mimeType: 'audio/webm;codecs=opus', audioBitsPerSecond: 192000 });
    r.ondataavailable = (e) => window.__chunks.push(e.data); r.start(250); window.__t0 = performance.now(); window.__s9AudioLog.length = 0;
  });
  await sleep(1000);
  await page.click('#play'); await sleep(500);
  while (await page.evaluate(() => S8.flowing())) await sleep(250);
  await sleep(2500);
  const b64 = await page.evaluate(() => new Promise((res) => { window.__rec.onstop = async () => { const b = new Blob(window.__chunks, { type: 'audio/webm' }); const buf = new Uint8Array(await b.arrayBuffer()); let s = ''; for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000)); res(btoa(s)); }; window.__rec.stop(); }));
  const log = await page.evaluate(() => window.__s9AudioLog.map((r) => ({ cue: r.cue, status: r.status, t: r.perfOnset != null ? +(r.perfOnset - window.__t0).toFixed(1) : (r.at != null ? +(r.at - window.__t0).toFixed(1) : null) })));
  await writeFile(join(ROOT, 'ab', 'flow_' + tr + '.webm'), Buffer.from(b64, 'base64'));
  await writeFile(join(ROOT, 'ab', 'flow_' + tr + '.events.json'), JSON.stringify({ track: tr, seed: SEED, note: 'AUDIO CONCEPT; t = ms after recorder start (heard-time estimate for played cues)', log }, null, 1));
  result[tr] = { bytes: b64.length * 0.75, events: log.length, played: log.filter((r) => r.status === 'played').length };
  await browser.close(); await rm(profile, { recursive: true, force: true });
}
console.log(JSON.stringify(result));
