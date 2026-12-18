/* S7 fix-round acceptance probes (HANDOFF S6 §2 M1-M4, HIT-RULES-D14 §2/§2.1/§2.2, Tim §3c D1/D2).
 *   node _s7-probe.mjs [port=5333] [out=output/s7-probe] [only=comma,list]
 * S7r2 adds A1 (display == ledger after recovery), V37 (recovered round counted + negative-net summary), A3 (phone pill
 * overlap), D3 (badge rule), D4 (occupant geometry), flash, foam, layers, C2 (keyboard PLAY), C4 (resize in the hit path).
 * Measures on REAL renders: D1 = glyph INK bbox (pixels), D2 = OPAQUE sprite bbox (pixel diff sprite on/off),
 * M1 = top-band luminance, M2 = PerformanceObserver long tasks at 4x CPU over the whole round.
 * Chrome profile lives under %TEMP% and is removed on exit. Exit code 1 on any failed probe. */
import { createRequire } from 'node:module';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const puppeteer = createRequire(new URL('../package.json', import.meta.url))('puppeteer-core');

const port = process.argv[2] || 5333;
const out = process.argv[3] || 'output/s7-probe';
const only = process.argv[4] ? new Set(process.argv[4].split(',')) : null;
const want = name => !only || only.has(name);
const profile = await mkdtemp(join(tmpdir(), 'swoob-keno-s7-'));
await mkdir(out, { recursive: true });
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', userDataDir: profile, protocolTimeout: 600000, args: ['--no-sandbox'] });
const base = `http://127.0.0.1:${port}/`;
const result = { generatedAt: new Date().toISOString(), probes: {} };
const VIEWS = [
  { name: 'desktop', width: 1440, height: 900, dpr: 1 },
  { name: 'pixel7', width: 412, height: 915, dpr: 2.625, mobile: true },
  { name: 'iphone14pro', width: 390, height: 844, dpr: 3, mobile: true },
  { name: 'phone393', width: 393, height: 852, dpr: 3, mobile: true },
  { name: 'pixel7-small', width: 412, height: 788, dpr: 2.625, mobile: true },
];
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const py = (code, ...args) => execFileSync('python', ['-c', code, ...args], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }).trim();

async function open(view, query = '', { throttle = 1 } = {}) {
  const page = await browser.newPage();
  await page.setViewport({ width: view.width, height: view.height, deviceScaleFactor: view.dpr, isMobile: !!view.mobile, hasTouch: !!view.mobile });
  await page.bringToFront();
  await page.goto(base + query, { waitUntil: 'networkidle0' });
  await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); });
  await page.reload({ waitUntil: 'networkidle0' });
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(() => {
    window.__trace = [];
    addEventListener('swoob:presentation-trace', event => window.__trace.push(event.detail));
  });
  if (throttle !== 1) {
    const client = await page.target().createCDPSession();
    await client.send('Emulation.setCPUThrottlingRate', { rate: throttle });
  }
  return page;
}
const pick = async (page, indices) => { for (const index of indices) await page.click(`.cell[data-index="${index}"]`); };
const settledNonce = (page, nonce, timeout = 20000) => page.waitForFunction(n => document.documentElement.dataset.roundSettled === String(n) && document.documentElement.dataset.roundState === 'settled', { timeout }, nonce);
async function playRound(page, nonce = 0) {
  const start = await page.evaluate(() => performance.now());
  await page.click('#play');
  await settledNonce(page, nonce);
  return page.evaluate(started => {
    const trace = window.__trace.slice();
    const rearm = trace.filter(event => event.type === 'rearm').pop();
    return { wallMs: rearm.at - started, trace };
  }, start);
}
const rects = page => page.evaluate(() => [...document.querySelectorAll('.cell')].map(cell => {
  const r = cell.getBoundingClientRect(); return { i: Number(cell.dataset.index), x: r.x, y: r.y, w: r.width, h: r.height };
}));

try {
  /* ---------- D1: numeral INK centring + identical cap height, all 5 viewports ---------- */
  if (want('D1')) {
    result.probes.D1 = { views: {} };
    for (const view of VIEWS) {
      const page = await open(view);
      await page.addStyleTag({ content: `html.gfx .cell > :not(.cell-number){visibility:hidden!important}
        html.gfx .cell-number{color:#ff00ff!important;text-shadow:none!important}
        .cannon-layer,.cannon-gun,.marquee,.bottom-zone,.ladder,.ladder-hint,.ladder-cap,.layout-drawer{visibility:hidden!important}
        html.gfx .ground{background:#000!important}
        html.gfx .board{animation:none!important}` });
      await sleep(150);
      const cellRects = await rects(page);
      const styles = await page.evaluate(() => new Set([...document.querySelectorAll('.cell-number')].map(n => { const c = getComputedStyle(n); return [c.fontFamily, c.fontSize, c.fontWeight, c.lineHeight, c.transform].join('|'); })).size);
      const shot = `${out}/d1-${view.name}.png`;
      await page.screenshot({ path: shot });
      const ink = JSON.parse(py(`
import json,sys
from PIL import Image
import numpy as np
a=np.asarray(Image.open(sys.argv[1]).convert('RGB')).astype(int)
dpr=float(sys.argv[2]); cells=json.loads(sys.argv[3]); out=[]
m=(np.minimum(a[:,:,0],a[:,:,2])-a[:,:,1])>110
for c in cells:
  x0=int(c['x']*dpr); y0=int(c['y']*dpr); x1=int((c['x']+c['w'])*dpr); y1=int((c['y']+c['h'])*dpr)
  sub=m[y0:y1,x0:x1]; ys,xs=np.nonzero(sub)
  if len(xs)==0: out.append(None); continue
  bx0,bx1,by0,by1=xs.min(),xs.max()+1,ys.min(),ys.max()+1
  out.append({'i':c['i'],'dx':((bx0+bx1)/2-(x1-x0)/2)/dpr,'dy':((by0+by1)/2-(y1-y0)/2)/dpr,'capPx':(by1-by0)/dpr,'wPx':(bx1-bx0)/dpr})
print(json.dumps(out))`, shot, String(view.dpr), JSON.stringify(cellRects)));
      const found = ink.filter(Boolean);
      const caps = found.map(v => v.capPx);
      const worst = found.reduce((w, v) => (Math.max(Math.abs(v.dx), Math.abs(v.dy)) > Math.max(Math.abs(w.dx), Math.abs(w.dy)) ? v : w), found[0]);
      const r = {
        cells: found.length, maxAbsDx: Math.max(...found.map(v => Math.abs(v.dx))), maxAbsDy: Math.max(...found.map(v => Math.abs(v.dy))),
        capMin: Math.min(...caps), capMax: Math.max(...caps), capSpreadPx: Math.max(...caps) - Math.min(...caps), onePhysicalPx: 1 / view.dpr,
        worstCell: worst.i + 1, worst, distinctNumeralStyles: styles,
      };
      // one computed style for all 40 numerals; ink-height spread <= 1 CSS px = the round-digit overshoot of the face
      r.pass = r.cells === 40 && r.maxAbsDx <= 2 && r.maxAbsDy <= 2 && styles === 1 && r.capSpreadPx <= 1 + 1e-6;
      result.probes.D1.views[view.name] = r;
      await page.close();
    }
    result.probes.D1.pass = Object.values(result.probes.D1.views).every(v => v.pass);
  }

  /* D2 (numeral over a >= 70 % sprite + its contrast) is retired by the artotty S7 ruling: an occupied tile no longer
   * shows a centred numeral. Occupant geometry is D4, the badge rule is D3 (S7r2 block below). */

  /* ---------- M1: top-band luminance (top 12 %), MIN over 4 swell phases, 4 viewports + a must-fail flat-teal control ----------
   * Gate (S7r2, verotty MAJOR 2): (a) min over phases 0 / 6.25 / 12.5 / 18.75 s of the mean linear luminance x255 of the
   * rendered top band >= 40 + 1.5 margin, AND (b) the band's ground plate carries harbour structure: the std-dev of the
   * ground-only band luminance >= M1_TEXTURE_MIN. Control: the harbour image replaced by its flat base colour #168fa5; the
   * gate MUST fail on it (flat teal passes a bare brightness bar on phones, so (a) alone cannot tell them apart). */
  if (want('M1')) {
    const M1_BAR = 40, M1_MARGIN = 1.5, M1_TEXTURE_MIN = 6;
    const PHASES = [0, 6.25, 12.5, 18.75];
    const bandL = shot => JSON.parse(py(`
from PIL import Image
import numpy as np,sys,json
a=np.asarray(Image.open(sys.argv[1]).convert('RGB'),dtype=float)
b=a[:round(a.shape[0]*.12)]/255.0
b=np.where(b<=.04045,b/12.92,((b+.055)/1.055)**2.4)
L=(.2126*b[:,:,0]+.7152*b[:,:,1]+.0722*b[:,:,2])*255
print(json.dumps({'mean':float(L.mean()),'std':float(L.std())}))`, shot));
    const gate = async (page, view, tag) => {
      const phases = [];
      let texture = Infinity;
      for (const t of PHASES) {
        const ph = await page.addStyleTag({ content: `.ground, html.gfx .board { animation-delay: -${t}s !important; animation-play-state: paused !important; }` });
        await sleep(250);
        const shot = `${out}/m1-${view.name}-${tag}-${t}.png`;
        await page.screenshot({ path: shot });
        const full = bandL(shot);
        const only = await page.addStyleTag({ content: 'body *{visibility:hidden!important} .ground, .ground *{visibility:visible!important}' });
        await sleep(120);
        const gshot = `${out}/m1-${view.name}-${tag}-${t}-ground.png`;
        await page.screenshot({ path: gshot });
        const ground = bandL(gshot);
        await only.evaluate(n => n.remove());
        await ph.evaluate(n => n.remove());
        phases.push({ t, meanL: full.mean, groundStd: ground.std });
        texture = Math.min(texture, ground.std);
      }
      const minL = Math.min(...phases.map(p => p.meanL));
      return { phases, minL, marginOverBar: minL - M1_BAR, minGroundTextureStd: texture, pass: minL >= M1_BAR + M1_MARGIN && texture >= M1_TEXTURE_MIN };
    };
    result.probes.M1 = { views: {}, control: {} };
    for (const view of [VIEWS[0], VIEWS[1], VIEWS[2], VIEWS[3]]) {
      const page = await open(view);
      result.probes.M1.views[view.name] = await gate(page, view, 'harbour');
      await page.addStyleTag({ content: 'html.gfx .ground { background: #168fa5 !important; }' });
      result.probes.M1.control[view.name] = await gate(page, view, 'flatTeal');
      await page.close();
    }
    const controlAllFail = Object.values(result.probes.M1.control).every(v => !v.pass);
    result.probes.M1.controlMustFail = { pass: controlAllFail };
    result.probes.M1.pass = Object.values(result.probes.M1.views).every(v => v.pass) && controlAllFail;
  }

  /* ---------- M2: long tasks at 4x CPU, whole round + 1.5 s after re-arm ---------- */
  if (want('M2')) {
    result.probes.M2 = { runs: {} };
    for (const [name, query, picks, turbo] of [
      ['tenHitNormal', '?forceDraw=1,2,3,4,5,6,7,8,9,10', [0,1,2,3,4,5,6,7,8,9], false],
      ['tenHitTurbo', '?forceDraw=1,2,3,4,5,6,7,8,9,10', [0,1,2,3,4,5,6,7,8,9], true],
      ['lossNormal', '?forceDraw=11,12,13,14,15,16,17,18,19,20', [0,1,2,3,4], false],
    ]) {
      const page = await open(VIEWS[0], query);
      await pick(page, picks);
      if (turbo) await page.click('#turbo');
      await sleep(300);
      const client = await page.target().createCDPSession();
      await client.send('Emulation.setCPUThrottlingRate', { rate: 4 });
      await page.evaluate(() => {
        window.__long = [];
        new PerformanceObserver(list => { for (const e of list.getEntries()) window.__long.push({ start: e.startTime, duration: e.duration }); }).observe({ entryTypes: ['longtask'] });
      });
      const sample = await playRound(page, 0);
      await sleep(1500);
      const long = await page.evaluate(() => window.__long);
      const ceremony = sample.trace.find(e => e.type === 'ceremony-start')?.at, terminal = sample.trace.find(e => e.type === 'terminal-beat')?.at;
      result.probes.M2.runs[name] = { long, maxMs: Math.max(0, ...long.map(t => t.duration)), ceremony: [ceremony, terminal], pass: long.every(t => t.duration <= 50) };
      await client.send('Emulation.setCPUThrottlingRate', { rate: 1 });
      await page.close();
    }
    result.probes.M2.pass = Object.values(result.probes.M2.runs).every(v => v.pass);
  }

  /* ---------- cadence: V24/V25/V26 + breakdown, V33 turbo, V35 fixed list ---------- */
  if (want('cadence')) {
    const measure = async (query, picks, turbo = false) => {
      const page = await open(VIEWS[0], query);
      await pick(page, picks);
      if (turbo) await page.click('#turbo');
      await sleep(300);
      const sample = await playRound(page, 0);
      await page.close();
      const t = type => sample.trace.filter(e => e.type === type);
      const shots = t('shot-start');
      const first = shots[0];
      return {
        wallMs: sample.wallMs, shotDrift: shots.map(e => +e.driftMs.toFixed(2)),
        shot10FromOrigin: shots[9] ? shots[9].scheduledAt - shots[9].origin : null,
        landings: t('landing').map(e => +(e.at - first.origin).toFixed(1)),
        lastLanding: t('landing').pop().at - first.origin, ceremonyStart: t('ceremony-start')[0].at - first.origin,
        terminal: t('terminal-beat')[0].at - first.origin, rearmLatency: t('rearm')[0].at - t('terminal-beat')[0].at,
      };
    };
    const win10 = await measure('?forceDraw=1,2,3,4,5,6,7,8,9,10', [0,1,2,3,4,5,6,7,8,9]);
    const loss10 = await measure('?forceDraw=11,12,13,14,15,16,17,18,19,20', [0,1,2,3,4,5,6,7,8,9]);
    const win1 = await measure('?forceDraw=1,21,22,23,24,25,26,27,28,29', [0]);
    const loss1 = await measure('?forceDraw=21,22,23,24,25,26,27,28,29,30', [0]);
    const win1late = await measure('?forceDraw=21,22,23,24,25,26,27,28,29,1', [0]);
    result.probes.V24 = { value: win10.wallMs, target: 5380, ceiling: 5500, breakdown: win10, pass: win10.wallMs <= 5380 + 16 };
    result.probes.V25 = { value: { win10: win10.wallMs, loss10: loss10.wallMs, win1: win1.wallMs, loss1: loss1.wallMs, win1late: win1late.wallMs,
      rearm: [win10.rearmLatency, loss10.rearmLatency, win1.rearmLatency, loss1.rearmLatency] },
      pass: loss10.wallMs <= win10.wallMs && loss1.wallMs <= win1.wallMs && loss1.wallMs <= win1late.wallMs
        && Math.max(win10.rearmLatency, loss10.rearmLatency, win1.rearmLatency, loss1.rearmLatency) - Math.min(win10.rearmLatency, loss10.rearmLatency, win1.rearmLatency, loss1.rearmLatency) <= 16
        && Math.max(win10.rearmLatency, loss10.rearmLatency) <= 60 };
    result.probes.V26 = { value: { shot10DriftMs: win10.shotDrift[9], allDrift: win10.shotDrift, shot10FromOrigin: win10.shot10FromOrigin },
      pass: win10.shotDrift.length === 10 && win10.shotDrift.every(d => Math.abs(d) <= 16) && win10.shot10FromOrigin === 3060 };
    const t10 = await measure('?forceDraw=1,2,3,4,5,6,7,8,9,10', [0,1,2,3,4,5,6,7,8,9], true);
    const t0 = await measure('?forceDraw=11,12,13,14,15,16,17,18,19,20', [0,1,2,3,4,5,6,7,8,9], true);
    result.probes.V33 = { value: { turbo10hit: t10.wallMs, turbo0hit: t0.wallMs, shot10FromOrigin: t10.shot10FromOrigin, drift: t10.shotDrift },
      pass: t10.wallMs <= 2900 && t10.wallMs >= 1800 && t0.wallMs >= 1800 && t0.wallMs <= t10.wallMs && t10.shot10FromOrigin === 1350 };
    const page = await open(VIEWS[0]);
    const FIXED = ['--hit-flash-ms', '--hit-flash-delay-ms', '--hit-stop-ms', '--ceremony-hitstop-ms', '--boat-sink-ms', '--re-arm-ms'];
    const COMPRESSED = { '--first-shot-delay-ms': [60, 40], '--shot-step-ms': [340, 150], '--shell-flight-ms': [320, 140], '--hit-beat-ms': [430, 260], '--hit-settle-ms': [330, 220],
      '--miss-beat-ms': [300, 180], '--settle-gap-ms': [200, 120], '--chest-stagger-ms': [70, 40], '--chest-window-ms': [640, 420], '--count-up-ms': [600, 400], '--autoplay-gap-ms': [450, 450], '--round-floor-ms': [1800, 1800] };
    const read = names => page.evaluate(list => Object.fromEntries(list.map(n => [n, getComputedStyle(document.documentElement).getPropertyValue(n).trim()])), names);
    const normal = await read([...FIXED, ...Object.keys(COMPRESSED)]);
    await page.click('#turbo');
    const turbo = await read([...FIXED, ...Object.keys(COMPRESSED)]);
    await page.close();
    const ms = v => parseFloat(v);
    result.probes.V35 = { value: { normal, turbo }, pass: FIXED.every(n => normal[n] === turbo[n])
      && Object.entries(COMPRESSED).every(([n, [a, b]]) => ms(normal[n]) === a && ms(turbo[n]) === b)
      && ms(turbo['--shot-step-ms']) >= 150 && ms(turbo['--shell-flight-ms']) >= .9 * ms(turbo['--shot-step-ms']) && ms(turbo['--hit-beat-ms']) >= 260 };
  }

  /* ---------- gun geometry: nearest visible gun for every cell, deterministic over the swell ---------- */
  /* ---------- guns: RETIRED in S7r4. It measured the DOM `.cannon-gun` sprites, which S7r3 removed (the guns are drawn by
   * the Spine rig). Gun choice + visibility is now checked by _s7r4-probe.mjs (views / share / freeze: nearest VISIBLE gun,
   * per-round freeze, bastion fallback) and _s7r3-probe.mjs (rest / resize: runtime mouth bone vs the layout). ---------- */
  if (want('guns')) result.probes.guns = { retired: true, supersededBy: ['_s7r4-probe.mjs views,share,freeze', '_s7r3-probe.mjs rest,resize'] };

  /* ---------- rig seam: a fake Spine rig with leadMs 60 receives fire/impact at the beat-sheet times ---------- */
  if (want('rig')) {
    const page = await open(VIEWS[0], '?forceDraw=1,2,3,11,12,13,4,14,5,15');
    await page.evaluate(async () => {
      const cannon = await import('/js/cannon.js');
      window.__rig = { fire: [], impact: [] };
      cannon.installRig({
        leadMs: 60,
        fire(gunName, gun, ctx) { window.__rig.fire.push({ at: performance.now(), fireAt: ctx.fireAt, gunName }); },
        impact(cell, variant) { window.__rig.impact.push({ at: performance.now(), cell: Number(cell.dataset.index), variant }); },
      });
    });
    await pick(page, [0,1,2,3,4]);
    const sample = await playRound(page, 0);
    const rig = await page.evaluate(() => window.__rig);
    const landings = sample.trace.filter(e => e.type === 'landing');
    const flight = 320;
    const fireLead = rig.fire.map(f => f.fireAt - f.at);
    const impactVsLanding = rig.impact.map((imp, k) => imp.at - landings[k].at);
    const impactVsFire = rig.impact.map((imp, k) => imp.at - rig.fire[k].fireAt - flight);
    const variants = rig.impact.map(i => i.variant).join('');
    result.probes.rigSeam = { value: { fires: rig.fire.length, impacts: rig.impact.length, fireLead, impactVsFire, impactVsLanding, variants },
      pass: rig.fire.length === 10 && rig.impact.length === 10 && fireLead.every(l => Math.abs(l - 60) <= 16) && impactVsFire.every(d => d >= -1 && d <= 33)
        && impactVsLanding.every(d => Math.abs(d) <= 1)
        && variants === ['HIT','HIT','HIT','SPLASH','SPLASH','SPLASH','HIT','SPLASH','HIT','SPLASH'].join('') && sample.wallMs < 6000 };
    await page.evaluate(async () => (await import('/js/cannon.js')).resetRig());
    await page.close();
  }

  /* ---------- M3: a throw after commit (fx layer gone) and a throwing rig still re-arm; M4: sound truth ---------- */
  if (want('M3')) {
    const page = await open(VIEWS[1], '?forceDraw=1,2,3,4,5,6,7,8,9,10');
    await pick(page, [0]);
    await page.evaluate(() => document.querySelector('#fxLayer').remove());
    await page.click('#play');
    await page.waitForFunction(() => document.documentElement.dataset.roundState === 'settled', { timeout: 10000 });
    await sleep(300);
    const a = await page.evaluate(() => ({ round: document.querySelector('#roundNo').textContent, playDisabled: document.querySelector('#play').disabled, locked: document.querySelectorAll('.cell.lock').length, history: document.querySelectorAll('#history > *').length }));
    await page.close();
    const page2 = await open(VIEWS[1], '?forceDraw=1,2,3,4,5,6,7,8,9,10');
    await page2.evaluate(async () => (await import('/js/cannon.js')).installRig({ fire() { throw new Error('rig fire boom'); }, impact() { throw new Error('rig impact boom'); } }));
    await pick(page2, [0]);
    const s2 = await playRound(page2, 0);
    const b = await page2.evaluate(() => ({ playDisabled: document.querySelector('#play').disabled, locked: document.querySelectorAll('.cell.lock').length, chests: document.querySelectorAll('.cell.hit').length }));
    await page2.close();
    result.probes.M3 = { value: { fxLayerRemoved: a, throwingRig: { ...b, wallMs: s2.wallMs } },
      pass: a.round.includes('#2') && !a.playDisabled && a.locked === 0 && !b.playDisabled && b.locked === 0 };
  }
  if (want('M4')) {
    const page = await browser.newPage();
    await page.setViewport({ width: 412, height: 915, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
    await page.evaluateOnNewDocument(() => {
      window.__tones = 0;
      class Param { setValueAtTime(v) { if (this.v === undefined) this.v = v; } exponentialRampToValueAtTime() {} linearRampToValueAtTime() {} }
      class Node { constructor() { this.frequency = new Param(); this.gain = new Param(); this.type = ''; } connect() { return this; } start() { if (this.frequency.v === 520) window.__tones++; } stop() {} }
      window.AudioContext = class { constructor() { this.state = 'running'; this.currentTime = 0; this.destination = {}; } createOscillator() { return new Node(); } createGain() { return new Node(); } resume() { return Promise.resolve(); } };
      window.webkitAudioContext = window.AudioContext;
    });
    await page.goto(base + '?forceDraw=31,32,33,34,35,36,37,38,39,40', { waitUntil: 'networkidle0' });
    await page.evaluate(() => { localStorage.clear(); });
    await page.reload({ waitUntil: 'networkidle0' });
    const tones = () => page.evaluate(() => window.__tones);
    const t0 = await tones();
    await page.click('.cell[data-index="0"]');
    const t1 = await tones();
    await pick(page, [1,2,3,4,5,6,7,8,9]);
    const t2 = await tones();
    const pressed = await page.$eval('.cell[data-index="10"]', node => { node.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 1, bubbles: true })); return node.classList.contains('pressed'); });
    await page.$eval('.cell[data-index="10"]', node => node.dispatchEvent(new PointerEvent('pointerup', { pointerId: 1, bubbles: true })));
    await page.click('.cell[data-index="10"]');
    const t3 = await tones();
    await page.click('#play');
    await page.waitForFunction(() => document.documentElement.dataset.roundState === 'drawing', { timeout: 3000 });
    await sleep(100);
    const t4 = await tones();
    await page.$eval('.cell[data-index="10"]', node => { node.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 1, bubbles: true })); node.click(); });
    const t5 = await tones();
    result.probes.M4 = { value: { firstPickTones: t1 - t0, tenPicksTones: t2 - t1, fullCardVisualAck: pressed, fullCardTones: t3 - t2, lockedTones: t5 - t4 },
      pass: t1 - t0 > 0 && pressed && t3 === t2 && t5 === t4 };
    await page.close();
  }

  /* ---------- autoplay: STOP at random points (V36), balance stop, loss limit, anti-escalation (V34), required limit ---------- */
  if (want('auto')) {
    const startRun = async (page, rounds, loss, turbo = true) => {
      if (turbo) await page.click('#turbo');
      await page.click('#auto');
      await page.select('#autoRounds', String(rounds));
      if (loss) await page.select('#autoLoss', String(loss));
      await page.click('#play');
    };
    const stops = [];
    for (let k = 0; k < 6; k++) {
      const page = await open(VIEWS[1], '?forceDraw=1,12,13,14,15,16,17,18,19,20');
      await pick(page, [0, 1]);
      await startRun(page, 10, 25);
      await page.waitForFunction(() => document.querySelector('#play').textContent.includes('STOP'), { timeout: 3000 });
      const delay = 400 + Math.floor(Math.random() * 5200);
      await sleep(delay);
      const before = await page.evaluate(() => ({ nonce: document.documentElement.dataset.roundSettled ?? null, state: document.documentElement.dataset.roundState }));
      const visible = await page.$eval('#play', b => { const r = b.getBoundingClientRect(); const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return (top === b || b.contains(top)) && !b.disabled && r.width >= 44 && r.height >= 44; });
      await page.click('#play');
      await page.waitForFunction(() => !document.querySelector('#play').textContent.includes('STOP'), { timeout: 10000 });
      await sleep(400);
      const after = await page.evaluate(() => ({ nonce: document.documentElement.dataset.roundSettled, state: document.documentElement.dataset.roundState, status: document.querySelector('#status').textContent, busyLocks: document.querySelectorAll('.cell.lock').length }));
      const last = Number(before.nonce ?? -1);
      const nonceOk = before.state === 'drawing' ? Number(after.nonce) === last + 1 : Number(after.nonce) <= last + 1;
      stops.push({ delay, before, after, visible, pass: visible && nonceOk && after.state === 'settled' && after.busyLocks === 0 && /AUTO/.test(after.status) });
      await page.close();
    }
    result.probes.V36 = { value: stops, pass: stops.every(s => s.pass) };
    {
      const page = await open(VIEWS[1], '?forceDraw=11,12,13,14,15,16,17,18,19,20');
      await pick(page, [0]);
      for (let step = 0; step < 6; step++) await page.click('#inc');
      await startRun(page, 100, 25);
      await page.waitForFunction(() => document.querySelector('#status').textContent.includes('BALANCE BELOW BET'), { timeout: 60000 });
      const v = await page.evaluate(() => ({ round: document.querySelector('#roundNo').textContent, balance: document.querySelector('#balance').textContent, status: document.querySelector('#status').textContent, lit: document.querySelectorAll('.plate.show, .val.won').length }));
      result.probes.autoBalanceStop = { value: v, pass: v.balance === '0.00' && v.status.includes('BALANCE BELOW BET') };
      await page.close();
    }
    {
      const page = await open(VIEWS[1], '?forceDraw=11,12,13,14,15,16,17,18,19,20');
      await pick(page, [0]);
      await startRun(page, 100, 5);
      await page.waitForFunction(() => document.querySelector('#status').textContent.includes('LOSS LIMIT'), { timeout: 60000 });
      const v = await page.evaluate(() => ({ round: document.querySelector('#roundNo').textContent, balance: document.querySelector('#balance').textContent, status: document.querySelector('#status').textContent }));
      result.probes.autoLossLimit = { value: v, pass: v.round.includes('#6') && v.status.includes('LOSS LIMIT') };
      await page.close();
    }
    {
      const page = await open(VIEWS[1], '?forceDraw=1,12,13,14,15,16,17,18,19,20');
      await pick(page, [0]);
      await page.click('#auto');
      await page.select('#autoRounds', '10');
      await page.click('#play');
      await sleep(500);
      const v = await page.evaluate(() => ({ state: document.documentElement.dataset.roundState, status: document.querySelector('#status').textContent, configOpen: !document.querySelector('#autoConfig').hidden }));
      result.probes.autoRequiresLossLimit = { value: v, pass: v.state === 'idle' && /loss limit/i.test(v.status) && v.configOpen };
      await page.close();
    }
    {
      const page = await open(VIEWS[0], '?forceDraw=1,12,13,14,15,16,17,18,19,20');
      await pick(page, [0, 1]);
      await startRun(page, 10, 25);
      await page.waitForFunction(() => document.querySelector('#status').textContent.includes('AUTO COMPLETE'), { timeout: 60000 });
      const trace = await page.evaluate(() => window.__trace);
      const perRound = [];
      let current = null;
      for (const e of trace) {
        if (e.type === 'shot-start' && e.drawIndex === 0) { current = { shots: [], landings: [], origin: e.origin }; perRound.push(current); }
        if (!current) continue;
        if (e.type === 'shot-start') current.shots.push(e.scheduledAt - e.origin);
        if (e.type === 'landing') current.landings.push(+(e.at - current.origin).toFixed(0));
        if (e.type === 'ceremony-start') current.ceremony = e.at - current.origin;
        if (e.type === 'terminal-beat') current.terminal = e.at - current.origin;
      }
      const r1 = perRound[0], rN = perRound[perRound.length - 1];
      const sameSchedule = perRound.every(r => JSON.stringify(r.shots) === JSON.stringify(r1.shots));
      const landingSpread = Math.max(...r1.landings.map((l, i) => Math.abs(l - rN.landings[i])));
      result.probes.V34 = { value: { rounds: perRound.length, round1: r1, roundN: rN, sameSchedule, landingSpreadMs: landingSpread, terminalDiff: rN.terminal - r1.terminal },
        pass: perRound.length === 10 && sameSchedule && landingSpread <= 16 && Math.abs(rN.terminal - r1.terminal) <= 32 };
      await page.close();
    }
    result.probes.auto = { pass: ['V36', 'autoBalanceStop', 'autoLossLimit', 'autoRequiresLossLimit', 'V34'].every(k => result.probes[k].pass) };
  }

  /* ======================= S7 round 2 (S7r2) probes ======================= */
  const PHONES = [VIEWS[1], VIEWS[2], VIEWS[3]];
  const CORE4 = [VIEWS[0], VIEWS[1], VIEWS[2], VIEWS[3]];
  const toMicro = text => { const neg = text.trim().startsWith('-'); const [w, f = '0'] = text.trim().replace(/^[-+]/, '').split('.'); const v = BigInt(w) * 1_000_000n + BigInt(f.padEnd(2, '0').slice(0, 2)) * 10_000n; return neg ? -v : v; };
  const overlapArea = (a, b) => (a && b ? Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y)) : 0);

  /* ---------- A1: after an error recovery the displayed balance equals the ledger, at every injection point ---------- */
  if (want('A1')) {
    const INJECT = {
      lockAdd: () => { const o = DOMTokenList.prototype.add; let done = false; DOMTokenList.prototype.add = function (...a) { if (!done && a.includes('lock')) { done = true; throw new Error('probe: lock add'); } return o.apply(this, a); }; },
      cellRect5: () => { const o = Element.prototype.getBoundingClientRect; let n = 0; Element.prototype.getBoundingClientRect = function () { if (this.classList?.contains('cell') && document.documentElement.dataset.roundState === 'drawing' && ++n === 5) throw new Error('probe: 5th cell rect in the shot path'); return o.call(this); }; }, // S7r4: replaces gunRect5 (its .cannon-gun sprites were removed in S7r3, so it injected nothing); fireCannon reads the target cell's rect on every view -> the shot rejects -> recovery
      ceremonyClock: () => { const o = Node.prototype.appendChild; let done = false; Node.prototype.appendChild = function (c) { if (!done && c?.classList?.contains('ceremony-clock')) { done = true; throw new Error('probe: ceremony clock'); } return o.call(this, c); }; },
      fxLayerRemoved: () => { document.querySelector('#fxLayer').remove(); },
    };
    result.probes.A1 = { points: {} };
    for (const [name, inject] of Object.entries(INJECT)) {
      const page = await open(VIEWS[1], '?forceDraw=1,2,3,4,5,6,7,8,9,10');
      await pick(page, [0]);
      const before = await page.evaluate(() => ({ bal: document.querySelector('#balance').textContent, bet: document.querySelector('#bet').textContent }));
      const payoutMicro = await page.evaluate(async bet => { const M = await import('/js/math.js'); return String(M.settlePayout(BigInt(bet), 1, 1)); }, String(toMicro(before.bet)));
      const expected = toMicro(before.bal) - toMicro(before.bet) + BigInt(payoutMicro);
      await page.evaluate(`(${inject.toString()})()`);
      await page.evaluate(() => { window.__balTrace = []; const t0 = performance.now(); const tick = () => { window.__balTrace.push([performance.now(), document.querySelector('#balance').textContent]); if (performance.now() - t0 < 20000) requestAnimationFrame(tick); }; requestAnimationFrame(tick); });
      await page.click('#play');
      await page.waitForFunction(() => document.documentElement.dataset.roundState === 'settled' || document.documentElement.dataset.roundState === 'idle' && document.querySelector('#roundNo').textContent.includes('#2'), { timeout: 15000 }).catch(() => {});
      const settledAt = await page.evaluate(() => performance.now());
      await sleep(1500);
      const r = await page.evaluate(() => ({ trace: window.__balTrace, round: document.querySelector('#roundNo').textContent, status: document.querySelector('#status').textContent, locks: document.querySelectorAll('.cell.lock').length, playDisabled: document.querySelector('#play').disabled, final: document.querySelector('#balance').textContent }));
      const after = r.trace.filter(([t]) => t >= settledAt + 500).map(([, v]) => v);
      const expectedText = (expected / 1_000_000n).toString() + '.' + ((expected % 1_000_000n) / 10_000n).toString().padStart(2, '0');
      const distinct = [...new Set(r.trace.map(([, v]) => v))];
      result.probes.A1.points[name] = { expected: expectedText, final: r.final, displaySequence: distinct, samplesAfterRecovery: after.length, allAfterEqual: after.every(v => v === expectedText), round: r.round, locks: r.locks, playDisabled: r.playDisabled,
        pass: r.final === expectedText && after.length > 0 && after.every(v => v === expectedText) && r.locks === 0 && !r.playDisabled && r.round.includes('#2') };
      await page.close();
    }
    result.probes.A1.pass = Object.values(result.probes.A1.points).every(v => v.pass);
  }

  /* ---------- B / V37: recovered round counted in autoplay; negative-net summary silent + unlit ---------- */
  if (want('V37')) {
    const toneStub = () => {
      window.__tones = [];
      class Param { setValueAtTime(v) { if (this.v === undefined) this.v = v; } exponentialRampToValueAtTime() {} linearRampToValueAtTime() {} setTargetAtTime() {} cancelScheduledValues() {} }
      class Node { constructor() { this.frequency = new Param(); this.gain = new Param(); this.detune = new Param(); this.Q = new Param(); this.type = ''; } connect() { return this; } disconnect() {} start() { window.__tones.push({ at: performance.now(), hz: this.frequency.v }); } stop() {} }
      window.AudioContext = class { constructor() { this.state = 'running'; this.currentTime = 0; this.destination = {}; this.sampleRate = 44100; } createOscillator() { return new Node(); } createGain() { return new Node(); } createBiquadFilter() { return new Node(); } createBufferSource() { return new Node(); } createBuffer() { return { getChannelData: () => new Float32Array(1) }; } resume() { return Promise.resolve(); } };
      window.webkitAudioContext = window.AudioContext;
    };
    const openStub = async (view, query) => {
      const page = await browser.newPage();
      await page.setViewport({ width: view.width, height: view.height, deviceScaleFactor: 1, isMobile: !!view.mobile, hasTouch: !!view.mobile });
      await page.evaluateOnNewDocument(toneStub);
      await page.goto(base + query, { waitUntil: 'networkidle0' });
      await page.evaluate(() => { localStorage.clear(); });
      await page.reload({ waitUntil: 'networkidle0' });
      await page.evaluate(() => { window.__trace = []; addEventListener('swoob:presentation-trace', e => window.__trace.push(e.detail)); });
      return page;
    };
    const startRun = async (page, rounds, loss) => { await page.click('#turbo'); await page.click('#auto'); await page.select('#autoRounds', String(rounds)); await page.select('#autoLoss', String(loss)); await page.click('#play'); };
    const parseSummary = text => { const m = text.match(/AUTO (.+?) · (\d+) rounds · wagered ([\d.]+) · returned ([\d.]+) · net ([-+]?[\d.]+)/); return m && { reason: m[1], played: Number(m[2]), wagered: toMicro(m[3]), returned: toMicro(m[4]), net: toMicro(m[5]) }; };
    /* (a) negative net: losing rounds until the 5-bet loss limit; summary factual, no tone and nothing lit after the last terminal beat */
    {
      const page = await openStub(VIEWS[1], '?forceDraw=11,12,13,14,15,16,17,18,19,20');
      await pick(page, [0]);
      const startBal = toMicro(await page.$eval('#balance', n => n.textContent));
      const bet = toMicro(await page.$eval('#bet', n => n.textContent));
      await startRun(page, 10, 5);
      await page.waitForFunction(() => /AUTO .* rounds · wagered/.test(document.querySelector('#status').textContent), { timeout: 60000 });
      await sleep(1200);
      const v = await page.evaluate(() => {
        const lastTerminal = window.__trace.filter(e => e.type === 'terminal-beat').pop()?.at ?? 0;
        return { status: document.querySelector('#status').textContent, hot: document.querySelector('#status').classList.contains('hot'), balance: document.querySelector('#balance').textContent,
          tonesAfterTerminal: window.__tones.filter(t => t.at > lastTerminal).length, plateClass: document.querySelector('#plate').className, winClass: document.querySelector('#win').className,
          lit: document.querySelectorAll('.settled-win, .raft-glow, .chest-coins, .plate.show, #stage.shake').length };
      });
      const s = parseSummary(v.status);
      result.probes.V37 = { negativeNet: { ...v, summary: s && { ...s, wagered: String(s.wagered), returned: String(s.returned), net: String(s.net) },
        pass: !!s && /LOSS LIMIT/.test(s.reason) && s.played === 5 && s.wagered === 5n * bet && s.returned === 0n && s.net === -5n * bet && toMicro(v.balance) === startBal + s.net && !v.hot && v.tonesAfterTerminal === 0 && v.lit === 0 && v.plateClass === 'plate' } };
      await page.close();
    }
    /* (b) a presentation error in round 2 (throw on its first board lock): the recovered round is counted */
    {
      const page = await openStub(VIEWS[1], '?forceDraw=1,12,13,14,15,16,17,18,19,20');
      await pick(page, [0, 1]);
      const startBal = toMicro(await page.$eval('#balance', n => n.textContent));
      const bet = toMicro(await page.$eval('#bet', n => n.textContent));
      const payout = BigInt(await page.evaluate(async b => String((await import('/js/math.js')).settlePayout(BigInt(b), 2, 1)), String(bet)));
      await page.evaluate(() => { const o = DOMTokenList.prototype.add; let n = 0; DOMTokenList.prototype.add = function (...a) { if (a.includes('lock') && ++n === 41) throw new Error('probe: round-2 lock'); return o.apply(this, a); }; });
      const pills = [];
      await startRun(page, 10, 25);
      const t0 = Date.now();
      while (Date.now() - t0 < 30000) {
        const snap = await page.evaluate(() => ({ pill: document.querySelector('#autoState').textContent, status: document.querySelector('#status').textContent }));
        if (snap.pill && !pills.includes(snap.pill)) pills.push(snap.pill);
        if (/AUTO .* rounds · wagered/.test(snap.status)) break;
        await sleep(40);
      }
      await sleep(800);
      const v = await page.evaluate(() => ({ status: document.querySelector('#status').textContent, balance: document.querySelector('#balance').textContent, round: document.querySelector('#roundNo').textContent, locks: document.querySelectorAll('.cell.lock').length }));
      const s = parseSummary(v.status);
      const expectNet = 2n * (payout - bet);
      result.probes.V37.recovered = { ...v, pills, summary: s && { ...s, wagered: String(s.wagered), returned: String(s.returned), net: String(s.net) }, expectNet: String(expectNet),
        pass: !!s && /PRESENTATION ERROR/.test(s.reason) && s.played === 2 && s.wagered === 2n * bet && s.returned === 2n * payout && s.net === expectNet
          && toMicro(v.balance) === startBal + expectNet && v.round.includes('#3') && v.locks === 0 };
      await page.close();
    }
    result.probes.V37.pass = result.probes.V37.negativeNet.pass && result.probes.V37.recovered.pass;
  }

  /* ---------- A3: the phone autoplay pill never covers the win plate or the live status ---------- */
  if (want('A3')) {
    result.probes.A3 = { views: {} };
    for (const view of [...PHONES, VIEWS[4], { name: 'iphone14pro-small', width: 390, height: 745, dpr: 3, mobile: true }]) {
      const page = await open(view, '?forceDraw=1,2,3,11,12,13,14,15,16,17');
      await pick(page, [0, 1, 2]);
      await page.click('#turbo'); await page.click('#auto');
      await page.select('#autoRounds', '10'); await page.select('#autoLoss', '25');
      await page.click('#play');
      const worst = { plate: 0, status: 0, play: 0, plaque: 0, board: 0, tab: 0, plateShownSamples: 0, pillSamples: 0, clipped: 0 };
      const t0 = Date.now();
      while (Date.now() - t0 < 9000) {
        const g = await page.evaluate(() => {
          const r = sel => { const n = typeof sel === 'string' ? document.querySelector(sel) : sel; if (!n) return null; const b = n.getBoundingClientRect(); return b.width && b.height ? { x: b.x, y: b.y, w: b.width, h: b.height } : null; };
          const pill = document.querySelector('#autoState');
          const plate = document.querySelector('#plate');
          const visible = n => n && getComputedStyle(n).display !== 'none' && !n.hidden && Number(getComputedStyle(n).opacity) > 0.01;
          return { pill: visible(pill) ? r(pill) : null, clipped: pill.scrollWidth > pill.clientWidth + 1, plate: visible(plate) ? r(plate) : null, status: r('#status'), play: r('#play'), plaque: r('.action-plaque'), board: r('#board'), tab: r('#layoutDrawerToggle') };
        });
        if (g.pill) {
          worst.pillSamples++;
          if (g.plate) worst.plateShownSamples++;
          for (const k of ['plate', 'status', 'play', 'plaque', 'board', 'tab']) worst[k] = Math.max(worst[k], overlapArea(g.pill, g[k]));
          if (g.clipped) worst.clipped++;
        }
        await sleep(30);
      }
      worst.pass = worst.pillSamples > 0 && worst.plateShownSamples > 0 && worst.plate === 0 && worst.status === 0 && worst.play === 0 && worst.plaque === 0 && worst.board === 0 && worst.clipped === 0;
      await page.screenshot({ path: `${out}/a3-${view.name}-autorun.png` });
      result.probes.A3.views[view.name] = worst;
      await page.close();
    }
    result.probes.A3.pass = Object.values(result.probes.A3.views).every(v => v.pass);
  }

  /* ---------- D3: artotty P1 badge rule on all 40 tiles ---------- */
  if (want('D3')) {
    result.probes.D3 = { views: {} };
    const PICKS = [0, 7, 12, 19, 21, 27, 30, 33, 35, 39];
    for (const view of CORE4) {
      const page = await open(view);
      await pick(page, PICKS);
      await sleep(500);
      const g = await page.evaluate(() => [...document.querySelectorAll('.cell')].map(cell => {
        const box = cell.querySelector('.cell-badge-box'), badge = cell.querySelector('.cell-badge'), num = cell.querySelector('.cell-number');
        const bs = getComputedStyle(box), cs = getComputedStyle(badge), ns = getComputedStyle(num);
        const S = Math.min(parseFloat(bs.width), parseFloat(bs.height)); // resolved (fractional) px, unaffected by the board swell rotation
        const px = k => parseFloat(cs[k]);
        return { i: Number(cell.dataset.index), S, top: px('top') / S, left: px('left') / S, h: px('height') / S, w: px('width') / S, topPx: px('top'), leftPx: px('left'),
          badgeOpacity: Number(cs.opacity), numOpacity: Number(ns.opacity), bg: cs.backgroundColor, border: ((m) => (m ? `${m[1]} ${m[2]}px` : 'no rim'))(cs.boxShadow.match(/(rgb\([^)]*\)) 0px 0px 0px ([\d.]+)px inset/)), color: cs.color, textShadow: cs.textShadow, fontPx: parseFloat(cs.fontSize),
          badgeTransition: `${cs.transitionProperty}|${cs.transitionDuration}`, numTransition: `${ns.transitionProperty}|${ns.transitionDuration}`, zBadgeBox: getComputedStyle(box).zIndex };
      }));
      const occupied = g.filter(c => PICKS.includes(c.i)), empty = g.filter(c => !PICKS.includes(c.i));
      const spread = k => Math.max(...g.map(c => c[k])) - Math.min(...g.map(c => c[k]));
      const lin = v => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
      const Lum = ([r, gg, b]) => 0.2126 * lin(r) + 0.7152 * lin(gg) + 0.0722 * lin(b);
      const ratio = (a, b) => { const [x, y] = [Lum(a), Lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
      /* ink centring of the badge digit: paint digits magenta over a black page, measure the ink box vs the badge box */
      await page.addStyleTag({ content: `html.gfx .cell > :not(.cell-badge-box){visibility:hidden!important} .cannon-layer,.cannon-gun,.marquee,.bottom-zone,.ladder,.ladder-hint,.ladder-cap,.layout-drawer,.run-controls{visibility:hidden!important}
        html.gfx .ground{background:#000!important} html.gfx .board{animation:none!important} html.gfx .cell-badge{color:#ff00ff!important;background:#000!important;border-color:#000!important;box-shadow:none!important;transition:none!important}` });
      await sleep(200);
      const rectsB = await page.evaluate(() => [...document.querySelectorAll('.cell-badge')].map(n => { const r = n.getBoundingClientRect(); return { i: Number(n.parentElement.parentElement.dataset.index), x: r.x, y: r.y, w: r.width, h: r.height }; }).filter(r => r.w > 0));
      const shot = `${out}/d3-${view.name}-ink.png`;
      await page.screenshot({ path: shot });
      const ink = JSON.parse(py(`
import json,sys
from PIL import Image
import numpy as np
a=np.asarray(Image.open(sys.argv[1]).convert('RGB')).astype(int)
dpr=float(sys.argv[2]); rs=json.loads(sys.argv[3]); out=[]
m=(np.minimum(a[:,:,0],a[:,:,2])-a[:,:,1])>110
for c in rs:
  x0=int(c['x']*dpr); y0=int(c['y']*dpr); x1=int((c['x']+c['w'])*dpr); y1=int((c['y']+c['h'])*dpr)
  ys,xs=np.nonzero(m[y0:y1,x0:x1])
  if len(xs)==0: out.append(None); continue
  out.append({'i':c['i'],'dx':((xs.min()+xs.max()+1)/2-(x1-x0)/2)/dpr,'dy':((ys.min()+ys.max()+1)/2-(y1-y0)/2)/dpr,'capPx':(ys.max()+1-ys.min())/dpr})
print(json.dumps(out))`, shot, String(view.dpr), JSON.stringify(rectsB))).filter(Boolean);
      const occ = PICKS.map(i => ink.find(v => v.i === i)).filter(Boolean);
      const r = {
        occupiedOk: occupied.every(c => c.badgeOpacity === 1 && c.numOpacity === 0), emptyOk: empty.every(c => c.badgeOpacity === 0 && c.numOpacity === 1),
        badgePctOfS: { top: occupied[0].top * 100, left: occupied[0].left * 100, h: occupied[0].h * 100, w: occupied[0].w * 100 },
        spreadPx: { top: spread('topPx'), left: spread('leftPx') }, spreadPct: { h: spread('h') * 100, w: spread('w') * 100 },
        styles: [...new Set(g.map(c => [c.bg, c.border, c.color, c.textShadow, c.badgeTransition, c.numTransition].join(' / ')))],
        capPctOfS: occ.map(v => v.capPx / g[v.i].S * 100), inkMaxAbsDx: Math.max(...occ.map(v => Math.abs(v.dx))), inkMaxAbsDy: Math.max(...occ.map(v => Math.abs(v.dy))),
        digitVsPlate: ratio([244, 230, 196], [58, 36, 22]), rimVsChestWood: ratio([217, 184, 120], [138, 74, 34]),
      };
      const near = (v, t) => Math.abs(v - t) <= 0.5;
      r.pass = r.occupiedOk && r.emptyOk && near(r.badgePctOfS.top, 4) && near(r.badgePctOfS.left, 4) && near(r.badgePctOfS.h, 28) && near(r.badgePctOfS.w, 36)
        && r.spreadPx.top <= 0.5 && r.spreadPx.left <= 0.5 && r.spreadPct.h <= 0.5 && r.spreadPct.w <= 0.5 && r.styles.length === 1
        && /rgb\(58, 36, 22\) \/ rgb\(217, 184, 120\) 1\.5px \/ rgb\(244, 230, 196\) \/ none/.test(r.styles[0]) && /0\.12s/.test(r.styles[0])
        && occ.length === PICKS.length && r.capPctOfS.every(c => c >= 15.5 && c <= 18.5) && r.inkMaxAbsDx <= 1.5 && r.inkMaxAbsDy <= 1.5 && r.digitVsPlate >= 4.5;
      result.probes.D3.views[view.name] = r;
      await page.close();
    }
    result.probes.D3.pass = Object.values(result.probes.D3.views).every(v => v.pass);
  }

  /* ---------- D4: occupant geometry (artotty P1): boat 92 % S, chest one scale, open lid inside the cell ---------- */
  if (want('D4')) {
    result.probes.D4 = { views: {} };
    /* sprite alpha >= 50 % bboxes, measured from the PNGs (art/r3) */
    const ALPHA = { boat: { x0: .1528, x1: .8472, y0: .1496, y1: .8484 }, closed: { x0: .2301, x1: .8466, y0: .3210, y1: .8267 }, open: { x0: .1562, x1: .8466, y0: .1506, y1: .8267 } };
    const measure = (page, selector, key) => page.evaluate((selector, a) => [...document.querySelectorAll(selector)].map(node => {
      const cell = node.closest('.cell'); const c = cell.getBoundingClientRect(); const e = node.getBoundingClientRect(); const S = Math.min(c.width, c.height);
      const box = { l: e.x + a.x0 * e.width, r: e.x + a.x1 * e.width, t: e.y + a.y0 * e.height, b: e.y + a.y1 * e.height };
      return { i: Number(cell.dataset.index), S, hPct: 100 * (box.b - box.t) / S, wPct: 100 * (box.r - box.l) / S, bottomPct: 100 * (box.b - c.y) / S, topPct: 100 * (box.t - c.y) / S,
        centreXPct: 100 * ((box.l + box.r) / 2 - c.x) / S, cellCentreXPct: 100 * (c.width / 2) / S,
        overflow: { top: c.y - box.t, left: c.x - box.l, right: box.r - (c.x + c.width), bottom: box.b - (c.y + c.height) },
        marginsPct: { top: 100 * (box.t - c.y) / S, left: 100 * (box.l - c.x) / S, right: 100 * (c.x + c.width - box.r) / S, bottom: 100 * (c.y + c.height - box.b) / S } };
    }), selector, ALPHA[key]);
    const still = '*{animation:none!important;transition:none!important} html.gfx .pick-boat-rock, html.gfx .chest{--rock-angle:0deg!important}';
    for (const view of CORE4) {
      const r = {};
      { const page = await open(view); await pick(page, [0, 12, 27, 39]); await sleep(500); await page.addStyleTag({ content: still }); await sleep(100); r.boat = await measure(page, '.pick-boat', 'boat'); await page.close(); }
      for (const [key, query, picks] of [['closed', '?forceDraw=1,21,22,23,24,25,26,27,28,29', [0, 12, 13, 14, 15]], ['open', '?forceDraw=1,13,28,40,3,4,5,6,7,8', [0, 12, 27, 39]]]) {
        const page = await open(view, query); await pick(page, picks); await playRound(page, 0); await sleep(900);
        await page.addStyleTag({ content: still }); await sleep(100);
        r[key] = await measure(page, key === 'open' ? '.chest.chest-open' : '.chest.chest-closed', key);
        if (key === 'open') r.overshoot = await page.evaluate(() => Number.parseFloat(getComputedStyle(document.querySelector('.chest.chest-open')).getPropertyValue('--chest-open-overshoot')));
        await page.close();
      }
      const maxOver = list => Math.max(...list.flatMap(v => Object.values(v.overflow)));
      const b = r.boat[0], o = r.open[0], cl = r.closed[0];
      const openOvershoot = r.overshoot; // the LIVE --chest-open-overshoot (S7r4: was a hard-coded 1.12; S7r3 set the token to 1.066)
      r.summary = {
        boat: { n: r.boat.length, hPct: b.hPct, wPct: b.wPct, bottomPct: b.bottomPct, centreOffsetPctOfS: b.centreXPct - b.cellCentreXPct, maxOverflowPx: maxOver(r.boat), minMarginPct: Math.min(...r.boat.flatMap(v => Object.values(v.marginsPct))) },
        closed: { n: r.closed.length, hPct: cl.hPct, wPct: cl.wPct, bottomPct: cl.bottomPct, maxOverflowPx: maxOver(r.closed) },
        open: { n: r.open.length, hPct: o.hPct, wPct: o.wPct, topPct: o.topPct, bottomPct: o.bottomPct, maxOverflowPx: maxOver(r.open), minMarginPct: Math.min(...r.open.flatMap(v => Object.values(v.marginsPct))),
          transientOvershootTopPct: o.bottomPct - (o.bottomPct - o.topPct) * openOvershoot },
        oneScale: Math.abs(cl.bottomPct - o.bottomPct) < 0.2,
      };
      const s = r.summary;
      r.pass = s.boat.n === 4 && Math.abs(s.boat.hPct - 92) <= 1 && Math.abs(s.boat.bottomPct - 97) <= 1 && s.boat.maxOverflowPx <= 0
        && s.closed.n === 1 && s.closed.maxOverflowPx <= 0 && s.open.n === 4 && s.open.hPct <= 90.5 && s.open.maxOverflowPx <= 0 && s.oneScale;
      result.probes.D4.views[view.name] = r;
    }
    result.probes.D4.pass = Object.values(result.probes.D4.views).every(v => v.pass);
  }

  /* ---------- flash: artotty P2 visible share at the impact frame (raft < occupant < flash < badge) ---------- */
  if (want('flash')) {
    result.probes.flash = { views: {} };
    for (const view of CORE4) {
      const page = await open(view);
      await pick(page, [12]);
      await sleep(500);
      /* the impact frame, built with the game's own classes: transformHitToChest adds these and appends the flash; boat-hit
       * is identity until 54 % of its beat. The flash is painted solid magenta so the pixels where it is on top can be counted. */
      await page.addStyleTag({ content: '*{animation-play-state:paused!important} html.gfx .pick-boat-rock{--rock-angle:0deg!important;animation:none!important} html.gfx .hit-flash.probe{background:#ff00ff!important;opacity:1!important;animation:none!important}' });
      const g = await page.evaluate(() => {
        const cell = document.querySelector('.cell[data-index="12"]');
        cell.classList.remove('picked'); cell.classList.add('hit', 'has-pick-boat', 'impact-hit-stop', 'hit-transform');
        cell.querySelector('.pick-boat').classList.add('boat-hit');
        const flash = document.createElement('span'); flash.className = 'hit-flash probe'; cell.appendChild(flash);
        const c = cell.getBoundingClientRect(), f = flash.getBoundingClientRect();
        return { cx: c.x + c.width / 2, cy: c.y + c.height / 2, S: Math.min(c.width, c.height), fw: f.width, z: getComputedStyle(flash).zIndex, dur: getComputedStyle(document.documentElement).getPropertyValue('--hit-flash-ms').trim() };
      });
      await sleep(150);
      const shot = `${out}/flash-${view.name}.png`;
      await page.screenshot({ path: shot });
      const share = JSON.parse(py(`
import json,sys
from PIL import Image
import numpy as np
a=np.asarray(Image.open(sys.argv[1]).convert('RGB')).astype(int); g=json.loads(sys.argv[2]); d=float(sys.argv[3])
H,W,_=a.shape; yy,xx=np.mgrid[0:H,0:W]; r=np.hypot((xx+.5)/d-g['cx'],(yy+.5)/d-g['cy'])/g['S']
w=np.where(r<=.45,.9,np.where(r<=.75,.9*(.75-r)/.30,0.0))
mag=(a[:,:,0]>200)&(a[:,:,1]<70)&(a[:,:,2]>200)
print(json.dumps({'visibleShare':float((w*mag).sum()/w.sum()),'diskPx':int((w>0).sum())}))`, shot, JSON.stringify(g), String(view.dpr)));
      result.probes.flash.views[view.name] = { ...share, flashDiameterPctOfS: 100 * g.fw / g.S, zIndex: g.z, durationToken: g.dur, pass: share.visibleShare >= 0.9 && Math.abs(100 * g.fw / g.S - 150) <= 1 && g.dur === '42ms' };
      await page.close();
    }
    result.probes.flash.pass = Object.values(result.probes.flash.views).every(v => v.pass);
  }

  /* ---------- foam: artotty P2 spent-foam arc below the digit on all 40 tiles ---------- */
  if (want('foam')) {
    result.probes.foam = { views: {} };
    for (const view of CORE4) {
      const page = await open(view);
      await page.evaluate(() => document.querySelectorAll('.cell').forEach(c => c.classList.add('spent')));
      const hideAll = `.cannon-layer,.cannon-gun,.marquee,.bottom-zone,.ladder,.ladder-hint,.ladder-cap,.layout-drawer,.run-controls{visibility:hidden!important} html.gfx .ground{background:#000!important} html.gfx .board{animation:none!important} html.gfx .cell *{transition:none!important}`;
      const cellRects = await rects(page);
      const t1 = await page.addStyleTag({ content: hideAll + ' html.gfx .cell > :not(.cell-number){visibility:hidden!important} html.gfx .cell-number{color:#ff00ff!important;text-shadow:none!important;opacity:1!important}' });
      await sleep(200); await page.screenshot({ path: `${out}/foam-${view.name}-digit.png` }); await t1.evaluate(n => n.remove());
      await page.addStyleTag({ content: hideAll + ' html.gfx .cell > :not(.spent-foam){visibility:hidden!important} html.gfx .spent-foam{border-bottom-color:#ff00ff!important;filter:none!important}' });
      await sleep(200); await page.screenshot({ path: `${out}/foam-${view.name}-arc.png` });
      const g = JSON.parse(py(`
import json,sys
from PIL import Image
import numpy as np
d=float(sys.argv[3]); cells=json.loads(sys.argv[4]); out=[]
A=np.asarray(Image.open(sys.argv[1]).convert('RGB')).astype(int); B=np.asarray(Image.open(sys.argv[2]).convert('RGB')).astype(int)
ma=(np.minimum(A[:,:,0],A[:,:,2])-A[:,:,1])>110; mb=(np.minimum(B[:,:,0],B[:,:,2])-B[:,:,1])>110
for c in cells:
  x0=int(c['x']*d); y0=int(c['y']*d); x1=int((c['x']+c['w'])*d); y1=int((c['y']+c['h'])*d); S=min(c['w'],c['h'])
  ya,_=np.nonzero(ma[y0:y1,x0:x1]); yb,xb=np.nonzero(mb[y0:y1,x0:x1])
  if len(ya)==0 or len(yb)==0: out.append({'i':c['i'],'missing':True}); continue
  out.append({'i':c['i'],'gapPctOfS':100*((yb.min()-(ya.max()+1))/d)/S,'arcTopPct':100*(yb.min()/d)/S,'digitBottomPct':100*((ya.max()+1)/d)/S,'arcWPct':100*((xb.max()+1-xb.min())/d)/S,'arcCentreDxPx':((xb.min()+xb.max()+1)/2-(x1-x0)/2)/d})
print(json.dumps(out))`, `${out}/foam-${view.name}-digit.png`, `${out}/foam-${view.name}-arc.png`, String(view.dpr), JSON.stringify(cellRects)));
      const ok = g.filter(v => !v.missing);
      result.probes.foam.views[view.name] = { cells: ok.length, minGapPctOfS: Math.min(...ok.map(v => v.gapPctOfS)), arcWPct: [Math.min(...ok.map(v => v.arcWPct)), Math.max(...ok.map(v => v.arcWPct))], maxArcCentreDxPx: Math.max(...ok.map(v => Math.abs(v.arcCentreDxPx))),
        pass: ok.length === 40 && ok.every(v => v.gapPctOfS >= 3) };
      await page.close();
    }
    result.probes.foam.pass = Object.values(result.probes.foam.views).every(v => v.pass);
  }

  /* ---------- layers: compositor layer count (CDP LayerTree) with 10 picks, will-change only while animating ---------- */
  if (want('layers')) {
    result.probes.layers = { views: {} };
    for (const view of [VIEWS[0], VIEWS[1]]) {
      const page = await open(view, '?forceDraw=1,2,3,4,5,6,7,8,9,10');
      const client = await page.target().createCDPSession();
      let last = null; client.on('LayerTree.layerTreeDidChange', e => { if (e.layers) last = e.layers; });
      const count = async () => { await client.send('LayerTree.disable'); last = null; await client.send('LayerTree.enable'); await page.screenshot({ type: 'jpeg', quality: 10 }); for (let k = 0; k < 40 && !last; k++) await sleep(100); return last ? last.length : null; };
      const idle = await count();
      await pick(page, [0,1,2,3,4,5,6,7,8,9]);
      await sleep(700);
      const tenPicks = await count();
      await page.click('#play'); await sleep(2200);
      const midDraw = await count();
      const staticWillChange = await page.evaluate(() => [...document.querySelectorAll('.pick-boat')].filter(b => getComputedStyle(b).willChange !== 'auto').length);
      result.probes.layers.views[view.name] = { idle, tenPicks, midDraw, pass: tenPicks !== null && tenPicks <= 20 };
      await settledNonce(page, 0).catch(() => {});
      result.probes.layers.views[view.name].floatingBoatsWithWillChangeAfterRound = staticWillChange;
      await page.close();
    }
    result.probes.layers.pass = Object.values(result.probes.layers.views).every(v => v.pass);
  }

  /* ---------- C2: a pointer round never swallows the next keyboard PLAY ---------- */
  if (want('C2')) {
    const page = await open(VIEWS[0], '?forceDraw=11,12,13,14,15,16,17,18,19,20');
    await pick(page, [0]);
    await page.click('#play'); // pointerdown + (suppressed) click
    await settledNonce(page, 0);
    await sleep(300);
    await page.focus('#play');
    await page.keyboard.press('Enter'); // focused button: native click, detail 0
    const enterOk = await settledNonce(page, 1, 8000).then(() => true, () => false);
    await sleep(300);
    await page.click('#play');
    await settledNonce(page, 2).catch(() => {});
    await sleep(300);
    await page.evaluate(() => document.activeElement?.blur());
    await page.keyboard.press(' '); // body focus: the document keydown handler clicks PLAY
    const spaceOk = await settledNonce(page, 3, 8000).then(() => true, () => false);
    result.probes.C2 = { value: { enterAfterPointerRound: enterOk, spaceAfterPointerRound: spaceOk }, pass: enterOk && spaceOk };
    await page.close();
  }

  /* ---------- C4: a resize mid-draw forces no layout read inside the hit path ---------- */
  if (want('C4')) {
    const page = await open(VIEWS[0], '?forceDraw=1,2,3,4,5,6,7,8,9,10');
    await pick(page, [0,1,2,3,4,5,6,7,8,9]);
    await page.evaluate(() => {
      window.__hitPathReads = [];
      for (const [proto, prop] of [[HTMLElement.prototype, 'offsetLeft'], [HTMLElement.prototype, 'offsetWidth'], [Element.prototype, 'scrollLeft'], [Element.prototype, 'scrollWidth'], [Element.prototype, 'clientWidth']]) {
        const d = Object.getOwnPropertyDescriptor(proto, prop);
        Object.defineProperty(proto, prop, { ...d, get() { if (document.documentElement.dataset.roundState === 'drawing') { const st = new Error().stack || ''; if (/scrollLadderTo|markLadder|renderLadder/.test(st)) window.__hitPathReads.push(prop); } return d.get.call(this); } });
      }
      addEventListener('swoob:presentation-trace', e => { if (e.detail.type === 'play-hit' && e.detail.drawIndex === 1) dispatchEvent(new Event('resize')); });
    });
    await page.click('#play');
    await settledNonce(page, 0);
    const reads = await page.evaluate(() => window.__hitPathReads);
    result.probes.C4 = { value: { hitPathLayoutReads: reads.length, props: [...new Set(reads)] }, pass: reads.length === 0 };
    await page.close();
  }

  const failures = Object.entries(result.probes).filter(([, v]) => v.pass === false).map(([k]) => k);
  result.pass = failures.length === 0;
  result.failures = failures;
  await writeFile(`${out}/raw.json`, JSON.stringify(result, null, 2) + '\n');
  const brief = Object.fromEntries(Object.entries(result.probes).map(([k, v]) => [k, v.pass]));
  console.log(JSON.stringify({ pass: result.pass, failures, brief }, null, 2));
  if (failures.length) process.exitCode = 1;
} finally {
  await browser.close();
  await rm(profile, { recursive: true, force: true });
}
