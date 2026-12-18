// AUDIO CONCEPT S9 sync + structure probe (headless Chrome, no speakers). usage: node tools/sync-probe.mjs  (from audio-concept-s9/)
// Visual truth = the first rAF frame on which the event's animation is in effect at the event's frame (sampled in the page),
// audio truth = the onset S9A scheduled (perfOnset, performance.now() domain). offset = audio - visual (negative = audio leads).
import { createRequire } from 'node:module';
import { mkdtemp, rm, writeFile } from 'node:fs/promises'; import { tmpdir } from 'node:os'; import { join, dirname } from 'node:path'; import { pathToFileURL, fileURLToPath } from 'node:url';
const HERE = dirname(fileURLToPath(import.meta.url)), ROOT = join(HERE, '..');
const puppeteer = createRequire(join(ROOT, '..', '..', 'package.json'))('puppeteer-core');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const profile = await mkdtemp(join(tmpdir(), 's9audio-'));
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', userDataDir: profile, protocolTimeout: 240000, args: ['--no-sandbox'] });
const URL0 = pathToFileURL(join(ROOT, 'preview-audio', 'index.html')).href;
const out = { url: URL0, runs: {}, checks: {} };

const SAMPLER = () => {
  const V = window.__vis = []; const W = []; const tap = [];
  window.addEventListener('pointerdown', (e) => { if (e.target.closest && e.target.closest('.cell')) tap.push(e.timeStamp); }, true);
  window.__taps = tap;
  const prog = (a) => a && a.effect ? a.effect.getComputedTiming().progress : null;
  const anim = (el, pick) => { if (!el) return null; const l = el.getAnimations(); return pick ? l.find(pick) || null : l[0] || null; };
  const watch = (cue, n, fn) => W.push({ cue, n, fn, done: false });
  window.__watch = watch;
  const rmOn = () => !!(window.S8 && window.S8.reduced);
  new MutationObserver((list) => list.forEach((m) => {
    const c = m.target; if (!c.classList || !c.classList.contains('cell')) return;
    const was = / picked /.test(' ' + (m.oldValue || '') + ' '), is = c.classList.contains('picked'); if (was === is) return;
    const n = +c.dataset.n;
    if (is) { watch('BREAK', n, () => { const a = anim(c.querySelector('.brk .strip'), (x) => x._tag === 'brk'); const p = prog(a); return p != null && p >= 3 / 8 - 1e-6; });
      watch('LAND', n, () => { const a = anim(c.querySelector('.spl .strip')); return a && a.playState !== 'idle' && prog(a) != null; }); }
    else watch('UNPICK', n, () => { const a = anim(c.querySelector('.bB .bdrop'), (x) => x._tag === 'sink'); return prog(a) != null; });
  })).observe(document.getElementById('board'), { subtree: true, attributes: true, attributeFilter: ['class'], attributeOldValue: true });
  const prev = window.__s8Event; let firstLid = true;
  window.__s8Event = function (kind, d) {
    if (prev) prev(kind, d);
    const c = d && d.n && window.S8.cells[d.n], r = rmOn();
    if (kind === 'commit') firstLid = true;
    if (kind === 'hit') {
      if (!r) { watch('HIT', d.n, () => { const f = c.querySelector('.hitflash'); return !!(f && prog(anim(f)) != null); });
        watch('CHEST', d.n, () => { const a = anim(c.querySelector('.chB .chd')); if (!a) return false; const t = a.effect.getComputedTiming(); return t.localTime != null && t.localTime >= a.effect.getTiming().delay; });
        watch('SINK', d.n, () => { const a = anim(c.querySelector('.wreck .strip')); const p = prog(a); return p != null && p >= 3 / 5 - 1e-6; }); }
      else { watch('HIT', d.n, () => prog(anim(c.querySelector('.rmhl'))) != null);
        watch('CHEST', d.n, () => { const p = prog(anim(c.querySelector('.chB'))); return p != null && p >= 60 / 180 - 1e-6; }); }
    }
    if (kind === 'drawn') watch('DRAWN', d.n, () => r ? prog(anim(c.querySelector('.rmhl'))) != null : prog(anim(c.querySelector('.ring'))) != null);
    if (kind === 'lid') {
      const el = () => c.querySelector(r ? '.lid2' : '.lid .strip');
      watch('HINGE', d.n, () => { const p = prog(anim(el())); return p != null && (r ? p >= 0 : p >= 1 / 6 - 1e-6); });
      if (firstLid) { firstLid = false; watch('JINGLE', d.n, () => r ? prog(anim(el())) != null : prog(anim(c.querySelector('.coins'))) != null); }
    }
  };
  const F = window.__frames = [];
  (function loop(ts) { F.push(ts); W.forEach((w) => { if (!w.done) { let ok = false; try { ok = w.fn(ts); } catch (e) {} if (ok) { w.done = true; V.push({ cue: w.cue, n: w.n, ts }); } } }); requestAnimationFrame(loop); })(performance.now());
};

async function open(page, q = '') {
  await page.goto(URL0 + q, { waitUntil: 'load' }); await sleep(1500);
  await page.evaluate(SAMPLER);
}
async function unlock(page) {
  const pre = await page.evaluate(() => S9A.state().ctx);
  const b = await page.$('.s9-tog'); await b.click(); await b.click();     // a trusted gesture (and close the panel again)
  for (let i = 0; i < 60; i++) { if (await page.evaluate(() => S9A.state().ready && S9A.state().ctx === 'running')) break; await sleep(100); }
  return { before_gesture_ctx: pre, after: await page.evaluate(() => S9A.state()) };
}
async function flowDone(page, maxMs = 60000) {
  await sleep(500); const t = Date.now();
  while (Date.now() - t < maxMs) { if (!(await page.evaluate(() => window.S8.flowing()))) return true; await sleep(250); } return false;
}
function pair(audio, vis, field = 'perfOnset') {
  const res = {}; const used = new Set();
  audio.filter((a) => a.status === 'played').forEach((a) => {
    let best = null, bi = -1;
    vis.forEach((v, i) => { if (used.has(i) || v.cue !== a.cue) return; const d = a[field] - v.ts; if (Math.abs(d) < 120 && (!best || Math.abs(d) < Math.abs(best))) { best = d; bi = i; } });
    (res[a.cue] = res[a.cue] || []).push(best == null ? null : +best.toFixed(2)); if (bi >= 0) used.add(bi);
  });
  const sum = {};
  for (const k in res) { const v = res[k].filter((x) => x != null).sort((a, b) => a - b);
    sum[k] = { n_played: res[k].length, n_paired: v.length, min: v[0], median: v[Math.floor(v.length / 2)], max: v[v.length - 1] }; }
  return sum;
}
function cannon(log, frames) {   // visual = the first rAF frame at or after fireAt (the rig starts the muzzle clip on that tick, rig.js:192-199)
  const v = log.filter((r) => r.cue === 'CANNON' && r.status === 'played').map((r) => { const f = frames.find((t) => t >= r.t0 - 0.01); return f == null ? null : +(r.perfOnset - f).toFixed(2); }).filter((x) => x != null).sort((a, b) => a - b);
  return { n: v.length, min: v[0], median: v[Math.floor(v.length / 2)], max: v[v.length - 1] };
}
function statusCount(log) { const o = {}; log.forEach((r) => { if (!r.cue || !r.status) return; o[r.cue] = o[r.cue] || {}; o[r.cue][r.status] = (o[r.cue][r.status] || 0) + 1; }); return o; }

const page = await browser.newPage(); await page.setViewport({ width: 1920, height: 1080 });
// ---- run 1: normal PLAY FLOW (CLEAR, picks, unpick, demo draw with 3 hits, next round, QUICK) ----
await open(page);
out.checks.gesture = await unlock(page);
await page.click('#play'); out.runs.normal_flow_done = await flowDone(page);
await sleep(800);
// manual tap pick + unpick on tile 5 (press + beats)
const tapCell = async (n) => { const r = await page.evaluate((n) => { const b = S8.cells[n].getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; }, n); await page.mouse.click(r[0], r[1]); };
await tapCell(5); await sleep(700); await tapCell(5); await sleep(700);
let log = await page.evaluate(() => window.__s9AudioLog.slice()), vis = await page.evaluate(() => window.__vis.slice()), taps = await page.evaluate(() => window.__taps.slice());
out.runs.normal = { offsets_ms: pair(log, vis), offsets_render_ms: pair(log, vis, 'perfOnsetRender'), cannon_vs_first_frame_ms: cannon(log, await page.evaluate(() => window.__frames.slice())), status: statusCount(log) };
out.runs.normal.press_vs_tap_ms = log.filter((r) => r.cue === 'PRESS' && r.status === 'played').map((r) => +(r.perfOnset - taps.reduce((b, t) => Math.abs(t - r.perfOnset) < Math.abs(b - r.perfOnset) ? t : b, 1e12)).toFixed(2));
// QUICK / CLEAR voice windows from the log
const win = (log, t0, t1, cue) => log.filter((r) => r.cue === cue && r.at >= t0 && r.at <= t1);
const commits = log.filter((r) => r.cue === 'COMMIT').map((r) => r.at), rearms = log.filter((r) => r.cue === 'REARM').map((r) => r.at);
out.runs.normal.jingle_per_round = commits.map((c, i) => win(log, c, rearms[i] || 1e12, 'JINGLE').filter((r) => r.status === 'played').length);
out.runs.normal.hits_per_round = commits.map((c, i) => win(log, c, rearms[i] || 1e12, 'HIT').filter((r) => r.status === 'played').length);

// ---- run 2: press vs tap on an empty board, then QUICK (10 new picks) and CLEAR of 10 ----
await page.click('#clear'); await sleep(900);
await page.evaluate(() => { window.__taps.length = 0; }); let p0 = await page.evaluate(() => window.__s9AudioLog.length);
for (const n of [5, 6, 7]) { await tapCell(n); await sleep(500); await tapCell(n); await sleep(500); }
{ const L = await page.evaluate((p0) => window.__s9AudioLog.slice(p0), p0), T = await page.evaluate(() => window.__taps.slice());
  out.checks.press_vs_tap_ms = L.filter((r) => r.cue === 'PRESS' && r.status === 'played').map((r) => +(r.perfOnset - T.reduce((b, t) => Math.abs(t - r.perfOnset) < Math.abs(b - r.perfOnset) ? t : b, 1e12)).toFixed(2));
  out.checks.press_status = statusCount(L); }
let n0 = await page.evaluate(() => window.__s9AudioLog.length);
await page.click('#quick'); await sleep(1200);
let q = await page.evaluate((n0) => window.__s9AudioLog.slice(n0), n0);
out.checks.quick_10 = { picks: await page.evaluate(() => window.__s8.picked().length), status: statusCount(q) };
n0 = await page.evaluate(() => window.__s9AudioLog.length);
await page.click('#clear'); await sleep(900);
q = await page.evaluate((n0) => window.__s9AudioLog.slice(n0), n0);
out.checks.clear_10 = statusCount(q);

// ---- run 3: RUSTIG (reduced motion) PLAY FLOW from an empty board (demo draw, 3 hits) + a manual tap ----
await page.evaluate(() => { window.__s9AudioLog.length = 0; window.__vis.length = 0; window.__taps.length = 0; });
await page.click('#rustig'); await sleep(500);
await page.click('#play'); out.runs.rm_flow_done = await flowDone(page);
await sleep(800); await tapCell(5); await sleep(500); await tapCell(5); await sleep(500);
log = await page.evaluate(() => window.__s9AudioLog.slice()); vis = await page.evaluate(() => window.__vis.slice()); taps = await page.evaluate(() => window.__taps.slice());
out.runs.rm = { offsets_ms: pair(log, vis), offsets_render_ms: pair(log, vis, 'perfOnsetRender'), status: statusCount(log), clock: [...new Set(log.map((r) => r.clock).filter(Boolean))] };
const shots = log.filter((r) => r.cue === 'CANNON' && r.status === 'played');
out.runs.rm.cannon_vs_start_ms = shots.map((r) => +(r.perfOnset - r.t0).toFixed(2));
const c2 = log.filter((r) => r.cue === 'COMMIT').map((r) => r.at), r2 = log.filter((r) => r.cue === 'REARM').map((r) => r.at);
out.runs.rm.jingle_per_round = c2.map((c, i) => win(log, c, r2[i] || 1e12, 'JINGLE').filter((r) => r.status === 'played').length);
await page.click('#rustig'); await sleep(500);

// ---- run 4: slow-mo 0.25x, one manual pick + unpick ----
await page.evaluate(() => { window.__s9AudioLog.length = 0; window.__vis.length = 0; });
await page.click('#clear'); await sleep(900);
await page.evaluate(() => { window.__s9AudioLog.length = 0; window.__vis.length = 0; });
await page.click('#slow'); await sleep(300);
await tapCell(12); await sleep(2200); await tapCell(12); await sleep(1500);
log = await page.evaluate(() => window.__s9AudioLog.slice()); vis = await page.evaluate(() => window.__vis.slice());
out.runs.slow025 = { offsets_ms: pair(log, vis), offsets_render_ms: pair(log, vis, 'perfOnsetRender'), status: statusCount(log) };
await page.click('#slow'); await sleep(300);

// ---- structure: duck depth identical per event type; hidden tab; mute persistence; no-AudioContext degrade ----
out.checks.consts = await page.evaluate(() => ({ cue: S9A.CUE, duck: S9A.DUCK, frozen: Object.isFrozen(S9A.CUE) && Object.isFrozen(S9A.CUE.HIT) && Object.isFrozen(S9A),
  zeroParam: Object.keys(S9A).filter((k) => /^play/.test(k)).map((k) => [k, S9A[k].length]) }));
const other = await browser.newPage(); await other.bringToFront(); await sleep(600);
out.checks.hidden = await page.evaluate(() => ({ hidden: document.hidden, ctx: S9A.state().ctx }));
await page.bringToFront(); await sleep(800);
out.checks.visible_again = await page.evaluate(() => ({ hidden: document.hidden, ctx: S9A.state().ctx }));
await other.close();
await page.evaluate(() => S9A.setMute('sfx', true));
await page.reload({ waitUntil: 'load' }); await sleep(1200);
out.checks.mute_after_reload = await page.evaluate(() => S9A.state().set.sfx.muted);
await page.evaluate(() => S9A.setMute('sfx', false));
const bare = await browser.newPage();
const errs = []; bare.on('pageerror', (e) => errs.push(String(e)));
await bare.evaluateOnNewDocument(() => { window.AudioContext = undefined; window.webkitAudioContext = undefined; });
await bare.goto(URL0, { waitUntil: 'load' }); await sleep(1500);
await bare.click('.s9-tog'); await bare.click('#play'); await sleep(6000);
out.checks.no_audiocontext = { page_errors: errs, ctx: await bare.evaluate(() => S9A.state().ctx) };
await bare.close();

await writeFile(join(ROOT, 'tools', 'sync-probe.result.json'), JSON.stringify(out, null, 1));
console.log(JSON.stringify(out, null, 1).slice(0, 6000));
await browser.close(); await rm(profile, { recursive: true, force: true });
