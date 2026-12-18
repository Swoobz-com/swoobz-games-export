/* S45 round 3 — the VISUAL-IDENTITY instrument for candidate A + the path-light layer vs HEAD.
 *
 *   HEAD_DIR=<head> NEW_DIR=<new> node tools/s45/_visual-diff.mjs pinned
 *   node tools/s45/_visual-diff.mjs live --head-dir <head> --new-dir <new>
 *   HEAD_PORT=5194 NEW_PORT=5195 node tools/s45/_visual-diff.mjs drift --head-dir <head> --new-dir <new>
 *   node tools/s45/_visual-diff.mjs all --head-dir <head> --new-dir <new>
 *
 * TWO BUILDS, TWO SERVERS, ONE CHROME AT A TIME. HEAD_DIR and NEW_DIR are mandatory via env or
 * --head-dir/--new-dir; there are no stale scratch defaults. The working tree's boardxl.js must hash
 * exactly to NEW's before either server starts. HEAD_PORT / NEW_PORT default to 5190 / 5191; each
 * server is killed at exit (a port held by anything else is refused, never killed).
 *
 * Every number is labelled by what it measures. "Identical" is a count of 0 and a max |delta| of 0,
 * never an adjective. Outputs in output/perf-s45/round3/.
 */
import { spawn } from 'node:child_process';
import { execSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import puppeteer from 'puppeteer-core';

const GAME = 'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man';
const CLI_ARGS = process.argv.slice(2);
const argValue = (name) => { const i = CLI_ARGS.indexOf(name), v = i >= 0 ? CLI_ARGS[i + 1] : undefined; return v && !v.startsWith('--') ? v : undefined; };
const SELF_TEST = CLI_ARGS.includes('--self-test');
const HEAD_INPUT = process.env.HEAD_DIR || argValue('--head-dir');
const NEW_INPUT = process.env.NEW_DIR || argValue('--new-dir');
if (!SELF_TEST && (!HEAD_INPUT || !NEW_INPUT)) throw new Error('HEAD_DIR and NEW_DIR are required; set both env vars or pass --head-dir <dir> --new-dir <dir>.');
const HEAD_DIR = HEAD_INPUT ? resolve(HEAD_INPUT) : null;
const NEW_DIR = NEW_INPUT ? resolve(NEW_INPUT) : null;
const PORTS = { head: Number(process.env.HEAD_PORT || 5190), new: Number(process.env.NEW_PORT || 5191) };
if (!SELF_TEST && (!Number.isInteger(PORTS.head) || !Number.isInteger(PORTS.new) || PORTS.head === PORTS.new)) throw new Error('HEAD_PORT and NEW_PORT must be distinct integer ports.');
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const OUT = process.env.VERIFY_OUT;
const MODE = ['pinned', 'live', 'drift', 'all'].find((mode) => CLI_ARGS.includes(mode)) || 'all';
const VW = 1600, VH = 900;
const CASTS = (process.env.CASTS || 's38,s41').split(',');   /* CASTS=s38 for a quick single-cast pass */
mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const md5 = (b) => createHash('md5').update(b).digest('hex');
const r2 = (x) => Math.round(x * 100) / 100;
const r3 = (x) => Math.round(x * 1000) / 1000;

import { png, diffStats, heatmapPng, crop, sideBySide, worstWindow } from 'file:///C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/tools/s45/_pnglib.mjs';

/* ── servers ─────────────────────────────────────────────────────────────────────────────── */
function listening(port) {
  try { return execSync(`netstat -ano | findstr LISTENING | findstr :${port}`, { encoding: 'utf8' }).trim().split(/\r?\n/).filter(Boolean).map((l) => Number(l.trim().split(/\s+/).pop())); }
  catch (e) { return []; }
}
const servers = [];
async function startServer(dir, port) {
  const held = listening(port);
  if (held.length) throw new Error(`port ${port} is held by pid ${held.join(',')} — refusing to kill anything that is not mine; pick another port`);
  const srv = spawn(process.execPath, ['serve.mjs', String(port)], { cwd: dir, stdio: ['ignore', 'pipe', 'pipe'] });
  srv.stderr.on('data', (d) => process.stdout.write(`[serve ${port}!] ` + d));
  servers.push(srv);
  for (let i = 0; i < 50; i++) { try { const r = await fetch(`http://127.0.0.1:${port}/boardxl.html`); if (r.ok) return srv; } catch (e) { /* not yet */ } await sleep(100); }
  throw new Error('serve.mjs did not come up on ' + port);
}
function stopServers() { for (const s of servers) { try { s.kill(); } catch (e) { /* gone */ } } }
process.on('exit', stopServers);

/* ── a page on one build ─────────────────────────────────────────────────────────────────── */
async function openPage(build, cast, extraQuery = '') {
  const browser = await puppeteer.launch({
    executablePath: CHROME, headless: false,
    args: [`--window-size=${VW + 16},${VH + 120}`, '--force-color-profile=srgb', '--disable-lcd-text', '--no-first-run'],
    defaultViewport: { width: VW, height: VH, deviceScaleFactor: 1 },
  });
  const page = (await browser.pages())[0];
  const errs = [];
  page.on('pageerror', (e) => { errs.push(e.message); console.log('PAGEERROR', build, cast, e.message); });
  const url = `http://127.0.0.1:${PORTS[build]}/boardxl.html?cast=${cast}${extraQuery}${build === 'new' ? (process.env.NEW_QUERY || '') : ''}`;   /* NEW_QUERY='&lights=direct' = the layer off, A alone */
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForFunction('window.BOARD_XL_READY === true', { timeout: 60000 });
  await page.waitForFunction('window.SwoobahBoardXL.pelletsReady()', { timeout: 60000 });
  await page.waitForFunction('window.SwoobahXLPlay.__artReady().all', { timeout: 120000 });
  await page.waitForFunction('window.SwoobahXLPlay.__warmReady().ghosts > 0', { timeout: 60000 });
  if (cast === 's41') await page.waitForFunction('window.SwoobahXLPlay.__castS41().ready', { timeout: 120000 });
  await sleep(1000);
  await page.evaluate('window.pinDrift(0)');
  await sleep(300);
  if (cast === 's41') {
    await page.evaluate('window.SwoobahXLPlay.__s41DispWarm && window.SwoobahXLPlay.__s41DispWarm()');
    await page.waitForFunction('(function(){var c=window.SwoobahXLPlay.__castS41().dispCache;return !c||(c.building===0&&c.queued===0);})()', { timeout: 120000 });
  }
  const meta = await page.evaluate(`(function(){var B=window.SwoobahBoardXL,cv=document.getElementById('screen');
    return {canvas:[cv.width,cv.height], lights: B.__lightsLayer ? B.__lightsLayer().mode : 'n/a (HEAD has no layer)'};})()`);
  return { browser, page, errs, url, meta };
}

/* the pinned-clock paint: the byte-identity dump of tools/s41/_probe-s41.mjs, plus an explicit camera clock */
/* READBACK WITHOUT DEMOTING THE GAME CANVAS (finding of this round). getImageData on the screen
 * canvas makes Chrome drop that canvas to SOFTWARE raster after two reads: the third paint of an
 * unchanged scene differed from the first by ~800k px (max |delta| 100 on the scaled plate and the
 * lantern glows), and on that software raster the lights layer and the direct path differ by up to
 * 19/255 on every light while on the GPU raster they are byte-identical. The game never reads back,
 * so the GPU raster is the truth. The instrument copies the frame through an ImageBitmap into a
 * throwaway canvas and reads THAT; the screen canvas stays accelerated. (px-HEAD.bin was a FIRST
 * readback, i.e. GPU, so the law is unchanged -- verified below: HEAD-now vs law = 0.) */
async function PAINT(o) {
  var B = window.SwoobahBoardXL, P = window.SwoobahXLPlay;
  var cv = document.getElementById('screen'), g = cv.getContext('2d');
  P.__pinClock(o.clockMs === undefined ? 8000 : o.clockMs);
  P.__ghostsVisible(!o.hideGhosts);
  B.camClock(o.camMs || 0);
  if (B.driftLive) B.driftLive(!!o.driftLive);
  if (window.SwoobahXLMobile) window.SwoobahXLMobile.beforeDraw();
  B.draw(g, cv.width, cv.height, { grid: false, gridLava: true, marks: true, t: 0, eaten: P.eatenMask() });
  P.draw(g);
  var bm = await createImageBitmap(cv), sc = document.createElement('canvas'); sc.width = cv.width; sc.height = cv.height;
  var sg = sc.getContext('2d', { willReadFrequently: true }); sg.drawImage(bm, 0, 0); bm.close();
  var d = sg.getImageData(0, 0, cv.width, cv.height), a = new Uint8Array(d.data.buffer), s = '';
  for (var i = 0; i < a.length; i += 0x8000) s += String.fromCharCode.apply(null, a.subarray(i, i + 0x8000));
  P.__ghostsVisible(true);
  return { w: cv.width, h: cv.height, b64: btoa(s), lights: B.__lightsLayer ? B.__lightsLayer() : null, scale: B.view.scale, vx: B.view.x, vy: B.view.y };
}

/* ═══════════════════════════════ (a) PINNED ═══════════════════════════════════════════════ */
async function pinned() {
  const report = { newQuery: process.env.NEW_QUERY || '', what: 'pinned-clock dump (play clock 8000 ms, ghosts hidden, drift pinned; cam = camera clock ms set explicitly, 0 = HEAD law, 3750 = the drift maximum 1.005x)', casts: {} };
  const bins = {};
  for (const cast of CASTS) for (const build of ['head', 'new']) {
    const { browser, page, errs } = await openPage(build, cast);
    for (const camMs of [0, 3750]) {
      /* paint A = the first frame at this camera clock (on NEW a rebuild frame: the layer is handed to
       * createImageBitmap and the DIRECT path draws); paint B2 200 ms later = the bitmap blit. Both are
       * compared to HEAD; the counters say which path each one took. */
      /* A = the LAW paint (drift pinned => direct path by construction); B2 = the same layout with the drift
       * declared live so the LAYER path draws (round 4: proves the layer's pixels at cam 0 / 3750 too) */
      const A = await page.evaluate(PAINT, { hideGhosts: true, clockMs: 8000, camMs });
      for (let k = 0; k < 6; k++) { await page.evaluate(PAINT, { hideGhosts: true, clockMs: 8000, camMs, driftLive: true }); await sleep(60); }
      const B2 = await page.evaluate(PAINT, { hideGhosts: true, clockMs: 8000, camMs, driftLive: true });
      await page.evaluate('window.SwoobahBoardXL.driftLive && window.SwoobahBoardXL.driftLive(false)');
      const buf = Buffer.from(A.b64, 'base64'), buf2 = Buffer.from(B2.b64, 'base64');
      const key = `${build}-${cast}-cam${camMs}`;
      const path = (a, b) => !a ? '-' : (b.blits > a.blits ? 'blit' : b.direct > a.direct ? 'direct' : '?');
      bins[key] = { buf, buf2, w: A.w, h: A.h, stable: A.b64 === B2.b64, lights: B2.lights, scale: A.scale,
        pathA: A.lights ? (A.lights.blits + A.lights.direct) : null, pathB2: path(A.lights, B2.lights) };
      writeFileSync(resolve(OUT, `px-${key}.bin`), buf);
      writeFileSync(resolve(OUT, `px-${key}-2nd.bin`), buf2);
      console.log(`dump ${key} ${A.w}x${A.h} A md5 ${md5(buf)} B2 md5 ${md5(buf2)} A==B2=${A.b64 === B2.b64} scale=${A.scale} lights(after B2)=${B2.lights ? `builds ${B2.lights.builds} bitmaps ${B2.lights.bitmaps} blits ${B2.lights.blits} direct ${B2.lights.direct} uploadInFrame ${B2.lights.uploadInFrame} err ${r3(B2.lights.errPx)} px, B2 drew by ${bins[key].pathB2}` : '-'} errs=${errs.length}`);
    }
    await browser.close();
  }
  for (const cast of CASTS) {
    report.casts[cast] = {};
    for (const camMs of [0, 3750]) {
      const a = bins[`head-${cast}-cam${camMs}`], b = bins[`new-${cast}-cam${camMs}`];
      const st = diffStats(a.buf, b.buf, a.w, a.h);
      const st2 = diffStats(a.buf2, b.buf2, a.w, a.h);
      const row = { canvas: [a.w, a.h], md5Head: md5(a.buf), md5New: md5(b.buf), md5New2nd: md5(b.buf2), headStable: a.stable, newStable: b.stable,
        secondPaint: { newDrewBy: b.pathB2, differing: st2.differing, maxAny: st2.maxAny, maxDelta: st2.maxDelta },
        layer: b.lights && { builds: b.lights.builds, bitmaps: b.lights.bitmaps, blits: b.lights.blits, direct: b.lights.direct, uploadInFrame: b.lights.uploadInFrame, errPx: r3(b.lights.errPx), lagPx: r3(b.lights.lagPx), w: b.lights.w, h: b.lights.h, n: b.lights.n }, ...st };
      console.log(`${cast} cam${camMs}: 2nd paint (NEW drew by ${b.pathB2}) NEW vs HEAD -> ${st2.differing} differing px, max |delta| ${st2.maxAny}`);
      if (st.differing) {
        writeFileSync(resolve(OUT, `diff-${cast}-pinned-cam${camMs}.png`), heatmapPng(a.buf, b.buf, a.w, a.h));
        const ww = worstWindow(a.buf, b.buf, a.w, a.h, 96, 72);
        writeFileSync(resolve(OUT, `diff-${cast}-pinned-cam${camMs}-worst4x.png`), sideBySide(a.buf, b.buf, a.w, a.h, ww[0], ww[1], 96, 72, 4));
        row.worstWindow = ww;
      } else if (camMs === 0) {
        /* Tim asked for the heat map: with 0 differing pixels it is all black, written so the file exists and says so */
        writeFileSync(resolve(OUT, `diff-${cast}-pinned.png`), heatmapPng(a.buf, b.buf, a.w, a.h));
      }
      report.casts[cast][`cam${camMs}`] = row;
      console.log(`${cast} cam${camMs}: NEW vs HEAD-now -> ${st.differing} differing px of ${st.total}, max |delta| R${st.maxDelta.R} G${st.maxDelta.G} B${st.maxDelta.B} A${st.maxDelta.A}`);
    }
  }
  /* the LAW baseline: output/live-s41/px-HEAD.bin (s38, cam 0) */
  const lawPath = resolve(GAME, 'output', 'live-s41', 'px-HEAD.bin');
  if (existsSync(lawPath)) {
    const law = readFileSync(lawPath), b = bins['new-s38-cam0'], a = bins['head-s38-cam0'];
    report.law = { file: 'output/live-s41/px-HEAD.bin', md5: md5(law), bytes: law.length };
    if (law.length === b.buf.length) {
      report.law.newVsLaw = diffStats(law, b.buf, b.w, b.h); report.law.headNowVsLaw = diffStats(law, a.buf, a.w, a.h);
      if (report.law.newVsLaw.differing) writeFileSync(resolve(OUT, 'diff-s38-pinned.png'), heatmapPng(law, b.buf, b.w, b.h));
      console.log(`s38 cam0: NEW vs px-HEAD.bin (law) -> ${report.law.newVsLaw.differing} differing, max ${report.law.newVsLaw.maxAny}; HEAD-now vs law -> ${report.law.headNowVsLaw.differing}`);
    } else report.law.note = `length ${law.length} != ${b.buf.length}: canvas size differs, not comparable`;
  }
  /* is there an s41 baseline on disk? (the .json sidecars say which set each .bin is) */
  const s41Bins = readdirSync(resolve(GAME, 'output', 'live-s41')).filter((f) => f.endsWith('.json') && f.startsWith('px-'))
    .filter((f) => { try { return JSON.parse(readFileSync(resolve(GAME, 'output', 'live-s41', f), 'utf8')).set === 's41'; } catch (e) { return false; } });
  report.s41BaselineOnDisk = s41Bins.length ? s41Bins : 'none — no s41 pinned dump existed under output/live-s41/; HEAD-now (px-head-s41-cam0.bin) recorded here is the first';
  writeFileSync(resolve(OUT, 'pinned.json'), JSON.stringify(report, null, 1));
  return report;
}

/* ═══════════════════════════════ (b) LIVE ═════════════════════════════════════════════════ */
function lavaNear(map, col, row, reach) {
  const L = map.LAVA, M = map.MOVE, kx = L.cols / M.cols, ky = L.rows / M.rows;
  const lc = (col + 0.5) * kx, lr = (row + 0.5) * ky; let best = Infinity;
  for (let j = 0; j < L.rows; j++) for (let i = 0; i < L.cols; i++) {
    if (map.grid_rows[j].charAt(i) !== '0') continue;
    const d = Math.hypot(Math.max(0, Math.abs(i + 0.5 - lc) - 0.5), Math.max(0, Math.abs(j + 0.5 - lr) - 0.5));
    if (d < best) best = d;
  }
  return { nearest: r2(best), near: best <= reach };
}
async function live() {
  const tracePath = resolve(GAME, 'output', 'live-s41', 'trace-live.json');
  const trace = JSON.parse(readFileSync(tracePath, 'utf8'));
  const report = { what: 'live-play state trace (output/live-s41/trace-live.json, 90 frames at 1000/30 ms, clock from 8000) replayed frame-exact on both builds; the page rAF loop is stubbed; drift pinned (cam 0) and additionally at cam 3750', frames: {}, pick: null };
  const results = {}; const REPS = 17;
  let map = null, pick = null;
  for (const cast of ['s38', 's41']) for (const build of ['head', 'new']) {
    const { browser, page, errs } = await openPage(build, cast);
    if (!map) {
      map = await page.evaluate('(function(){var B=window.SwoobahBoardXL;return {LAVA:B.LAVA,MOVE:B.MOVE,grid_rows:B.MAP.grid_rows};})()');
      /* pick 6 frames: up to 4 with the thief near lava (a bounce square), the rest spread over the trace */
      const nearIdx = trace.map((f, i) => [i, lavaNear(map, f.col, f.row, 1.5)]).filter(([, n]) => n.near).map(([i]) => i);
      const spread = (arr, k) => { if (arr.length <= k) return arr.slice(); const o = []; for (let n = 0; n < k; n++) o.push(arr[Math.round(n * (arr.length - 1) / (k - 1))]); return [...new Set(o)]; };
      pick = spread(nearIdx, 4);
      const rest = trace.map((_, i) => i).filter((i) => !pick.includes(i));
      for (const i of spread(rest, 6 - pick.length)) pick.push(i);
      pick.sort((a, b) => a - b);
      report.pick = { frames: pick, thiefNearLavaFrames: nearIdx.length, note: 'near = a lava cell within 1.5 lava-grid cells of the thief square' };
      console.log('picked trace frames', pick, 'of', trace.length, '(thief near lava on', nearIdx.length, 'frames)');
    }
    await page.evaluate(`(function(){ var P = window.SwoobahXLPlay; P.startRound(); P.__pinClock(8000); })()`);
    await page.waitForFunction('window.SwoobahXLPlay.roundRunning()', { timeout: 15000 });
    await page.evaluate(`(function(){ window.__rafReal = window.requestAnimationFrame; window.requestAnimationFrame = function () { return 0; }; })()`);
    await sleep(250);
    await page.evaluate('window.SwoobahXLPlay.__s41Drawn && window.SwoobahXLPlay.__s41Drawn(0)');
    for (let rep = 0; rep < REPS; rep++) for (const camMs of [0, 3750]) for (const f of pick) {
      const r = await page.evaluate(async (st, cam) => {
        const B = window.SwoobahBoardXL, P = window.SwoobahXLPlay, p = P.__play();
        p.ghosts = JSON.parse(JSON.stringify(st.ghosts)); p.col = st.col; p.row = st.row; p.prog = st.prog;
        p.dir = st.dir; p.want = st.want; p.facing = st.facing; p.walkCells = st.walkCells; p.tik = st.tik;
        P.__pinClock(st.clockMs);
        B.camClock(cam);
        const cv = document.getElementById('screen'), g = cv.getContext('2d');
        if (window.SwoobahXLMobile) window.SwoobahXLMobile.beforeDraw();
        B.draw(g, cv.width, cv.height, { grid: false, gridLava: true, marks: true, t: 0, eaten: P.eatenMask() });
        P.draw(g);
        const bm = await createImageBitmap(cv), sc = document.createElement('canvas'); sc.width = cv.width; sc.height = cv.height;
        const sg = sc.getContext('2d', { willReadFrequently: true }); sg.drawImage(bm, 0, 0); bm.close();
        const d = sg.getImageData(0, 0, cv.width, cv.height), a = new Uint8Array(d.data.buffer); let s = '';
        for (let i = 0; i < a.length; i += 0x8000) s += String.fromCharCode.apply(null, a.subarray(i, i + 0x8000));
        const thief = B.cellToScreen(p.col + (p.dir ? p.dir[0] * p.prog : 0), p.row + (p.dir ? p.dir[1] * p.prog : 0));
        const ghosts = p.ghosts.map((gh, i) => ({ i, col: gh.col, row: gh.row, xy: B.cellToScreen(gh.col, gh.row), rect: P.__ghostRect ? P.__ghostRect(i) : null }));
        return { w: cv.width, h: cv.height, b64: btoa(s), thief, thiefCell: [p.col, p.row], cellPx: P.__cellPx(p.col, p.row), ghosts, lights: B.__lightsLayer ? B.__lightsLayer() : null };
      }, trace[f], camMs);
      results[`${build}-${cast}-cam${camMs}-f${f}-r${rep}`] = { ...r, buf: Buffer.from(r.b64, 'base64') };
      delete results[`${build}-${cast}-cam${camMs}-f${f}-r${rep}`].b64;
    }
    console.log(`captured ${build} ${cast}: ${REPS} reps x ${pick.length} frames x 2 cams, pageerrors ${errs.length}`);
    await browser.close();
  }
  for (let rep = 0; rep < REPS; rep++) for (const cast of ['s38', 's41']) for (const camMs of [0, 3750]) for (const f of pick) {
    const a = results[`head-${cast}-cam${camMs}-f${f}-r${rep}`], b = results[`new-${cast}-cam${camMs}-f${f}-r${rep}`];
    const st = diffStats(a.buf, b.buf, a.w, a.h);
    const tn = lavaNear(map, b.thiefCell[0], b.thiefCell[1], 1.5);
    /* the ghost nearest to magma on this frame */
    let gBest = null;
    for (const gh of b.ghosts) { const n = lavaNear(map, Math.round(gh.col), Math.round(gh.row), 9); if (!gBest || n.nearest < gBest.n.nearest) gBest = { gh, n }; }
    const key = `r${String(rep + 1).padStart(2, '0')}-${cast}-cam${camMs}-f${String(f).padStart(2, '0')}`;
    const row = { frame: f, clockMs: r2(trace[f].clockMs), camMs, canvas: [a.w, a.h], ...st, thiefCell: b.thiefCell, thiefLavaCells: tn.nearest, thiefOnBounceSquare: tn.near,
      ghostNearestLava: gBest && { i: gBest.gh.i, cell: [r2(gBest.gh.col), r2(gBest.gh.row)], lavaCells: gBest.n.nearest }, layer: b.lights && { builds: b.lights.builds, blits: b.lights.blits, direct: b.lights.direct } };
    const cs = Math.max(48, Math.round(b.cellPx * 2.6));
    const cx = Math.round(b.thief[0] - cs / 2), cy = Math.round(b.thief[1] - cs / 2);
    writeFileSync(resolve(OUT, `live-${key}-thief4x.png`), sideBySide(a.buf, b.buf, a.w, a.h, cx, cy, cs, cs, 4));
    if (gBest) {
      const gx = Math.round(gBest.gh.xy[0] - cs / 2), gy = Math.round(gBest.gh.xy[1] - cs / 2);
      writeFileSync(resolve(OUT, `live-${key}-ghost4x.png`), sideBySide(a.buf, b.buf, a.w, a.h, gx, gy, cs, cs, 4));
    }
    /* ghost 0 (cyan on s41, the S38 cyan on s38) always, so the s41 rim twin of candidate A is in the evidence */
    const g0 = b.ghosts[0];
    if (g0) { const gx = Math.round(g0.xy[0] - cs / 2), gy = Math.round(g0.xy[1] - cs / 2); writeFileSync(resolve(OUT, `live-${key}-ghost0-4x.png`), sideBySide(a.buf, b.buf, a.w, a.h, gx, gy, cs, cs, 4)); row.ghost0 = { cell: [r2(g0.col), r2(g0.row)], lavaCells: lavaNear(map, Math.round(g0.col), Math.round(g0.row), 9).nearest }; }
    if (camMs === 0) writeFileSync(resolve(OUT, `live-${key}-NEW.png`), png(a.w, a.h, b.buf));
    if (st.differing) {
      writeFileSync(resolve(OUT, `live-${key}-heat.png`), heatmapPng(a.buf, b.buf, a.w, a.h));
      const ww = worstWindow(a.buf, b.buf, a.w, a.h, 96, 72); row.worstWindow = ww;
      writeFileSync(resolve(OUT, `live-${key}-worst4x.png`), sideBySide(a.buf, b.buf, a.w, a.h, ww[0], ww[1], 96, 72, 4));
      /* how many of the differing pixels sit inside the thief crop / the ghost crop (= are they the cast, or the board?) */
      let inThief = 0, inGhost = 0;
      for (let i = 0; i < a.buf.length; i += 4) {
        if (a.buf[i] === b.buf[i] && a.buf[i + 1] === b.buf[i + 1] && a.buf[i + 2] === b.buf[i + 2] && a.buf[i + 3] === b.buf[i + 3]) continue;
        const p = i >> 2, x = p % a.w, y = (p / a.w) | 0;
        if (x >= cx && x < cx + cs && y >= cy && y < cy + cs) inThief++;
        if (gBest) { const gx = Math.round(gBest.gh.xy[0] - cs / 2), gy = Math.round(gBest.gh.xy[1] - cs / 2); if (x >= gx && x < gx + cs && y >= gy && y < gy + cs) inGhost++; }
      }
      row.differingInThiefCrop = inThief; row.differingInGhostCrop = inGhost;
    }
    report.frames[key] = row;
    console.log(`${key}: ${st.differing} differing px, max |delta| ${st.maxAny} (R${st.maxDelta.R} G${st.maxDelta.G} B${st.maxDelta.B}) thief@${b.thiefCell} lava ${tn.nearest} bounce=${tn.near}${row.differingInThiefCrop !== undefined ? ` inThief ${row.differingInThiefCrop} inGhost ${row.differingInGhostCrop}` : ''}`);
  }
  writeFileSync(resolve(OUT, 'live.json'), JSON.stringify(report, null, 1));
  return report;
}

/* ═══════════════════════════════ (c) DRIFT ════════════════════════════════════════════════ */
async function drift() {
  const { browser, page, errs, meta } = await openPage('new', 's38');
  if (!/layer/.test(meta.lights)) throw new Error('NEW build has no lights layer: ' + meta.lights);
  const r = await page.evaluate(`(async function(){
    var B = window.SwoobahBoardXL, P = window.SwoobahXLPlay;
    var cv = document.getElementById('screen'), W = cv.width, H = cv.height;
    var all = new Uint8Array(B.MOVE.rows * B.MOVE.cols); all.fill(1);      /* every pellet "eaten" -> drawBoardMarks draws LIGHTS ONLY */
    /* a fresh (GPU) canvas per render on an opaque mid-grey, read through an ImageBitmap copy so no canvas is ever demoted */
    var mk = function () { var c = document.createElement('canvas'); c.width = W; c.height = H; var g = c.getContext('2d'); g.fillStyle = '#404040'; g.fillRect(0, 0, W, H); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; return c; };
    var read = async function (c) { var bm = await createImageBitmap(c), sc = document.createElement('canvas'); sc.width = W; sc.height = H; var sg = sc.getContext('2d', { willReadFrequently: true }); sg.drawImage(bm, 0, 0); bm.close(); return sg.getImageData(0, 0, W, H); };
    var cL = mk(), gL = cL.getContext('2d');
    var lanes = [];
    for (var j = 0; j < B.MOVE.rows; j++) for (var i = 0; i < B.MOVE.cols; i++) if (B.laneAt(i, j)) lanes.push([i, j]);
    var centroid = function (img, cx, cy, R) {
      var x0 = Math.max(0, Math.floor(cx - R)), x1 = Math.min(W - 1, Math.ceil(cx + R)), y0 = Math.max(0, Math.floor(cy - R)), y1 = Math.min(H - 1, Math.ceil(cy + R));
      var sx = 0, sy = 0, sw = 0, d = img.data;   /* weight = the light's added brightness over the #404040 ground (R channel - 64) */
      for (var y = y0; y <= y1; y++) for (var x = x0; x <= x1; x++) { var a = d[(y * W + x) * 4] - 64; if (a <= 0) continue; sx += a * (x + 0.5); sy += a * (y + 0.5); sw += a; }
      return sw ? [sx / sw, sy / sw, sw] : null;
    };
    if (B.driftLive) B.driftLive(true);                    /* round 4: the layer only draws while the drift is live */
    var samples = [], sweep = [];
    var before = B.__lightsLayer();
    var buildsAtStart = before.builds, blitsAtStart = before.blits, directAtStart = before.direct;
    var maxLagSeen = 0, maxAbsErrBlit = 0, minErr = 0, maxErr = 0, blitSteps = 0, directSteps = 0;
    var tick = function () { return new Promise(function (r) { setTimeout(r, 17); }); };   /* one frame: lets a createImageBitmap arrive, as in play */
    for (var step = 0; step <= 300; step++) {
      var t = step * 50;                                    /* one full 15 s drift cycle in 50 ms steps (~3 frames) */
      B.camClock(t);
      B.layout(W, H);
      var L0 = B.__lightsLayer(), lagBefore = L0.lagPx;     /* the analytic lag BEFORE this frame's rebuild decision */
      B.__lightsMode('layer');
      gL.fillStyle = '#404040'; gL.fillRect(0, 0, W, H); B.drawBoardMarks(gL, 0, all);
      var L = B.__lightsLayer();
      var drew = L.blits > L0.blits ? 'blit' : 'direct';
      if (drew === 'blit') { blitSteps++; var e = L.errPx; if (Math.abs(e) > maxAbsErrBlit) maxAbsErrBlit = Math.abs(e); if (e < minErr) minErr = e; if (e > maxErr) maxErr = e; } else directSteps++;
      if (L.lagPx > maxLagSeen && drew === 'blit') maxLagSeen = L.lagPx;
      sweep.push([t, +B.view.scale.toFixed(6), +lagBefore.toFixed(4), +L.lagPx.toFixed(4), L.builds - buildsAtStart, B.view.x, B.view.y, drew, +L.errPx.toFixed(4)]);
      await tick();
      if (step % 38 === 0 || step === 300) {                /* 9 sample points: 0, 1900, ... 13300 + the cycle end 15000 */
        /* the LAYER image is this step's sweep render (gL, drawn above with the drift moving); a second
         * layer render in the same step would see a still scale and take the exact-rebuild path, which
         * measures direct against direct. Only the direct reference is rendered afresh. */
        var cD = mk();
        B.__lightsMode('direct'); B.drawBoardMarks(cD.getContext('2d'), 0, all);
        B.__lightsMode('layer');
        var imL = await read(cL), imD = await read(cD);
        var maxE = 0, sumE = 0, n = 0, maxOffDirect = 0, worst = null, diffPx = 0, maxD = 0;
        for (var k = 0; k < imL.data.length; k += 4) { var dd = Math.max(Math.abs(imL.data[k]-imD.data[k]), Math.abs(imL.data[k+1]-imD.data[k+1]), Math.abs(imL.data[k+2]-imD.data[k+2]), Math.abs(imL.data[k+3]-imD.data[k+3])); if (dd) { diffPx++; if (dd > maxD) maxD = dd; } }
        for (var q = 0; q < lanes.length; q++) {
          var xy = B.cellToScreen(lanes[q][0], lanes[q][1]), s = B.cellSize(lanes[q][0], lanes[q][1]);
          var R = Math.ceil(Math.max(1.2, Math.min(s[0], s[1]) * 0.105) * 3.2) + 3;
          var a = centroid(imL, xy[0], xy[1], R), b = centroid(imD, xy[0], xy[1], R);
          if (!a || !b) continue;
          var e = Math.hypot(a[0] - b[0], a[1] - b[1]);
          var od = Math.hypot(b[0] - xy[0], b[1] - xy[1]);
          if (od > maxOffDirect) maxOffDirect = od;
          if (e > maxE) { maxE = e; worst = { cell: lanes[q], layer: [a[0].toFixed(3), a[1].toFixed(3)], direct: [b[0].toFixed(3), b[1].toFixed(3)], truth: [xy[0].toFixed(3), xy[1].toFixed(3)] }; }
          sumE += e; n++;
        }
        samples.push({ camMs: t, zoom: +B.camDriftZoom().toFixed(6), scale: +B.view.scale.toFixed(6), scaleB: +L.scaleB.toFixed(6), lagPxAnalytic: +L.lagPx.toFixed(4), errPxSigned: +L.errPx.toFixed(4), layerDrewBy: drew, lights: n,
          centroidErrMaxPx: +maxE.toFixed(4), centroidErrMeanPx: +(sumE / n).toFixed(4), directCentroidOffTruthMaxPx: +maxOffDirect.toFixed(4), worst: worst,
          lightsOnlyDifferingPx: diffPx, lightsOnlyMaxDelta: maxD, buildsSoFar: L.builds - buildsAtStart });
      }
    }
    var after = B.__lightsLayer();
    var bm = after.buildMs.slice(buildsAtStart);
    bm.sort(function (a, b) { return a - b; });
    B.camClock(0); if (B.driftLive) B.driftLive(false);
    return { canvas: [W, H], lanes: lanes.length, pmax: after.pmax, layer: [after.w, after.h], rebuildsPerCycle: after.builds - buildsAtStart,
      slicesTotal: after.slicesTotal - before.slicesTotal, slicesPerBuild: after.slicesPerBuild.slice(before.slicesPerBuild.length), completes: after.completes - before.completes,
      directWhileDrift: after.directWhileDrift - before.directWhileDrift, errAtSwapPx: after.errAtSwap.slice(before.errAtSwap.length).map(function (e) { return +e.toFixed(4); }),
      bitmapsArrived: after.bitmaps - before.bitmaps, uploadInFrame: after.uploadInFrame, stepsBlit: blitSteps, stepsDirect: directSteps,
      errPxOnBlitFrames: { maxAbs: +maxAbsErrBlit.toFixed(4), min: +minErr.toFixed(4), max: +maxErr.toFixed(4), bound: B.LIGHTS_LAG_PX },
      rebuiltByScale: after.rebuiltByScale - before.rebuiltByScale, rebuiltByMove: after.rebuiltByMove - before.rebuiltByMove, maxLagPxSeenAfterDraw: maxLagSeen,
      rebuildMs: bm.length ? { n: bm.length, min: +bm[0].toFixed(3), median: +bm[bm.length >> 1].toFixed(3), max: +bm[bm.length - 1].toFixed(3), mean: +(bm.reduce(function (x, y) { return x + y; }, 0) / bm.length).toFixed(3) } : null,
      samples: samples, sweep: sweep };
  })()`);
  await browser.close();
  const report = { what: 'NEW build, s38 page, 1600x900. One full CAM_DRIFT cycle (0..15000 ms in 100 ms steps) driven by B.camClock + B.layout, lights-only render (all pellets eaten, opaque #404040 ground, fresh GPU canvases, ImageBitmap readback) via B.drawBoardMarks, layer mode every step; at 9 sample points the direct path is rendered too and every light\'s brightness-weighted centroid is compared (centroidErr = |layer - direct| in px; directCentroidOffTruth = the direct sprite\'s own centroid offset from cellToScreen, the instrument\'s floor). rebuildMs is UNTHROTTLED (1x) wall time of buildLightLayer; the 4x cost is in the histogram JSONs (lightsLayer.buildMs).', pageerrors: errs.length, ...r };
  writeFileSync(resolve(OUT, 'drift.json'), JSON.stringify(report, null, 1));
  console.log(`drift: bitmaps arrived ${r.bitmapsArrived}, uploadInFrame ${r.uploadInFrame}, steps drawn by blit ${r.stepsBlit} / direct ${r.stepsDirect}, signed error on blit frames min ${r.errPxOnBlitFrames.min} max ${r.errPxOnBlitFrames.max} (|e| <= ${r.errPxOnBlitFrames.bound} px bound)`);
  console.log(`drift: incremental -- ${r.completes} builds completed in ${r.slicesTotal} slices (per build: ${JSON.stringify(r.slicesPerBuild)}), direct-while-drift steps ${r.directWhileDrift}, error at swap px ${JSON.stringify(r.errAtSwapPx)}`);
  console.log(`drift: ${r.rebuildsPerCycle} rebuilds over one 15 s cycle (${r.rebuiltByScale} by the 0.5 px scale rule, ${r.rebuiltByMove} by a view.x/y re-centring), layer ${r.layer.join('x')} px, Pmax ${r.pmax.toFixed(1)} plate px, max analytic lag after draw ${r.maxLagPxSeenAfterDraw.toFixed(4)} px, rebuild ms (1x) ${JSON.stringify(r.rebuildMs)}`);
  for (const s of r.samples) console.log(`  cam ${String(s.camMs).padStart(5)} zoom ${s.zoom} scale ${s.scale} (built ${s.scaleB}) err ${s.errPxSigned} px (${s.layerDrewBy}) | centroid err max ${s.centroidErrMaxPx} mean ${s.centroidErrMeanPx} (direct-vs-truth floor ${s.directCentroidOffTruthMaxPx}) | lights-only differing px ${s.lightsOnlyDifferingPx} max |delta| ${s.lightsOnlyMaxDelta} | rebuilds so far ${s.buildsSoFar}`);
  return report;
}

function assertTreeMatchesNewHash(treeHash, newHash) {
  if (treeHash !== newHash) throw new Error(`working-tree js/boardxl.js md5 ${treeHash} does not equal NEW js/boardxl.js md5 ${newHash}; refusing to compare stale inputs.`);
}
if (SELF_TEST) {
  let refused = false;
  try { assertTreeMatchesNewHash('tree', 'new'); } catch (e) { refused = /does not equal NEW/.test(e.message); }
  if (!refused) throw new Error('working-tree/NEW hash mismatch was not refused');
  console.log('self-test: working-tree board hash != NEW -> refused');
  process.exit(0);
}

/* ── main ────────────────────────────────────────────────────────────────────────────────── */
try {
  const headBoardHash = md5(readFileSync(resolve(HEAD_DIR, 'js', 'boardxl.js')));
  const newBoardHash = md5(readFileSync(resolve(NEW_DIR, 'js', 'boardxl.js')));
  const treeBoardHash = md5(readFileSync(resolve(GAME, 'js', 'boardxl.js')));
  console.log('HEAD_DIR', HEAD_DIR, 'boardxl.js md5', headBoardHash, 'xlplay.js md5', md5(readFileSync(resolve(HEAD_DIR, 'js', 'xlplay.js'))));
  console.log('NEW_DIR ', NEW_DIR, 'boardxl.js md5', newBoardHash, 'xlplay.js md5', md5(readFileSync(resolve(NEW_DIR, 'js', 'xlplay.js'))));
  console.log('tree     boardxl.js md5', treeBoardHash);
  assertTreeMatchesNewHash(treeBoardHash, newBoardHash);
  console.log('working-tree board hash equals NEW: yes');
  await startServer(HEAD_DIR, PORTS.head);
  await startServer(NEW_DIR, PORTS.new);
  if (MODE === 'pinned' || MODE === 'all') await pinned();
  if (MODE === 'live' || MODE === 'all') await live();
  if (MODE === 'drift' || MODE === 'all') await drift();
} finally {
  stopServers();
}
