/* S45 round 10 — THE DISPLAY-AGREEMENT GATE.
 *
 * THE LAW (verify-r9 blocker 1, ruling (ii)): the s41 display cache's CACHED blit and the DIRECT
 * blit of the SAME record at the SAME requested width must agree to <= 1 LSB. Round 9 measured them
 * 173/255 apart over 675 px on one frame, which is why every "flake" since round 3 was really a
 * timing question about which path won a paint.
 *
 * WHAT IT DOES. For each cast (s41, s38) it loads the board ONCE, warms the cache, pins the state,
 * the clock and the camera, kills rAF, and then for every ghostpath key (cams 0 and 3750 x trace
 * frames 0, 1, 30, 59, 88, 89) it paints the SAME frame TWICE in the SAME load:
 *     CACHED  — the shipped path, records retained and used;
 *     DIRECT  — the same paint with the display cache forced off (`__s41DispOff(true)`, the runtime
 *               twin of `?disp=off`), so every 2x blit comes off the one-resample scratch.
 * It diffs the two whole canvases pixel by pixel: px count, max |delta|, bbox, and the per-key
 * drawn signature of both arms (so a key where the CACHED arm did not actually use a record is
 * reported as NO-CACHE instead of passing vacuously). PASS = max |delta| <= 1 on every key, at
 * least one key genuinely served from a record on s41, and no page errors.
 *
 * It also reads the census the verifier asked for a gate on (verify-r9 MAJOR 3 / finding 4):
 * demandFailed must be 0, demandMsMax must be <= DEMAND_MS_CEIL, syncBuilds must be 0.
 *
 * THE MUST-FAILS (each one must make this gate go RED, and the gate says so itself):
 *   --control=rounding    the DIRECT arm is captured with one rounding difference reintroduced in
 *                         the page: for SPRITE-SIZED blits only (dest width < 100 px, so the board
 *                         underneath is untouched and the diff can only come from the figures), the
 *                         destination x/y are floored + 0.5 — exactly the sub-pixel term the round-9
 *                         blocker was made of. The agreement assertion must go red.
 *   --control=shotsync    `?shotsync=on` — a record is claimed and built inside the blit guard. The
 *                         census assertion `syncBuilds === 0` must go red, which is what proves that
 *                         assertion is live and that the counter still sees an unsanctioned build.
 *   --control=demandstick `?demandstick=on` — the demanded build hands its exemption flag back to
 *                         nobody. `inDemandBuild` then reads true between paints and the gate must
 *                         go red: a stuck flag is the one regression that silences `syncBuilds`
 *                         while every other number in this subsystem stays exactly as it was.
 *
 *   node tools/s45/_probe-dispagree.mjs [--port 5203] [--casts s41,s38] [--control=<name>] [--out <dir>]
 *
 * Run from the game dir. One server, one Chrome, port >= 5200, its own PID killed in a finally, and
 * it never kills a PID that is not its own.
 */
import { spawn, execSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import puppeteer from 'puppeteer-core';

const GAME = 'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man';
const ARGS = process.argv.slice(2);
const argOf = (name, dflt) => {
  const eq = ARGS.find((a) => a.startsWith('--' + name + '='));
  if (eq) return eq.slice(name.length + 3);
  const i = ARGS.indexOf('--' + name);
  return i >= 0 && ARGS[i + 1] && !ARGS[i + 1].startsWith('--') ? ARGS[i + 1] : dflt;
};
const PORT = Number(argOf('port', 5203));
const CASTS = String(argOf('casts', 's41,s38')).split(',').filter(Boolean);
const CONTROL = argOf('control', '');
const OUT = resolve(argOf('out', resolve(GAME, 'output', 'perf-s45-20260913', 'verify-r10', 'primary')));
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const TRACE = resolve(GAME, 'output', 'live-s41', 'trace-live.json');
const PICK = [0, 1, 30, 59, 88, 89], CAMS = [0, 3750];
const LSB_MAX = 1;                 // THE LAW
const DEMAND_MS_CEIL = 6;          // one copy's worth of work at 4x, with headroom; the cap is 1/paint
if (PORT < 5200) throw new Error('port must be >= 5200 (dev-server hygiene)');
if (CONTROL && !['rounding', 'shotsync', 'demandstick'].includes(CONTROL)) throw new Error('unknown --control ' + CONTROL);
mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const md5 = (b) => createHash('md5').update(b).digest('hex');

function listening(port) {
  try {
    return execSync('netstat -ano | findstr LISTENING | findstr :' + port, { encoding: 'utf8' })
      .trim().split(/\r?\n/).filter(Boolean).map((l) => Number(l.trim().split(/\s+/).pop()));
  } catch (e) { return []; }
}
let srv = null;
async function up() {
  const held = listening(PORT);
  if (held.length) throw new Error('port ' + PORT + ' held by pid ' + held.join(',') + ' — refusing to kill anything that is not mine');
  srv = spawn(process.execPath, ['serve.mjs', String(PORT)], { cwd: GAME, stdio: 'ignore' });
  for (let i = 0; i < 60; i++) {
    try { if ((await fetch('http://127.0.0.1:' + PORT + '/boardxl.html')).ok) return; } catch (e) { /* not yet */ }
    await sleep(100);
  }
  throw new Error('server did not come up on ' + PORT);
}

const trace = JSON.parse(readFileSync(TRACE, 'utf8'));
let W = 0, H = 0;
function diffBuf(a, b) {
  let px = 0, max = 0, x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
  for (let i = 0; i < a.length; i += 4) {
    let d = 0;
    for (let c = 0; c < 4; c++) { const v = Math.abs(a[i + c] - b[i + c]); if (v > d) d = v; }
    if (d) {
      px += 1; if (d > max) max = d;
      const p = i / 4, x = p % W, y = (p - x) / W;
      if (x < x0) x0 = x; if (y < y0) y0 = y; if (x > x1) x1 = x; if (y > y1) y1 = y;
    }
  }
  return { px, max, bbox: px ? [x0, y0, x1, y1] : null };
}

const report = { when: new Date().toISOString(), port: PORT, control: CONTROL || null, lsbMax: LSB_MAX,
  demandMsCeil: DEMAND_MS_CEIL, xlplay: md5(readFileSync(resolve(GAME, 'js', 'xlplay.js'))),
  boardxl: md5(readFileSync(resolve(GAME, 'js', 'boardxl.js'))), casts: {}, failures: [], verdict: null };

let browser = null;
try {
  await up();
  for (const cast of CASTS) {
    browser = await puppeteer.launch({ executablePath: CHROME, headless: false,
      args: ['--window-size=1616,1020', '--force-color-profile=srgb', '--disable-lcd-text', '--no-first-run'],
      defaultViewport: { width: 1600, height: 900, deviceScaleFactor: 1 } });
    const page = (await browser.pages())[0];
    const errs = []; page.on('pageerror', (e) => errs.push(e.message));
    const query = CONTROL === 'shotsync' ? '&shotsync=on'
      : CONTROL === 'demandstick' ? '&demandstick=on' : '';
    await page.goto('http://127.0.0.1:' + PORT + '/boardxl.html?cast=' + cast + '&drawn=on' + query, { waitUntil: 'load' });
    await page.waitForFunction('window.BOARD_XL_READY === true', { timeout: 60000 });
    await page.waitForFunction('window.SwoobahBoardXL.pelletsReady()', { timeout: 60000 });
    await page.waitForFunction('window.SwoobahXLPlay.__artReady().all', { timeout: 120000 });
    await page.waitForFunction('window.SwoobahXLPlay.__warmReady().ghosts > 0', { timeout: 60000 });
    if (cast === 's41') await page.waitForFunction('window.SwoobahXLPlay.__castS41().ready', { timeout: 120000 });
    await sleep(1000);
    await page.evaluate('window.pinDrift(0)');
    await sleep(300);
    if (cast === 's41') {
      await page.evaluate('window.SwoobahXLPlay.__s41DispWarm && window.SwoobahXLPlay.__s41DispWarm(true)');
      await page.waitForFunction('(function(){var c=window.SwoobahXLPlay.__castS41().dispCache;return !c||(c.building===0&&c.queued===0);})()', { timeout: 120000 });
    }
    await page.evaluate('(function(){ var P=window.SwoobahXLPlay; P.startRound(); P.__pinClock(8000); })()');
    await page.waitForFunction('window.SwoobahXLPlay.roundRunning()', { timeout: 15000 });
    await sleep(400);
    await page.evaluate('(function(){ window.__rafReal=window.requestAnimationFrame; window.requestAnimationFrame=function(){return 0;}; })()');
    await sleep(250);

    const keys = {};
    for (const cam of CAMS) for (const f of PICK) {
      const r = await page.evaluate(async (st, camMs, controlRounding) => {
        const B = window.SwoobahBoardXL, P = window.SwoobahXLPlay;
        const cv = document.getElementById('screen');
        const paint = async () => {
          const p = P.__play();
          p.ghosts = JSON.parse(JSON.stringify(st.ghosts)); p.col = st.col; p.row = st.row; p.prog = st.prog;
          p.dir = st.dir; p.want = st.want; p.facing = st.facing; p.walkCells = st.walkCells; p.tik = st.tik;
          P.__pinClock(st.clockMs); B.camClock(camMs);
          const g = cv.getContext('2d');
          if (window.SwoobahXLMobile) window.SwoobahXLMobile.beforeDraw();
          B.draw(g, cv.width, cv.height, { grid: false, gridLava: true, marks: true, t: 0, eaten: P.eatenMask() });
          P.draw(g);
          const bm = await createImageBitmap(cv), sc = document.createElement('canvas');
          sc.width = cv.width; sc.height = cv.height;
          const sg = sc.getContext('2d', { willReadFrequently: true });
          sg.drawImage(bm, 0, 0); bm.close();
          const dat = sg.getImageData(0, 0, cv.width, cv.height), a = new Uint8Array(dat.data.buffer);
          let s = '';
          for (let i = 0; i < a.length; i += 0x8000) s += String.fromCharCode.apply(null, a.subarray(i, i + 0x8000));
          const drawn = [];
          for (let i = 0; i < 4; i++) {
            const x = P.__s41Drawn ? P.__s41Drawn(i) : null;
            drawn.push(x ? { fig: x.figure, clip: x.clip, frame: x.frame, sq: Math.round(x.sq * 100) / 100,
              disp: x.disp ? [x.disp.cellW, x.disp.cellH, !!x.disp.rim] : null } : null);
          }
          return { b64: btoa(s), drawn, w: cv.width, h: cv.height };
        };
        const cached = await paint();
        /* THE DIRECT ARM — same load, same pinned state, cache forced off */
        let patched = null;
        if (controlRounding) {
          /* MUST-FAIL: one rounding difference, in the DIRECT arm only */
          patched = CanvasRenderingContext2D.prototype.drawImage;
          const orig = patched;
          CanvasRenderingContext2D.prototype.drawImage = function (img, a1, a2, a3, a4, a5, a6, a7, a8) {
            if (arguments.length === 9 && a7 < 100) return orig.call(this, img, a1, a2, a3, a4, Math.floor(a5) + 0.5, Math.floor(a6) + 0.5, a7, a8);
            return orig.apply(this, arguments);
          };
        }
        const off = P.__s41DispOff ? P.__s41DispOff(true) : null;
        const direct = await paint();
        if (P.__s41DispOff) P.__s41DispOff(false);
        if (patched) CanvasRenderingContext2D.prototype.drawImage = patched;
        const c = (function () { try { return P.__castS41().dispCache; } catch (e) { return null; } })();
        return { cached, direct, dispOffWorked: off === true,
          census: c ? { built: c.built, builtEver: c.builtEver, building: c.building, queued: c.queued,
            oneShotQueued: c.oneShotQueued, syncBuilds: c.syncBuilds, demandSync: c.demandSync,
            demandFailed: c.demandFailed, demandMsMax: c.demandMsMax, demandCapped: c.demandCapped,
            decodeRejected: c.decodeRejected, scratchBlits: c.scratchBlits, keysCap: c.keysCap,
            inBlit: c.inBlit, inDemandBuild: c.inDemandBuild,
            prewarmKeys: c.prewarmKeys, bucketRatio: c.levers.bucketRatio, totalMb: c.totalMb,
            paintSeq: c.paintSeq } : null };
      }, trace[f], cam, CONTROL === 'rounding');
      const key = 'cam' + cam + '-f' + f;
      const A = Buffer.from(r.cached.b64, 'base64'), Bb = Buffer.from(r.direct.b64, 'base64');
      W = r.cached.w; H = r.cached.h;
      const dd = diffBuf(A, Bb);
      const servedFromRecord = (r.cached.drawn || []).filter((x) => x && x.disp).length;
      const directUsedRecord = (r.direct.drawn || []).filter((x) => x && x.disp).length;
      keys[key] = { px: dd.px, max: dd.max, bbox: dd.bbox, cachedMd5: md5(A), directMd5: md5(Bb),
        servedFromRecord, directUsedRecord, dispOffWorked: r.dispOffWorked,
        cachedDrawn: r.cached.drawn, directDrawn: r.direct.drawn, census: r.census };
      if (dd.max > LSB_MAX) report.failures.push(cast + ' ' + key + ': max |delta| ' + dd.max + ' over ' + dd.px + ' px, bbox ' + JSON.stringify(dd.bbox));
      if (!r.dispOffWorked && cast === 's41') report.failures.push(cast + ' ' + key + ': __s41DispOff hook did not report true — the DIRECT arm is not forced');
      if (directUsedRecord > 0) report.failures.push(cast + ' ' + key + ': the DIRECT arm still used a record (' + directUsedRecord + ')');
      console.log(cast, key, 'px', dd.px, 'max', dd.max, 'cached-records', servedFromRecord, 'direct-records', directUsedRecord);
    }
    const last = keys['cam3750-f89'] || keys[Object.keys(keys).pop()];
    const census = last && last.census;
    const recordKeys = Object.values(keys).filter((k) => k.servedFromRecord > 0).length;
    if (cast === 's41') {
      if (!recordKeys) report.failures.push('s41: no key was served from a record — the agreement test would be vacuous');
      if (census) {
        if (census.demandFailed !== 0) report.failures.push('s41 census: demandFailed ' + census.demandFailed + ' (must be 0)');
        if (census.demandMsMax > DEMAND_MS_CEIL) report.failures.push('s41 census: demandMsMax ' + census.demandMsMax + ' ms > ' + DEMAND_MS_CEIL);
        if (census.syncBuilds !== 0) report.failures.push('s41 census: syncBuilds ' + census.syncBuilds + ' (must be 0)');
        if (census.inBlit !== false) report.failures.push('s41 census: inBlit is ' + census.inBlit + ' between paints — the blit guard was stranded');
        if (census.inDemandBuild !== false) report.failures.push('s41 census: inDemandBuild is ' + census.inDemandBuild + ' between paints — the syncBuilds exemption is stuck and the counter is blind');
        if (!CONTROL && !(census.demandSync > 0)) report.failures.push('s41 census: demandSync 0 — no demanded build ran, so its bounds were not exercised');
      } else report.failures.push('s41: no census');
    }
    if (errs.length) report.failures.push(cast + ': ' + errs.length + ' page error(s): ' + errs.join(' | '));
    report.casts[cast] = { keys, census, errs, recordKeys };
    await browser.close(); browser = null;
  }
  report.verdict = report.failures.length ? 'RED' : 'GREEN';
  writeFileSync(resolve(OUT, 'dispagree' + (CONTROL ? '-control-' + CONTROL : '') + '.json'), JSON.stringify(report, null, 2));
  console.log('--- _probe-dispagree', report.verdict, CONTROL ? '(control=' + CONTROL + ')' : '', '---');
  for (const f of report.failures) console.log('  FAIL', f);
  if (report.verdict === 'RED') process.exitCode = 1;
} finally {
  if (browser) await browser.close().catch(() => {});
  if (srv) srv.kill();
}
