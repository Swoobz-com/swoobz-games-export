/* S7r5 probes (codotty). Usage: node _s7r5-probe.mjs [port=5333] [out=output/s7r5-probe] [only=begin,nearest]
 *   begin   · fault injection INSIDE beginGunRound (fable MAJOR 1 / verotty MINOR 1). A throw is injected only when the
 *             call stack contains beginGunRound (or, for `procedural`, computeGunLayout from page load on). Three cases on
 *             d1440 + pixel7: `last` (one throw, the round keeps the last clean selection), `procedural` (no clean selection
 *             ever made, the round plays the procedural cannon) and `persistent` (every layout read throws for the whole
 *             round). Each must: commit (debit), settle, re-arm (PLAY enabled, 0 locks), show balance == ledger, and the
 *             NEXT round (fault off) must settle too.
 *   nearest · (fable MAJOR 2, replaces the retired _s7-probe guns group) for every one of the 40 cells, the gun that
 *             fires is the NEAREST VISIBLE gun, with visibility and mouths from the PROBE'S OWN numbers (S7r6, see the
 *             block comment at the nearest section), to the cell's layout centre with the board swell stripped; on
 *             1440x900, 1280x720, 1024x768 (bastion fallback) and Pixel 7 (bastion), at 2 swell phases (0 and 0.5 of
 *             --swell-period), plus a must-fail mutant control.
 *   proclock · (S7r6) the procedural fallback round keeps one gun selection through a mid-round resize (+ must-fail control).
 * No timing assertions (CPU is shared). Every probe records its numbers in <out>/result.json; a failure exits 1. */
import { createRequire } from 'node:module';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const puppeteer = createRequire(new URL('../package.json', import.meta.url))('puppeteer-core');

const port = process.argv[2] || 5333;
const out = process.argv[3] || 'output/s7r5-probe';
const only = process.argv[4] ? new Set(process.argv[4].split(',')) : null;
const want = name => !only || only.has(name);
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const base = `http://127.0.0.1:${port}/`;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const VIEWS = {
  d1440: { width: 1440, height: 900, dpr: 1, mobile: false },
  d1280: { width: 1280, height: 720, dpr: 1, mobile: false },
  d1024: { width: 1024, height: 768, dpr: 1, mobile: false },
  pixel7: { width: 412, height: 915, dpr: 2.625, mobile: true },
};
const HIT3 = '?forceDraw=13,1,28,2,3,4,5,6,7,8'; // picks 0,12,27 all hit: 3/3 = 10x
await mkdir(out, { recursive: true });
const result = { generatedAt: new Date().toISOString(), probes: {} };
let pass = true;
const profile = await mkdtemp(join(tmpdir(), 'swoob-keno-s7r5-'));
const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new', userDataDir: profile, protocolTimeout: 600000, args: ['--no-sandbox'] });

/* Fault hook, installed at document start; window.__fault.mode arms it. Only matchMedia(DESKTOP_QUERY) and
 * Element.checkVisibility are wrapped: the two layout reads beginGunRound makes (desktop / bastion path). */
function faultHook() {
  Error.stackTraceLimit = 60;
  const Q = '(min-width: 1024px) and (orientation: landscape)';
  const origMM = window.matchMedia;
  const origCV = Element.prototype.checkVisibility;
  window.__fault = { mode: window.name.startsWith('fault:') ? window.name.slice(6) : 'off', throws: [] };
  const maybe = where => {
    const f = window.__fault;
    if (f.mode === 'off') return;
    const stack = new Error().stack || '';
    const inBegin = stack.includes('beginGunRound');
    const inLayout = stack.includes('computeGunLayout');
    const go = f.mode === 'begin-once' ? inBegin : f.mode === 'begin-once-cv' ? inBegin && where === 'checkVisibility' : inLayout; // 'until-begin' / 'persistent': every layout read
    if (!go) return;
    f.throws.push({ where, inBegin, at: Math.round(performance.now()) });
    if (f.mode.startsWith('begin-once') || (f.mode === 'until-begin' && inBegin)) f.mode = 'off';
    throw new Error(`s7r5 injected ${where}`);
  };
  window.matchMedia = function (q) { if (q === Q) maybe('matchMedia'); return origMM.call(window, q); };
  if (origCV) Element.prototype.checkVisibility = function (...a) { maybe('checkVisibility'); return origCV.apply(this, a); };
}

const MUTANT_FROM = 'visible: mouthOn && (share === null || share >= VISIBLE_SHARE)';
async function open(view, query = '', { fault = null, mutant = false, cannonFile = null } = {}) {
  const v = VIEWS[view];
  const page = await browser.newPage();
  if (mutant || cannonFile) { // must-fail controls: serve a mutant / an older cannon.js through request interception
    const src = await readFile(cannonFile ?? 'js/cannon.js', 'utf8');
    if (mutant && !src.includes(MUTANT_FROM)) throw new Error('mutant anchor not found in js/cannon.js');
    const body = mutant ? src.replace(MUTANT_FROM, 'visible: true') : src;
    await page.setRequestInterception(true);
    page.on('request', req => (req.url().split('?')[0].endsWith('/js/cannon.js') ? req.respond({ status: 200, contentType: 'text/javascript; charset=utf-8', body }) : req.continue()));
  }
  page.__logs = [];
  page.on('console', m => { if (['error', 'warn', 'warning'].includes(m.type())) page.__logs.push(`${m.type()}: ${m.text()}`); });
  page.on('pageerror', e => page.__logs.push(`pageerror: ${e.message}`));
  await page.setViewport({ width: v.width, height: v.height, deviceScaleFactor: v.dpr, isMobile: v.mobile, hasTouch: v.mobile });
  await page.evaluateOnNewDocument(faultHook);
  await page.goto(base + query, { waitUntil: 'load' });
  await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); });
  if (fault) await page.evaluate(m => { window.name = `fault:${m}`; }, fault); // armed from the next document's first line
  page.__logs.length = 0;
  await page.reload({ waitUntil: 'load' });
  await page.evaluate(() => { window.name = ''; });
  await page.waitForFunction(() => ['spine', 'procedural', 'procedural-fallback'].includes(document.documentElement.dataset.rig), { timeout: 30000 });
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(() => {
    window.__bursts = [];
    new MutationObserver(list => { for (const m of list) for (const n of m.addedNodes) if (n.classList?.contains('cannon-burst')) window.__bursts.push(n.dataset.gun); })
      .observe(document.body, { childList: true, subtree: true });
  });
  return page;
}
const pick = async (page, indices) => { for (const i of indices) await page.click(`.cell[data-index="${i}"]`); };
const settled = (page, nonce, timeout = 60000) => page.waitForFunction(n => document.documentElement.dataset.roundSettled === String(n) && document.documentElement.dataset.roundState === 'settled'
  && !document.getElementById('play').disabled && document.querySelectorAll('.cell.lock').length === 0, { timeout }, nonce).then(() => true, () => false);
const snapshot = page => page.evaluate(async () => {
  const { PAYTABLE_BPS } = await import('/js/math.js');
  const num = id => Number(document.getElementById(id).textContent.replace(/[^0-9.-]/g, ''));
  return { rig: document.documentElement.dataset.rig, roundState: document.documentElement.dataset.roundState, roundSettled: document.documentElement.dataset.roundSettled ?? null,
    balance: num('balance'), bet: num('bet'), win: document.getElementById('win').textContent, status: document.getElementById('status').textContent,
    play: !document.getElementById('play').disabled, locks: document.querySelectorAll('.cell.lock').length,
    mult33: Number(PAYTABLE_BPS[3][3]) / 10000, rigFires: window.__swoobRig?.dev?.starts.filter(s => s.kind === 'fire').length ?? null,
    bursts: window.__bursts.length, throws: window.__fault.throws.slice() };
});

/* ---------- begin: fault injection inside beginGunRound ---------- */
if (want('begin')) {
  const rows = {};
  for (const view of ['d1440', 'pixel7']) {
    for (const kase of ['last', 'procedural', 'persistent']) {
      const page = await open(view, HIT3, kase === 'procedural' ? { fault: 'until-begin' } : {});
      await pick(page, [0, 12, 27]);
      const pre = await snapshot(page);
      await page.evaluate(() => { if (window.__swoobRig?.dev) window.__swoobRig.dev.starts.length = 0; window.__bursts.length = 0; });
      if (kase === 'last') await page.evaluate(m => { window.__fault.mode = m; }, view === 'pixel7' ? 'begin-once-cv' : 'begin-once'); // bastion path: the checkVisibility read
      if (kase === 'persistent') await page.evaluate(() => { window.__fault.mode = 'persistent'; });
      await page.click('#play');
      const ok1 = await settled(page, 0);
      await page.evaluate(() => { window.__fault.mode = 'off'; });
      await sleep(400);
      const r1 = await snapshot(page);
      await page.evaluate(() => { if (window.__swoobRig?.dev) window.__swoobRig.dev.starts.length = 0; window.__bursts.length = 0; });
      await page.click('#play');
      const ok2 = await settled(page, 1);
      await sleep(400);
      const r2 = await snapshot(page);
      const net = r1.bet * r1.mult33 - r1.bet;
      const ledger1 = +(1000 + net).toFixed(2), ledger2 = +(1000 + 2 * net).toFixed(2);
      const beginThrows = r1.throws.filter(t => t.inBegin).length;
      const decideLog = page.__logs.some(l => l.includes('gun layout decide failed'));
      const recovered = page.__logs.some(l => l.includes('presentation round failed'));
      const checks = {
        startRig: kase === 'procedural' ? pre.rig === 'procedural' : pre.rig === 'spine',
        threwInBegin: beginThrows >= 1 && decideLog,
        committedAndSettled: ok1 && r1.roundSettled === '0' && r1.roundState === 'settled',
        rearmed: r1.play && r1.locks === 0,
        balanceIsLedger: r1.balance === ledger1,
        shotsFired: kase === 'persistent' ? true : kase === 'procedural' ? r1.bursts === 10 : r1.rigFires === 10,
        nextRoundSettles: ok2 && r2.roundSettled === '1' && r2.balance === ledger2 && r2.play && r2.locks === 0,
      };
      const ok = Object.values(checks).every(Boolean);
      if (!ok) pass = false;
      rows[`${view}/${kase}`] = { pass: ok, checks, ledger1, ledger2, beginThrows, totalThrows: r1.throws.length, recoveredViaCatch: recovered, pre: { rig: pre.rig, balance: pre.balance },
        r1: { rig: r1.rig, balance: r1.balance, win: r1.win, status: r1.status, rigFires: r1.rigFires, bursts: r1.bursts }, r2: { balance: r2.balance, rigFires: r2.rigFires, bursts: r2.bursts }, logs: page.__logs.slice(0, 6) };
      console.log(`begin ${view}/${kase}: ${ok ? 'PASS' : 'FAIL'} throws(begin/all) ${beginThrows}/${r1.throws.length} rig ${pre.rig}->${r1.rig} settle#0 ${ok1} bal ${r1.balance} (ledger ${ledger1}) fires ${r1.rigFires} bursts ${r1.bursts}`
        + ` recovered ${recovered} | next bal ${r2.balance} (ledger ${ledger2}) settle#1 ${ok2}`);
      await page.close();
    }
  }
  result.probes.begin = rows;
}

/* ---------- nearest: the gun that fires is the nearest VISIBLE gun, all 40 cells ----------
 * S7r6 (fable MAJOR on s7r5): visibility is NOT read from the game. gunLayout().guns[*].available is the flag under test,
 * so the probe decides visibility from its OWN numbers: its own viewport size (VIEWS), the backdrop PNG size read from
 * the file, the .ground inset + background-position read from CSS, the gun geometry of record (art/r3/rig/v2/
 * geometry_v2.json: mouth, trunnion, cascabel, carriage; art/r3/gun-d14/r2/phone/phone_layout_r2.json + the bastion
 * plate's alpha for the bastion) and the WIRING bastion placement (left -4 % vw, top 103 % vh - 506 k, k 0.30 AND 0.24).
 * A gun counts as visible only if its mouth is inside the viewport AND >= 0.5 of its body samples are. Asserted per view:
 * (1) the expected mode (d1440 / d1280 desktop guns, d1024 bastion fallback, pixel7 phone bastion) and the probe's own
 * desktop visibility agrees with it, (2) every gun that fired is visible by the probe's own numbers, (3) the fired gun is
 * the nearest of the probe's own visible guns, (4) 40 cells covered. MUST-FAIL control: a mutant cannon.js (served
 * through request interception) whose visibility test is forced true, on d1024 where both desktop guns are really
 * off-screen; the assertion must FAIL on it (the s7r5 version read `available`, so by construction it could not see this). */
const EXPECTED_MODE = { d1440: 'desktop', d1280: 'desktop', d1024: 'phone-fallback', pixel7: 'phone' };
const GEO = JSON.parse(await readFile('art/r3/rig/v2/geometry_v2.json', 'utf8'));
const PHONE_LAYOUT = JSON.parse(await readFile('art/r3/gun-d14/r2/phone/phone_layout_r2.json', 'utf8'));
const pngSize = buf => [buf.readUInt32BE(16), buf.readUInt32BE(20)];
const BACKDROP = pngSize(await readFile('art/r3/backdrop/desktop-d14.png'));
const BASTION_PX = JSON.parse(execFileSync('python', ['-c', [
  'import json,sys',
  'from PIL import Image',
  'import numpy as np',
  "a=np.asarray(Image.open(sys.argv[1]).convert('RGBA'))[:,:,3]",
  'ys,xs=np.nonzero(a[::4,::4]>127)',
  'print(json.dumps([[int(x)*4+2,int(y)*4+2] for x,y in zip(xs,ys)]))',
].join('\n'), 'art/r3/gun-d14/r2/phone/bastion_bl_r2.png'], { encoding: 'utf8', maxBuffer: 64 << 20 }));
const lerpPts = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => [a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n]);
const DESK_BODY = Object.fromEntries(['bl', 'br'].map(n => [n, [...lerpPts(GEO[n].mouth, GEO[n].cascabel, 40), ...lerpPts(GEO[n].carriage_K, GEO[n].carriage_M, 20), GEO[n].T]]));
/* the probe's own visibility, from its own numbers only */
function ownGuns(view, ground) {
  const { width: W, height: H } = VIEWS[view];
  const inside = p => p[0] >= 0 && p[0] < W && p[1] >= 0 && p[1] < H;
  const judge = (mouth, body) => {
    const share = body.filter(inside).length / body.length;
    const mouthIn = inside(mouth);
    return { mouth, mouthIn, share: +share.toFixed(3), visible: mouthIn && share >= 0.5 };
  };
  const inset = -ground.top, gw = W + 2 * inset, gh = H + 2 * inset;
  const s = Math.max(gw / BACKDROP[0], gh / BACKDROP[1]);
  const bx = (gw - BACKDROP[0] * s) * ground.px, by = (gh - BACKDROP[1] * s) * ground.py;
  const map = ([x, y]) => [-inset + bx + s * x, -inset + by + s * y];
  const desk = Object.fromEntries(['bl', 'br'].map(n => [n, judge(map(GEO[n].mouth), DESK_BODY[n].map(map))]));
  const bastion = Object.fromEntries([0.30, 0.24].map(k => {
    const left = -0.04 * W, top = 1.03 * H - PHONE_LAYOUT.plate_px[1] * k;
    const m = ([x, y]) => [left + k * x, top + k * y];
    return [k, judge(m(PHONE_LAYOUT.gun_group.mouth_bastion_local), BASTION_PX.map(m))];
  }));
  return { desk, bastion };
}
async function nearestSample(view, phase, { mutant = false } = {}) {
  const shots = [];
  let swell = null, mode = null, own = null, gameAvailable = null;
  for (let g = 0; g < 4; g++) {
    const drawn = Array.from({ length: 10 }, (_, i) => g * 10 + i + 1); // 1-based draw numbers = cells g*10 .. g*10+9
    const page = await open(view, `?forceDraw=${drawn.join(',')}`, { mutant });
    await pick(page, [drawn[0] - 1, drawn[4] - 1]);
    const geo = await page.evaluate(async ph => {
      const { gunLayout } = await import('/js/cannon.js');
      const L = gunLayout();
      const available = Object.fromEntries(Object.entries(L.guns).map(([n, gun]) => [n, gun.available])); // recorded, never used to judge
      const gs = getComputedStyle(document.querySelector('.ground'));
      const pos = gs.backgroundPosition.split(' ').map(v => (v.endsWith('%') ? parseFloat(v) / 100 : NaN));
      const s = document.createElement('style');
      s.textContent = '.board{animation:none!important;transform:translateY(var(--board-shift-y,0px))!important}';
      document.head.appendChild(s);
      await new Promise(requestAnimationFrame);
      const cells = [...document.querySelectorAll('.cell')].map(c => { const r = c.getBoundingClientRect(); return { i: +c.dataset.index, x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
      s.remove();
      await new Promise(requestAnimationFrame);
      const swells = document.getAnimations().filter(a => ['gfx-ground-swell', 'gfx-board-swell'].includes(a.animationName));
      for (const a of swells) a.currentTime = ph * a.effect.getComputedTiming().duration;
      await new Promise(requestAnimationFrame);
      const m = new DOMMatrixReadOnly(getComputedStyle(document.querySelector('.board')).transform);
      window.__swoobRig.dev.starts.length = 0;
      return { mode: L.mode, fallback: L.fallback, available, ground: { top: parseFloat(gs.top), px: pos[0], py: pos[1], raw: gs.backgroundPosition }, cells,
        swell: { animations: swells.length, boardTy: +m.f.toFixed(2), boardRotDeg: +(Math.atan2(m.b, m.a) * 180 / Math.PI).toFixed(3), groundTop: +document.querySelector('.ground').getBoundingClientRect().top.toFixed(2) } };
    }, phase);
    mode = `${geo.mode}${geo.fallback ? '-fallback' : ''}`; swell ??= geo.swell; gameAvailable = geo.available;
    own = ownGuns(view, geo.ground); own.ground = geo.ground;
    await page.click('#play');
    const ok = await settled(page, 0);
    const fires = await page.evaluate(() => window.__swoobRig.dev.starts.filter(s => s.kind === 'fire').map(s => s.gun));
    const rig = await page.evaluate(() => document.documentElement.dataset.rig);
    // the probe's own visible set: desktop guns by own geometry; the bastion only if visible at BOTH candidate scales
    const ownVisible = mode.startsWith('desktop')
      ? Object.entries(own.desk).filter(([, v]) => v.visible).map(([n, v]) => [n, v.mouth])
      : (own.bastion[0.30].visible && own.bastion[0.24].visible ? [['phone', own.bastion[0.30].mouth]] : []);
    drawn.forEach((d, k) => {
      const cell = geo.cells.find(c => c.i === d - 1);
      const dist = ownVisible.map(([n, mo]) => [n, Math.hypot(cell.x - mo[0], cell.y - mo[1])]).sort((a, b) => a[1] - b[1]);
      const fired = fires[k] ?? null;
      shots.push({ cell: d - 1, fired, nearest: dist[0]?.[0] ?? null, margin: dist.length > 1 ? +(dist[1][1] - dist[0][1]).toFixed(1) : null,
        firedVisibleOwn: ownVisible.some(([n]) => n === fired), settled: ok, rig });
    });
    await page.close();
  }
  const cellsCovered = new Set(shots.map(s => s.cell)).size;
  const deskVisible = Object.values(own.desk).some(v => v.visible);
  const checks = {
    expectedMode: mode === EXPECTED_MODE[view],
    ownVisibilityAgreesWithExpectedMode: EXPECTED_MODE[view] === 'desktop' ? deskVisible : EXPECTED_MODE[view] === 'phone-fallback' ? !deskVisible : true,
    everyFiredGunVisibleOwn: shots.every(s => s.firedVisibleOwn),
    firedIsOwnNearest: shots.every(s => s.fired === s.nearest && s.settled && s.rig === 'spine'),
    cells40: cellsCovered === 40 && shots.length === 40,
  };
  const margins = shots.map(s => s.margin).filter(m => m !== null);
  return { pass: Object.values(checks).every(Boolean), checks, mode, expected: EXPECTED_MODE[view], swell, own, gameAvailableRecordedOnly: gameAvailable, cellsCovered,
    matches: shots.filter(s => s.fired === s.nearest).length, notVisibleFires: shots.filter(s => !s.firedVisibleOwn).length,
    minMargin: margins.length ? Math.min(...margins) : null, firedCounts: shots.reduce((acc, s) => ({ ...acc, [s.fired]: (acc[s.fired] || 0) + 1 }), {}) };
}
const fmtOwn = own => `own desk ${Object.entries(own.desk).map(([n, v]) => `${n} mouth(${v.mouth.map(x => x.toFixed(0))}) in ${v.mouthIn} share ${v.share}`).join(', ')}`
  + ` | bastion k.30 in ${own.bastion[0.30].mouthIn} share ${own.bastion[0.30].share}, k.24 in ${own.bastion[0.24].mouthIn} share ${own.bastion[0.24].share}`;
if (want('nearest')) {
  const rows = {};
  for (const view of ['d1440', 'd1280', 'd1024', 'pixel7']) {
    const perView = { samples: {} };
    for (const phase of [0, 0.5]) {
      const r = await nearestSample(view, phase);
      if (!r.pass) pass = false;
      perView.samples[phase] = r;
      console.log(`nearest ${view} phase ${phase}: ${r.pass ? 'PASS' : 'FAIL'} mode ${r.mode} (expected ${r.expected}) ${r.matches}/40 fired = own nearest visible, fired-not-visible ${r.notVisibleFires}, cells ${r.cellsCovered},`
        + ` minMargin ${r.minMargin ?? 'n/a (1 gun)'} fired ${JSON.stringify(r.firedCounts)} checks ${JSON.stringify(r.checks)}\n   ${fmtOwn(r.own)}`);
    }
    rows[view] = perView;
  }
  /* MUST-FAIL control: visibility forced true in cannon.js, d1024 (both desktop guns really off-screen) */
  const control = await nearestSample('d1024', 0, { mutant: true });
  const controlFails = !control.pass && !control.checks.everyFiredGunVisibleOwn;
  if (!controlFails) pass = false;
  rows.controlMustFail = { pass: controlFails, control };
  console.log(`nearest CONTROL (mutant: visible forced true) d1024: assertion ${control.pass ? 'PASSED (BAD: control must fail)' : 'FAILED (good)'} mode ${control.mode} fired ${JSON.stringify(control.firedCounts)}`
    + ` fired-not-visible ${control.notVisibleFires}/40 checks ${JSON.stringify(control.checks)}\n   ${fmtOwn(control.own)}`);
  result.probes.nearest = rows;
}


/* ---------- proclock (S7r6, verotty s7r5 MINOR 1): the procedural fallback round locks its gun selection ----------
 * d1440, every layout read throws from page load until beginGunRound (so the round has no selection to keep and plays the
 * procedural cannon). After the 2nd burst the viewport is resized to 1024x768, where a fresh decide would pick the
 * bastion fallback. PASS = every burst of the round comes from a desktop gun (bl / br), none from `phone`, and the round
 * settles at the ledger. MUST-FAIL control: the same run with the pre-S7r6 cannon.js (output/pre-s7r6/js/cannon.js)
 * served, which re-decided per shot, so the bursts after the resize move to `phone`. */
if (want('proclock')) {
  const runLock = async cannonFile => {
    const page = await open('d1440', HIT3, { fault: 'until-begin', cannonFile });
    await pick(page, [0, 12, 27]);
    const pre = await snapshot(page);
    await page.evaluate(() => { window.__bursts.length = 0; });
    await page.click('#play');
    await page.waitForFunction(() => window.__bursts.length >= 2, { timeout: 30000 });
    await page.setViewport({ width: 1024, height: 768, deviceScaleFactor: 1 });
    const ok = await settled(page, 0);
    await sleep(300);
    const r = await snapshot(page);
    const bursts = await page.evaluate(() => window.__bursts.slice());
    const mode = await page.evaluate(async () => (await import('/js/cannon.js')).gunLayout().mode);
    await page.close();
    const ledger = +(1000 + r.bet * r.mult33 - r.bet).toFixed(2);
    const checks = { procedural: pre.rig === 'procedural', tenBursts: bursts.length === 10, noBurstMoved: bursts.every(g => g === 'bl' || g === 'br'), settledAtLedger: ok && r.balance === ledger };
    return { pass: Object.values(checks).every(Boolean), checks, bursts, balance: r.balance, ledger, modeAfterRound: mode };
  };
  const lock = await runLock(null);
  const control = await runLock('output/pre-s7r6/js/cannon.js');
  const controlFails = !control.checks.noBurstMoved;
  if (!lock.pass || !controlFails) pass = false;
  result.probes.proclock = { lock, controlMustFail: { pass: controlFails, control } };
  console.log(`proclock d1440 -> resize 1024x768 after burst 2: ${lock.pass ? 'PASS' : 'FAIL'} bursts ${lock.bursts.join(',')} bal ${lock.balance} (ledger ${lock.ledger}) checks ${JSON.stringify(lock.checks)}`);
  console.log(`proclock CONTROL (pre-S7r6 cannon.js): ${controlFails ? 'FAILED (good)' : 'PASSED (BAD: control must fail)'} bursts ${control.bursts.join(',')} checks ${JSON.stringify(control.checks)}`);
}

result.pass = pass;
await writeFile(join(out, 'result.json'), JSON.stringify(result, null, 1));
await browser.close();
await rm(profile, { recursive: true, force: true });
console.log(pass ? 'S7R5 PROBE PASS' : 'S7R5 PROBE FAIL');
process.exit(pass ? 0 : 1);
