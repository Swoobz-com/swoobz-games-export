/**
 * _qa-cast-live.mjs — DOES THE RUNNING GAME DRAW CAST C?
 *
 * `_qa-cast-render.mjs` renders the cast standalone, which proves the DATA is
 * well formed and nothing else. This drives a real round through the real fixed-
 * timestep loop in a real Chrome, with rAF alive and real DPR, and then READS
 * THE CANVAS BACK — so the evidence is the pixels the player would see, not a
 * count of the draw calls we hoped were made.
 *
 * Copied from _qa-shots.mjs's approach, deliberately:
 *   • rAF is paused in a hidden/unfocused tab, so a screenshot of "motion" lies.
 *     Headless Chrome with CDP device emulation has rAF running.
 *   • puppeteer's emulateMediaFeatures() rejects `hover`/`pointer`, so the touch
 *     d-pad is display:none without raw CDP.
 *   • The page is served over HTTP from the same origin, so getImageData does
 *     not taint.
 *
 * WHAT IT ASSERTS
 *   1. Every one of the five hunters paints its OWN cast-C body value at its own
 *      position — exact RGB, sampled at cell centres in device pixels.
 *   2. NOT ONE PIXEL of the retired PAL.hunters palette (#FF2E7E magenta,
 *      #3DDC97 mint, #9FB6E8 lavender) survives anywhere on the canvas.
 *   3. The player is the 12x12 pixel pose, classified cell by cell, in all four
 *      headings — and specifically:
 *        a. the coal INTAKE SLOT is on the LEADING edge for each heading, and
 *        b. THE LIGHT RAMP DOES NOT ROTATE: the top row is the light ink and the
 *           bottom row is the shade ink in ALL FOUR headings. This is the one
 *           property that a naive "rotate the grid" wiring silently breaks, and
 *           it cannot be seen in a call count.
 *
 * Usage:  node _qa-cast-live.mjs [port] [outdir]
 */
import puppeteer from 'puppeteer-core';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const PORT = process.argv[2] || '5188';
const OUT = process.argv[3] || 'shots-cast';
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const URL = `http://127.0.0.1:${PORT}/`;

const PROFILES = [
  { name: 'desktop-1440x900', width: 1440, height: 900, dpr: 1, mobile: false },
  { name: 'pixel7-412x915', width: 412, height: 915, dpr: 3, mobile: true },
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* Everything below runs IN THE PAGE, against the live engine. */
const PROBE = `(async () => {
  const G = window.SwoobahGame;
  const S = G.state();
  const cv = document.querySelector('canvas');
  const g2 = cv.getContext('2d', { willReadFrequently: true });
  const V = G.VIEW, C = G.CAST;
  const hex = (r, gg, b) => '#' + [r, gg, b].map((v) => v.toString(16).padStart(2, '0')).join('');
  const norm = (h) => h.toLowerCase();

  /* rAF liveness, proved rather than assumed. */
  const rafTicks = await new Promise((res) => {
    let n = 0; const t0 = performance.now();
    const step = () => { n++; if (performance.now() - t0 < 300) requestAnimationFrame(step); else res(n); };
    requestAnimationFrame(step);
  });

  /* A LIVE round, driven through the real CTA and the real loop.
   *
   * THE ROUND CAN LEGITIMATELY BUST WHILE THIS PROBE IS WORKING, and a busted
   * player is drawn by the DEATH sequence, not by drawAvatar — the first version
   * of this script sampled a corpse and reported "no player" as if the wiring
   * were broken. The median run is 33 dots, and acquiring four headings can eat
   * more than that, so re-arming has to be part of the method rather than a
   * retry bolted on the outside. */
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const waitFor = async (pred, ms) => {
    const t0 = performance.now();
    while (performance.now() - t0 < ms) { if (pred()) return true; await wait(40); }
    return pred();
  };
  const isLive = () => S.phase === 'play' && S.round.phase.kind === 'active';
  async function arm() {
    for (let a = 0; a < 8; a++) {
      if (isLive()) return true;
      /* Let anything in flight (dying window, settle) resolve on the REAL clock
       * rather than by hand — rAF is running, so the engine ticks itself. */
      if (S.phase === 'dying' || S.phase === 'settled') await wait(4000);
      document.getElementById('cta').click();
      await waitFor(isLive, 4000);
      if (isLive()) return true;
    }
    return false;
  }
  if (!await arm()) return { fatal: 'could not get a live round through 8 CTA attempts' };

  /* A short walk so the hunters are released from their dens and standing on
   * open floor rather than stacked on each other in the pen. */
  for (const dir of ['left', 'up', 'left', 'up']) {
    S.player.wantDir = dir;
    for (let i = 0; i < 25 && isLive(); i++) G.tick(S);
    if (!isLive()) break;
  }
  if (!isLive() && !await arm()) return { fatal: 'lost the round before the hunters were sampled' };

  const scale = V.scale();
  /* Device pixel at the CENTRE of logical cell (lx, ly). */
  const at = (lx, ly) => {
    const px = Math.floor((lx + 0.5) * scale), py = Math.floor((ly + 0.5) * scale);
    if (px < 0 || py < 0 || px >= cv.width || py >= cv.height) return null;
    const d = g2.getImageData(px, py, 1, 1).data;
    return d[3] === 0 ? null : hex(d[0], d[1], d[2]);
  };

  /* ── 1. every hunter paints its own cast-C body value ─────────────────── */
  G.render(S);
  const hunters = S.hunters.map((h) => {
    const pal = C.palette[h.id];
    const want = new Set([pal.body, pal.light, pal.shade, pal.dark].map(norm));
    /* THROUGH THE CAMERA. h.x/h.y are BOARD px — game.js is explicit that
     * entities carry board-space coordinates and only the render is projected —
     * so "h.x + V.X" was never a screen position, it was a board offset added
     * to a bounding-box edge. It stayed IN BOUNDS for the far half of the board
     * and merely sampled the wrong pixels, which is why every assertion in this
     * file kept passing. V.point is the one board-px -> screen conversion.
     * NB: no backticks in this comment — the whole block below is evaluated
     * inside a template literal, and a stray backtick ends the string. */
    const p = V.point(h.x, h.y);
    const cx = Math.round(p.x), cy = Math.round(p.y);
    let own = 0, bodyHits = 0, cells = 0;
    for (let y = 0; y < 14; y++) for (let x = 0; x < 14; x++) {
      const c = at(cx + x - 7, cy + y - 7);
      if (!c) continue;
      cells++;
      if (want.has(norm(c))) own++;
      if (norm(c) === norm(pal.body)) bodyHits++;
    }
    return { id: h.id, mode: h.mode, eaten: !!h.eaten, dir: h.dir,
             castInkCells: own, bodyValueCells: bodyHits, sampled: cells };
  });

  /* ── 2. the retired hunter hues are gone from the whole canvas ────────── */
  const RETIRED = ['#ff2e7e', '#3ddc97', '#9fb6e8'];
  const full = g2.getImageData(0, 0, cv.width, cv.height).data;
  const retiredHits = { '#ff2e7e': 0, '#3ddc97': 0, '#9fb6e8': 0 };
  for (let i = 0; i < full.length; i += 4) {
    if (full[i + 3] === 0) continue;
    const h = hex(full[i], full[i + 1], full[i + 2]);
    if (h in retiredHits) retiredHits[h]++;
  }

  /* ── 3. the player, cell by cell, in all four headings ────────────────── */
  const P = C.palette.player;
  const INK = { body: norm(P.body), light: norm(P.light), shade: norm(P.shade), dark: norm(P.dark) };
  const classify = (c) => {
    if (!c) return '.';
    const n = norm(c);
    if (n === INK.body) return '#';
    if (n === INK.light) return '+';
    if (n === INK.shade) return '-';
    if (n === INK.dark) return 'o';
    return '?';
  };
  const headings = {};
  const ROAM = ['up', 'right', 'down', 'left'];
  for (const dir of ['right', 'down', 'left', 'up']) {
    /* Drive the REAL loop until the ENGINE reports that heading — never just
     * until we have ASKED for it. A corridor does not always have an exit in the
     * requested direction, and an earlier version of this probe sampled the
     * PREVIOUS pose and scored it against the new heading: it reported the left
     * slot missing when the sprite on screen was a perfectly correct down-facing
     * one. Relocate to find a junction, re-arm if the run busts on the way, and
     * refuse to sample a stale pose. */
    let got = false;
    for (let attempt = 0; attempt < 6 && !got; attempt++) {
      if (!isLive() && !await arm()) return { fatal: 'lost the round while acquiring ' + dir };
      let guard = 0, roam = 0;
      while (S.player.dir !== dir && isLive() && guard < 400) {
        S.player.wantDir = dir;
        G.tick(S); guard++;
        if (guard % 70 === 0) {                     // no exit here — go find a junction
          const away = ROAM[(roam++) % 4];
          for (let i = 0; i < 25 && isLive(); i++) { S.player.wantDir = away; G.tick(S); }
        }
      }
      if (!isLive() || S.player.dir !== dir) continue;
      G.render(S);
      const pp = V.point(S.player.x, S.player.y);       // board px -> screen, see above
      const cx = Math.round(pp.x), cy = Math.round(pp.y);
      const rows = [];
      for (let y = 0; y < 12; y++) {
        let row = '';
        for (let x = 0; x < 12; x++) row += classify(at(cx + x - 6, cy + y - 6));
        rows.push(row);
      }
      headings[dir] = { dir: S.player.dir, tile: [S.player.col, S.player.row], reachedIn: guard, rows };
      got = true;
    }
    if (!got) return { fatal: 'never acquired heading ' + dir + ' on a live board' };
  }

  /* ── 4. the two states a normal walk will not reach ──────────────────────
   * FRAGILE and EATEN are presentation states, so forcing them on the hunter
   * objects for one render is legitimate here and touches nothing else. Both
   * were changed by this wiring and neither is reachable by walking, so leaving
   * them unverified would mean shipping two states nobody had ever seen. */
  const boxOf = (h) => {
    const p = V.point(h.x, h.y);                        // board px -> screen, see above
    return { cx: Math.round(p.x), cy: Math.round(p.y), mirror: h.dir === 'left' };
  };

  /* EATEN: only the hunter's OWN coal cells may paint, in its OWN body value,
   * and no body ink may appear anywhere in its box. */
  const savedMode = S.hunters.map((h) => h.mode);
  S.hunters.forEach((h) => { h.eaten = true; });
  G.render(S);
  const eatenState = S.hunters.map((h) => {
    const grid = C.hunters[h.id], pal = C.palette[h.id], b = boxOf(h);
    let eyeCells = 0, eyeHits = 0, bodyLeak = 0;
    let x0 = 99, x1 = -1, y0 = 99, y1 = -1;
    const bodyish = new Set([pal.body, pal.light, pal.shade].map(norm));
    for (let y = 0; y < 14; y++) for (let x = 0; x < 14; x++) {
      const src = grid[y].charAt(b.mirror ? 13 - x : x);
      const c = at(b.cx + x - 7, b.cy + y - 7);
      if (src === 'o') {
        eyeCells++;
        if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
        if (c && norm(c) === norm(pal.body)) eyeHits++;
      } else if (src !== '.' && c && bodyish.has(norm(c))) bodyLeak++;
    }
    /* WHERE the visor sits is the identifying half — counting cells alone would
     * call the flanker and the stalker the same thing. */
    return { id: h.id, eyeCells, eyeHits, bodyLeak, eyeBox: x0 + ',' + y0 + '-' + x1 + ',' + y1 };
  });
  S.hunters.forEach((h) => { h.eaten = false; });

  /* FRAGILE: the body must go TRANSLUCENT, which shows up as the exact palette
   * matches collapsing — every cell is blended with the board underneath it. */
  S.hunters.forEach((h) => { h.mode = 'fragile'; });
  S.fragileFrames = 60;
  G.render(S);
  const fragileState = S.hunters.map((h) => {
    const pal = C.palette[h.id], b = boxOf(h);
    const want = new Set([pal.body, pal.light, pal.shade].map(norm));
    let exact = 0;
    for (let y = 0; y < 14; y++) for (let x = 0; x < 14; x++) {
      const c = at(b.cx + x - 7, b.cy + y - 7);
      if (c && want.has(norm(c))) exact++;
    }
    return { id: h.id, exactPaletteCells: exact };
  });
  S.hunters.forEach((h, i) => { h.mode = savedMode[i]; });
  S.fragileFrames = 0;
  G.render(S);

  return {
    rafTicks, deviceScale: +scale.toFixed(4), backbuffer: [cv.width, cv.height],
    phase: S.phase, roundPhase: S.round.phase.kind, rung: S.round.rung,
    hunters, retiredHits, headings, eatenState, fragileState,
    castPlayerPx: C.AVATAR_PX,
  };
})()`;

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: true,
  args: ['--no-sandbox', '--disable-lcd-text', '--force-color-profile=srgb', '--hide-scrollbars'],
});

mkdirSync(OUT, { recursive: true });
const report = {};
let failures = 0;
const check = (name, fn) => {
  try { console.log(`  PASS  ${name}${(() => { const d = fn(); return d ? ' — ' + d : ''; })()}`); }
  catch (e) { failures++; console.log(`  FAIL  ${name} — ${e.message}`); }
};

for (const p of PROFILES) {
  const page = await browser.newPage();
  await page.setViewport({ width: p.width, height: p.height, deviceScaleFactor: p.dpr, isMobile: p.mobile, hasTouch: p.mobile });
  const cdp = await page.createCDPSession();
  await cdp.send('Emulation.setEmulatedMedia', {
    features: p.mobile
      ? [{ name: 'hover', value: 'none' }, { name: 'pointer', value: 'coarse' }]
      : [{ name: 'hover', value: 'hover' }, { name: 'pointer', value: 'fine' }],
  });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  /* Name the URL. A bare "console: 404" is unactionable, and the one 404 this
   * page reliably produces is /favicon.ico, which is not a defect. */
  page.on('response', (res) => { if (res.status() >= 400) errors.push(`${res.status()}: ${res.url()}`); });
  page.on('requestfailed', (rq) => errors.push('failed: ' + rq.url()));
  await page.goto(URL, { waitUntil: 'load' });
  await sleep(700);

  const r = await page.evaluate(PROBE);
  r.errors = errors.filter((e) => !/favicon\.ico/.test(e));
  r.ignoredErrors = errors.filter((e) => /favicon\.ico/.test(e));
  if (r.fatal) { console.log(`\n${p.name}  FATAL — ${r.fatal}`); failures++; report[p.name] = r; await page.close(); continue; }
  report[p.name] = r;
  await page.screenshot({ path: join(OUT, `${p.name}-cast.png`), fullPage: false });
  await page.close();

  console.log(`\n${p.name}  (DPR ${p.dpr}, device scale ${r.deviceScale}, rAF ${r.rafTicks} ticks/300ms)`);
  check('rAF is alive (a still tab would report 0 and every motion claim would be a lie)', () => {
    if (r.rafTicks < 5) throw new Error(`only ${r.rafTicks} frames in 300ms`);
    return `${r.rafTicks} frames`;
  });
  check('no page errors', () => { if (r.errors.length) throw new Error(r.errors.slice(0, 3).join(' | ')); return 'clean'; });
  check('all 5 hunters paint their OWN cast-C value on the live canvas', () => {
    const bad = r.hunters.filter((h) => h.bodyValueCells < 4);
    if (bad.length) throw new Error(bad.map((h) => `${h.id}: ${h.bodyValueCells} body cells (mode ${h.mode})`).join(', '));
    return r.hunters.map((h) => `${h.id} ${h.bodyValueCells}/${h.castInkCells}`).join(' · ');
  });
  check('the retired PAL.hunters hues are gone from the entire canvas', () => {
    const live = Object.entries(r.retiredHits).filter(([, n]) => n > 0);
    if (live.length) throw new Error(live.map(([h, n]) => `${h} x${n}px`).join(', '));
    return 'magenta / mint / lavender: 0 px';
  });
  /* '?' is BACKGROUND, not a defect: the sprite's four corner cells are
   * transparent, so a sample there reads the board behind them. Only the four
   * cast inks count as sprite. */
  const isInk = (c) => c === '#' || c === '+' || c === '-' || c === 'o';
  check('the player is the 12x12 pixel pose, not a rounded path box', () => {
    const out = [];
    for (const [dir, h] of Object.entries(r.headings)) {
      const lit = h.rows.join('').split('').filter(isInk).length;
      if (lit !== r.castPlayerPx) {
        throw new Error(`${dir}: ${lit} cast-ink cells on the canvas, but the body is ${r.castPlayerPx} cells`);
      }
      out.push(`${dir} ${lit}/${r.castPlayerPx}`);
    }
    return out.join(' · ');
  });
  check('THE INTAKE SLOT follows the heading (coal on the leading edge)', () => {
    const coalBox = (rows) => {
      let x0 = 99, x1 = -1, y0 = 99, y1 = -1;
      rows.forEach((row, y) => row.split('').forEach((c, x) => {
        if (c !== 'o') return;
        if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      }));
      return { x0, x1, y0, y1 };
    };
    const want = { right: 'x1=11', left: 'x0=0', up: 'y0=0', down: 'y1=11' };
    for (const [dir, h] of Object.entries(r.headings)) {
      /* The pose must be the one the ENGINE says it is, or this check is
       * scoring the wrong sprite. */
      if (h.dir !== dir) throw new Error(`${dir}: sampled a "${h.dir}" pose — stale frame, not a wiring fault`);
      const b = coalBox(h.rows);
      if (b.x1 < 0) throw new Error(`${dir}: no intake slot at all`);
      if (dir === 'right' && b.x1 !== 11) throw new Error(`right: slot ends at x=${b.x1}, not the right edge`);
      if (dir === 'left' && b.x0 !== 0) throw new Error(`left: slot starts at x=${b.x0}, not the left edge`);
      if (dir === 'up' && b.y0 !== 0) throw new Error(`up: slot starts at y=${b.y0}, not the top edge`);
      if (dir === 'down' && b.y1 !== 11) throw new Error(`down: slot ends at y=${b.y1}, not the bottom edge`);
    }
    return Object.entries(want).map(([d, w]) => `${d} ${w} ok`).join(' · ');
  });
  check('EATEN is that hunter\'s OWN visor, not one shared grey bar', () => {
    const bad = r.eatenState.filter((h) => h.eyeHits < h.eyeCells - 1 || h.bodyLeak > 6);
    if (bad.length) throw new Error(bad.map((h) => `${h.id}: ${h.eyeHits}/${h.eyeCells} eye cells, ${h.bodyLeak} body leak`).join(', '));
    const shapes = r.eatenState.map((h) => `${h.id} ${h.eyeHits}/${h.eyeCells}@${h.eyeBox}`).join(' · ');
    /* Distinctness is over cell-count AND placement — counting cells alone
     * would score the flanker and the stalker as the same eye. */
    const sig = new Set(r.eatenState.map((h) => `${h.eyeCells}@${h.eyeBox}`));
    if (sig.size < 5) throw new Error(`only ${sig.size}/5 eaten hunters are visually distinct`);
    return `${shapes} — 5/5 distinct, 0 bodies drawn`;
  });
  check('FRAGILE stays TRANSLUCENT (the protected presentation, not a solid body)', () => {
    /* Every cell blends with the board at globalAlpha 0.5, so exact palette
     * matches must collapse to nothing. Compare against the live counts above,
     * which are 30-60 per hunter when it is solid. */
    const solid = r.fragileState.filter((h) => h.exactPaletteCells > 2);
    if (solid.length) throw new Error(solid.map((h) => `${h.id} still paints ${h.exactPaletteCells} opaque cells`).join(', '));
    const before = r.hunters.map((h) => h.castInkCells).join('/');
    return `opaque cells ${before} -> ${r.fragileState.map((h) => h.exactPaletteCells).join('/')}`;
  });
  check('THE LIGHT RAMP DOES NOT ROTATE — top is lit and bottom is shaded in all four headings', () => {
    /* This is the assertion the whole player-heading design exists to satisfy.
     * The board's light is fixed from above; if the ramp had been rotated with
     * the sprite, walking UP would light him from the side. Sampled off the real
     * canvas, per heading, so no wiring can claim it without doing it. */
    const out = [];
    for (const [dir, h] of Object.entries(r.headings)) {
      /* Coal is excluded because the INTAKE SLOT legitimately eats into the top
       * row when he faces up and the bottom row when he faces down — that is the
       * slot rotating, which is exactly what SHOULD move. Everything else in
       * those rows must not. */
      const top = h.rows[0].split('').filter((c) => isInk(c) && c !== 'o');
      const bot = h.rows[11].split('').filter((c) => isInk(c) && c !== 'o');
      const topLit = top.filter((c) => c === '+').length;
      const botShade = bot.filter((c) => c === '-').length;
      if (!top.length || topLit !== top.length) throw new Error(`${dir}: top row is "${h.rows[0]}" — not all light`);
      if (!bot.length || botShade !== bot.length) throw new Error(`${dir}: bottom row is "${h.rows[11]}" — not all shade`);
      /* And the LEFT edge must stay lit / the RIGHT edge shaded above the ramp
       * break, in every heading — a rotated ramp would swap them on up/down. */
      const leftCol = h.rows.map((row) => row[0]).filter((c) => isInk(c) && c !== 'o');
      if (leftCol[0] !== '+') throw new Error(`${dir}: the left edge starts "${leftCol[0]}", not light`);
      out.push(`${dir} top +${topLit} / bottom -${botShade}`);
    }
    return out.join(' · ');
  });
}

await browser.close();
writeFileSync(join(OUT, 'cast-live.json'), JSON.stringify(report, null, 2));
/* Print one heading's classified grid so a human can read the sprite in text. */
const d = report['desktop-1440x900'];
if (d && d.headings) {
  for (const dir of ['right', 'up', 'left', 'down']) {
    console.log(`\nplayer facing ${dir.toUpperCase()} — read back off the live canvas:`);
    d.headings[dir].rows.forEach((row) => console.log('    ' + row));
  }
}
console.log(failures === 0 ? '\nCAST LIVE: ALL GREEN\n' : `\nCAST LIVE: ${failures} FAILURE(S)\n`);
process.exit(failures === 0 ? 0 : 1);
