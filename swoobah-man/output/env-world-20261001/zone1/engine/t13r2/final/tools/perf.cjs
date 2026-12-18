/* PERF — zone 1 env off vs on, desktop and phone emulation. INDICATIVE ONLY: a non-quiet PC.
 *
 *   NODE_PATH=<repo>/node_modules node perf.cjs --port 5450 --reps 3 [--cells desktop-off,desktop-on,phone-off,phone-on] [--sec 10]
 *
 * Method (modelled on tools/s45/histogram.mjs, same definitions):
 *   frame time   = delta between DISTINCT rAF timestamps (what the display shows), P50 / P95 / P99 over SEC seconds after a 1 s warm-up
 *   ourMs        = wall time inside one rAF callback (update + paint + hud), by wrapping window.requestAnimationFrame
 *   split        = wrapping SwoobahXLPlay.update, SwoobahBoardXL.draw (plate only on the env path), SwoobahBoardXL.drawBoardMarks,
 *                  SwoobahXLPlay.draw (the cast), and on the env path SwoobahEnvWorld.update / drawBack / drawMid / drawFront
 *   load         = navigationStart -> window.BOARD_XL_READY, and (on) -> window.__envReady()
 *   decoded MiB  = __envCensus().totalMiB (env module only; the s41 cache is not involved: default cast = s38)
 *   scenario     = a REAL round (SwoobahXLPlay.startRound), the thief walks the zone-1 route in a loop (waypoints below), so the pools,
 *                  stones, eruption and steam are all on screen; the same script off and on. Real rAF clock, nothing pinned.
 *   off          = the DEFAULT url (no env param: the resource graph is HEAD's), on = ?env=new
 * Viewports: desktop 1600x900 dpr1; phone 390x844 dpr3 isMobile (follow-cam). Headless Chrome, 1x CPU (no throttle).
 */
const puppeteer = require('puppeteer-core');
const fs = require('fs');
const path = require('path');
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const args = process.argv.slice(2);
const arg = (n, d) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : d; };
const PORT = Number(arg('--port', 5450));
const REPS = Number(arg('--reps', 3));
const SEC = Number(arg('--sec', 10));
const CELLS = arg('--cells', 'desktop-off,desktop-on,phone-off,phone-on').split(',');
const OUT = arg('--out', path.join(__dirname, '..', 'perf-raw'));
const HEADED = args.includes('--headed');
const OPTS = arg('--opt', '');
const WARM_MS = 1000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const r2 = (v) => Math.round(v * 100) / 100;
fs.mkdirSync(OUT, { recursive: true });

/* ── in-page: collector + route policy (serialised into the page) ── */
function installCollector(cap, withEnv) {
  const P = window.SwoobahXLPlay, B = window.SwoobahBoardXL, E = window.SwoobahEnvWorld;
  const Sx = window.__perf = { cap, n: 0, armed: false, now: new Float64Array(cap), ts: new Float64Array(cap), our: new Float64Array(cap),
    upd: new Float64Array(cap), bdraw: new Float64Array(cap), marks: new Float64Array(cap), pdraw: new Float64Array(cap),
    eUpd: new Float64Array(cap), eBack: new Float64Array(cap), eMid: new Float64Array(cap), eFront: new Float64Array(cap), mode: new Uint8Array(cap), dropped: 0 };
  let cUpd = 0, cB = 0, cM = 0, cP = 0, eU = 0, eB = 0, eM = 0, eF = 0;
  const wrap = (obj, key, add) => { const o = obj[key]; obj[key] = function () { const a = performance.now(); const r = o.apply(this, arguments); add(performance.now() - a); return r; }; };
  wrap(P, 'update', (d) => { cUpd += d; }); wrap(P, 'draw', (d) => { cP += d; }); wrap(B, 'draw', (d) => { cB += d; }); wrap(B, 'drawBoardMarks', (d) => { cM += d; });
  if (withEnv && E) { wrap(E, 'update', (d) => { eU += d; }); wrap(E, 'drawBack', (d) => { eB += d; }); wrap(E, 'drawMid', (d) => { eM += d; }); wrap(E, 'drawFront', (d) => { eF += d; }); }
  const oRAF = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = function (cb) {
    return oRAF(function (ts) {
      const a = performance.now(); cUpd = cB = cM = cP = eU = eB = eM = eF = 0;
      cb(ts);
      const b = performance.now();
      if (Sx.armed) {
        if (Sx.n < Sx.cap) { const i = Sx.n++; Sx.now[i] = a; Sx.ts[i] = ts; Sx.our[i] = b - a; Sx.upd[i] = cUpd; Sx.bdraw[i] = cB; Sx.marks[i] = cM; Sx.pdraw[i] = cP; Sx.eUpd[i] = eU; Sx.eBack[i] = eB; Sx.eMid[i] = eM; Sx.eFront[i] = eF; Sx.mode[i] = window.__envMode && window.__envMode() === 'new' ? 1 : 0; }
        else Sx.dropped++;
      }
    });
  };
  Sx.arm = () => { Sx.n = 0; Sx.armed = true; Sx.t0 = performance.now(); };
  Sx.disarm = () => { Sx.armed = false; };
  Sx.dump = () => { const o = { n: Sx.n, dropped: Sx.dropped, t0: Sx.t0 }; for (const k of ['now', 'ts', 'our', 'upd', 'bdraw', 'marks', 'pdraw', 'eUpd', 'eBack', 'eMid', 'eFront', 'mode']) o[k] = Array.from(Sx[k].subarray(0, Sx.n)); return o; };
  return true;
}
function installRoute(startCell) {
  const P = window.SwoobahXLPlay;
  const WP = [[42, 6], [47, 6], [47, 9], [49, 9], [49, 14], [55, 14], [55, 1], [42, 1]];   /* the zone-1 thief route of ZONE-1.md */
  const st = window.__route = { i: 1, restarts: 0, starting: false, wants: 0 };
  st.timer = setInterval(function () {
    if (!P.roundRunning()) {
      if (!st.starting) { st.starting = true; st.restarts++; Promise.resolve(P.startRound()).then(() => { P.__placeAt(startCell[0], startCell[1]); st.i = 1; st.starting = false; }, () => { st.starting = false; }); }
      return;
    }
    const p = P.__play(); const c = p.col, r = p.row, t = WP[st.i];
    if (c === t[0] && r === t[1]) { st.i = (st.i + 1) % WP.length; return; }
    let want;
    if (r === t[1]) want = t[0] > c ? 'right' : 'left'; else if (c === t[0]) want = t[1] > r ? 'down' : 'up';
    else want = Math.abs(t[0] - c) > Math.abs(t[1] - r) ? (t[0] > c ? 'right' : 'left') : (t[1] > r ? 'down' : 'up');
    P.setWant(want); st.wants++;
  }, 120);
  return true;
}
function displayHz(frames) {
  return new Promise((res) => { const d = []; let last = 0; function f(ts) { if (last) d.push(ts - last); last = ts; if (d.length < frames) requestAnimationFrame(f); else { d.sort((a, b) => a - b); res(d[d.length >> 1]); } } requestAnimationFrame(f); });
}

function q(sorted, p) { if (!sorted.length) return NaN; return sorted[Math.min(sorted.length - 1, Math.max(0, Math.ceil(p * sorted.length) - 1))]; }
function stats(arr) {
  const s = arr.slice().sort((a, b) => a - b), n = s.length, mean = n ? s.reduce((a, b) => a + b, 0) / n : NaN;
  return { n, mean: r2(mean), p50: r2(q(s, 0.5)), p95: r2(q(s, 0.95)), p99: r2(q(s, 0.99)), max: r2(s[n - 1]), over16_7: s.filter((v) => v > 16.7).length, over33_4: s.filter((v) => v > 33.4).length };
}

async function runCell(cell, rep) {
  const phone = cell.startsWith('phone'), ab = cell.endsWith('-ab'), on = cell.endsWith('-on') || ab;
  const VW = phone ? 390 : 1600, VH = phone ? 844 : 900, DPR = phone ? 3 : 1;
  const url = `http://127.0.0.1:${PORT}/boardxl.html${on ? '?env=new' : ''}`;
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: !HEADED, args: ['--force-color-profile=srgb', '--disable-lcd-text', '--no-first-run', '--disable-background-timer-throttling'].concat(HEADED ? ['--window-size=' + (VW + 16) + ',' + (VH + 120)] : []),
    defaultViewport: { width: VW, height: VH, deviceScaleFactor: DPR, isMobile: phone, hasTouch: phone } });
  const res = { cell, rep, url, headed: HEADED, opts: OPTS, viewport: { VW, VH, DPR }, errors: [], at: new Date().toISOString() };
  try {
    const page = await browser.newPage();
    page.on('pageerror', (e) => res.errors.push('pageerror: ' + e.message));
    page.on('console', (m) => { if (m.type() === 'error' && !/favicon|404/.test(m.text())) res.errors.push('console.error: ' + m.text()); });
    res.displayPeriodMs = r2(await page.evaluate(displayHz, 60));
    const t0 = Date.now();
    await page.goto(url, { waitUntil: 'load' });
    await page.waitForFunction('window.BOARD_XL_READY === true', { timeout: 90000 });
    res.boardReadyMs = Date.now() - t0;
    if (on) { await page.waitForFunction('window.__envReady && window.__envReady()', { timeout: 90000 }); res.envReadyMs = Date.now() - t0; }
    await page.waitForFunction('window.SwoobahBoardXL.pelletsReady()', { timeout: 90000 });
    await page.waitForFunction('window.SwoobahXLPlay.__artReady().all', { timeout: 120000 });
    await page.waitForFunction('window.SwoobahXLPlay.__warmReady().ghosts > 0', { timeout: 60000 });
    res.allReadyMs = Date.now() - t0;
    res.navTiming = await page.evaluate(() => { const n = performance.getEntriesByType('navigation')[0]; return n ? { domContentLoaded: Math.round(n.domContentLoadedEventEnd), load: Math.round(n.loadEventEnd) } : null; });
    if (on && OPTS) for (const kv of OPTS.split(',')) { const [k, v] = kv.split('='); await page.evaluate(`window.SwoobahEnvWorld.setOpt('${k}', ${v === '0' ? 'false' : 'true'})`); }
    await sleep(700);
    await page.evaluate('document.fonts.ready.then(function(){ window.dispatchEvent(new Event("resize")); })');
    await sleep(400);
    await page.evaluate(installCollector, 6000, on);
    await page.evaluate('window.__perf.arm()');
    await page.evaluate('window.SwoobahXLPlay.startRound()');
    await page.waitForFunction('window.SwoobahXLPlay.roundRunning()', { timeout: 20000 });
    await page.evaluate('window.SwoobahXLPlay.__placeAt(42, 6)');
    const roundT0 = await page.evaluate('performance.now()');
    await page.evaluate(installRoute, [42, 6]);
    if (ab) await page.evaluate(() => { window.__abToggles = []; window.__abTimer = setInterval(() => { const nx = window.__envMode() === 'new' ? 'old' : 'new'; window.__envSet(nx); window.__abToggles.push(performance.now()); }, 1500); });
    await sleep(WARM_MS + SEC * 1000 + 300);
    if (ab) await page.evaluate('clearInterval(window.__abTimer)');
    await page.evaluate('window.__perf.disarm(); clearInterval(window.__route.timer);');
    const raw = await page.evaluate('window.__perf.dump()');
    const rt = await page.evaluate('(function(){var s=window.__route,p=window.SwoobahXLPlay.__play();return {restarts:s.restarts,wants:s.wants,col:p.col,row:p.row};})()');
    res.route = rt;
    if (on) { res.census = await page.evaluate('window.__envCensus()'); res.envMode = await page.evaluate('window.__envMode()'); }
    const tW = roundT0 + WARM_MS, tEnd = tW + SEC * 1000;
    const pick = (k, a, b) => { const o = []; for (let i = a; i < b; i++) o.push(raw[k][i]); return o; };
    let ia = -1, ib = raw.n;
    for (let i = 0; i < raw.n; i++) { if (ia < 0 && raw.now[i] >= tW) ia = i; if (raw.now[i] > tEnd) { ib = i; break; } }
    const vs = [], mult = []; let lastTs = -1, m = 0;
    for (let i = ia; i < ib; i++) { if (raw.ts[i] !== lastTs) { if (lastTs >= 0) { const dv = raw.ts[i] - lastTs; if (dv < 250) vs.push(dv); mult.push(m); } lastTs = raw.ts[i]; m = 0; } m++; }
    res.frames = raw.n; res.window = { from: ia, to: ib, n: ib - ia };
    res.frameVsyncMs = stats(vs);
    res.callbacksPerVsync = r2(mult.length ? mult.reduce((a, b) => a + b, 0) / mult.length : 0);
    res.ourMs = stats(pick('our', ia, ib));
    res.updateMs = stats(pick('upd', ia, ib));
    res.boardDrawMs = stats(pick('bdraw', ia, ib));
    res.marksMs = stats(pick('marks', ia, ib));
    res.boardPlusMarksMs = stats(pick('bdraw', ia, ib).map((v, i) => v + raw.marks[ia + i]));
    res.castDrawMs = stats(pick('pdraw', ia, ib));
    if (ab) {
      /* same-page A/B: the draw path alternates old/new every 1.5 s; samples within 300 ms after a toggle are dropped; everything else (page, round, route, GPU state) is shared */
      const tg = await page.evaluate('window.__abToggles');
      const nearToggle = (t) => tg.some((x) => t >= x && t < x + 300);
      const sel = (m) => { const o = { our: [], bdraw: [], marks: [], pdraw: [], upd: [], env: [], gap: [] }; for (let i = ia; i < ib; i++) { if (raw.mode[i] !== m || nearToggle(raw.now[i])) continue; if (i > ia && raw.mode[i - 1] === m && !nearToggle(raw.now[i - 1])) o.gap.push(raw.now[i] - raw.now[i - 1]); o.our.push(raw.our[i]); o.bdraw.push(raw.bdraw[i]); o.marks.push(raw.marks[i]); o.pdraw.push(raw.pdraw[i]); o.upd.push(raw.upd[i]); o.env.push(raw.eBack[i] + raw.eMid[i] + raw.eFront[i] + raw.eUpd[i]); } return o; };
      const a0 = sel(0), a1 = sel(1);
      res.ab = { toggles: tg.length, old: { n: a0.our.length, frameInterval: stats(a0.gap), our: stats(a0.our), board: stats(a0.bdraw), marks: stats(a0.marks), cast: stats(a0.pdraw), update: stats(a0.upd) },
        new: { n: a1.our.length, frameInterval: stats(a1.gap), our: stats(a1.our), board: stats(a1.bdraw), marks: stats(a1.marks), cast: stats(a1.pdraw), update: stats(a1.upd), env: stats(a1.env) } };
    }
    if (on) {
      res.envUpdateMs = stats(pick('eUpd', ia, ib)); res.envBackMs = stats(pick('eBack', ia, ib)); res.envMidMs = stats(pick('eMid', ia, ib)); res.envFrontMs = stats(pick('eFront', ia, ib));
      res.envTotalMs = stats(pick('eBack', ia, ib).map((v, i) => v + raw.eMid[ia + i] + raw.eFront[ia + i] + raw.eUpd[ia + i]));
    }
    fs.writeFileSync(path.join(OUT, `${cell}${OPTS ? '-' + OPTS.replace(/[=,]/g, '_') : ''}-r${rep}.json`), JSON.stringify(res, null, 1));
    if (ab) { console.log(`${cell} r${rep}: A/B frame interval old ${res.ab.old.frameInterval.mean} (P95 ${res.ab.old.frameInterval.p95}) new ${res.ab.new.frameInterval.mean} (P95 ${res.ab.new.frameInterval.p95}) | old: our ${res.ab.old.our.mean} board ${res.ab.old.board.mean} cast ${res.ab.old.cast.mean} (n ${res.ab.old.n}) | new: our ${res.ab.new.our.mean} board ${res.ab.new.board.mean}+marks ${res.ab.new.marks.mean} cast ${res.ab.new.cast.mean} env ${res.ab.new.env.mean} (n ${res.ab.new.n})`); return res; }
    console.log(`${cell} r${rep}: frame P50 ${res.frameVsyncMs.p50} P95 ${res.frameVsyncMs.p95} | our mean ${res.ourMs.mean} | board ${res.boardDrawMs.mean}+marks ${res.marksMs.mean} cast ${res.castDrawMs.mean}` +
      (on ? ` | env ${res.envTotalMs.mean} (back ${res.envBackMs.mean} mid ${res.envMidMs.mean} front ${res.envFrontMs.mean}) census ${res.census.totalMiB} MiB` : '') + ` | ready ${res.allReadyMs} ms, errors ${res.errors.length}`);
    return res;
  } finally { await browser.close(); }
}

(async () => {
  for (let rep = 1; rep <= REPS; rep++) for (const cell of CELLS) await runCell(cell, rep);
})().catch((e) => { console.error('FAIL', e); process.exit(1); });
