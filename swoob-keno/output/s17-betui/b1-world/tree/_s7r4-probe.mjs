/* S7r4 gun-visibility probes (codotty). Usage: node _s7r4-probe.mjs [port=5333] [out=output/s7r4-probe] [only=a,b]
 *   views  · per viewport: which rig fires (one real round), rest registration, bastion overlap with board/controls,
 *            visible share of every gun, one live hit strip (output/shots-s7r4/strip-<view>.png)
 *   share  · visible share of bl / br vs aspect (WIRING v2fix table: 0 % < 1.36, ~13 % 1.41, ~53 % 1.51, ~92 % 1.60)
 *   freeze · a resize DURING a round never swaps the gun or the rig; the next round re-decides (both directions)
 * Every probe records its numbers in <out>/result.json; a failed probe sets pass=false and the script exits 1. */
import { createRequire } from 'node:module';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const puppeteer = createRequire(new URL('../package.json', import.meta.url))('puppeteer-core');

const port = process.argv[2] || 5333;
const out = process.argv[3] || 'output/s7r4-probe';
const only = process.argv[4] ? new Set(process.argv[4].split(',')) : null;
const want = name => !only || only.has(name);
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const base = `http://127.0.0.1:${port}/`;
const SHOTS = 'output/shots-s7r4';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const py = (code, ...args) => execFileSync('python', ['-c', code, ...args], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }).trim();
const HIT_FIRST = '?forceDraw=13,1,28,2,3,4,5,6,7,8'; // shot 1 hits 13 (index 12); picks 0,12,27
const VIEWS = [
  { name: 'd1440x900', width: 1440, height: 900, dpr: 1, mobile: false, expect: 'desktop' },
  { name: 'd1920x1080', width: 1920, height: 1080, dpr: 1, mobile: false, expect: 'desktop' },
  { name: 'd1280x720', width: 1280, height: 720, dpr: 1, mobile: false, expect: 'desktop' },
  { name: 'd1024x768', width: 1024, height: 768, dpr: 1, mobile: false, expect: 'bastion-fallback' },
  { name: 'd1280x1024', width: 1280, height: 1024, dpr: 1, mobile: false, expect: 'bastion-fallback' },
  { name: 'tab1180x820', width: 1180, height: 820, dpr: 2, mobile: true, expect: 'bastion-fallback' }, // iPad Air landscape: mouths on screen, share < 50 %
  { name: 'pixel7', width: 412, height: 915, dpr: 2.625, mobile: true, expect: 'bastion' },
  { name: 'iphone14pro', width: 393, height: 852, dpr: 3, mobile: true, expect: 'bastion' },
];
await mkdir(out, { recursive: true });
await mkdir(SHOTS, { recursive: true });
const result = { generatedAt: new Date().toISOString(), probes: {} };
const profile = await mkdtemp(join(tmpdir(), 'swoob-keno-s7r4-'));
const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new', userDataDir: profile, protocolTimeout: 600000, args: ['--no-sandbox'] });

async function open(view, query = '') {
  const page = await browser.newPage();
  page.__logs = [];
  page.on('console', m => { if (['error', 'warn', 'warning'].includes(m.type())) page.__logs.push(`${m.type()}: ${m.text()}`); });
  page.on('pageerror', e => page.__logs.push(`pageerror: ${e.message}`));
  await page.setViewport({ width: view.width, height: view.height, deviceScaleFactor: view.dpr, isMobile: view.mobile, hasTouch: view.mobile });
  await page.goto(base + query, { waitUntil: 'load' });
  await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); });
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction(() => document.documentElement.dataset.rig === 'spine', { timeout: 20000 });
  await page.evaluate(() => document.fonts.ready);
  return page;
}
const pick = async (page, indices) => { for (const i of indices) await page.click(`.cell[data-index="${i}"]`); };
const settled = (page, nonce, timeout = 30000) => page.waitForFunction(n => document.documentElement.dataset.roundSettled === String(n) && document.documentElement.dataset.roundState === 'settled', { timeout }, nonce);

/* Layout + rest registration + bastion overlap, read from the live page (rest pose, no round running). */
const readState = page => page.evaluate(async () => {
  const { blockedRects, GUN_GEOMETRY } = await import('/js/cannon.js');
  const st = window.__swoobRig.state, L = st.layout;
  const W = document.documentElement.clientWidth, H = document.documentElement.clientHeight;
  const quadOf = (sk, slotName) => {
    const slot = sk.findSlot(slotName), a = slot.appliedPose.attachment;
    const q = new Float32Array(8); a.computeWorldVertices(slot, a.getOffsets(slot.appliedPose), q, 0, 2);
    const xs = [q[0], q[2], q[4], q[6]], ys = [q[1], q[3], q[5], q[7]];
    return { left: Math.min(...xs), top: Math.min(...ys), right: Math.max(...xs), bottom: Math.max(...ys) };
  };
  const ground = document.querySelector('.ground').getBoundingClientRect();
  const v = { W, H, aspect: W / H, mode: L.mode, fallback: L.fallback, gunRigFlag: document.documentElement.dataset.gunRig, masks: Object.fromEntries(Object.entries(st.gunMasks).map(([n, m]) => [n, { source: m.source, samples: m.points.length / 2 }])),
    desktopCheck: L.desktopCheck ?? null, liveGuns: Object.entries(st.guns).filter(([, r]) => st.live.includes(r)).map(([n]) => n) };
  if (L.mode === 'desktop') {
    v.guns = {};
    for (const n of ['bl', 'br']) {
      const b = st.guns[n].skeleton.findBone('mouth').appliedPose, g = L.guns[n];
      const runtime = { x: ground.left + b.worldX, y: b.worldY - 8 }; // .ground-local world, swell excluded like the layout (as _s7r3-probe resize)
      v.guns[n] = { mouth: g.mouth, runtimeMouth: runtime, mouthOn: g.mouthOn, share: g.share, available: g.available, registrationPx: Math.hypot(runtime.x - g.mouth.x, runtime.y - g.mouth.y) };
    }
    v.pass = Object.values(v.guns).every(g => g.registrationPx < 0.01);
  } else {
    const sk = st.guns.phone.skeleton, g = GUN_GEOMETRY.bastion;
    const bastion = quadOf(sk, 'bastion');
    const m = sk.findBone('mouth').appliedPose;
    const expected = { left: L.left, top: L.top, right: L.left + g.width * L.k, bottom: L.top + g.height * L.k };
    const registrationPx = Math.max(...['left', 'top', 'right', 'bottom'].map(k => Math.abs(bastion[k] - expected[k])));
    const clip = { left: Math.max(0, bastion.left), top: Math.max(0, bastion.top), right: Math.min(W, bastion.right), bottom: Math.min(H, bastion.bottom) };
    const overlaps = blockedRects(W, H).map(o => ({ name: o.name, px: Math.max(0, Math.min(clip.right, o.right) - Math.max(clip.left, o.left)) * Math.max(0, Math.min(clip.bottom, o.bottom) - Math.max(clip.top, o.top)) }));
    const c = st.gunSurface.canvas, cs = getComputedStyle(c);
    const plaque = document.querySelector('.action-plaque').getBoundingClientRect();
    v.bastion = { k: L.k, hidden: L.hidden, box: bastion, registrationPx, mouth: { x: m.worldX, y: m.worldY }, mouthOn: m.worldX >= 0 && m.worldX <= W && m.worldY >= 0 && m.worldY <= H,
      gunShare: L.guns.phone.share, overlapPx: overlaps.reduce((a, o) => a + o.px, 0), worstOverlap: overlaps.sort((a, b) => b.px - a.px)[0] ?? null,
      rightPct: 100 * bastion.right / W, plaqueLeftPct: 100 * plaque.left / W, clearsPlaque: bastion.right <= plaque.left, canvasFixed: cs.position === 'fixed', canvasZ: cs.zIndex, parent: c.parentNode.tagName };
    v.pass = L.hidden || (registrationPx < 0.01 && v.bastion.overlapPx === 0 && v.bastion.clearsPlaque && v.bastion.canvasFixed && v.bastion.mouthOn);
  }
  return v;
});

try {
  /* ---------- per viewport ---------- */
  if (want('views')) {
    const r = result.probes.views = { views: {} };
    for (const view of VIEWS) {
      const page = await open(view, HIT_FIRST);
      const v = await readState(page);
      v.expect = view.expect;
      v.rigKind = v.mode === 'desktop' ? 'desktop' : v.fallback ? 'bastion-fallback' : 'bastion';
      await page.screenshot({ path: `${out}/rest-${view.name}.png` });
      /* one live round + screencast strip around the first shot (a hit on 13) */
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
      await settled(page, 0);
      await sleep(800);
      const round = await page.evaluate(() => {
        const d = window.__swoobRig.dev;
        const fires = d.starts.filter(s => s.kind === 'fire');
        return { fires: fires.length, guns: [...new Set(fires.map(s => s.gun))], impacts: d.starts.filter(s => s.kind === 'impact').length, first: d.starts.slice(0, 3), flag: document.documentElement.dataset.rig };
      });
      v.round = { fires: round.fires, gunsThatFired: round.guns, impacts: round.impacts, flag: round.flag };
      v.errors = page.__logs;
      const fireWall = clock.wall + (round.first[0].fireAt - clock.perf);
      const win = frames.filter(f => f.t >= fireWall - 80 && f.t <= fireWall + 700);
      const dir = `${out}/strip-${view.name}-frames`; await mkdir(dir, { recursive: true });
      const list = [];
      for (let i = 0; i < win.length; i++) { const p = `${dir}/f${String(i).padStart(3, '0')}.png`; await writeFile(p, Buffer.from(win[i].data, 'base64')); list.push([p, Math.round(win[i].t - fireWall)]); }
      await writeFile(`${dir}/list.json`, JSON.stringify(list));
      const strip = `${SHOTS}/strip-${view.name}.png`;
      py(String.raw`
import json,sys
from PIL import Image, ImageDraw
lst=json.load(open(sys.argv[1])); portrait=sys.argv[3]=='portrait'
picked=[]; last=-999
for p,t in lst:
  if t-last>=35 or not picked: picked.append((p,t)); last=t
picked=picked[:12]
tiles=[]
for p,t in picked:
  im=Image.open(p).convert('RGB'); W,H=im.size
  im=im if portrait else im.crop((0,int(H*0.18),W,H))
  s=(300.0/W) if portrait else (620.0/W); im=im.resize((int(im.width*s),int(im.height*s)))
  d=ImageDraw.Draw(im); d.rectangle((0,0,92,18),fill=(0,0,0)); d.text((4,3),'FIRE%+d ms'%t,fill=(255,255,0)); tiles.append(im)
cols=6 if portrait else 3; rows=(len(tiles)+cols-1)//cols; w,h=tiles[0].size
sheet=Image.new('RGB',(w*cols,h*rows),(20,20,20))
for i,t in enumerate(tiles): sheet.paste(t,((i%cols)*w,(i//cols)*h))
sheet.save(sys.argv[2]); print(len(tiles))`, `${dir}/list.json`, strip, view.width < view.height ? 'portrait' : 'landscape');
      v.strip = { file: strip, frames: win.length, firstGun: round.first[0].gun };
      const expectGuns = view.expect === 'desktop' ? g => g.every(n => n === 'bl' || n === 'br') : g => g.length === 1 && g[0] === 'phone';
      v.pass = v.pass && v.rigKind === view.expect && v.gunRigFlag === view.expect && round.fires === 10 && round.impacts === 10 && expectGuns(round.guns) && v.errors.length === 0 && win.length >= 8
        && (v.mode === 'desktop' ? Object.values(v.guns).every(g => g.available && g.mouthOn && g.share >= 0.5) : true);
      r.views[view.name] = v;
      await page.close();
    }
    r.pass = Object.values(r.views).every(v => v.pass);
  }

  /* ---------- visible share vs aspect, against WIRING's measured table ---------- */
  if (want('share')) {
    const r = result.probes.share = { rows: [], note: 'gate = the layout follows the rule, and the runtime 4 px mask agrees with a full-resolution alpha > 0.5 measurement of the same slots within 0.02. the WIRING table (marked approximate there) is reported as wiringDelta, not gated.' };
    const page = await open({ width: 1440, height: 900, dpr: 1, mobile: false });
    /* independent instrument: carriage + barrel of a fresh setup-pose skeleton drawn at 1 plate px, column histogram */
    const full = await page.evaluate(() => {
      const S = window.__swoobRig.spine, st = window.__swoobRig.state, draw = window.__swoobRig.drawSkeleton, out = {};
      for (const n of ['bl', 'br']) {
        const sk = new S.Skeleton(st.guns[n].skeleton.data); sk.setupPose(); sk.x = 0; sk.y = 0; sk.scaleX = 1; sk.scaleY = -1; sk.updateWorldTransform(S.Physics.update);
        const c = document.createElement('canvas'); c.width = 2752; c.height = 1536; const ctx = c.getContext('2d', { willReadFrequently: true });
        draw(ctx, sk, new Set(['carriage', 'barrel']));
        const a = ctx.getImageData(0, 0, 2752, 1536).data, cols = new Array(2752).fill(0); let total = 0;
        for (let y = 0; y < 1536; y++) for (let x = 0; x < 2752; x++) if (a[4 * (y * 2752 + x) + 3] > 127) { cols[x]++; total++; }
        out[n] = { cols, total };
      }
      return out;
    });
    const fullShare = (n, W, H) => { // height-bound cover only crops x at these aspects
      const Gw = W + 16, Gh = H + 16, s = Math.max(Gw / 2752, Gh / 1536), ox = -8 + (Gw - 2752 * s) / 2, oy = -8 + (Gh - 1536 * s) / 2;
      if (oy < -8 - 1e-9 && oy + 1536 * s < H) return null; // y-cropped: not this instrument
      const x0 = -ox / s, x1 = (W - ox) / s; let inside = 0;
      for (let x = 0; x < 2752; x++) if (x + 0.5 >= x0 && x + 0.5 < x1) inside += full[n].cols[x];
      return inside / full[n].total;
    };
    r.fullResPx = { bl: full.bl.total, br: full.br.total };
    const wiring = { 1.36: 0, 1.41: 0.13, 1.51: 0.53, 1.6: 0.92, 1.65: 1 };
    for (const aspect of [1.25, 1.333, 1.36, 1.41, 1.44, 1.5, 1.51, 1.52, 1.6, 1.65, 1.78, 2.0, 2.37]) {
      const width = Math.round(900 * aspect);
      await page.setViewport({ width, height: 900, deviceScaleFactor: 1 });
      await sleep(250);
      const row = await page.evaluate(async () => {
        const { gunLayout } = await import('/js/cannon.js');
        const L = gunLayout();
        const check = L.mode === 'desktop' ? Object.fromEntries(Object.entries(L.guns).map(([n, g]) => [n, { mouthOn: g.mouthOn, share: g.share }])) : L.desktopCheck;
        return { W: innerWidth, H: innerHeight, mode: L.mode, fallback: L.fallback, check };
      });
      row.aspect = aspect;
      row.wiringShare = wiring[aspect] ?? null;
      row.rule = (row.check.bl.mouthOn && row.check.bl.share >= 0.5) || (row.check.br.mouthOn && row.check.br.share >= 0.5) ? 'desktop' : 'phone';
      row.fullRes = { bl: fullShare('bl', row.W, row.H), br: fullShare('br', row.W, row.H) };
      row.maskVsFullRes = Math.max(...['bl', 'br'].map(n => (row.fullRes[n] === null ? 0 : Math.abs(row.check[n].share - row.fullRes[n]))));
      row.wiringDelta = row.wiringShare === null ? null : row.check.bl.share - row.wiringShare;
      row.pass = row.rule === row.mode && row.maskVsFullRes <= 0.02;
      r.rows.push(row);
    }
    await page.close();
    r.pass = r.rows.every(row => row.pass);
  }

  /* ---------- a resize mid-round never swaps the gun or the rig; the next round re-decides ---------- */
  if (want('freeze')) {
    const r = result.probes.freeze = { cases: {} };
    for (const [name, from, to, before, after] of [['wide-to-narrow', [1440, 900], [1024, 768], 'desktop', 'phone'], ['narrow-to-wide', [1024, 768], [1440, 900], 'phone', 'desktop']]) {
      const page = await open({ width: from[0], height: from[1], dpr: 1, mobile: false }, HIT_FIRST);
      await pick(page, [0, 12, 27]);
      await page.click('#play');
      await page.waitForFunction(() => window.__swoobRig.dev.starts.filter(s => s.kind === 'fire').length >= 2, { timeout: 20000 });
      await page.setViewport({ width: to[0], height: to[1], deviceScaleFactor: 1 });
      const midMode = await page.evaluate(async () => { await new Promise(requestAnimationFrame); await new Promise(requestAnimationFrame); return window.__swoobRig.state.layout.mode; });
      await settled(page, 0);
      await sleep(900);
      const round1 = await page.evaluate(() => [...new Set(window.__swoobRig.dev.starts.filter(s => s.kind === 'fire').map(s => s.gun))]);
      const between = await page.evaluate(() => ({ mode: window.__swoobRig.state.layout.mode, flag: document.documentElement.dataset.gunRig }));
      const n1 = await page.evaluate(() => window.__swoobRig.dev.starts.filter(s => s.kind === 'fire').length);
      await pick(page, []); await page.click('#play'); await settled(page, 1); await sleep(900);
      const round2 = await page.evaluate(n => [...new Set(window.__swoobRig.dev.starts.filter(s => s.kind === 'fire').slice(n).map(s => s.gun))], n1);
      const isDesk = g => g.length > 0 && g.every(n => n === 'bl' || n === 'br'), isPhone = g => g.length === 1 && g[0] === 'phone';
      const v = { from, to, midRoundLayoutMode: midMode, round1Guns: round1, betweenRounds: between, round2Guns: round2, errors: page.__logs };
      v.pass = midMode === before && (before === 'desktop' ? isDesk(round1) : isPhone(round1)) && between.mode === after && (after === 'desktop' ? isDesk(round2) : isPhone(round2)) && v.errors.length === 0;
      r.cases[name] = v;
      await page.close();
    }
    r.pass = Object.values(r.cases).every(v => v.pass);
  }
} finally {
  await browser.close();
  await rm(profile, { recursive: true, force: true });
}
const failures = Object.entries(result.probes).filter(([, v]) => !v.pass).map(([k]) => k);
result.failures = failures;
await writeFile(`${out}/result.json`, JSON.stringify(result, null, 1));
console.log(JSON.stringify(result, null, 1).slice(0, 60000));
console.log('failures', JSON.stringify(failures));
process.exit(failures.length ? 1 : 0);
