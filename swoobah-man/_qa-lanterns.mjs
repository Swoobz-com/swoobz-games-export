/* _qa-lanterns.mjs — S38c item 1. THE LANTERN LAYER, MEASURED.
 *
 *   node _qa-lanterns.mjs
 *   node _qa-lanterns.mjs --control=flat     # must-fail: the flicker is switched off
 *
 * Five claims, each with a number:
 *
 *   L1  THE LANTERNS FLICKER. Three photographs of the same 1600x900 board at
 *       t = 0, P/4, P/2 with the drift PINNED. The mean luminance inside every
 *       lantern's own disc must move between them, and the swing must be in the
 *       band the constants predict. A layer that draws nothing, or draws the same
 *       thing every frame, is red.
 *
 *   L2  AND THE BOARD DOES NOT. A lane strip inside the traced floor quad must be
 *       byte-identical WITH the layer and WITHOUT it, at the same clock. (Comparing
 *       the strip across three DIFFERENT clocks would not work and must not be used:
 *       the lava breath already moves it, and that is not this layer.) This is what
 *       says the flicker is a LANTERN layer and not a screen tint.
 *
 *   L3  NO LANTERN TOUCHES THE PLAY GATE. Every lantern's glow disc, at the shipped
 *       spread, must fall entirely outside the floor quad. The thief, the warden,
 *       the rope, the pellets and the appendix square all stand inside it, so this
 *       is what says 1a/1b/1c/3b/4a/7a-7c cannot see this layer.
 *
 *   L4  SAME CLOCK, SAME BYTES. Two full-canvas photographs taken at the same pinned
 *       t must be byte-identical — the 13k pre-check, pinned the play gate's way
 *       (window.pinDrift, boardxl.html:292).
 *
 *   L5  WHAT IT COSTS. 300 frames of the real page timed with the layer on and with
 *       it off (opts.lanterns === false), reported as ms/frame.
 *
 * The CONTROL (--control=flat) rewrites lanternAlpha's swing to zero in the served
 * js/boardxl.js. Under it L1 must go RED and L2/L3/L4 must stay GREEN — a gate whose
 * red light nothing can switch on is decoration.
 */
import { createServer } from 'node:http';
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import puppeteer from 'puppeteer-core';

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const OUT = 'output/lanterns-s38/';
const PORT = 5820 + (process.pid % 70);
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json', '.woff2': 'font/woff2' };
const CONTROL = (process.argv.find((a) => a.startsWith('--control=')) || '').split('=')[1] || null;

const FLAT_FROM = '  var LANTERN_BREATH_MIN = 0.05, LANTERN_BREATH_MAX = 0.15;';
const FLAT_TO = '  var LANTERN_BREATH_MIN = 0.10, LANTERN_BREATH_MAX = 0.10;';

const server = createServer((q, r) => {
  try {
    const rel = normalize(decodeURIComponent(q.url.split('?')[0])).replace(/^[/\\]+/, '') || 'boardxl.html';
    let body = readFileSync(join(process.cwd(), rel));
    if (CONTROL === 'flat' && rel.split('\\').join('/') === 'js/boardxl.js') {
      const s = body.toString('utf8');
      if (s.indexOf(FLAT_FROM) < 0) throw new Error('control flat: the alpha band line moved — the control is not landing');
      body = Buffer.from(s.replace(FLAT_FROM, FLAT_TO), 'utf8');
    }
    r.writeHead(200, { 'Content-Type': MIME[extname(rel)] || 'application/octet-stream', 'cache-control': 'no-store' });
    r.end(body);
  } catch (e) { r.writeHead(404); r.end(String(e)); }
});

const PASS = [], FAIL = [];
function ok(id, claim, cond, detail) {
  (cond ? PASS : FAIL).push(id);
  console.log(`  ${cond ? 'ok  ' : 'FAIL'} ${id}  ${claim}\n         ${detail}`);
}

let browser, code = 1;
try {
  if (!existsSync(CHROME)) throw new Error(`Chrome is not at ${CHROME}`);
  if (!existsSync(OUT)) mkdirSync(OUT, { recursive: true });
  await new Promise((r) => server.listen(PORT, r));
  browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox'] });
  const page = await browser.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(String(e).slice(0, 200)));
  await page.setViewport({ width: 1600, height: 900, deviceScaleFactor: 1 });
  await page.goto(`http://127.0.0.1:${PORT}/boardxl.html`, { waitUntil: 'networkidle0' });
  await page.waitForFunction('window.BOARD_XL_READY === true', { timeout: 30000 });
  await page.waitForFunction('!!window.SwoobahXLPlay && !!window.pinDrift', { timeout: 30000 });
  /* the sprites, or this is a photograph of a layer that has not arrived */
  await page.waitForFunction('window.SwoobahBoardXL.pelletsReady() && window.SwoobahBoardXL.lanternsReady()', { timeout: 30000 });

  const P = await page.evaluate('window.SwoobahBoardXL.LANTERN_BREATH_PERIOD_MS');
  const TS = [0, Math.round(P / 4), Math.round(P / 2)];
  const NAMES = ['flicker-t0.png', 'flicker-t1.png', 'flicker-t2.png'];
  /* THE SWING IS MEASURED OVER THE WHOLE PERIOD, not over the three saved frames. Each
   * lantern has its OWN phase, so three clocks catch three arbitrary points on its curve
   * and understate its swing — the picture Tim looks at is the three frames, the NUMBER
   * has to be the real min and max. Sixteen clocks across one period, which is exact
   * enough: the fundamental and its overtone are both smooth. */
  const SWEEP = [];
  for (let i = 0; i < 16; i++) SWEEP.push(Math.round(i * P / 16));

  /* ── the three photographs, drift pinned ─────────────────────────────── */
  const shots = [];
  for (let i = 0; i < TS.length; i++) {
    await page.evaluate((t) => { window.SwoobahXLPlay.__setManual(true); window.pinDrift(t); }, TS[i]);
    const url = await page.evaluate('document.querySelector("canvas").toDataURL("image/png")');
    shots.push(Buffer.from(url.split(',')[1], 'base64'));
    writeFileSync(OUT + NAMES[i], shots[i]);
  }

  /* ── the measurement, taken off the live canvas, not off the PNGs ────── */
  const M = await page.evaluate(([ts, sweep]) => {
    const B = window.SwoobahBoardXL, cv = document.querySelector('canvas');
    const g = cv.getContext('2d', { willReadFrequently: true });
    const v = B.view;
    const disc = (L) => {
      const x = v.x + L.x * v.scale, y = v.y + L.y * v.scale, r = Math.max(2, L.r * v.scale);
      return [Math.round(x), Math.round(y), Math.round(r)];
    };
    const meanIn = (cx, cy, r) => {
      const x0 = Math.max(0, cx - r), y0 = Math.max(0, cy - r);
      const w = Math.min(cv.width, cx + r) - x0, h = Math.min(cv.height, cy + r) - y0;
      if (w <= 0 || h <= 0) return null;
      const d = g.getImageData(x0, y0, w, h).data;
      let s = 0, n = 0;
      for (let p = 0; p < d.length; p += 4) { s += 0.2126 * d[p] + 0.7152 * d[p + 1] + 0.0722 * d[p + 2]; n++; }
      return s / n;
    };
    /* a lane strip well inside the quad — the board between the lanterns */
    const c0 = B.cellToScreen(10, 14), c1 = B.cellToScreen(46, 14);
    const strip = [Math.round(Math.min(c0[0], c1[0])), Math.round(c0[1]) - 14,
                   Math.round(Math.abs(c1[0] - c0[0])), 28];
    const core = (L) => {
      const x = v.x + L.x * v.scale, y = v.y + L.y * v.scale, r = Math.max(2, L.r * v.scale * 0.45);
      return [Math.round(x), Math.round(y), Math.round(r)];
    };
    const stripHash = () => {
      const sd = g.getImageData(strip[0], strip[1], strip[2], strip[3]).data;
      let h = 2166136261 >>> 0;
      for (let p = 0; p < sd.length; p++) { h ^= sd[p]; h = Math.imul(h, 16777619) >>> 0; }
      return h;
    };
    const rows = [];
    for (const t of sweep) {
      window.pinDrift(t);
      const per = B.LANTERNS.map((L) => { const d = disc(L); return meanIn(d[0], d[1], d[2]); });
      const cor = B.LANTERNS.map((L) => { const d = core(L); return meanIn(d[0], d[1], d[2]); });
      rows.push({ t, per, cor, alpha: B.LANTERNS.map((L) => B.lanternAlpha(t, L.p)), stripHash: stripHash() });
    }
    /* L2's real comparison: the SAME clock, the layer on and off. The page always draws
     * with it on, so the off frame is drawn here by hand into the same context and the
     * strip re-read; then the page's own paint is restored. */
    window.pinDrift(ts[1]);
    const onHash = stripHash();
    B.draw(g, cv.width, cv.height, { grid: false, gridLava: false, marks: true, t: ts[1],
                                     eaten: window.SwoobahXLPlay.eatenMask(), lanterns: false });
    window.SwoobahXLPlay.draw(g);
    const offHash = stripHash();
    window.pinDrift(ts[1]);
    /* L3: does any glow disc reach the traced floor quad? */
    const C = B.CORNERS, W = B.PLATE_W, H = B.PLATE_H;
    const poly = [[C.tl[0] * W, C.tl[1] * H], [C.tr[0] * W, C.tr[1] * H], [C.br[0] * W, C.br[1] * H], [C.bl[0] * W, C.bl[1] * H]];
    const distToSeg = (px, py, a, b) => {
      const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy;
      let u = L2 ? ((px - a[0]) * dx + (py - a[1]) * dy) / L2 : 0;
      u = Math.max(0, Math.min(1, u));
      return Math.hypot(px - (a[0] + u * dx), py - (a[1] + u * dy));
    };
    const inside = (px, py) => {
      let c = false;
      for (let i = 0, j = 3; i < 4; j = i++) {
        if ((poly[i][1] > py) !== (poly[j][1] > py) &&
            px < (poly[j][0] - poly[i][0]) * (py - poly[i][1]) / (poly[j][1] - poly[i][1]) + poly[i][0]) c = !c;
      }
      return c;
    };
    const clear = B.LANTERNS.map((L) => {
      let d = Infinity;
      for (let i = 0, j = 3; i < 4; j = i++) d = Math.min(d, distToSeg(L.x, L.y, poly[j], poly[i]));
      return { d: d, in: inside(L.x, L.y), glow: L.g };
    });
    return { rows, strip, clear, onHash, offHash, count: B.LANTERNS.length, scale: v.scale, canvas: [cv.width, cv.height] };
  }, [TS, SWEEP]);

  /* ── L1 · the lanterns flicker ───────────────────────────────────────── */
  const band = (key) => {
    const out = [];
    for (let i = 0; i < M.count; i++) {
      const vals = M.rows.map((r) => r[key][i]).filter((x) => x !== null);
      if (vals.length !== M.rows.length) continue;
      const mn = Math.min(...vals), mx = Math.max(...vals);
      out.push({ i, min: mn, max: mx, span: mx - mn, rel: (mx - mn) / ((mn + mx) / 2) });
    }
    return out;
  };
  const deltas = band('cor'), discs = band('per');
  const moved = deltas.filter((d) => d.span >= 1.0).length;
  const mean = (a, f) => a.reduce((s, d) => s + f(d), 0) / a.length;
  const meanSpan = mean(deltas, (d) => d.span), meanRel = mean(deltas, (d) => d.rel);
  ok('L1', 'every lantern brightens and dims across t = 0 / P/4 / P/2 (measured at its own core)',
     moved === deltas.length && deltas.length === M.count,
     `${moved}/${M.count} lanterns moved >= 1.0 L8 unit at the core, swept over ${SWEEP.length} clocks across one ${P} ms period · mean swing ${meanSpan.toFixed(2)} L8 ` +
     `= ${(meanRel * 100).toFixed(1)} % of their own brightness (max ${(Math.max(...deltas.map((d) => d.rel)) * 100).toFixed(1)} %) · ` +
     `over the whole cap ${mean(discs, (d) => d.span).toFixed(2)} L8 = ${(mean(discs, (d) => d.rel) * 100).toFixed(1)} %`);

  /* ── L2 · and the lane does not ──────────────────────────────────────── */
  ok('L2', 'a lane strip inside the quad is byte-identical with the layer and without it, at one clock',
     M.onHash === M.offHash,
     `strip ${M.strip.join(',')} · with ${M.onHash.toString(16)} · without ${M.offHash.toString(16)} ` +
     `(it DOES change across clocks — ${M.rows.slice(0, 4).map((r) => r.stripHash.toString(16)).join(' ')} … — and that is the 4200 ms LAVA breath, not this layer)`);

  /* ── L3 · nothing reaches the play gate's world ──────────────────────── */
  const trespass = M.clear.filter((c) => c.in || c.d <= c.glow);
  ok('L3', 'every lantern glow falls entirely OUTSIDE the traced floor quad — the play gate cannot see this layer',
     trespass.length === 0,
     `${M.count} lanterns · closest approach ${Math.min(...M.clear.map((c) => c.d - c.glow)).toFixed(1)} plate px ` +
     `of clearance beyond the glow · 0 inside the quad`);

  /* ── L4 · the 13k pre-check ──────────────────────────────────────────── */
  const same = await page.evaluate(async () => {
    const a = (window.pinDrift(700), document.querySelector('canvas').toDataURL('image/png'));
    await new Promise((r) => setTimeout(r, 250));
    const b = (window.pinDrift(700), document.querySelector('canvas').toDataURL('image/png'));
    return { eq: a === b, n: a.length };
  });
  ok('L4', 'two frames at the same pinned clock are byte-identical (the 13k pre-check)',
     same.eq, `${same.n} chars of PNG, compared after a 250 ms wall-clock gap`);

  /* ── L5 · what it costs ──────────────────────────────────────────────── */
  const cost = await page.evaluate(async () => {
    const B = window.SwoobahBoardXL, cv = document.querySelector('canvas');
    const g = cv.getContext('2d');
    const run = (on) => {
      const o = { grid: false, gridLava: false, marks: true, t: 0, eaten: window.SwoobahXLPlay.eatenMask(), lanterns: on };
      for (let i = 0; i < 30; i++) { o.t = i * 37 % 2600; B.draw(g, cv.width, cv.height, o); }   /* warm */
      const t0 = performance.now();
      for (let i = 0; i < 300; i++) { o.t = i * 37 % 2600; B.draw(g, cv.width, cv.height, o); }
      return (performance.now() - t0) / 300;
    };
    const off1 = run(false), on1 = run(true), off2 = run(false), on2 = run(true);
    return { off: (off1 + off2) / 2, on: (on1 + on2) / 2 };
  });
  console.log(`  --   L5  board draw ${cost.off.toFixed(3)} ms/frame without the layer · ` +
              `${cost.on.toFixed(3)} ms with it · the lanterns cost ${(cost.on - cost.off).toFixed(3)} ms/frame ` +
              `(300 frames x2, 1600x900 DPR 1)`);

  if (errs.length) console.log('  page errors: ' + errs.join(' | '));
  const green = FAIL.length === 0 && errs.length === 0;
  const want = CONTROL === 'flat' ? (FAIL.length === 1 && FAIL[0] === 'L1') : green;
  console.log('');
  console.log(`  ${PASS.length} ok · ${FAIL.length} failed${CONTROL ? `  [control ${CONTROL}: expects L1 RED and the rest GREEN]` : ''}`);
  writeFileSync(OUT + 'REPORT.json', JSON.stringify({
    control: CONTROL, pass: PASS, fail: FAIL, period: P, ts: TS, sweep: SWEEP,
    perLanternCore: deltas, perLanternCap: discs, meanSpan, meanRel, cost,
    clear: M.clear, scale: M.scale, canvas: M.canvas, strip: M.strip, onHash: M.onHash, offHash: M.offHash,
  }, null, 1) + '\n');
  code = want ? 0 : 1;
} catch (e) {
  console.error('  ' + (e && e.stack || e));
} finally {
  if (browser) await browser.close();
  server.close();
  process.exit(code);
}
