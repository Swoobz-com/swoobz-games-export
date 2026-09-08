/* _qa-blink.mjs -- S38c item 3. THE BLINK, MEASURED.
 *
 *   node _qa-blink.mjs
 *   node _qa-blink.mjs --control=never   # must-fail: the lid never closes  -> K1 red
 *   node _qa-blink.mjs --control=sync    # must-fail: all four on one phase -> K2 red
 *
 * Tim: "Knipperen 0,12 s elke 3-5 s, vaste offset per character."
 *
 *   K1  BLINKS HAPPEN, AND THEY ARE SEEN. Each ghost's eye region on the LIVE canvas changes
 *       between an open instant and its own closed instant, and the sclera's bright ink
 *       collapses when it is closed. A schedule nobody can photograph is not a blink.
 *   K2  NO TWO BLINK TOGETHER. Over a swept clock, no two ghosts are ever closed on the same
 *       frame, and the smallest gap between two closed windows matches the arithmetic the
 *       constants predict (gcd lattice: 0.20 s).
 *   K3  0.12 s CLOSED, EVERY 3-5 s. Each ghost's measured closed run and its period, off the
 *       swept clock, not off the constants.
 *   K4  A CLIP STANDS THE BLINK DOWN. With a clip playing the lid is not drawn -- the head has
 *       moved and a lid at the walk's eye position would be a defect.
 *   K5  PURE FUNCTION OF THE CLOCK. Same pinned clock twice -> byte-identical canvas.
 *
 * A capture strip per ghost (open / closed / open) is written to output/blink-s38/.
 */
import { createServer } from 'node:http';
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import puppeteer from 'puppeteer-core';

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const OUT = 'output/blink-s38/';
const PORT = 5640 + (process.pid % 70);
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json', '.woff2': 'font/woff2' };
const CONTROL = (process.argv.find((a) => a.startsWith('--control=')) || '').split('=')[1] || null;

const SWAPS = {
  never: ['  var BLINK_CLOSED_MS = 120;', '  var BLINK_CLOSED_MS = 0;'],
  sync: ['  var BLINK_OFFSET_MS = [0, 400, 800, 200];', '  var BLINK_OFFSET_MS = [0, 0, 0, 0];'],
};

const server = createServer((q, r) => {
  try {
    const rel = normalize(decodeURIComponent(q.url.split('?')[0])).replace(/^[/\\]+/, '') || 'boardxl.html';
    let body = readFileSync(join(process.cwd(), rel));
    if (CONTROL && rel.split('\\').join('/') === 'js/xlplay.js') {
      const sw = SWAPS[CONTROL];
      if (!sw) throw new Error('unknown control ' + CONTROL);
      const s = body.toString('utf8');
      if (s.indexOf(sw[0]) < 0) throw new Error('control ' + CONTROL + ': the line moved - the control is not landing');
      body = Buffer.from(s.replace(sw[0], sw[1]), 'utf8');
    }
    r.writeHead(200, { 'Content-Type': MIME[extname(rel)] || 'application/octet-stream', 'cache-control': 'no-store' });
    r.end(body);
  } catch (e) { r.writeHead(404); r.end(String(e)); }
});

const PASS = [], FAIL = [];
function ok(id, claim, cond, detail) {
  (cond ? PASS : FAIL).push(id);
  console.log('  ' + (cond ? 'ok  ' : 'FAIL') + ' ' + id + '  ' + claim + '\n         ' + detail);
}

let browser, code = 1;
try {
  if (!existsSync(CHROME)) throw new Error('Chrome is not at ' + CHROME);
  if (!existsSync(OUT)) mkdirSync(OUT, { recursive: true });
  await new Promise((r) => server.listen(PORT, r));
  browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox'] });
  const page = await browser.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(String(e).slice(0, 200)));
  await page.setViewport({ width: 1600, height: 900, deviceScaleFactor: 1 });
  await page.goto('http://127.0.0.1:' + PORT + '/boardxl.html', { waitUntil: 'networkidle0' });
  await page.waitForFunction('window.BOARD_XL_READY === true', { timeout: 30000 });
  await page.waitForFunction('!!window.SwoobahXLPlay && !!window.SwoobahXLPlay.__blink', { timeout: 30000 });
  await page.waitForFunction('window.SwoobahXLPlay.__artReady().all === true', { timeout: 40000 });

  const meta = await page.evaluate(function () {
    const P = window.SwoobahXLPlay;
    P.__setManual(true); window.pinDrift(0);
    return P.__blink();
  });

  /* ── the sweep: 1 ms steps over 12 s, which contains at least two blinks of every ghost.
   * EVERY CLOCK HERE IS ABSOLUTE, and that is load-bearing: the ghosts keep the page's rAF
   * loop alive, so play.clockMs advances between two page.evaluate calls. A schedule measured
   * relative to "clockMs when this evaluate started" is measured against a moving zero, and
   * the closed instants it hands the next block are open by the time it runs. */
  const SWEEP_MS = 12000;
  const sweep = await page.evaluate(function (N) {
    const P = window.SwoobahXLPlay, play = P.__play();
    const rows = [];
    for (let t = 0; t < N; t++) { play.clockMs = t; rows.push(P.__blink().closed.map(Number)); }
    return rows;
  }, SWEEP_MS);

  const N = meta.colours.length;
  const runs = [];                    // per ghost: [[start,end), ...]
  for (let i = 0; i < N; i++) {
    const r = [];
    let open = 0;
    for (let t = 0; t < sweep.length; t++) {
      if (sweep[t][i] && !open) { r.push([t, t]); open = 1; }
      else if (sweep[t][i]) r[r.length - 1][1] = t;
      else open = 0;
    }
    runs.push(r);
  }

  /* ── K1 · the lid is on the canvas, not just in the schedule ─────────── */
  /* A ghost with no closed run at all never reaches the pixel read: that IS the failure,
   * and it must be reported rather than crash the harness -- the `never` control makes it. */
  const noRuns = runs.map((r, k) => (r.length ? null : meta.colours[k])).filter(Boolean);
  const seen = noRuns.length ? [] : await page.evaluate(function (args) {
    const [runs, base0] = args;
    const P = window.SwoobahXLPlay, B = window.SwoobahBoardXL;
    const cv = document.querySelector('canvas');
    const g = cv.getContext('2d', { willReadFrequently: true });
    const play = P.__play();
    const out = [];
    for (let i = 0; i < runs.length; i++) {
      const run = runs[i][1] || runs[i][0];            /* absolute ms, from the sweep */
      const closedAt = Math.round((run[0] + run[1]) / 2);
      const openAt = closedAt + 600;
      /* the ghost's own drawn box, from the layer's own geometry */
      const box = (t) => { play.clockMs = t; P.repaint(); return P.__ghostRect(i); };
      const bo = box(openAt);
      const readBright = (b) => {
        const x = Math.max(0, Math.round(b[0])), y = Math.max(0, Math.round(b[1]));
        const w = Math.min(cv.width - x, Math.round(b[2])), h = Math.min(cv.height - y, Math.round(b[3]));
        if (w <= 0 || h <= 0) return { bright: 0, sum: 0, n: 0 };
        const d = g.getImageData(x, y, w, h).data;
        let bright = 0, sum = 0, n = 0;
        for (let p = 0; p < d.length; p += 4) {
          if (d[p + 3] === 0) continue;
          const L = 0.2126 * d[p] + 0.7152 * d[p + 1] + 0.0722 * d[p + 2];
          if (L > 170) bright++;
          sum += L; n++;
        }
        return { bright: bright, sum: sum, n: n };
      };
      /* the eye HALF of the sprite box -- the top 45 %, where every stencilled eye lives */
      const eyeHalf = (b) => [b[0], b[1], b[2], b[3] * 0.45];
      box(openAt); const o = readBright(eyeHalf(bo));
      const openClosedFlag = P.__blink().closed[i];
      box(closedAt); const c = readBright(eyeHalf(bo));
      const closedFlag = P.__blink().closed[i];
      out.push({ i: i, openAt: openAt, closedAt: closedAt, flags: [openClosedFlag, closedFlag],
                 openBright: o.bright, closedBright: c.bright,
                 openMean: o.n ? o.sum / o.n : 0, closedMean: c.n ? c.sum / c.n : 0 });
    }
    P.repaint();
    return out;
  }, [runs, 0]);

  ok('K1', 'every ghost is visibly closed on the canvas at its own closed instant (bright eye ink collapses)',
     noRuns.length === 0 && seen.length === N &&
     seen.every((s) => s.openBright > 0 && s.closedBright < s.openBright * 0.55 &&
                       s.flags[0] === false && s.flags[1] === true),
     noRuns.length
       ? 'NEVER CLOSES: ' + noRuns.join(', ') + ' have no closed instant in ' + (SWEEP_MS / 1000) + ' s of swept clock'
       : seen.map((s, k) => meta.colours[k] + ' ' + s.openBright + '->' + s.closedBright + ' px').join(' | ') +
         '  (bright = L > 170 in the sprite own top 45 %)');

  /* ── K2 · no two closed at once, and the gap matches the arithmetic ──── */
  let together = 0;
  for (let t = 0; t < sweep.length; t++) {
    let n = 0;
    for (let i = 0; i < N; i++) n += sweep[t][i];
    if (n > 1) together++;
  }
  let minGap = Infinity, who = null;
  for (let a = 0; a < N; a++) for (let b = a + 1; b < N; b++) {
    for (const ra of runs[a]) for (const rb of runs[b]) {
      const gap = ra[1] < rb[0] ? rb[0] - ra[1] : (rb[1] < ra[0] ? ra[0] - rb[1] : 0);
      if (gap < minGap) { minGap = gap; who = meta.colours[a] + '/' + meta.colours[b]; }
    }
  }
  ok('K2', 'no two ghosts are ever closed on the same frame',
     together === 0 && minGap >= 60,
     together + ' of ' + sweep.length + ' swept ms have two lids down · closest two closed windows ' +
     who + ' ' + minGap + ' ms apart (the gcd lattice predicts 200 ms between STARTS, i.e. ' +
     (200 - meta.closedMs) + ' ms of clear air; measured over ' + (SWEEP_MS / 1000) + ' s)');

  /* ── K3 · 0.12 s closed, every 3-5 s ─────────────────────────────────── */
  const lens = runs.map((r) => r.map((x) => x[1] - x[0] + 1));
  const pers = runs.map((r) => r.slice(1).map((x, k) => x[0] - r[k][0]));
  ok('K3', 'each closure is 0.12 s and each ghost blinks once every 3-5 s',
     lens.every((L) => L.every((v) => v === meta.closedMs)) &&
     pers.every((P) => P.every((v) => v >= 3000 && v <= 5000)),
     meta.colours.map((c, i) => c + ' ' + lens[i][0] + ' ms x' + runs[i].length + ' @ ' +
       (pers[i][0] || meta.periodMs[i]) + ' ms').join(' | '));

  /* ── K4 · a clip stands the blink down ───────────────────────────────── */
  const srcGuard = readFileSync('js/xlplay.js', 'utf8');
  const guardLine = 'if (ghostBlinkClosed(i, play.clockMs)) drawGhostLids(';
  const insideNoClip = /if \(!cl\) \{[\s\S]{0,900}?if \(ghostBlinkClosed\(i, play\.clockMs\)\) drawGhostLids\(/.test(srcGuard);
  ok('K4', 'the lid is drawn only when NO clip is playing (a clip moves the head; a walk-position lid would be a defect)',
     srcGuard.indexOf(guardLine) > 0 && insideNoClip,
     'the call sits inside drawGhosts\'s `if (!cl)` branch, the same guard the lava bounce uses');

  /* ── K5 · pure function of the clock ─────────────────────────────────── */
  const same = await page.evaluate(async function () {
    const P = window.SwoobahXLPlay, play = P.__play();
    const at = (t) => { play.clockMs = t; P.repaint(); return document.querySelector('canvas').toDataURL('image/png'); };
    const a = at(2000);
    await new Promise((r) => setTimeout(r, 250));
    const b = at(2000);
    const c = at(2060);
    return { eq: a === b, moved: a !== c, n: a.length };
  });
  ok('K5', 'the whole picture is a pure function of the clock — same clock twice, byte-identical',
     same.eq && same.moved, same.n + ' chars of PNG · identical at the same clock: ' + same.eq +
     ' · differs 60 ms later: ' + same.moved);

  /* ── the capture strips: open / closed / open, per ghost ─────────────── */
  if (!CONTROL) {
    const strips = noRuns.length ? [] : await page.evaluate(function (runs) {
      const P = window.SwoobahXLPlay, cv = document.querySelector('canvas');
      const play = P.__play(), out = [];
      for (let i = 0; i < runs.length; i++) {
        const run = runs[i][1] || runs[i][0];          /* absolute ms */
        const mid = Math.round((run[0] + run[1]) / 2);
        const ts = [mid - 400, mid, mid + 400];
        const pngs = [];
        const closedFlags = [];
        let rect = null;
        for (const t of ts) {
          play.clockMs = t; P.repaint();
          closedFlags.push(P.__blink().closed[i]);
          const r = P.__ghostRect(i);
          if (!rect) rect = r;
          const pad = rect[2] * 0.25;
          const x = Math.max(0, Math.round(rect[0] - pad)), y = Math.max(0, Math.round(rect[1] - pad));
          const w = Math.min(cv.width - x, Math.round(rect[2] + 2 * pad)), h = Math.min(cv.height - y, Math.round(rect[3] + 2 * pad));
          const c = document.createElement('canvas');
          c.width = w * 4; c.height = h * 4;
          const k = c.getContext('2d'); k.imageSmoothingEnabled = false;
          k.drawImage(cv, x, y, w, h, 0, 0, w * 4, h * 4);
          pngs.push(c.toDataURL('image/png'));
        }
        out.push({ i: i, ts: ts, pngs: pngs, closedFlags: closedFlags, rect: rect });
      }
      return out;
    }, runs);
    for (const s of strips) {
      s.pngs.forEach((p, k) => writeFileSync(OUT + 'blink-' + meta.colours[s.i] + '-' + ['open', 'closed', 'open2'][k] + '.png',
                                             Buffer.from(p.split(',')[1], 'base64')));
    }
    strips.forEach((s) => console.log('   strip ' + meta.colours[s.i] + ' ts ' + s.ts.join('/') + ' closed ' + s.closedFlags.join('/') + ' rect ' + s.rect.map((v) => v.toFixed(1)).join(',')));
    console.log('  strips -> ' + OUT + 'blink-<colour>-{open,closed,open2}.png');
  }

  if (errs.length) console.log('  page errors: ' + errs.join(' | '));
  const green = FAIL.length === 0 && errs.length === 0;
  const want = CONTROL === 'never' ? (FAIL.length === 1 && FAIL[0] === 'K1')
    : CONTROL === 'sync' ? (FAIL.indexOf('K2') >= 0)
      : green;
  console.log('');
  console.log('  ' + PASS.length + ' ok · ' + FAIL.length + ' failed' +
    (CONTROL ? '  [control ' + CONTROL + ': expects ' + (CONTROL === 'never' ? 'K1' : 'K2') + ' RED]' : ''));
  writeFileSync(OUT + 'REPORT.json', JSON.stringify({
    control: CONTROL, pass: PASS, fail: FAIL, meta: meta, seen: seen,
    runsMs: runs, closedLens: lens, periodsMs: pers, together: together, minGapMs: minGap, sweepMs: SWEEP_MS,
  }, null, 1) + '\n');
  code = want ? 0 : 1;
} catch (e) {
  console.error('  ' + (e && e.stack || e));
} finally {
  if (browser) await browser.close();
  server.close();
  process.exit(code);
}
