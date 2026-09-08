/* _preview-flicker.mjs -- S38c item 4. THE RIM FLICKER, PHOTOGRAPHED.
 *
 *   CAM_PORT=5188 node _preview-flicker.mjs
 *
 * The thief on the magma-side square [28,23] and the ghost with the most lava around it, at four
 * clocks across one 700 ms flicker period (its own minimum, its own maximum and two in between),
 * 4x nearest. Under each frame the measured mean b* and L* of the LAVA-FACING THIRD of that
 * actor's box -- the band drawLavaBounce weights 1.0 -- and of the FAR third, which the bands
 * weight 0.0 and which must not move.
 *
 * The numbers are read off the live canvas on the actor's OWN pixels (an A/B against the same
 * frame with the actor absent isolates the body, exactly as _qa-lavabounce.mjs does it).
 *
 * -> output/flicker-s38/strip-thief.png · strip-ghost.png · REPORT.json
 */
import { writeFileSync, mkdirSync, existsSync } from 'node:fs';
import puppeteer from 'puppeteer-core';

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = Number(process.env.CAM_PORT || 5188);
const OUT = 'output/flicker-s38/';
const NEAR = [28, 23], FAR = [1, 13];
const PIN_CANDIDATES = [113, 858, 1866, 2334, 3342, 4087];
const OFFSETS = [0, 232, 414, 596];

function lab(c) {
  const f = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
  const r = f(c[0]), g = f(c[1]), b = f(c[2]);
  let X = (0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047;
  let Y = (0.2126 * r + 0.7152 * g + 0.0722 * b);
  let Z = (0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883;
  const t = (v) => v > 0.008856 ? Math.cbrt(v) : 7.787 * v + 16 / 116;
  X = t(X); Y = t(Y); Z = t(Z);
  return [116 * Y - 16, 500 * (X - Y), 200 * (Y - Z)];
}

let browser;
try {
  if (!existsSync(OUT)) mkdirSync(OUT, { recursive: true });
  browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ['--no-sandbox'] });
  const page = (await browser.pages())[0];
  await page.setViewport({ width: 1600, height: 900, deviceScaleFactor: 1 });
  await page.goto('http://127.0.0.1:' + PORT + '/boardxl.html', { waitUntil: 'networkidle0' });
  await page.waitForFunction('window.BOARD_XL_READY === true', { timeout: 40000 });
  await page.waitForFunction('window.SwoobahXLPlay.__artReady().all === true', { timeout: 60000 });
  await page.evaluate('window.SwoobahXLPlay.__setManual(true); window.pinDrift(0);');
  await new Promise((r) => setTimeout(r, 2000));

  const out = await page.evaluate((args) => {
    const [NEAR, FAR, CANDS, OFFSETS] = args;
    const P = window.SwoobahXLPlay, B = window.SwoobahBoardXL;
    const cv = document.getElementById('screen');
    const g = cv.getContext('2d', { willReadFrequently: true });
    const dpr = cv.width / cv.getBoundingClientRect().width;

    let steps = 0;
    while (P.__playerClip() && steps < 400) { P.update(16); steps += 1; }
    let PIN = null;
    for (let k = 0; k < 40 && PIN === null; k++)
      for (let c = 0; c < CANDS.length; c++) {
        P.__play().clockMs = CANDS[c] + 4200 * k;
        if (!P.__playerClip()) { PIN = CANDS[c] + 4200 * k; break; }
      }
    P.__play().clockMs = PIN;

    const grab = (cx, cy, r) => {
      const x0 = Math.max(0, Math.round((cx - r) * dpr)), y0 = Math.max(0, Math.round((cy - r) * dpr));
      const n = Math.max(2, Math.round(2 * r * dpr));
      return { x: x0, y: y0, n: n, d: Array.from(g.getImageData(x0, y0, n, n).data) };
    };
    const zoom = (x0, y0, n, z) => {
      const c = document.createElement('canvas');
      c.width = n * z; c.height = n * z;
      const k = c.getContext('2d'); k.imageSmoothingEnabled = false;
      k.drawImage(cv, x0, y0, n, n, 0, 0, n * z, n * z);
      return c.toDataURL('image/png');
    };
    const thirds = (a, bare, dirv, n) => {
      const horiz = Math.abs(dirv.dx) >= Math.abs(dirv.dy);
      const sgn = horiz ? (dirv.dx >= 0 ? 1 : -1) : (dirv.dy >= 0 ? 1 : -1);
      const acc = [[0, 0, 0, 0], [0, 0, 0, 0]];
      for (let i = 0; i < a.d.length; i += 4) {
        const px = (i / 4) % n, py = Math.floor((i / 4) / n);
        const dr = a.d[i] - bare.d[i], dg = a.d[i + 1] - bare.d[i + 1], db = a.d[i + 2] - bare.d[i + 2];
        if (dr * dr + dg * dg + db * db < 900) continue;
        let t = horiz ? px / n : py / n;
        if (sgn < 0) t = 1 - t;
        const band = t >= 2 / 3 ? 0 : (t < 1 / 3 ? 1 : -1);
        if (band < 0) continue;
        const v = acc[band];
        v[0] += a.d[i]; v[1] += a.d[i + 1]; v[2] += a.d[i + 2]; v[3]++;
      }
      return acc.map((v) => (v[3] ? [v[0] / v[3], v[1] / v[3], v[2] / v[3], v[3]] : null));
    };

    /* the thief on the magma square */
    const LIFT = P.PLAYER_ART_LIFT_CELLS, RAD = P.PLAYER_ART_RADIUS_CELLS;
    const xy = B.cellToScreen(NEAR[0], NEAR[1]), sq = P.__cellPx(NEAR[0], NEAR[1]);
    const tbox = [xy[0], xy[1] - LIFT * sq, RAD * sq];
    const tdir = P.__lavaBounce(NEAR[0], NEAR[1]);

    /* the ghost with the most lava around it */
    P.__ghostsVisible(true);
    const gs = P.__play().ghosts || [];
    let gi = 0, gbest = -1;
    for (let i = 0; i < gs.length; i++) {
      const s = P.__lavaBounce(gs[i].col, gs[i].row).s;
      if (s > gbest) { gbest = s; gi = i; }
    }
    const gsc = P.__ghostScreen(gi);
    const gbox = [gsc.x, gsc.y - gsc.lift * gsc.sq, 1.85 * gsc.sq];
    const gdir = P.__lavaBounce(gs[gi].col, gs[gi].row);

    const rows = [];
    for (let q = 0; q < OFFSETS.length; q++) {
      const t = PIN + OFFSETS[q];
      P.__play().clockMs = t;
      const mul = P.__lavaFlicker(t).mul;

      P.__placeAt(FAR[0], FAR[1]); P.repaint();
      const tbare = grab(tbox[0], tbox[1], tbox[2]);
      P.__placeAt(NEAR[0], NEAR[1]); P.repaint();
      const ton = grab(tbox[0], tbox[1], tbox[2]);
      const tpng = zoom(ton.x, ton.y, ton.n, 4);

      P.__ghostsVisible(false); P.repaint();
      const gbare = grab(gbox[0], gbox[1], gbox[2]);
      P.__ghostsVisible(true); P.repaint();
      const gon = grab(gbox[0], gbox[1], gbox[2]);
      const gpng = zoom(gon.x, gon.y, gon.n, 4);

      /* AND THE SAME TWO ACTORS WITH THE FLICKER PINNED AT ITS MEAN, at this same clock -- the
       * live-vs-pinned delta is the only honest measure of what the flicker itself contributes;
       * the absolute reading is dominated by the pose and, on a profile ghost, by how few pixels
       * land in its near third. The thief carries PLAYER_LAVA_BOUNCE_MUL 0.40, the ghost does not,
       * so the pair brackets what an actor at full bounce (the warden) would swing. */
      P.__lavaFlickerOff(true);
      P.repaint();
      const gmean = grab(gbox[0], gbox[1], gbox[2]);
      P.__placeAt(NEAR[0], NEAR[1]); P.repaint();
      const tmean = grab(tbox[0], tbox[1], tbox[2]);
      P.__lavaFlickerOff(false);

      rows.push({ t: t, mul: mul,
                  thief: thirds(ton, tbare, tdir, ton.n), thiefPng: tpng,
                  thiefMean: thirds(tmean, tbare, tdir, tmean.n),
                  ghost: thirds(gon, gbare, gdir, gon.n), ghostPng: gpng,
                  ghostMean: thirds(gmean, gbare, gdir, gmean.n) });
    }
    P.__play().clockMs = PIN;
    return { pin: PIN, steps: steps, rows: rows, ghostIndex: gi, ghostS: gbest,
             thiefS: P.__lavaBounce(NEAR[0], NEAR[1]).s, colours: ['cyan', 'violet', 'pink', 'white'] };
  }, [NEAR, FAR, PIN_CANDIDATES, OFFSETS]);

  const report = { pin: out.pin, thiefS: out.thiefS, ghost: out.colours[out.ghostIndex], ghostS: out.ghostS, rows: [] };
  console.log('  pin ' + out.pin + ' ms · thief s=' + out.thiefS.toFixed(2) +
              ' · ghost ' + out.colours[out.ghostIndex] + ' s=' + out.ghostS.toFixed(2));
  console.log('  LIVE MINUS PINNED-AT-MEAN, same clock -- what the flicker itself moves (db*, near third | far third)');
  console.log('  clock   mul     THIEF (x0.40 mul)        GHOST (full bounce)');
  const dd = (a, b) => (a && b ? lab(a)[2] - lab(b)[2] : 0);
  for (const r of out.rows) {
    const g4 = (v) => (v >= 0 ? '+' : '') + v.toFixed(2);
    console.log('  ' + String(r.t).padStart(5) + '  ' + r.mul.toFixed(3) + '   near ' +
                g4(dd(r.thief[0], r.thiefMean[0])) + '  far ' + g4(dd(r.thief[1], r.thiefMean[1])) +
                '        near ' + g4(dd(r.ghost[0], r.ghostMean[0])) + '  far ' + g4(dd(r.ghost[1], r.ghostMean[1])) +
                '   (' + (r.thief[0] ? r.thief[0][3] : 0) + '/' + (r.ghost[0] ? r.ghost[0][3] : 0) + ' px)');
    report.rows.push({ t: r.t, mul: r.mul,
                       thiefNearDb: dd(r.thief[0], r.thiefMean[0]), thiefFarDb: dd(r.thief[1], r.thiefMean[1]),
                       ghostNearDb: dd(r.ghost[0], r.ghostMean[0]), ghostFarDb: dd(r.ghost[1], r.ghostMean[1]),
                       thiefNearAbs: r.thief[0] && lab(r.thief[0])[2], ghostNearAbs: r.ghost[0] && lab(r.ghost[0])[2] });
  }
  out.rows.forEach((r, k) => {
    writeFileSync(OUT + 'thief-' + k + '.png', Buffer.from(r.thiefPng.split(',')[1], 'base64'));
    writeFileSync(OUT + 'ghost-' + k + '.png', Buffer.from(r.ghostPng.split(',')[1], 'base64'));
  });
  writeFileSync(OUT + 'REPORT.json', JSON.stringify(report, null, 1) + '\n');
  console.log('  -> ' + OUT + '{thief,ghost}-0..3.png + REPORT.json');
} catch (e) {
  console.error('  ' + (e && e.stack || e));
  process.exitCode = 1;
} finally { if (browser) await browser.close(); }
