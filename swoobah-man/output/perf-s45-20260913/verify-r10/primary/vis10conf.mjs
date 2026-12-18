/* S45 round 7 PRIMARY - the cell-111 instrument, extended for the flake ruling.
 * Derived from output/perf-s45-20260913/verify-r3-independent/visual.mjs (live mode only).
 * Additions, all read-only against the artifact:
 *   - HEAD_QUERY as well as NEW_QUERY, so an IDENTICAL PAIR can carry ?touch=off on BOTH ports
 *   - the s38 cam0 pinned dump (paint A of visual.mjs pinned()) on EVERY rep, both builds, md5 vs law
 *   - per-frame layer census for BOTH sides (visual.mjs kept only the NEW side)
 *   - the touch census (__artReady().touch) per build per cast
 *   - raw RGBA dumps of both sides of every differing frame (capped) for the masking pass
 *   - a LIGHTS-ONLY truth mask per cast/cam, captured AFTER the frames so it cannot perturb them
 */
import { spawn, execSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';
import puppeteer from 'puppeteer-core';

const GAME = 'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man';
const HEAD_DIR = resolve(process.env.HEAD_DIR);
const NEW_DIR = resolve(process.env.NEW_DIR);
const PORTS = { head: Number(process.env.HEAD_PORT || 5290), new: Number(process.env.NEW_PORT || 5291) };
const QUERY = { head: process.env.HEAD_QUERY || '', new: process.env.NEW_QUERY || '' };
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const OUT = process.env.VERIFY_OUT;
const MAX_DUMPS = Number(process.env.MAX_DUMPS || 8);
const MASKS = process.env.MASKS === '1';
const VW = 1600, VH = 900;
const LAW_S38_CAM0 = '3162599807729f39773c3412faac84f4';
mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const md5 = (b) => createHash('md5').update(b).digest('hex');
const r2 = (x) => Math.round(x * 100) / 100;
import { diffStats } from 'file:///C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/tools/s45/_pnglib.mjs';

function listening(port) {
  try { return execSync('netstat -ano | findstr LISTENING | findstr :' + port, { encoding: 'utf8' }).trim().split(/\r?\n/).filter(Boolean).map((l) => Number(l.trim().split(/\s+/).pop())); }
  catch (e) { return []; }
}
const servers = [];
async function startServer(dir, port) {
  const held = listening(port);
  if (held.length) throw new Error('port ' + port + ' is held by pid ' + held.join(',') + ' - refusing to kill anything that is not mine');
  const srv = spawn(process.execPath, ['serve.mjs', String(port)], { cwd: dir, stdio: ['ignore', 'pipe', 'pipe'] });
  srv.stderr.on('data', (d) => process.stdout.write('[serve ' + port + '!] ' + d));
  servers.push(srv);
  for (let i = 0; i < 50; i++) { try { const r = await fetch('http://127.0.0.1:' + port + '/boardxl.html'); if (r.ok) return srv; } catch (e) { } await sleep(100); }
  throw new Error('serve.mjs did not come up on ' + port);
}
function stopServers() { for (const s of servers) { try { s.kill(); } catch (e) { } } }
process.on('exit', stopServers);

async function openPage(build, cast) {
  const browser = await puppeteer.launch({
    executablePath: CHROME, headless: false,
    args: ['--window-size=' + (VW + 16) + ',' + (VH + 120), '--force-color-profile=srgb', '--disable-lcd-text', '--no-first-run'],
    defaultViewport: { width: VW, height: VH, deviceScaleFactor: 1 },
  });
  const page = (await browser.pages())[0];
  const errs = [];
  page.on('pageerror', (e) => { errs.push(e.message); console.log('PAGEERROR', build, cast, e.message); });
  const url = 'http://127.0.0.1:' + PORTS[build] + '/boardxl.html?cast=' + cast + QUERY[build];
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForFunction('window.BOARD_XL_READY === true', { timeout: 60000 });
  await page.waitForFunction('window.SwoobahBoardXL.pelletsReady()', { timeout: 60000 });
  await page.waitForFunction('window.SwoobahXLPlay.__artReady().all', { timeout: 120000 });
  await page.waitForFunction('window.SwoobahXLPlay.__warmReady().ghosts > 0', { timeout: 60000 });
  if (cast === 's41') await page.waitForFunction('window.SwoobahXLPlay.__castS41().ready', { timeout: 120000 });
  await sleep(1000);
  await page.evaluate('window.pinDrift(0)');
  await sleep(300);
  /* verify-r9: the LAZY arm. verify-r8 finding 1 is that every pixel instrument in this project
   * warms the display cache first and is therefore blind to the demand path. VIS_NOWARM=1 skips
   * the warm so the capture photographs whatever the cache happens to hold. */
  if (cast === 's41' && process.env.VIS_NOWARM !== '1') {
    await page.evaluate('window.SwoobahXLPlay.__s41DispWarm && window.SwoobahXLPlay.__s41DispWarm()');
    await page.waitForFunction('(function(){var c=window.SwoobahXLPlay.__castS41().dispCache;return !c||(c.building===0&&c.queued===0);})()', { timeout: 120000 });
  }
  return { browser, page, errs, url };
}

/* paint A of visual.mjs pinned(): play clock 8000, ghosts hidden, camera clock 0, drift pinned */
async function PIN(o) {
  var B = window.SwoobahBoardXL, P = window.SwoobahXLPlay;
  var cv = document.getElementById('screen'), g = cv.getContext('2d');
  P.__pinClock(8000); P.__ghostsVisible(false); B.camClock(o.camMs || 0);
  if (window.SwoobahXLMobile) window.SwoobahXLMobile.beforeDraw();
  B.draw(g, cv.width, cv.height, { grid: false, gridLava: true, marks: true, t: 0, eaten: P.eatenMask() });
  P.draw(g);
  var bm = await createImageBitmap(cv), sc = document.createElement('canvas'); sc.width = cv.width; sc.height = cv.height;
  var sg = sc.getContext('2d', { willReadFrequently: true }); sg.drawImage(bm, 0, 0); bm.close();
  var d = sg.getImageData(0, 0, cv.width, cv.height), a = new Uint8Array(d.data.buffer), s = '';
  for (var i = 0; i < a.length; i += 0x8000) s += String.fromCharCode.apply(null, a.subarray(i, i + 0x8000));
  P.__ghostsVisible(true);
  return { w: cv.width, h: cv.height, b64: btoa(s) };
}

/* lights-only truth mask: every pellet eaten so drawBoardMarks draws LIGHTS ONLY, black ground,
 * lights forced DIRECT (no layer blit offset), on a throwaway canvas - the game canvas is untouched */
async function MASK(cam) {
  var B = window.SwoobahBoardXL;
  var cv = document.getElementById('screen'), W = cv.width, H = cv.height;
  var all = new Uint8Array(B.MOVE.rows * B.MOVE.cols); all.fill(1);
  var c = document.createElement('canvas'); c.width = W; c.height = H;
  var g = c.getContext('2d'); g.fillStyle = '#000000'; g.fillRect(0, 0, W, H);
  g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  B.camClock(cam); B.layout(W, H);
  if (B.__lightsMode) B.__lightsMode('direct');
  B.drawBoardMarks(g, 0, all);
  if (B.__lightsMode) B.__lightsMode('layer');
  var bm = await createImageBitmap(c), sc = document.createElement('canvas'); sc.width = W; sc.height = H;
  var sg = sc.getContext('2d', { willReadFrequently: true }); sg.drawImage(bm, 0, 0); bm.close();
  var d = sg.getImageData(0, 0, W, H).data;
  var bits = new Uint8Array(W * H), on = 0;
  for (var p = 0; p < W * H; p++) { var k = p * 4; if (d[k] || d[k + 1] || d[k + 2]) { bits[p] = 1; on++; } }
  var s = ''; for (var i = 0; i < bits.length; i += 0x8000) s += String.fromCharCode.apply(null, bits.subarray(i, i + 0x8000));
  return { w: W, h: H, on: on, b64: btoa(s) };
}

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
  const trace = JSON.parse(readFileSync(resolve(GAME, 'output', 'live-s41', 'trace-live.json'), 'utf8'));
  const report = { headQuery: QUERY.head, newQuery: QUERY.new, frames: {}, pick: null, pin: {}, touch: {}, pageerrors: {} };
  const results = {};
  let map = null, pick = null;
  for (const cast of ['s38', 's41']) for (const build of ['head', 'new']) {
    const { browser, page, errs } = await openPage(build, cast);
    if (!map) {
      map = await page.evaluate('(function(){var B=window.SwoobahBoardXL;return {LAVA:B.LAVA,MOVE:B.MOVE,grid_rows:B.MAP.grid_rows};})()');
      const nearIdx = trace.map((f, i) => [i, lavaNear(map, f.col, f.row, 1.5)]).filter(([, n]) => n.near).map(([i]) => i);
      const spread = (arr, k) => { if (arr.length <= k) return arr.slice(); const o = []; for (let n = 0; n < k; n++) o.push(arr[Math.round(n * (arr.length - 1) / (k - 1))]); return [...new Set(o)]; };
      pick = spread(nearIdx, 4);
      const rest = trace.map((_, i) => i).filter((i) => !pick.includes(i));
      for (const i of spread(rest, 6 - pick.length)) pick.push(i);
      pick.sort((a, b) => a - b);
      report.pick = { frames: pick, thiefNearLavaFrames: nearIdx.length };
      console.log('picked trace frames', pick, 'of', trace.length);
    }
    /* the s38 byte-pin, taken BEFORE the round starts, exactly as visual.mjs pinned() paint A does */
    if (cast === 's38') {
      const pinA = await page.evaluate(PIN, { camMs: 0 });
      const pbuf = Buffer.from(pinA.b64, 'base64');
      report.pin[build] = { md5: md5(pbuf), law: LAW_S38_CAM0, match: md5(pbuf) === LAW_S38_CAM0, bytes: pbuf.length };
      console.log('pin ' + build + '-s38-cam0 md5 ' + report.pin[build].md5 + ' lawMatch=' + report.pin[build].match);
    }
    await page.evaluate('(function(){ var P = window.SwoobahXLPlay; P.startRound(); P.__pinClock(8000); })()');
    await page.waitForFunction('window.SwoobahXLPlay.roundRunning()', { timeout: 15000 });
    await page.evaluate('(function(){ window.__rafReal = window.requestAnimationFrame; window.requestAnimationFrame = function () { return 0; }; })()');
    await sleep(250);
    await page.evaluate('window.SwoobahXLPlay.__s41Drawn && window.SwoobahXLPlay.__s41Drawn(0)');
    for (const camMs of [0, 3750]) for (const f of pick) {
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
        const L = B.__lightsLayer ? B.__lightsLayer() : null;
        const drawn = [];
        for (let i = 0; i < 4; i++) { const x = P.__s41Drawn ? P.__s41Drawn(i) : null; drawn.push(x ? [x.figure, x.clip, x.disp ? [x.disp.cellW, x.disp.cellH, x.disp.rim] : null, x.rect ? Array.prototype.slice.call(x.rect) : null] : null); }
        return { w: cv.width, h: cv.height, b64: btoa(s), drawn, thief, thiefCell: [p.col, p.row], cellPx: P.__cellPx(p.col, p.row),
          ghosts: p.ghosts.map((gh, i) => ({ i, col: gh.col, row: gh.row, xy: B.cellToScreen(gh.col, gh.row) })),
          lights: L && { mode: L.mode, builds: L.builds, bitmaps: L.bitmaps, blits: L.blits, direct: L.direct, uploadInFrame: L.uploadInFrame } };
      }, trace[f], camMs);
      results[build + '-' + cast + '-cam' + camMs + '-f' + f] = { ...r, buf: Buffer.from(r.b64, 'base64'), b64: undefined };
    }
    report.touch[build + '-' + cast] = await page.evaluate('window.SwoobahXLPlay.__artReady().touch');
    report.disp = report.disp || {};
    report.disp[build + '-' + cast] = await page.evaluate('(function(){var c=window.SwoobahXLPlay.__castS41&&window.SwoobahXLPlay.__castS41().dispCache; if(!c) return null; return {built:c.built,builtEver:c.builtEver,queued:c.queued,building:c.building,syncBuilds:c.syncBuilds,demandSync:c.demandSync===undefined?null:c.demandSync,demandFailed:c.demandFailed===undefined?null:c.demandFailed,demandMsMax:c.demandMsMax===undefined?null:c.demandMsMax,evicted:c.evictedRecords,paintSeq:c.paintSeq,totalMb:c.totalMb};})()');
    if (MASKS && build === 'new' && !existsSync(resolve(OUT, 'mask-' + cast + '-cam0.bin'))) {
      for (const cam of [0, 3750]) {
        const m = await page.evaluate(MASK, cam);
        writeFileSync(resolve(OUT, 'mask-' + cast + '-cam' + cam + '.bin'), Buffer.from(m.b64, 'base64'));
        console.log('mask ' + cast + ' cam' + cam + ': ' + m.on + ' lit px of ' + (m.w * m.h));
      }
    }
    report.pageerrors[build + '-' + cast] = errs.length;
    console.log('captured ' + build + ' ' + cast + ': ' + pick.length + ' frames x 2 cams, pageerrors ' + errs.length);
    await browser.close();
  }
  return { report, results, pick, map, trace };
}

function bbox(a, b, w, h) {
  let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1, n = 0, maxAny = 0;
  for (let i = 0; i < a.length; i += 4) {
    const dr = Math.abs(a[i] - b[i]), dg = Math.abs(a[i + 1] - b[i + 1]), db = Math.abs(a[i + 2] - b[i + 2]), da = Math.abs(a[i + 3] - b[i + 3]);
    const d = Math.max(dr, dg, db, da);
    if (!d) continue;
    n++; if (d > maxAny) maxAny = d;
    const p = i >> 2, x = p % w, y = (p / w) | 0;
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  return n ? { n, maxAny, box: [x0, y0, x1, y1], boxW: x1 - x0 + 1, boxH: y1 - y0 + 1 } : { n: 0, maxAny: 0, box: null };
}

try {
  const headBoard = md5(readFileSync(resolve(HEAD_DIR, 'js', 'boardxl.js')));
  const newBoard = md5(readFileSync(resolve(NEW_DIR, 'js', 'boardxl.js')));
  console.log('HEAD_DIR', HEAD_DIR, 'xlplay', md5(readFileSync(resolve(HEAD_DIR, 'js', 'xlplay.js'))), 'boardxl', headBoard, 'query', JSON.stringify(QUERY.head));
  console.log('NEW_DIR ', NEW_DIR, 'xlplay', md5(readFileSync(resolve(NEW_DIR, 'js', 'xlplay.js'))), 'boardxl', newBoard, 'query', JSON.stringify(QUERY.new));
  await startServer(HEAD_DIR, PORTS.head);
  await startServer(NEW_DIR, PORTS.new);
  const { report, results, pick, map, trace } = await live();
  let dumps = 0;
  for (const cast of ['s38', 's41']) for (const camMs of [0, 3750]) for (const f of pick) {
    const k = cast + '-cam' + camMs + '-f' + String(f).padStart(2, '0');
    const a = results['head-' + cast + '-cam' + camMs + '-f' + f], b = results['new-' + cast + '-cam' + camMs + '-f' + f];
    const st = diffStats(a.buf, b.buf, a.w, a.h);
    const bb = bbox(a.buf, b.buf, a.w, a.h);
    const row = { frame: f, cast, camMs, differing: st.differing, maxAny: st.maxAny, maxDelta: st.maxDelta,
      box: bb.box, boxW: bb.boxW, boxH: bb.boxH, thiefCell: b.thiefCell, layerHead: a.lights, layerNew: b.lights };
    if (st.differing && dumps < MAX_DUMPS) {
      writeFileSync(resolve(OUT, 'raw-' + k + '-A.bin'), a.buf);
      writeFileSync(resolve(OUT, 'raw-' + k + '-B.bin'), b.buf);
      row.raw = ['raw-' + k + '-A.bin', 'raw-' + k + '-B.bin']; dumps++;
    }
    /* VERIFY-R10 item 3: CONFINEMENT. Every differing pixel must lie inside the destination rect of
     * one of the two s41 sprites the NEW tree drew (union of HEAD's and NEW's rects, margin M). */
    const rects = [];
    for (const src of [a.drawn, b.drawn]) for (const x of (src || [])) if (x && x[3]) rects.push(x[3]);
    for (const M of [0, 2, 4, 8]) {
      let inside = 0, outside = 0;
      for (let i = 0; i < a.buf.length; i += 4) {
        let d = 0; for (let c = 0; c < 4; c++) { const v = Math.abs(a.buf[i + c] - b.buf[i + c]); if (v > d) d = v; }
        if (!d) continue;
        const pp = i >> 2, x = pp % a.w, y = (pp / a.w) | 0;
        let hit = false;
        for (const r of rects) { if (x >= r[0] - M && x <= r[0] + r[2] + M && y >= r[1] - M && y <= r[1] + r[3] + M) { hit = true; break; } }
        if (hit) inside++; else outside++;
      }
      row['confine' + M] = { inside, outside, rects: rects.length };
      if (st.differing) console.log('   confine M=' + M + ': inside ' + inside + ' outside ' + outside + ' (rects ' + rects.length + ')');
      if (!outside) break;
    }
    row.drawnHead = JSON.stringify(a.drawn); row.drawnNew = JSON.stringify(b.drawn);
    row.dispMoved = row.drawnHead !== row.drawnNew;
    report.frames[k] = row;
    console.log(k + ': ' + st.differing + ' differing px, max |delta| ' + st.maxAny + (bb.box ? ' bbox ' + bb.box.join(',') + ' (' + bb.boxW + 'x' + bb.boxH + ')' : '') +
      ' | layer head b' + (a.lights ? a.lights.builds + '/bm' + a.lights.bitmaps + '/bl' + a.lights.blits + '/d' + a.lights.direct : '-') +
      ' new b' + (b.lights ? b.lights.builds + '/bm' + b.lights.bitmaps + '/bl' + b.lights.blits + '/d' + b.lights.direct : '-'));
  }
  report.nonZero = Object.values(report.frames).filter((r) => r.differing > 0).length;
  report.total = Object.keys(report.frames).length;
  console.log('REP SUMMARY frames ' + report.total + ' nonZero ' + report.nonZero + ' pinMatch head=' + (report.pin.head && report.pin.head.match) + ' new=' + (report.pin.new && report.pin.new.match));
  writeFileSync(resolve(OUT, 'live.json'), JSON.stringify(report, null, 1));
} finally {
  stopServers();
}
