/* S7r3 rig-wiring probes (codotty). Usage: node _s7r3-probe.mjs [port=5333] [out=output/s7r3-probe] [only=a,b]
 * load · file · v30 · noOldGun · rest · resize · phone · throw · overshoot · stopLabel · rock · idle · strip
 * Every probe records its own numbers in <out>/result.json; a failed probe sets pass=false and the script exits 1. */
import { createRequire } from 'node:module';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const puppeteer = createRequire(new URL('../package.json', import.meta.url))('puppeteer-core');

const port = process.argv[2] || 5333;
const out = process.argv[3] || 'output/s7r3-probe';
const only = process.argv[4] ? new Set(process.argv[4].split(',')) : null;
const want = name => !only || only.has(name);
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const FIREFOX = 'C:/Program Files/Mozilla Firefox/firefox.exe';
const base = `http://127.0.0.1:${port}/`;
const fileBase = pathToFileURL(resolve('index.html')).href;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const py = (code, ...args) => execFileSync('python', ['-c', code, ...args], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }).trim();
const DESKTOP = { name: 'desktop', width: 1440, height: 900, dpr: 1, mobile: false };
const PIXEL7 = { name: 'pixel7', width: 412, height: 915, dpr: 2.625, mobile: true };
const HIT_FIRST = '?forceDraw=13,1,28,2,3,4,5,6,7,8'; // shot 1 hits 13 (index 12); picks 0,12,27
await mkdir(out, { recursive: true });
const result = { generatedAt: new Date().toISOString(), probes: {} };
const profile = await mkdtemp(join(tmpdir(), 'swoob-keno-s7r3-'));
const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new', userDataDir: profile, protocolTimeout: 600000, args: ['--no-sandbox'] });

async function open(view, query = '', { url = base, reduced = false, block = null, b = browser } = {}) {
  const page = await b.newPage();
  page.__logs = [];
  page.on('console', m => { if (['error', 'warn', 'warning'].includes(m.type())) page.__logs.push(`${m.type()}: ${m.text()}`); });
  page.on('pageerror', e => page.__logs.push(`pageerror: ${e.message}`));
  await page.setViewport({ width: view.width, height: view.height, deviceScaleFactor: view.dpr, isMobile: view.mobile, hasTouch: view.mobile });
  if (reduced) await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  if (block) { await page.setRequestInterception(true); page.on('request', req => (block.test(req.url()) ? req.abort() : req.continue())); }
  await page.goto(url + query, { waitUntil: 'load' });
  await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); });
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction(() => ['spine', 'procedural', 'procedural-fallback'].includes(document.documentElement.dataset.rig), { timeout: 20000 });
  await page.evaluate(() => document.fonts.ready);
  return page;
}
const pick = async (page, indices) => { for (const i of indices) await page.click(`.cell[data-index="${i}"]`); };
const settled = (page, nonce, timeout = 25000) => page.waitForFunction(n => document.documentElement.dataset.roundSettled === String(n) && document.documentElement.dataset.roundState === 'settled', { timeout }, nonce);
async function playRound(page, nonce) { await page.click('#play'); await settled(page, nonce); }
const rigFlag = page => page.evaluate(() => document.documentElement.dataset.rig);

/* ---------- load over http: flag, no console errors, one round with rig starts ---------- */
async function loadCheck(page) {
  await pick(page, [0, 12, 27]);
  await playRound(page, 0);
  await sleep(800); // an impact queued on the last landing starts on the next animation frame; do not read before it
  return page.evaluate(() => {
    const d = window.__swoobRig?.dev;
    return { flag: document.documentElement.dataset.rig, impactCalls: d?.impactCalls ?? 0, starts: d ? d.starts.length : 0, fires: d ? d.starts.filter(s => s.kind === 'fire').length : 0, impacts: d ? d.starts.filter(s => s.kind === 'impact').length : 0,
      canvas: !!document.querySelector('canvas.rig-gun') };
  });
}
try {
  if (want('load')) {
    result.probes.load = { views: {} };
    for (const view of [DESKTOP, PIXEL7]) {
      const page = await open(view, HIT_FIRST);
      const v = await loadCheck(page);
      v.errors = page.__logs;
      v.pass = v.flag === 'spine' && v.fires === 10 && v.impacts === 10 && v.canvas && v.errors.length === 0;
      result.probes.load.views[view.name] = v;
      await page.close();
    }
    result.probes.load.pass = Object.values(result.probes.load.views).every(v => v.pass);
  }

  /* ---------- file:// : vanilla Chrome (baseline, the game's ES modules), Chrome with file access, Firefox ---------- */
  if (want('file')) {
    const r = result.probes.file = { runs: {} };
    for (const view of [DESKTOP, PIXEL7]) {
      const page = await browser.newPage();
      const logs = []; page.on('console', m => logs.push(`${m.type()}: ${m.text()}`));
      await page.setViewport({ width: view.width, height: view.height, deviceScaleFactor: view.dpr, isMobile: view.mobile, hasTouch: view.mobile });
      await page.goto(fileBase + HIT_FIRST, { waitUntil: 'load' }); await sleep(2500);
      r.runs[`chrome-vanilla-${view.name}`] = { cells: await page.evaluate(() => document.querySelectorAll('.cell').length), flag: await rigFlag(page) ?? null,
        note: 'vanilla Chrome blocks <script type=module> from file:// (origin null); pre-existing, same on the s7r2 tree', firstError: logs.find(l => /CORS|blocked/.test(l)) ?? null };
      await page.close();
    }
    const fileProfile = await mkdtemp(join(tmpdir(), 'swoob-keno-s7r3-file-'));
    const fileBrowser = await puppeteer.launch({ executablePath: CHROME, headless: 'new', userDataDir: fileProfile, args: ['--no-sandbox', '--allow-file-access-from-files'] });
    try {
      for (const view of [DESKTOP, PIXEL7]) {
        const page = await open(view, HIT_FIRST, { url: fileBase, b: fileBrowser });
        const v = await loadCheck(page);
        v.errors = page.__logs;
        const shot = `${out}/file-chrome-${view.name}.png`; await page.screenshot({ path: shot }); v.shot = shot;
        v.pass = v.flag === 'spine' && v.fires === 10 && v.impacts === 10 && v.canvas && v.errors.length === 0;
        r.runs[`chrome-file-access-${view.name}`] = v;
        await page.close();
      }
    } finally { await fileBrowser.close(); await rm(fileProfile, { recursive: true, force: true }); }
    try {
      const ff = await puppeteer.launch({ browser: 'firefox', executablePath: FIREFOX, headless: true });
      try {
        for (const view of [DESKTOP, PIXEL7]) {
          const page = await ff.newPage();
          await page.setViewport({ width: view.width, height: view.height, deviceScaleFactor: view.dpr });
          await page.goto(fileBase + HIT_FIRST, { waitUntil: 'load' });
          await page.waitForFunction(() => ['spine', 'procedural', 'procedural-fallback'].includes(document.documentElement.dataset.rig), { timeout: 20000 });
          const v = await loadCheck(page);
          const shot = `${out}/file-firefox-${view.name}.png`; await page.screenshot({ path: shot }); v.shot = shot;
          v.pass = v.flag === 'spine' && v.fires === 10 && v.impacts === 10 && v.canvas;
          r.runs[`firefox-${view.name}`] = v;
          await page.close();
        }
      } finally { await ff.close(); }
    } catch (error) { r.runs.firefox = { error: String(error.message).slice(0, 300) }; }
    r.pass = ['chrome-file-access-desktop', 'chrome-file-access-pixel7'].every(k => r.runs[k]?.pass);
  }

  /* ---------- V30 (browser): every clip starts on the first tick >= S, after update, with trackTime = now - S ---------- */
  if (want('v30')) {
    const r = result.probes.v30 = { runs: {} };
    for (const view of [DESKTOP, PIXEL7]) {
      for (const mode of ['normal', 'turbo', 'reduced']) {
        const page = await open(view, HIT_FIRST, { reduced: mode === 'reduced' });
        if (mode === 'turbo') await page.click('#turbo');
        await pick(page, [0, 12, 27]);
        await playRound(page, 0);
        await pick(page, []); await playRound(page, 1); // same card again: second round, 20 shots total
        await sleep(800); // the last landing's impact starts on the next animation frame
        const v = await page.evaluate(expected => {
          const d = window.__swoobRig.dev;
          const starts = d.starts;
          const fires = starts.filter(s => s.kind === 'fire'), muzzles = starts.filter(s => s.kind === 'muzzle'), impacts = starts.filter(s => s.kind === 'impact');
          const eligible = s => s.prevTick === null || s.prevTick < Math.max(s.S, s.queuedAt);
          const late = starts.map(s => s.lateMs);
          const byGun = {};
          for (const m of muzzles) (byGun[m.gun] ??= []).push(m.clip);
          const alternates = Object.values(byGun).every(list => list.every((clip, i) => clip === (i % 2 ? 'muzzle_b' : 'muzzle_a')));
          return {
            fires: fires.length, fireClips: [...new Set(fires.map(s => s.clip))], muzzles: muzzles.length, impacts: impacts.length,
            startedOnFirstEligibleTick: starts.filter(eligible).length, total: starts.length,
            trackTimeEqualsNowMinusS: starts.every(s => Math.abs(s.trackTime - (s.now - s.S) / 1000) < 1e-9),
            fireStartOffsetMs: [...new Set(fires.map(s => Math.round(s.fireAt - s.S)))], muzzleAtFire: muzzles.every(s => s.S === s.fireAt),
            lateMs: { min: Math.min(...late), max: Math.max(...late), mean: late.reduce((a, b) => a + b, 0) / late.length },
            maxDeviation: d.maxDeviation, cuts: d.cuts, ticks: d.ticks, maxTickGapMs: d.maxTickGapMs, muzzleRoundRobin: alternates, expected,
          };
        }, mode);
        const clip = { normal: 'fire', turbo: 'fire_turbo', reduced: 'fire_reduced' }[mode];
        const offset = { normal: 60, turbo: 40, reduced: 0 }[mode];
        v.pass = v.fires === 20 && v.impacts === 20 && v.fireClips.length === 1 && v.fireClips[0] === clip && v.fireStartOffsetMs.length === 1 && v.fireStartOffsetMs[0] === offset
          && v.muzzles === (mode === 'reduced' ? 0 : 20) && v.muzzleAtFire && v.muzzleRoundRobin
          && v.startedOnFirstEligibleTick === v.total && v.trackTimeEqualsNowMinusS && v.maxDeviation < 1e-9 && v.cuts === 0 && page.__logs.length === 0;
        v.errors = page.__logs;
        r.runs[`${view.name}-${mode}`] = v;
        await page.close();
      }
    }
    r.pass = Object.values(r.runs).every(v => v.pass);
  }

  /* ---------- no old gun sprite anywhere ---------- */
  if (want('noOldGun')) {
    const r = result.probes.noOldGun = { views: {} };
    for (const view of [DESKTOP, PIXEL7]) {
      const page = await open(view, HIT_FIRST);
      await pick(page, [0, 12, 27]); await playRound(page, 0);
      const v = await page.evaluate(() => {
        const cssRefs = [];
        for (const sheet of document.styleSheets) { try { for (const rule of sheet.cssRules) if (/art\/r3\/gun\/|cannon-gun|cannon-recoil/.test(rule.cssText)) cssRefs.push(rule.cssText.slice(0, 80)); } catch { /* cross-origin font sheet */ } }
        return { gunNodes: document.querySelectorAll('.cannon-gun, img[src*="art/r3/gun/"], [data-gun]').length,
          gunRequests: performance.getEntriesByType('resource').filter(e => /art\/r3\/gun\//.test(e.name)).length, cssRefs,
          html: document.documentElement.outerHTML.includes('art/r3/gun/') };
      });
      v.pass = v.gunNodes === 0 && v.gunRequests === 0 && v.cssRefs.length === 0 && !v.html;
      r.views[view.name] = v;
      await page.close();
    }
    r.pass = Object.values(r.views).every(v => v.pass);
  }

  /* ---------- rest pose vs the painted carriage on d14 (pixel registration, 1 px = 1 CSS px at dpr 1) ---------- */
  if (want('rest')) {
    const r = result.probes.rest = { views: {} };
    for (const view of [{ ...DESKTOP }, { name: 'desktop1080', width: 1920, height: 1080, dpr: 1, mobile: false }]) {
      const page = await open(view);
      await page.addStyleTag({ content: '.ground{animation:none!important;transform:none!important} .cabinet,.fx-layer,.toast,.layout-drawer{visibility:hidden!important}' });
      await sleep(200);
      const geo = await page.evaluate(() => {
        const R = window.__swoobRig, st = R.state, S = R.spine, surface = st.gunSurface, { canvas, ctx } = surface;
        const dump = () => ({ w: canvas.width, h: canvas.height, data: Array.from(ctx.getImageData(0, 0, canvas.width, canvas.height).data) });
        // carriage-only render (the plate cut from d14): hide every other slot for one draw, then restore the normal rest draw
        const hidden = [];
        for (const r of st.live) for (const slot of r.skeleton.slots) if (slot.data.name !== 'carriage') { hidden.push([slot, slot.appliedPose.attachment]); slot.appliedPose.attachment = null; }
        ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, canvas.width, canvas.height); ctx.setTransform(...surface.base);
        for (const r of st.live) R.drawSkeleton(ctx, r.skeleton);
        const carriage = dump();
        for (const [slot, a] of hidden) slot.appliedPose.attachment = a;
        R.placeGuns();
        canvas.style.visibility = 'hidden';
        const cs = getComputedStyle(canvas);
        const mouths = {};
        for (const name of ['bl', 'br']) { const b = st.guns[name].skeleton.findBone('mouth').appliedPose; mouths[name] = { x: b.worldX - 8, y: b.worldY - 8 }; }
        return { left: parseFloat(cs.left) - 8, top: parseFloat(cs.top) - 8, carriage, layoutMouths: { bl: st.layout.guns.bl.mouth, br: st.layout.guns.br.mouth }, runtimeMouths: mouths, s: st.layout.s, S: !!S };
      });
      const backdropShot = `${out}/rest-${view.name}-backdrop.png`;
      await page.screenshot({ path: backdropShot });
      await page.evaluate(() => { window.__swoobRig.state.gunSurface.canvas.style.visibility = ''; });
      await page.screenshot({ path: `${out}/rest-${view.name}-rig.png` });
      const rawPath = `${out}/rest-${view.name}-carriage.json`;
      await writeFile(rawPath, JSON.stringify(geo.carriage));
      const measured = JSON.parse(py(String.raw`
import json,sys,numpy as np
from PIL import Image
from scipy.ndimage import shift as nshift, label
raw=json.load(open(sys.argv[1])); left=float(sys.argv[3]); top=float(sys.argv[4])
rig=np.array(raw['data'],dtype=np.float64).reshape(raw['h'],raw['w'],4)
bg=np.asarray(Image.open(sys.argv[2]).convert('RGB'),dtype=np.float64)
L=lambda a: 0.2126*a[...,0]+0.7152*a[...,1]+0.0722*a[...,2]
x0=int(round(left)); y0=int(round(top)); H,W=bg.shape[:2]
out={}
lab,n=label(rig[...,3]>=250)
sizes=[(lab==i).sum() for i in range(1,n+1)]
order=np.argsort(sizes)[::-1][:2]
for k in order:
  m=lab==(k+1)
  ys,xs=np.nonzero(m); cx=xs.mean()+x0
  name='bl' if cx<W/2 else 'br'
  # interior only (2 px erosion) so the plate's feather band does not decide
  from scipy.ndimage import binary_erosion
  mi=binary_erosion(m,iterations=2)
  yy,xx=np.nonzero(mi)
  ok=(yy+y0>=3)&(yy+y0<H-3)&(xx+x0>=3)&(xx+x0<W-3)
  yy,xx=yy[ok],xx[ok]
  Lr=L(rig[...,:3])[yy,xx]; Lb=L(bg)
  best=None; grid={}
  for dy in np.arange(-3,3.001,0.25):
    for dx in np.arange(-3,3.001,0.25):
      sh=nshift(Lb,(-dy,-dx),order=1,mode='nearest') if (dx or dy) else Lb
      e=float(np.abs(sh[yy+y0,xx+x0]-Lr).mean()); grid[(dx,dy)]=e
      if best is None or e<best[0]: best=(e,float(dx),float(dy))
  out[name]={'px':int(len(yy)),'bestShift':[best[1],best[2]],'bestMeanAbsL':round(best[0],3),'zeroShiftMeanAbsL':round(grid[(0.0,0.0)],3),'shift1pxMeanAbsL':round(min(grid[(1.0,0.0)],grid[(-1.0,0.0)],grid[(0.0,1.0)],grid[(0.0,-1.0)]),3)}
print(json.dumps(out))`, rawPath, backdropShot, String(geo.left), String(geo.top)));
      const mouthErr = Math.max(...['bl', 'br'].map(n => Math.hypot(geo.layoutMouths[n].x - geo.runtimeMouths[n].x, geo.layoutMouths[n].y - geo.runtimeMouths[n].y)));
      const v = { s: geo.s, layoutMouths: geo.layoutMouths, runtimeMouths: geo.runtimeMouths, geometryVsRuntimeMouthPx: mouthErr, carriage: measured };
      v.pass = ['bl', 'br'].every(n => measured[n] && Math.hypot(...measured[n].bestShift) <= 1) && mouthErr <= 0.5;
      r.views[view.name] = v;
      await page.close();
    }
    r.pass = Object.values(r.views).every(v => v.pass);
  }

  /* ---------- resize re-maps the guns (desktop -> desktop 1080 -> phone portrait -> desktop) ---------- */
  if (want('resize')) {
    const r = result.probes.resize = { steps: [] };
    const page = await open(DESKTOP);
    for (const v of [{ width: 1920, height: 1080, dpr: 1, mobile: false }, { width: 412, height: 915, dpr: 2.625, mobile: true }, { width: 1440, height: 900, dpr: 1, mobile: false }]) {
      await page.setViewport({ width: v.width, height: v.height, deviceScaleFactor: v.dpr, isMobile: v.mobile, hasTouch: v.mobile });
      await sleep(400);
      const step = await page.evaluate(() => {
        const st = window.__swoobRig.state, L = st.layout;
        const ground = document.querySelector('.ground').getBoundingClientRect();
        const errs = Object.entries(L.guns).map(([n, g]) => { const b = st.guns[n].skeleton.findBone('mouth').appliedPose; const x = L.mode === 'desktop' ? ground.left + b.worldX : b.worldX; const y = L.mode === 'desktop' ? b.worldY - 8 : b.worldY; /* swell excluded, like the layout */ return Math.hypot(x - g.mouth.x, y - g.mouth.y); });
        return { W: innerWidth, H: innerHeight, mode: L.mode, parent: st.gunSurface.canvas.parentNode.className || st.gunSurface.canvas.parentNode.tagName, maxMouthErrPx: Math.max(...errs) };
      });
      step.pass = step.maxMouthErrPx < 0.01 && step.W === v.width && (v.mobile ? step.mode === 'phone' && step.parent === 'BODY' : step.mode === 'desktop' && step.parent === 'ground');
      r.steps.push(step);
    }
    await page.close();
    r.pass = r.steps.every(s => s.pass);
  }

  /* ---------- phone bastion placement per RULING-GUNS §4 (runtime world quad of the bastion slot, CSS px) ---------- */
  /* s13-w2 r2: the pixel7 rest mouth moves with the ARM S re-cut (art/s13/rig cannon_phone `mouth` bone, bastion px y-down):
   * old bone (305.838, 80.315) -> new (307.753, 86.496) = shift (1.915, 6.181) bastion px; at the phone scale k = 0.30 that is
   * (0.5745, 1.8543) CSS px (|d| = 1.94 px). Old measured mouth (t12 control run, w2/gates/s7r3-t12) 75.2714 / 814.7445 + shift =
   * 75.8459 / 816.5988 (measured on the build: 75.8459 / 816.5989). The tolerance stays 0.1 CSS px (tighter than the 0.5 px mouth gate),
   * so the old geometry (0.57 / 1.85 px away) must FAIL this pin: must-fail run = this probe against the t12 tree. */
  const PIXEL7_MOUTH = [75.85, 816.6];
  if (want('phone')) {
    const r = result.probes.phone = { views: {} };
    const phones = [PIXEL7, { name: 'iphone14pro', width: 390, height: 844, dpr: 3, mobile: true }, { name: 'phone393', width: 393, height: 852, dpr: 3, mobile: true },
      { name: 'phone360', width: 360, height: 780, dpr: 3, mobile: true }, { name: 'phone320', width: 320, height: 640, dpr: 2, mobile: true }];
    for (const view of phones) {
      const page = await open(view);
      const v = await page.evaluate(() => {
        const st = window.__swoobRig.state, sk = st.guns.phone.skeleton, slot = sk.findSlot('bastion'), a = slot.appliedPose.attachment;
        const q = new Float32Array(8); a.computeWorldVertices(slot, a.getOffsets(slot.appliedPose), q, 0, 2);
        const xs = [q[0], q[2], q[4], q[6]], ys = [q[1], q[3], q[5], q[7]];
        const box = { left: Math.min(...xs), top: Math.min(...ys), right: Math.max(...xs), bottom: Math.max(...ys) };
        const W = document.documentElement.clientWidth, H = document.documentElement.clientHeight;
        const plaque = document.querySelector('.action-plaque').getBoundingClientRect();
        const c = st.gunSurface.canvas, cr = c.getBoundingClientRect();
        const m = sk.findBone('mouth').appliedPose;
        return { W, H, k: st.layout.k, hidden: st.layout.hidden, bastion: box, width: box.right - box.left, height: box.bottom - box.top,
          rightPct: 100 * box.right / W, topPct: 100 * box.top / H, plaqueLeftPct: 100 * plaque.left / W, clearsPlaque: box.right <= plaque.left,
          mouth: { x: m.worldX, y: m.worldY, xPct: 100 * m.worldX / W, yPct: 100 * m.worldY / H }, canvasFixed: getComputedStyle(c).position === 'fixed', canvasZ: getComputedStyle(c).zIndex,
          canvasVisible: !c.hidden && cr.width > 0 };
      });
      await page.screenshot({ path: `${out}/phone-${view.name}.png` });
      v.pass = v.hidden ? true : v.clearsPlaque && v.canvasFixed;
      if (view.name === 'pixel7') v.pass = v.pass && v.k === 0.3 && Math.abs(v.width - 162) < 0.1 && Math.abs(v.height - 151.8) < 0.1 && Math.abs(v.bastion.left + 16.48) < 0.05
        && Math.abs(v.bastion.top - 790.65) < 0.05 && Math.round(v.rightPct * 10) / 10 <= 35.3 && Math.abs(v.topPct - 86.4) < 0.05 && Math.abs(v.mouth.x - PIXEL7_MOUTH[0]) < 0.1 && Math.abs(v.mouth.y - PIXEL7_MOUTH[1]) < 0.1;
      r.views[view.name] = v;
      await page.close();
    }
    r.pass = Object.values(r.views).every(v => v.pass);
  }

  /* ---------- forced rig throws + runtime load failure: the round settles and re-arms ---------- */
  if (want('throw')) {
    const r = result.probes.throw = { cases: {} };
    for (const where of ['fire', 'impact', 'tick', 'loadFail']) {
      const page = await open(DESKTOP, HIT_FIRST, { block: where === 'loadFail' ? /spine-canvas\.min\.js/ : null });
      const flagBefore = await rigFlag(page);
      if (where !== 'loadFail') await page.evaluate(w => window.__swoobRig.force(w), where);
      await pick(page, [0, 12, 27]);
      let ok1 = true; try { await playRound(page, 0); } catch { ok1 = false; }
      const after1 = await page.evaluate(() => ({ flag: document.documentElement.dataset.rig, play: document.querySelector('#play').disabled, locks: document.querySelectorAll('.cell.lock').length, status: document.querySelector('#status').textContent }));
      let bursts = 0;
      if (where === 'tick' || where === 'loadFail') { await page.evaluate(() => { window.__b = 0; new MutationObserver(ms => { for (const m of ms) for (const n of m.addedNodes) if (n.classList?.contains('cannon-burst')) window.__b++; }).observe(document.getElementById('fxLayer'), { childList: true }); }); }
      await pick(page, []);
      let ok2 = true; try { await playRound(page, 1); } catch { ok2 = false; }
      if (where === 'tick' || where === 'loadFail') bursts = await page.evaluate(() => window.__b);
      const v = { flagBefore, round1Settled: ok1, after1, round2Settled: ok2, fallbackBursts: bursts, rigErrorsLogged: page.__logs.filter(l => /rig/.test(l)).length };
      const expectFlag = { fire: 'spine', impact: 'spine', tick: 'procedural-fallback', loadFail: 'procedural' }[where];
      v.pass = ok1 && ok2 && !after1.play && after1.locks === 0 && after1.flag === expectFlag && (where === 'fire' || where === 'impact' ? true : bursts === 10) && (where === 'loadFail' ? flagBefore === 'procedural' : flagBefore === 'spine');
      r.cases[where] = v;
      await page.close();
    }
    r.pass = Object.values(r.cases).every(v => v.pass);
  }

  /* ---------- open-chest overshoot: lid bbox at the pop's peak scale, through the live element rect ---------- */
  if (want('overshoot')) {
    const r = result.probes.overshoot = { views: {} };
    for (const view of [DESKTOP, PIXEL7, { name: 'iphone14pro', width: 390, height: 844, dpr: 3, mobile: true }]) {
      const page = await open(view, '?forceDraw=1,13,28,40,3,4,5,6,7,8');
      await pick(page, [0, 12, 27, 39]); await playRound(page, 0); await sleep(900);
      const measure = async scale => {
        await page.evaluate(sc => {
          document.getElementById('__os')?.remove();
          const st = document.createElement('style'); st.id = '__os';
          st.textContent = `*{animation:none!important;transition:none!important} html.gfx .chest.chest-open{transform:scale(${sc})!important}`;
          document.head.appendChild(st);
        }, scale);
        await sleep(80);
        return page.evaluate(() => [...document.querySelectorAll('.chest.chest-open')].map(ch => {
          const cell = ch.closest('.cell').getBoundingClientRect(), b = ch.getBoundingClientRect();
          const box = { l: b.left + b.width * 0.1534, r: b.left + b.width * 0.8466, t: b.top + b.height * 0.1506, b: b.top + b.height * 0.8267 };
          return Math.max(cell.top - box.t, cell.left - box.l, box.r - cell.right, box.b - cell.bottom);
        }));
      };
      const token = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--chest-open-overshoot').trim());
      const live = await measure('var(--chest-open-overshoot)');
      const control = await measure('1.12');
      const v = { token, chests: live.length, maxOverflowPx: Math.max(...live), controlAt112MaxOverflowPx: Math.max(...control) };
      v.pass = token === '1.066' && v.chests === 4 && v.maxOverflowPx <= 1 && v.controlAt112MaxOverflowPx > 1;
      r.views[view.name] = v;
      await page.close();
    }
    r.pass = Object.values(r.views).every(v => v.pass);
  }

  /* ---------- STOP label == pill count, sampled through a 3-round autoplay run ---------- */
  if (want('stopLabel')) {
    const page = await open(DESKTOP);
    await pick(page, [0, 12, 27]);
    await page.click('#turbo');
    await page.click('#auto');
    await page.select('#autoRounds', '10'); await page.select('#autoLoss', '25');
    await page.click('#auto');
    await page.click('#play');
    const samples = [];
    const t0 = Date.now();
    while (Date.now() - t0 < 9000) {
      samples.push(await page.evaluate(() => {
        const stop = document.querySelector('#play small')?.textContent ?? '', pill = document.querySelector('#autoState').textContent;
        return { stop, pill: (pill.match(/^(\d+\/\d+)/) || [])[1] ?? '', active: /STOP/.test(document.querySelector('#play').textContent) };
      }));
      await sleep(40);
    }
    await page.click('#play');
    const live = samples.filter(s => s.active && s.pill);
    const mismatches = live.filter(s => s.stop !== s.pill);
    const counts = [...new Set(live.map(s => s.pill))];
    result.probes.stopLabel = { samples: live.length, mismatches: mismatches.length, firstMismatch: mismatches[0] ?? null, countsSeen: counts, pass: live.length > 50 && mismatches.length === 0 && counts.length >= 3 };
    await page.close();
  }

  /* ---------- @property fallback: boat rock stays continuous with .no-css-property ---------- */
  if (want('rock')) {
    const r = result.probes.rock = { cases: {} };
    for (const fallback of [false, true]) {
      const page = await open(DESKTOP);
      await pick(page, [0, 12, 27]); await sleep(600);
      if (fallback) await page.evaluate(() => document.documentElement.classList.add('no-css-property'));
      const angles = [];
      for (let i = 0; i < 40; i++) {
        angles.push(await page.evaluate(() => { const t = getComputedStyle(document.querySelector('.pick-boat-rock')).transform; if (!t || t === 'none') return 0; const m = new DOMMatrixReadOnly(t); return Math.atan2(m.b, m.a) * 180 / Math.PI; }));
        await sleep(45);
      }
      const inner = angles.filter(a => Math.abs(a) < 1.5).length;
      const maxStep = Math.max(...angles.slice(1).map((a, i) => Math.abs(a - angles[i])));
      const anim = await page.evaluate(() => getComputedStyle(document.querySelector('.pick-boat-rock')).animationName);
      r.cases[fallback ? 'noAtProperty' : 'atProperty'] = { animationName: anim, min: Math.min(...angles), max: Math.max(...angles), interiorSamples: inner, maxStepDeg: maxStep,
        pass: inner >= 20 && maxStep < 0.6 && Math.max(...angles.map(Math.abs)) <= 1.61 };
      await page.close();
    }
    result.probes.rock.pass = Object.values(r.cases).every(v => v.pass);
  }

  /* ---------- idle = no redraw; layout reads from the rig per round ---------- */
  if (want('idle')) {
    const r = result.probes.idle = { views: {} };
    for (const view of [DESKTOP, PIXEL7]) {
      const page = await open(view, HIT_FIRST);
      await page.evaluate(() => {
        window.__reads = 0;
        const wrap = (proto, prop, getter) => {
          const d = Object.getOwnPropertyDescriptor(proto, prop);
          if (getter) Object.defineProperty(proto, prop, { ...d, get() { if (/cannon-rig\.js/.test(new Error().stack)) window.__reads++; return d.get.call(this); } });
          else proto[prop] = function (...a) { if (/cannon-rig\.js/.test(new Error().stack)) window.__reads++; return d.value.apply(this, a); };
        };
        wrap(Element.prototype, 'getBoundingClientRect', false);
        for (const p of ['offsetWidth', 'offsetHeight', 'offsetLeft', 'offsetTop']) wrap(HTMLElement.prototype, p, true);
        for (const p of ['clientWidth', 'clientHeight']) wrap(Element.prototype, p, true);
        window.__draws = 0;
        const di = CanvasRenderingContext2D.prototype.drawImage;
        CanvasRenderingContext2D.prototype.drawImage = function (...a) { window.__draws++; return di.apply(this, a); };
      });
      await pick(page, [0, 12, 27]); await playRound(page, 0);
      const mid = await page.evaluate(() => ({ reads: window.__reads, ticks: window.__swoobRig.dev.ticks, draws: window.__draws }));
      await sleep(1500);
      const end = await page.evaluate(() => ({ reads: window.__reads, ticks: window.__swoobRig.dev.ticks, draws: window.__draws, frame: document.documentElement.dataset.rig }));
      const v = { rigLayoutReadsInRound: mid.reads, ticksInRound: mid.ticks, idleTicks1500ms: end.ticks - mid.ticks, idleDraws1500ms: end.draws - mid.draws };
      v.pass = v.idleTicks1500ms === 0 && v.idleDraws1500ms === 0 && v.rigLayoutReadsInRound <= 12; // <= 1 per shot (the swell for the shell) + 1 cell size
      r.views[view.name] = v;
      await page.close();
    }
    r.pass = Object.values(r.views).every(v => v.pass);
  }

  /* ---------- frame strip of one live hit: fire -> impact (CDP screencast, every compositor frame) ---------- */
  if (want('strip')) {
    const r = result.probes.strip = { views: {} };
    for (const view of [DESKTOP, PIXEL7]) {
      const page = await open(view, HIT_FIRST);
      await pick(page, [0, 12, 27]);
      const cdp = await page.createCDPSession();
      const frames = [];
      cdp.on('Page.screencastFrame', async f => { frames.push({ t: f.metadata.timestamp * 1000, data: f.data }); try { await cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }); } catch { /* closed */ } });
      await cdp.send('Page.startScreencast', { format: 'png', everyNthFrame: 1, maxWidth: Math.round(view.width * view.dpr), maxHeight: Math.round(view.height * view.dpr) });
      await sleep(300);
      const clock = await page.evaluate(() => ({ perf: performance.now(), wall: Date.now() }));
      await page.click('#play');
      await sleep(1100);
      await cdp.send('Page.stopScreencast');
      const starts = await page.evaluate(() => window.__swoobRig.dev.starts.slice(0, 3));
      await settled(page, 0);
      await page.close();
      const fireWall = clock.wall + (starts[0].fireAt - clock.perf);
      const window_ = frames.filter(f => f.t >= fireWall - 80 && f.t <= fireWall + 700);
      const dir = `${out}/strip-${view.name}-frames`; await mkdir(dir, { recursive: true });
      const list = [];
      for (let i = 0; i < window_.length; i++) { const p = `${dir}/f${String(i).padStart(3, '0')}.png`; await writeFile(p, Buffer.from(window_[i].data, 'base64')); list.push([p, Math.round(window_[i].t - fireWall)]); }
      await writeFile(`${dir}/list.json`, JSON.stringify(list));
      const strip = `${out}/strip-${view.name}.png`; // S7r4: was output/shots-s7r3/ (hard-coded: a re-run overwrote the round-3 strips)
      py(String.raw`
import json,sys
from PIL import Image, ImageDraw
lst=json.load(open(sys.argv[1])); desk=sys.argv[3]=='desktop'
# desktop: full width below the marquee (both guns); phone: full frame; downscaled
picked=[]; last=-999
for p,t in lst:
  if t-last>=35 or not picked: picked.append((p,t)); last=t
picked=picked[:14]
tiles=[]
for p,t in picked:
  im=Image.open(p).convert('RGB'); W,H=im.size
  im=im.crop((0,int(H*0.18),W,H)) if desk else im
  s=0.42 if desk else 0.3; im=im.resize((int(im.width*s),int(im.height*s)))
  d=ImageDraw.Draw(im); d.rectangle((0,0,92,18),fill=(0,0,0)); d.text((4,3),'FIRE%+d ms'%t,fill=(255,255,0)); tiles.append(im)
cols=3 if desk else 7; rows=(len(tiles)+cols-1)//cols; w,h=tiles[0].size
sheet=Image.new('RGB',(w*cols,h*rows),(20,20,20))
for i,t in enumerate(tiles): sheet.paste(t,((i%cols)*w,(i//cols)*h))
sheet.save(sys.argv[2]); print(len(tiles))`, `${dir}/list.json`, strip, view.name === 'desktop' ? 'desktop' : 'phone');
      r.views[view.name] = { frames: window_.length, fps: window_.length / 0.78, strip, firstGun: starts[0].gun, pass: window_.length >= 8 };
    }
    r.pass = Object.values(r.views).every(v => v.pass);
  }
} finally {
  await browser.close();
  await rm(profile, { recursive: true, force: true });
}
const failures = Object.entries(result.probes).filter(([, v]) => !v.pass).map(([k]) => k);
result.failures = failures;
await writeFile(`${out}/result.json`, JSON.stringify(result, null, 1));
console.log(JSON.stringify(result, (k, v) => (k === 'data' ? undefined : v), 1).slice(0, 60000));
console.log('failures', JSON.stringify(failures));
process.exit(failures.length ? 1 : 0);
