/* Phase 1 timing, layer and portrait probes. Chrome profile lives under %TEMP%. */
import { createRequire } from 'node:module';
const puppeteer = createRequire(new URL('../package.json', import.meta.url))('puppeteer-core');
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const port = process.argv[2] || 5334;
const out = process.argv[3] || 'output/phase1-probe';
const profile = await mkdtemp(join(tmpdir(), 'swoob-keno-phase1-'));
await mkdir(out, { recursive: true });
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', userDataDir: profile, protocolTimeout: 180000, args: ['--no-sandbox'] });
const base = `http://127.0.0.1:${port}/`;
const result = {};

async function open(viewport, query = '') {
  const page = await browser.newPage();
  await page.setViewport(viewport);
  await page.goto(base + query, { waitUntil: 'networkidle0' });
  await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); });
  await page.reload({ waitUntil: 'networkidle0' });
  await page.evaluate(() => document.fonts.ready);
  return page;
}

try {
  const page = await open({ width: 1440, height: 900, deviceScaleFactor: 1 }, '?forceDraw=1,2,3,4,5,6,7,8,9,10');
  await page.evaluate(() => {
    window.__phase1Trace = [];
    addEventListener('swoob:presentation-trace', event => window.__phase1Trace.push(event.detail));
  });
  const cells = await page.$$('.cell');
  for (let index = 0; index < 10; index++) await cells[index].click();
  const geometry = await page.evaluate(() => {
    const cell = document.querySelector('.cell.picked');
    const boat = cell.querySelector('.pick-boat');
    const c = cell.getBoundingClientRect(), b = boat.getBoundingClientRect();
    const intersection = Math.max(0, Math.min(c.right, b.right) - Math.max(c.left, b.left)) * Math.max(0, Math.min(c.bottom, b.bottom) - Math.max(c.top, b.top));
    return { cell: { x: c.x, y: c.y, width: c.width, height: c.height }, boat: { x: b.x, y: b.y, width: b.width, height: b.height }, boatBoundsInsidePct: 100 * intersection / (b.width * b.height) };
  });
  const started = Date.now();
  await page.click('#play');
  const sample = await page.evaluate(() => new Promise((resolve, reject) => {
    const deadline = performance.now() + 10000;
    let maxRaftWillChange = 0, maxFxNodes = 0;
    const frame = () => {
      maxRaftWillChange = Math.max(maxRaftWillChange, [...document.querySelectorAll('.raft-face')].filter(node => getComputedStyle(node).willChange !== 'auto').length);
      maxFxNodes = Math.max(maxFxNodes, document.querySelectorAll('.cannon-burst,.cannon-shell,.cannon-splash').length);
      if (document.documentElement.dataset.roundState === 'settled') {
        const trace = window.__phase1Trace;
        const landings = trace.filter(event => event.type === 'landing');
        const hits = trace.filter(event => event.type === 'play-hit');
        resolve({ maxRaftWillChange, maxFxNodes, trace, landingCount: landings.length, hitCount: hits.length, playHitLandingDeltas: hits.map(event => event.deltaFromLanding) });
        return;
      }
      if (performance.now() > deadline) { reject(new Error('10-hit settle timeout')); return; }
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }));
  result.tenHit = {
    wallMs: Date.now() - started,
    pass: Date.now() - started <= 5500,
    landingCount: sample.landingCount,
    hitCount: sample.hitCount,
  };
  result.playHitVsLanding = {
    deltasMs: sample.playHitLandingDeltas,
    maxAbsMs: Math.max(...sample.playHitLandingDeltas.map(Math.abs)),
    pass: sample.playHitLandingDeltas.length === 10 && sample.playHitLandingDeltas.every(delta => Math.abs(delta) <= 16),
  };
  result.layers = { raftFaceMaxWillChange: sample.maxRaftWillChange, liveFxMax: sample.maxFxNodes, pass: sample.maxRaftWillChange <= 2 && sample.maxFxNodes <= 3 };
  result.boatContainment = { ...geometry, pass: geometry.boatBoundsInsidePct >= 55 };
  result.motionTokens = await page.evaluate(() => {
    const css = getComputedStyle(document.documentElement);
    return {
      swell: css.getPropertyValue('--swell-period').trim(),
      rock: css.getPropertyValue('--rock-period').trim(),
      shell: css.getPropertyValue('--shell-flight-ms').trim(),
      smoke: css.getPropertyValue('--smoke-lifetime-ms').trim(),
      ballStep: css.getPropertyValue('--ball-step-ms').trim(),
    };
  });
  await page.close();

  const phone = await open({ width: 412, height: 915, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  result.phone = await phone.evaluate(() => {
    const style = getComputedStyle(document.querySelector('.ground'));
    const top = document.elementFromPoint(innerWidth / 2, Math.floor(innerHeight * .08));
    return {
      backgroundImage: style.backgroundImage,
      backgroundPosition: style.backgroundPosition,
      phoneAssetWired: style.backgroundImage.includes('phone-d14.png'),
      desktopAssetWired: style.backgroundImage.includes('desktop-d14.png'),
      topElement: top?.className || top?.tagName,
    };
  });
  result.phone.pass = result.phone.desktopAssetWired && !result.phone.phoneAssetWired && result.phone.backgroundPosition.includes('50% 34%');
  const phoneShot = `${out}/phone-412x915.png`;
  await phone.screenshot({ path: phoneShot });
  await phone.close();
  const luminance = Number(execFileSync('python', ['-c', [
    'from PIL import Image',
    'import numpy as np,sys',
    'a=np.asarray(Image.open(sys.argv[1]).convert("RGB"),dtype=float)',
    'b=a[:round(a.shape[0]*.12)]/255.0',
    'b=np.where(b<=.04045,b/12.92,((b+.055)/1.055)**2.4)',
    'L=(.2126*b[:,:,0]+.7152*b[:,:,1]+.0722*b[:,:,2])*255',
    'print(float(L.mean()))',
  ].join(';'), phoneShot], { encoding: 'utf8' }).trim());
  result.phone.topBandMeanL = luminance;
  result.phone.pass = result.phone.pass && luminance > 40;

  await writeFile(`${out}/raw.json`, JSON.stringify(result, null, 2) + '\n');
  console.log(JSON.stringify(result, null, 2));
} finally {
  await browser.close();
  await rm(profile, { recursive: true, force: true });
}
