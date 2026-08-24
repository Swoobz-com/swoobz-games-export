/* Drive the map editor with REAL mouse events in real Chrome.
 *
 * The route layer shipped broken once because hit-testing resolved clicks
 * against the lava grid instead of the movement grid -- a bug no amount of
 * reading the code had caught, and one that clicking a button in a test would
 * also have missed. So the editing tests here move the actual pointer to a
 * computed board position and assert the cell that changed is the cell aimed at.
 */
import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';

const PORT = 5344;
const OUT = 'output/boardxl/tim/';
const html = readFileSync('tools/mapeditor/mapeditor.html');
const srv = createServer((q, r) => { r.writeHead(200, { 'Content-Type': 'text/html' }); r.end(html); });
await new Promise((r) => srv.listen(PORT, r));

const browser = await puppeteer.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true, args: ['--no-sandbox'],
});
let fails = 0;
const ok = (name, pass, extra) => {
  if (!pass) fails++;
  console.log((pass ? '  PASS  ' : '  FAIL  ') + name + (extra ? '   ' + extra : ''));
};

try {
  const p = await browser.newPage();
  const errs = [];
  p.on('pageerror', (e) => errs.push(String(e).split('\n')[0]));
  await p.setViewport({ width: 1600, height: 1100, deviceScaleFactor: 1 });
  await p.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'networkidle0' });
  await p.waitForFunction('window.BOARD_EDITOR_READY===true', { timeout: 20000 });
  await p.evaluate(() => localStorage.removeItem('swoobah-board-editor-v1'));
  await p.reload({ waitUntil: 'networkidle0' });
  await p.waitForFunction("document.getElementById('out').value.length>100", { timeout: 20000 });

  const spec = () => p.evaluate(() => JSON.parse(document.getElementById('out').value));
  const settle = (ms = 300) => new Promise((r) => setTimeout(r, ms));
  const geo = () => p.evaluate(() => {
    const r = document.getElementById('board').getBoundingClientRect();
    return { x: r.left, y: r.top, w: r.width, h: r.height };
  });

  let s = await spec();
  const MC = s.movement_grid.cols, MR = s.movement_grid.rows;
  console.log(`\nboot: lava ${s.cols}x${s.rows}  movement ${MC}x${MR}  lanes ${s.checks.lane_squares}`);

  /* ---------------- ROUTE EDITING, with the pointer ---------------- */
  await p.click('#lRoute'); await settle();
  await p.evaluate(() => document.getElementById('bMirror').getAttribute('aria-pressed') === 'true'
    && document.getElementById('bMirror').click());   /* mirror off, so one click = one cell */
  await settle();
  const g = await geo();
  const pt = (i, j) => [g.x + g.w * (i + 0.5) / MC, g.y + g.h * (j + 0.5) / MR];

  s = await spec();
  let empty = null;
  for (let j = 0; j < MR && !empty; j++)
    for (let i = 0; i < MC; i++) if (s.route_rows[j][i] === '0') { empty = [i, j]; break; }

  await p.mouse.click(...pt(empty[0], empty[1])); await settle();
  s = await spec();
  ok(`left click adds a lane at the square aimed at (${empty})`,
     s.route_rows[empty[1]][empty[0]] === '1',
     'row now ' + s.route_rows[empty[1]]);

  await p.mouse.click(...pt(empty[0], empty[1]), { button: 'right' }); await settle();
  s = await spec();
  ok('right click removes it again', s.route_rows[empty[1]][empty[0]] === '0');

  /* drag a run and check every square under the pointer flipped */
  const row = Math.floor(MR / 2), c0 = 2, c1 = Math.min(MC - 3, 8);
  const a = pt(c0, row), b2 = pt(c1, row);
  await p.mouse.move(...a); await p.mouse.down();
  for (let k = 1; k <= 24; k++) await p.mouse.move(a[0] + (b2[0] - a[0]) * k / 24, a[1]);
  await p.mouse.up(); await settle();
  s = await spec();
  const run = s.route_rows[row].slice(c0, c1 + 1);
  ok(`drag paints an unbroken run on row ${row}`, /^1+$/.test(run), 'got "' + run + '"');

  /* mirror back on, and one click must land on both sides */
  await p.click('#bMirror'); await settle();
  s = await spec();
  let m = null;
  for (let j = 1; j < MR - 1 && !m; j++)
    for (let i = 1; i < Math.floor(MC / 2); i++)
      if (s.route_rows[j][i] === '0' && s.route_rows[j][MC - 1 - i] === '0') { m = [i, j]; break; }
  if (m) {
    await p.mouse.click(...pt(m[0], m[1])); await settle();
    s = await spec();
    ok('mirror paints both sides', s.route_rows[m[1]][m[0]] === '1' && s.route_rows[m[1]][MC - 1 - m[0]] === '1');
  }

  /* ---------------- solo ---------------- */
  const shot = async (n) => { await p.screenshot({ path: OUT + n }); };
  await p.click('#bTrace'); await settle(500);
  await p.click('#bSolo'); await settle(350);
  ok('"Only this layer" is pressed', await p.evaluate(() => document.getElementById('bSolo').getAttribute('aria-pressed') === 'true'));
  await shot('qa-solo-route.png');
  await p.click('#lZone'); await settle(350); await shot('qa-solo-lava.png');
  await p.click('#lDot'); await settle(350);
  await p.click('#bFillPatt'); await p.click('#bCorners'); await settle(500);
  await shot('qa-solo-dots.png');
  await p.click('#bSolo'); await settle(350);   /* back off */

  /* ---------------- the authored board must reload exactly ---------------- */
  const tim = JSON.parse(readFileSync('characterpacman/route-xl-tim-57x29.json', 'utf8'));
  await p.evaluate(() => localStorage.removeItem('swoobah-board-editor-v1'));
  await p.reload({ waitUntil: 'networkidle0' });
  await p.waitForFunction("document.getElementById('out').value.length>100", { timeout: 20000 });
  s = await spec();
  console.log(`\nauthored board: ${s.movement_grid.cols}x${s.movement_grid.rows}  ` +
    `${s.checks.lane_squares} lanes  ${s.counts.dots}+${s.counts.power} pellets`);
  ok('lava rows byte-identical to the authored file', s.grid_rows.join('|') === tim.grid_rows.join('|'));
  ok('route rows byte-identical to the authored file', s.route_rows.join('|') === tim.route_rows.join('|'));
  ok('dot rows byte-identical to the authored file', s.dot_rows.join('|') === tim.dot_rows.join('|'));
  ok('route is one connected piece', s.checks.route_connected === true);
  ok('no lane sits on lava', s.checks.lanes_on_lava === 0, String(s.checks.lanes_on_lava));
  ok('no dot is off the route', s.checks.dots_off_the_route === 0, String(s.checks.dots_off_the_route));
  ok('no pellet on a wall', s.checks.pellets_on_wall === 0);
  ok('the only double-ups are the 4 tunnel mouths', s.checks.two_lanes_side_by_side === 4,
     String(s.checks.two_lanes_side_by_side));

  /* ---------------- auto-trace, at the size it is FOR ----------------
   * Trace + thin assumes one square is one corridor. On a much finer grid a
   * corridor is three squares wide, thinning leaves junction blocks behind and
   * can split the route. That is real, it is why the shipped route is
   * hand-drawn, and it is measured here rather than hidden: the trace is
   * asserted at 18x12, which is the size it was built for. */
  await p.click('#lRoute'); await settle();
  await p.click('.rpreset[data-size="18x12"]'); await settle(800);
  await p.click('#bTrim'); await settle(600);
  s = await spec();
  console.log(`trace at 18x12: ${s.checks.lane_squares} lanes  ` +
    `${s.checks.two_lanes_side_by_side} double  ${s.checks.lane_dead_ends} dead ends`);
  ok('trace at 18x12 leaves no two lanes side by side', s.checks.two_lanes_side_by_side === 0,
     String(s.checks.two_lanes_side_by_side));
  ok('trace at 18x12 stays one connected piece', s.checks.route_connected === true);
  ok('trace at 18x12 puts no lane on lava', s.checks.lanes_on_lava === 0);

  await p.click('#lDot'); await p.click('#bFillPatt'); await p.click('#bCorners'); await settle(700);
  s = await spec();
  ok('dots then land only on the route', s.checks.dots_off_the_route === 0);

  await p.click('#vPersp'); await settle(500); await shot('qa-route-persp.png');
  await p.click('#vFlat'); await settle(300); await shot('qa-route-dots.png');

  /* ---------------- phone ---------------- */
  const p2 = await browser.newPage();
  p2.on('pageerror', (e) => errs.push('PHONE ' + String(e).split('\n')[0]));
  await p2.setViewport({ width: 412, height: 915, deviceScaleFactor: 3 });
  await p2.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'networkidle0' });
  await p2.waitForFunction("document.getElementById('out').value.length>100", { timeout: 20000 });
  const ph = await p2.evaluate(() => ({
    sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
  ok('phone has no horizontal scroll', ph.sw <= ph.cw + 1, ph.sw + ' vs ' + ph.cw);

  /* ---------------- every button label must be readable ----------------
   * A pressed toggle that also carries .ghost keeps the pressed text colour and
   * loses the pressed background, which put white text on a cream button and
   * showed as an EMPTY box. Every check passed: the id resolved, the click
   * landed, the state flipped. None of them was looking at the label. So this
   * one measures it -- for every button, in both states, against whatever is
   * actually painted behind it. */
  const contrast = (page) => page.evaluate(() => {
    const lum = (c) => {
      const v = c.map((x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); });
      return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
    };
    const parse = (s) => (s.match(/[\d.]+/g) || []).slice(0, 4).map(Number);
    /* the first ancestor that actually paints something */
    const behind = (el) => {
      for (let n = el; n; n = n.parentElement) {
        const c = parse(getComputedStyle(n).backgroundColor);
        if (c.length >= 3 && (c[3] === undefined || c[3] > 0.05)) return c.slice(0, 3);
      }
      return [255, 255, 255];
    };
    return [...document.querySelectorAll('button')]
      .filter((b) => b.offsetParent !== null && b.textContent.trim() && !b.disabled)
      .map((b) => {
        const st = getComputedStyle(b);
        const fg = parse(st.color).slice(0, 3);
        const own = parse(st.backgroundColor);
        const bg = (own.length >= 3 && (own[3] === undefined || own[3] > 0.05))
          ? own.slice(0, 3) : behind(b.parentElement);
        const a = lum(fg), c = lum(bg);
        return { id: b.id || b.textContent.trim().slice(0, 18),
                 label: b.textContent.trim().slice(0, 24),
                 ratio: +(((Math.max(a, c) + 0.05) / (Math.min(a, c) + 0.05)).toFixed(2)) };
      });
  });

  /* The phone page above stole the foreground, which leaves this one HIDDEN --
   * and puppeteer's click() waits on scrollIntoViewIfNeeded, whose observer
   * never fires in a background tab. It hangs until the protocol times out.
   * Take the foreground back before touching this page again. */
  await p.bringToFront();

  const TOGGLES = ['#bMirror', '#bRect', '#bSolo', '#bPreview', '#bBob'];
  const worstOf = async () => {
    const seen = new Map();
    for (const layer of ['#lZone', '#lRoute', '#lDot']) {
      await p.click(layer); await settle(200);
      for (let pass = 0; pass < 2; pass++) {
        for (const r of await contrast(p)) {
          const prev = seen.get(r.id);
          if (!prev || r.ratio < prev.ratio) seen.set(r.id, r);
        }
        /* flip every visible toggle and look again -- the pressed state is a
         * different set of colours and is where this bug lived */
        for (const t of TOGGLES)
          await p.evaluate((sel) => { const b = document.querySelector(sel); if (b && b.offsetParent) b.click(); }, t);
        await settle(200);
      }
    }
    return [...seen.values()].sort((a, b) => a.ratio - b.ratio);
  };
  const worst = await worstOf();
  const unreadable = worst.filter((r) => r.ratio < 3);
  ok('every button label is readable in both states (contrast >= 3:1)',
     unreadable.length === 0,
     unreadable.length ? unreadable.map((r) => `${r.id} "${r.label}" ${r.ratio}:1`).join(' | ')
                       : `worst is ${worst[0].id} at ${worst[0].ratio}:1`);

  /* Google Fonts cannot resolve in this sandbox; that is the harness, not the page */
  const real = errs.filter((e) => !/ERR_NAME_NOT_RESOLVED|Failed to load resource/.test(e));
  ok('no page errors', real.length === 0, real.join(' | '));
} finally {
  await browser.close();
  srv.close();
}
console.log(fails ? `\n${fails} FAILED\n` : '\nall green\n');
process.exit(fails ? 1 : 0);
