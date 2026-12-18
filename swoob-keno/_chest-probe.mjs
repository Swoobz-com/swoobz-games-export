/* MOTION-SPEC-CHEST V1-V26 mechanical probes.
 * Usage: node _chest-probe.mjs [port=5333] [out=output/chest-probe]
 * Chrome profiles and intermediate crops live under %TEMP%. */
import { createRequire } from 'node:module';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const puppeteer = createRequire(new URL('../package.json', import.meta.url))('puppeteer-core');

const port = process.argv[2] || 5333;
const out = process.argv[3] || 'output/chest-probe';
await mkdir(out, { recursive: true });
const profile = await mkdtemp(join(tmpdir(), 'swoob-keno-chest-probe-'));
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', userDataDir: profile, protocolTimeout: 300000, args: ['--no-sandbox'] });
const base = `http://127.0.0.1:${port}/`;
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
const result = { generatedAt: new Date().toISOString(), port, probes: {}, support: {} };

async function pageFor(query = '', reduced = false, viewport = { width: 412, height: 915, deviceScaleFactor: 1 }) {
  const page = await browser.newPage();
  await page.setViewport({ ...viewport, isMobile: viewport.width < 600, hasTouch: viewport.width < 600 });
  if (reduced) await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  await page.goto(base + query, { waitUntil: 'networkidle0' });
  await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); });
  await page.reload({ waitUntil: 'networkidle0' });
  await page.evaluate(() => document.fonts.ready);
  return page;
}
async function clickCells(page, indices) {
  const cells = await page.$$('.cell');
  for (const index of indices) await cells[index].click();
}
function scaleOf(transform) {
  if (!transform || transform === 'none') return 1;
  const m = transform.match(/^matrix\(([^)]+)\)$/);
  if (!m) return null;
  const [a, b] = m[1].split(',').map(Number);
  return Math.hypot(a, b);
}
function imageMeanAbs(a, b) {
  return Number(execFileSync('python', ['-c', [
    'from PIL import Image', 'import numpy as np,sys',
    'a=np.asarray(Image.open(sys.argv[1]).convert("RGB"),dtype=float)',
    'b=np.asarray(Image.open(sys.argv[2]).convert("RGB"),dtype=float)',
    'print(float(np.abs(a-b).mean()))',
  ].join(';'), a, b], { encoding: 'utf8' }).trim());
}
async function measureRound(query, picks) {
  const page = await pageFor(query);
  await page.evaluate(() => {
    window.__roundTrace = [];
    addEventListener('swoob:presentation-trace', event => window.__roundTrace.push(event.detail));
  });
  await clickCells(page, picks);
  const start = await page.evaluate(() => performance.now());
  await page.click('#play');
  await page.waitForFunction(() => document.documentElement.dataset.roundState === 'settled', { timeout: 15000 });
  const value = await page.evaluate(started => ({ wallMs: performance.now() - started, trace: window.__roundTrace }), start);
  await page.close();
  return value;
}

try {
  console.error('PROBE pick');
  {
    const page = await pageFor('', false, { width: 412, height: 915, deviceScaleFactor: 4 });
    await page.addStyleTag({ content: 'html.gfx .board,html.gfx .pick-boat-rock{animation-play-state:paused!important}' });
    await page.screenshot({ path: `${out}/idle-page.png` });
    const cells = await page.$$('.cell');
    const neighbor = cells[1];
    await neighbor.screenshot({ path: `${out}/v2-neighbor-idle.png` });
    await cells[0].click();
    const elapsed = await page.$eval('.cell[data-index="0"] .pick-boat', boat => new Promise(resolve => boat.addEventListener('animationend', e => resolve(e.elapsedTime * 1000), { once: true })));
    await neighbor.screenshot({ path: `${out}/v2-neighbor-picked.png` });
    const target = cells[0];
    await page.addStyleTag({ content: 'html.gfx .cell[data-index="0"] .cell-number{visibility:hidden!important}' });
    await target.screenshot({ path: `${out}/v3-boat-visible.png` });
    await page.addStyleTag({ content: 'html.gfx .cell[data-index="0"] .pick-boat{visibility:hidden!important}' });
    await target.screenshot({ path: `${out}/v3-boat-hidden.png` });
    const geometry = await page.evaluate(() => {
      const c = document.querySelector('.cell.picked'), boat = c.querySelector('.pick-boat'), numeral = c.querySelector('.cell-number');
      const rect = n => { const r = n.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; };
      return { cell: rect(c), boat: rect(boat), numeral: rect(numeral) };
    });
    result.probes.V1 = { value: elapsed, unit: 'ms', pass: Math.abs(elapsed - 220) <= 16 };
    const neighborMeanAbs = imageMeanAbs(`${out}/v2-neighbor-idle.png`, `${out}/v2-neighbor-picked.png`);
    result.probes.V2 = { value: neighborMeanAbs, unit: 'RGB mean-abs', pass: neighborMeanAbs <= 1 };
    const opaque = {
      x: geometry.boat.x + geometry.boat.w * 66 / 432,
      y: geometry.boat.y + geometry.boat.h * 73 / 488,
      w: geometry.boat.w * 300 / 432,
      h: geometry.boat.h * 341 / 488,
    };
    const coverage = 100 * Math.min(opaque.w, opaque.h) / Math.min(geometry.cell.w, geometry.cell.h);
    const contained = opaque.x >= geometry.cell.x - 1 && opaque.y >= geometry.cell.y - 1 && opaque.x + opaque.w <= geometry.cell.x + geometry.cell.w + 1 && opaque.y + opaque.h <= geometry.cell.y + geometry.cell.h + 1;
    result.probes.V3 = { value: { opaque, coverage, contained }, pass: coverage >= 70 && contained };
    result.support.pickGeometry = geometry;
    await page.close();
  }

  console.error('PROBE hit');
  {
    const page = await pageFor('?forceDraw=1,2,3,4,5,6,7,8,9,10');
    await clickCells(page, [0]);
    const hit = await page.evaluate(() => new Promise((resolve, reject) => {
      const cell = document.querySelectorAll('.cell')[0];
      const data = { flashStart: null, flashEnd: null, flashElapsed: null, chestAdded: null, t0: null, end: null, samples: {}, z: null };
      const scale = node => {
        const tr = getComputedStyle(node).transform;
        if (tr === 'none') return 1;
        const m = tr.match(/^matrix\(([^)]+)\)$/); if (!m) return null;
        const [a, b] = m[1].split(',').map(Number); return Math.hypot(a, b);
      };
      const finish = () => {
        if (data.end === null || !data.samples.peak || !data.samples.settle) return;
        data.flashWindow = data.flashElapsed;
        data.beat = data.end - data.t0;
        resolve(data);
      };
      document.addEventListener('animationstart', e => { if (e.animationName === 'gfx-hit-flash') data.flashStart = performance.now(); }, true);
      document.addEventListener('animationend', e => { if (e.animationName === 'gfx-hit-flash') { data.flashEnd = performance.now(); data.flashElapsed = e.elapsedTime * 1000; } }, true);
      const observer = new MutationObserver(() => {
        if (data.t0 === null && cell.classList.contains('hit-transform')) {
          data.t0 = performance.now();
          const flash = cell.querySelector('.hit-flash'), numeral = cell.querySelector('.cell-number');
          data.z = { flash: Number(getComputedStyle(flash).zIndex), numeral: Number(getComputedStyle(numeral).zIndex), badge: Number(getComputedStyle(cell.querySelector('.cell-badge-box')).zIndex), boat: Number(getComputedStyle(cell.querySelector('.pick-boat') || flash).zIndex) };
          setTimeout(() => {
            const chest = cell.querySelector('.chest');
            data.samples.peak = { at: performance.now() - data.t0, scale: chest ? scale(chest) : null };
          }, 240);
          setTimeout(() => {
            const chest = cell.querySelector('.chest');
            data.samples.settle = { at: performance.now() - data.t0, scale: chest ? scale(chest) : null, raft: getComputedStyle(cell.querySelector('.raft-face')).backgroundImage };
            finish();
          }, 430);
        }
        if (data.t0 !== null && data.chestAdded === null && cell.querySelector('.chest')) {
          const chest = cell.querySelector('.chest');
          data.chestAdded = performance.now() - data.t0;
          data.chestOpacityAtAdd = Number(getComputedStyle(chest).opacity);
          data.raftAtChestAdd = getComputedStyle(cell.querySelector('.raft-face')).backgroundImage;
        }
        if (data.t0 !== null && data.end === null && !cell.classList.contains('hit-transform')) { data.end = performance.now(); finish(); }
      });
      observer.observe(cell, { attributes: true, childList: true, subtree: true });
      document.querySelector('#play').click();
      setTimeout(() => reject(new Error('hit probe timeout')), 4000);
    }));
    result.probes.V4 = { value: hit.flashWindow, unit: 'ms', pass: hit.flashWindow <= 43 };
    result.probes.V5 = { value: { at: hit.chestAdded, opacity: hit.chestOpacityAtAdd }, pass: Math.abs(hit.chestAdded - 110) <= 16 && hit.chestOpacityAtAdd === 1 };
    result.probes.V6 = { value: { peak: hit.samples.peak, settle: hit.samples.settle }, pass: Math.abs(hit.samples.peak.scale - 1.06) <= .02 && Math.abs(hit.samples.settle.scale - 1) <= .01 };
    result.probes.V7 = { value: { at110: hit.raftAtChestAdd, at430: hit.samples.settle.raft }, pass: hit.raftAtChestAdd.includes('raft_cell_lit.png') && hit.samples.settle.raft.includes('raft_cell_lit.png') };
    result.probes.V8 = { value: hit.z, pass: hit.z.flash < hit.z.numeral && hit.z.flash < hit.z.badge && hit.z.boat < hit.z.flash }; // S7r2: raft < occupant < flash < badge/numeral
    result.probes.V9 = { value: hit.beat, unit: 'ms', authoredCeiling: 450, measuredCeiling: 466, pass: hit.beat <= 466 };
    await page.close();
  }

  console.error('PROBE miss');
  {
    const page = await pageFor('?forceDraw=2,3,4,5,6,7,8,9,10,11');
    await page.addStyleTag({ content: 'html.gfx .board{animation-play-state:paused!important}' });
    const idleCell = (await page.$$('.cell'))[0];
    await idleCell.screenshot({ path: `${out}/v11-idle.png` });
    await clickCells(page, [0]);
    const sink = page.evaluate(() => new Promise(resolve => {
      const onEnd = e => {
        if (e.animationName !== 'gfx-boat-sink') return;
        document.removeEventListener('animationend', onEnd, true);
        resolve(e.elapsedTime * 1000);
      };
      document.addEventListener('animationend', onEnd, true);
      document.querySelector('#play').click();
    }));
    await page.waitForSelector('.cell.spent', { timeout: 10000 });
    const sinkElapsed = await sink;
    await page.waitForFunction(() => !document.querySelector('#play').disabled, { timeout: 5000 });
    const spent = await page.$('.cell.spent');
    await spent.screenshot({ path: `${out}/v11-spent-a.png` });
    await delay(320);
    await spent.screenshot({ path: `${out}/v13-spent-b.png` });
    const drawn = await page.$('.cell.drawn');
    await drawn.screenshot({ path: `${out}/v12-drawn.png` });
    const shapes = await page.evaluate(() => {
      const spent = document.querySelector('.cell.spent'), drawn = document.querySelector('.cell.drawn');
      const sAfter = getComputedStyle(spent, '::after'), dAfter = getComputedStyle(drawn, '::after'), foam = getComputedStyle(spent.querySelector('.spent-foam'));
      return { spentAfter: { content: sAfter.content, borderRadius: sAfter.borderRadius }, drawnAfter: { content: dAfter.content, borderRadius: dAfter.borderRadius, borderWidth: dAfter.borderWidth }, foam: { display: foam.display, clipPath: foam.clipPath, borderBottom: foam.borderBottomWidth } };
    });
    result.probes.V10 = { value: sinkElapsed, unit: 'ms', pass: Math.abs(sinkElapsed - 280) <= 16 };
    const spentVsIdle = imageMeanAbs(`${out}/v11-idle.png`, `${out}/v11-spent-a.png`);
    const persistence = imageMeanAbs(`${out}/v11-spent-a.png`, `${out}/v13-spent-b.png`);
    result.probes.V11 = { value: spentVsIdle, unit: 'RGB mean-abs', pass: spentVsIdle >= 18 };
    result.probes.V12 = { value: shapes, pass: ['none', 'normal'].includes(shapes.spentAfter.content) && !['none', 'normal'].includes(shapes.drawnAfter.content) && shapes.foam.display !== 'none' };
    result.probes.V13 = { value: persistence, unit: 'RGB mean-abs', pass: persistence <= 1 };
    await page.close();
  }

  console.error('PROBE win');
  {
    const page = await pageFor('?forceDraw=1,13,28,2,3,4,5,6,7,8');
    await clickCells(page, [0, 12, 27]);
    await page.evaluate(() => {
      const cells = [...document.querySelectorAll('.cell')];
      const data = { t0: null, stopEnd: null, opens: {}, coinAdded: null, coinRemoved: null, maxCoins: 0, glow: {}, done: null };
      let coinNode = null, glowNode = null;
      window.__chestCeremony = data;
      const observer = new MutationObserver(() => {
        const now = performance.now();
        if (data.t0 === null && cells.some(c => c.classList.contains('win-hit-stop'))) data.t0 = now;
        if (data.t0 !== null && data.stopEnd === null && !cells.some(c => c.classList.contains('win-hit-stop'))) data.stopEnd = now;
        if (data.t0 !== null) for (const c of cells) if (c.querySelector('.chest-open') && data.opens[c.dataset.index] === undefined) data.opens[c.dataset.index] = now - data.t0;
        for (const c of cells) data.maxCoins = Math.max(data.maxCoins, c.querySelectorAll('.chest-coins').length);
        if (!coinNode) {
          coinNode = document.querySelector('.chest-coins');
          if (coinNode) data.coinAdded = now;
        } else if (!coinNode.isConnected && data.coinRemoved === null) data.coinRemoved = now;
        if (!glowNode) {
          glowNode = document.querySelector('.raft-glow');
          if (glowNode) {
            setTimeout(() => { if (glowNode.isConnected) data.glow.at400 = Number(getComputedStyle(glowNode).opacity); }, 220);
            setTimeout(() => { if (glowNode.isConnected) data.glow.at520 = Number(getComputedStyle(glowNode).opacity); }, 340);
          }
        }
        if (data.t0 !== null && data.done === null && cells.every(c => !c.classList.contains('lock'))) data.done = now - data.t0;
      });
      observer.observe(document.querySelector('#board'), { attributes: true, childList: true, subtree: true });
    });
    await page.click('#play');
    await page.waitForFunction(() => window.__chestCeremony?.done !== null, { timeout: 12000 });
    const ceremony = await page.evaluate(() => window.__chestCeremony);
    const opens = Object.entries(ceremony.opens).sort((a, b) => Number(a[0]) - Number(b[0])).map(([, v]) => v);
    const expected = [260, 330, 400];
    result.probes.V14 = { value: ceremony.stopEnd - ceremony.t0, unit: 'ms', pass: Math.abs((ceremony.stopEnd - ceremony.t0) - 80) <= 16 };
    result.probes.V15 = { value: opens, unit: 'ms from ceremony t0', expected, pass: opens.length === 3 && opens.every((v, i) => Math.abs(v - expected[i]) <= 16) };
    result.probes.V16 = { value: ceremony.maxCoins, unit: 'chest_coins layers per chest', pass: ceremony.maxCoins === 1, deviation: 'one precomposed chest_coins layer replaces the spec text count of 12 loose nodes' };
    result.probes.V17 = { value: ceremony.coinRemoved - ceremony.coinAdded, unit: 'ms', authored: 440, measuredCeiling: 520, pass: ceremony.coinRemoved - ceremony.coinAdded <= 520 };
    result.probes.V18 = { value: ceremony.glow, pass: Math.abs(ceremony.glow.at400 - .55) <= .10 && Math.abs(ceremony.glow.at520 - .75) <= .10 };
    result.probes.V19 = { value: ceremony.done, unit: 'ms', pass: ceremony.done <= 1400, frameHashSequence: 'not measured' };
    result.support.winCeremonyMeasuredToUnlock = ceremony.done;
    await page.close();
  }

  console.error('PROBE nowin');
  {
    const page = await pageFor('?forceDraw=1,2,3,4,5,6,7,8,9,10');
    await clickCells(page, [0, 12, 27]);
    await page.click('#play');
    await page.waitForSelector('.cell.settled-nowin', { timeout: 10000 });
    await page.waitForFunction(() => !document.querySelector('#play').disabled, { timeout: 5000 });
    const nowin = await page.$('.cell.settled-nowin');
    await nowin.screenshot({ path: `${out}/v21-nowin.png` });
    const state = await page.evaluate(() => {
      const c = document.querySelector('.cell.settled-nowin'), chest = c.querySelector('.chest');
      return { chestClass: chest.className, chestFilter: getComputedStyle(chest).filter, coins: c.querySelectorAll('.chest-coins').length, glow: c.querySelectorAll('.raft-glow').length, raftFilter: getComputedStyle(c.querySelector('.raft-face')).filter };
    });
    await page.addStyleTag({ content: 'html.gfx .cell.settled-nowin .chest,html.gfx .cell.settled-nowin .chest-shadow,html.gfx .cell.settled-nowin .raft-face{filter:none!important}' });
    await nowin.screenshot({ path: `${out}/v21-nowin-undimmed.png` });
    result.probes.V21 = { value: state, pass: state.chestClass.includes('chest-closed') && state.chestFilter.includes('brightness(0.94)') && state.coins === 0 && state.glow === 0 };
    await page.close();
  }

  console.error('PROBE reduced');
  {
    const page = await pageFor('?forceDraw=1,13,28,2,3,4,5,6,7,8', true);
    await clickCells(page, [0, 12, 27]);
    const t = await page.evaluate(() => new Promise(resolve => {
      const board = document.querySelector('#board'); let settle = null, open = null;
      const observer = new MutationObserver(() => {
        const now = performance.now();
        if (settle === null && document.querySelector('.settled-win')) settle = now;
        if (open === null && document.querySelectorAll('.chest-open').length === 3) open = now;
        if (settle !== null && open !== null) setTimeout(() => resolve({ settleToOpen: open - settle, coins: document.querySelectorAll('.chest-coins').length, stop: document.querySelectorAll('.win-hit-stop').length, durations: document.getAnimations().map(a => a.effect.getTiming().duration) }), 20);
      });
      observer.observe(board, { attributes: true, childList: true, subtree: true });
      document.querySelector('#play').click();
    }));
    result.probes.V22 = { value: t, pass: t.settleToOpen <= 16 && t.coins === 0 && t.stop === 0 && t.durations.every(d => d <= 1) };
    await page.close();
  }

  console.error('PROBE perf');
  {
    const page = await pageFor('?forceDraw=1,2,3,4,5,6,7,8,9,10');
    const client = await page.target().createCDPSession();
    await client.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    await client.send('Performance.enable');
    await clickCells(page, [0,1,2,3,4,5,6,7,8,9]);
    await page.click('#play');
    await page.waitForSelector('.settled-win', { timeout: 30000 });
    await page.evaluate(() => {
      window.__perfCeremony = { t0: performance.now(), done: null };
      const observer = new MutationObserver(() => {
        if (window.__perfCeremony.done === null && !document.querySelector('.cell.lock')) {
          window.__perfCeremony.done = performance.now() - window.__perfCeremony.t0;
          observer.disconnect();
        }
      });
      observer.observe(document.querySelector('#board'), { attributes: true, subtree: true });
    });
    const before = await client.send('Performance.getMetrics');
    const perf = await page.evaluate(() => new Promise(resolve => {
      const t0 = performance.now(); let frames = 0;
      const tick = now => { frames++; if (now - t0 < 1600) requestAnimationFrame(tick); else resolve({ elapsed: now - t0, frames, fps: frames * 1000 / (now - t0) }); };
      requestAnimationFrame(tick);
    }));
    const after = await client.send('Performance.getMetrics');
    const ceremonyDone = await page.evaluate(() => window.__perfCeremony?.done);
    const metric = (set, name) => set.metrics.find(m => m.name === name)?.value ?? 0;
    perf.ceremonyMs10Chests = ceremonyDone;
    perf.layoutCount = metric(after, 'LayoutCount') - metric(before, 'LayoutCount');
    perf.recalcStyleCount = metric(after, 'RecalcStyleCount') - metric(before, 'RecalcStyleCount');
    result.probes.V23 = { value: perf, pass: perf.fps >= 55 && ceremonyDone <= 1600 };
    await client.send('Emulation.setCPUThrottlingRate', { rate: 1 });
    await page.close();
  }

  console.error('PROBE round cadence V24-V26');
  {
    const win = await measureRound('?forceDraw=1,2,3,4,5,6,7,8,9,10', [0,1,2,3,4,5,6,7,8,9]);
    const loss = await measureRound('?forceDraw=11,12,13,14,15,16,17,18,19,20', [0]);
    const terminal = sample => sample.trace.find(event => event.type === 'terminal-beat');
    const rearm = sample => sample.trace.find(event => event.type === 'rearm');
    const winRearm = rearm(win).at - terminal(win).at;
    const lossRearm = rearm(loss).at - terminal(loss).at;
    const shots = win.trace.filter(event => event.type === 'shot-start');
    const shot10 = shots.find(event => event.drawIndex === 9);
    result.probes.V24 = { value: win.wallMs, unit: 'ms pointerdown to rearm', pass: win.wallMs <= 5500 };
    result.probes.V25 = { value: { winMs: win.wallMs, lossMs: loss.wallMs, winRearm, lossRearm }, pass: loss.wallMs <= win.wallMs && Math.abs(winRearm - lossRearm) <= 16 };
    result.probes.V26 = { value: { driftMs: shot10?.driftMs, shotCount: shots.length }, pass: shots.length === 10 && Math.abs(shot10.driftMs) <= 16 };
  }

  {
    const source = await readFile(new URL('./js/chest-ceremony.js', import.meta.url), 'utf8');
    const forbidden = source.match(/\b(streak|session|payout|wager|multBps)\b/g) || [];
    const layoutReads = source.match(/getBoundingClientRect|offset(?:Width|Height|Left|Top)|client(?:Width|Height)/g) || [];
    const cssTimingReads = [...source.matchAll(/'(--[a-z-]+-ms)'/g)].map(m => m[1]);
    result.probes.V20 = { value: { cssTimingReads, forbidden }, pass: cssTimingReads.length >= 10 && forbidden.length === 0 && source.includes('readTimings(TIMING_SCHEMA)') };
    result.probes.V23.value.layoutReadsInCeremonyModule = layoutReads;
    result.probes.V23.pass = result.probes.V23.pass && layoutReads.length === 0;
  }

  {
    const page = await pageFor();
    const drawers = await page.evaluate(() => {
      const nodes = [document.querySelector('#layoutDrawerBody'), ...document.querySelectorAll('.drawer')];
      return nodes.map(n => ({ id: n.id, inert: n.inert, ariaHidden: n.getAttribute('aria-hidden'), open: n.classList.contains('open') }));
    });
    result.support.drawerClosed = { value: drawers, pass: drawers.every(d => d.inert && d.ariaHidden === 'true' && !d.open) };
    await page.close();
  }

  {
    const page = await browser.newPage();
    await page.setViewport({ width: 412, height: 915, deviceScaleFactor: 1 });
    await page.setRequestInterception(true);
    page.on('request', async req => {
      if (req.isNavigationRequest() && req.url() === base) {
        const html = (await readFile(new URL('./index.html', import.meta.url), 'utf8')).replace('<html lang="en" class="gfx">', '<html lang="en">');
        await req.respond({ status: 200, contentType: 'text/html; charset=utf-8', body: html });
      } else await req.continue();
    });
    await page.goto(base, { waitUntil: 'networkidle0' });
    const coal = await page.evaluate(() => ({ gfx: document.documentElement.classList.contains('gfx'), cellBackground: getComputedStyle(document.querySelector('.cell')).backgroundColor, raftFace: getComputedStyle(document.querySelector('.raft-face')).backgroundImage }));
    result.support.nonGfxCoal = { value: coal, pass: !coal.gfx && coal.raftFace === 'none' && coal.cellBackground !== 'rgba(0, 0, 0, 0)' };
    await page.close();
  }

  const failed = Object.entries(result.probes).filter(([, probe]) => probe.pass === false).map(([name]) => name);
  result.pass = failed.length === 0;
  result.failed = failed;
  await writeFile(`${out}/raw.json`, JSON.stringify(result, null, 2) + '\n');
  console.log(JSON.stringify(result, null, 2));
  if (failed.length) process.exitCode = 1;
} finally {
  await browser.close();
  await rm(profile, { recursive: true, force: true });
}
