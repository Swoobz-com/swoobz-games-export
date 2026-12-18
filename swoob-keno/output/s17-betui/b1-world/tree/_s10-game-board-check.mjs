// S10 M1 · board gates ported from the preview to the REAL game (root index.html):
//   _s8-phone40-check.mjs -> the board always shows 40 tiles (phones 360 / 393 / Pixel 7 412, desktop); the game has no BORD toggle
//   _s9-touch-check.mjs   -> HIT-RULES-D14 S8.43 P5: every tile's hit area >= 44 x 44 CSS px on phones 360 / 393 / 412, MEASURED with
//                            document.elementFromPoint from the tile centre outward in 0.25 px steps; the 40 hit rects never overlap
//   layout (M2)           -> the r15 board fit inside the game's chrome: every tile rect (+ the rest-pose rig headroom 0.49 S above
//                            the top row) clears the marquee, the pay ladder and the plaque / PLAY button (M2 changed the layout on
//                            purpose, so the M1 "equal to pre-S10" line is retired)
//   touch-explicit (M2b, verotty m-4) -> the hit area comes from the tile's OWN hit box (the button + its ::before, 48 px), not from art
//                            overflowing the tile: re-measured with every child layer display:none; control: the ::before removed too
//   hero (M2b, artotty M2 fix 1) -> phones 360 / 393 / Pixel 7 412 / iPhone 390x844: no backdrop hero (chest + coins, barrel, campfire:
//                            backdrop px x 1200-1510, y 190-355) is cut by the marquee. Computed INDEPENDENTLY of the game's own model:
//                            the hero rect from the .ground element's computed background-size / -position and the backdrop image's
//                            natural size; the marquee from #marquee's rect grown by 8 px. Clear = fully above the top, fully below the
//                            grown marquee, fully behind it, or beside it. Control: the M2 build on Pixel 7 (artotty saw the chest cut)
//   marquee fit (M2b, artotty fix 2) -> the phone marquee status never overflows (scrollWidth <= clientWidth, i.e. no ellipsis) in
//                            every state: idle, 1..10 picks, drawing, settled won / back / no pay, at 360 / 393 / 412. Control: the M2 build
//                            at 360 with picks (its "3 picked · 7 more allowed")
//   contrast (M2b, artotty fixes 3 + 4) -> SAME NUMBERS, QUICK, CLEAR, the pay-ladder hint and the ladder cap: text vs its own
//                            background stack composited over WHITE and over BLACK (the scene behind is unknown), worst case >= 4.5:1,
//                            at 360 / 393 / 412. Control: the M2 build (hint and label had no plate)
// Must-fail controls: the same probe with `#board .cell { clip-path: inset(35%) }` injected (the tile art box stays, the hit area
// shrinks) -> hit < 44 -> FAIL; the layout check with the board forced 120 px down over the ladder -> FAIL. Static: no CPU gate.
// Run from swoob-keno/:  node _s10-game-board-check.mjs
import * as H from './_s10-game-harness.mjs';

const R = H.reporter();
const server = await H.ensureServer();
await H.ensureSnapServer();
const { browser, close } = await H.launch('board');
const VIEWS = [['phone 360', H.VIEWS.phone360], ['phone 393', H.VIEWS.phone393], ['pixel7 412', H.VIEWS.pixel7], ['desktop', H.VIEWS.desktop]];
const IPHONE = { width: 390, height: 844, deviceScaleFactor: 3, isMobile: true, hasTouch: true };
const NO_PAY = '0d88e7126ec62fc313315929ae8bc777cf7e82d89dff7bd9c52549e7ddfeeb12';   // DEV seed, the 7 H.PICKS: 0 hits, payout 0 (seed-search)
const M2 = (seed) => H.snapUrl('s10-m2-snapshot', `?serverSeeds=${seed}&clientSeed=int-c1`);
/* s13-w2 r3 (verotty F1): the hero band is measured on the plate the browser actually draws, in BACKDROP px.
 *   desktop-s11.png (and the old d14 / the half-size fallback, same 2752x1536 frame): chest lid top y 190, chest left x 1201, coins to y ~351,
 *   fire ring / barrel right edge x ~1508 -> { 1200, 1510, 190, 355 } (unchanged numbers, re-read on S11: w2/r3/desk-hero-fine.png).
 *   phone-s11.png is a re-composed window (backdrop x 1028-1724, y 289-1536, 1536x2752 px = 2.2069 px per backdrop px): there the chest
 *   lid top is y ~314, chest / coins left x ~1225, coins bottom y ~443-445, fire ring right x ~1462, barrel right x ~1472
 *   -> HERO_PHONE { 1225, 1475, 314, 445 } (w2/r3/phone-hero-fine.png). The old probe applied full-backdrop coordinates to the phone
 *   window (frame error); it now maps through the window: screen x = x0 + (X - WIN.X0) * w / WIN.W. */
const HERO = { X0: 1200, X1: 1510, Y0: 190, Y1: 355 }, GAP = 8;
const HERO_PHONE = { X0: 1225, X1: 1475, Y0: 314, Y1: 445 }, WIN = { X0: 1028, Y0: 289, W: 696, H: 1247 };

// the hero band vs the marquee, from the .ground background as the browser draws it (not the game's heroBox model)
async function heroProbe(url, vp) {
  const { page, pageErrors } = await H.openGame(browser, { url, vp });
  const r = await page.evaluate(async (HERO, GAP, HERO_PHONE, WIN) => {
    const g = document.querySelector('.ground'), cs = getComputedStyle(g), gr = g.getBoundingClientRect();
    const img = (cs.backgroundImage.match(/url\("?([^")]+)"?\)/) || [])[1];
    if (!img) return { err: 'no backdrop image on .ground' };
    const im = new Image(); im.src = img; await im.decode();
    const sz = cs.backgroundSize.split(',')[0].trim().split(/\s+/), pos = cs.backgroundPosition.split(',')[0].trim().split(/\s+/);
    let w, h;
    if (sz[0] === 'cover') { const s = Math.max(gr.width / im.naturalWidth, gr.height / im.naturalHeight); w = im.naturalWidth * s; h = im.naturalHeight * s; }
    else { w = parseFloat(sz[0]); h = parseFloat(sz[1]); }
    const px = (v, box, img) => (v.endsWith('%') ? (box - img) * parseFloat(v) / 100 : parseFloat(v));
    const x0 = gr.left + px(pos[0], gr.width, w), y0 = gr.top + px(pos[1] || '50%', gr.height, h), k = w / im.naturalWidth;
    const win = /phone-s11\.png$/.test(img), kb = win ? w / WIN.W : k, Hh = win ? HERO_PHONE : HERO, ox = win ? WIN.X0 : 0, oy = win ? WIN.Y0 : 0;   // s13-w2 r3: the phone plate is a window
    const hero = { l: x0 + (Hh.X0 - ox) * kb, r: x0 + (Hh.X1 - ox) * kb, t: y0 + (Hh.Y0 - oy) * kb, b: y0 + (Hh.Y1 - oy) * kb };
    const m = document.getElementById('marquee').getBoundingClientRect(), mg = { l: m.left - GAP, r: m.right + GAP, t: m.top - GAP, b: m.bottom + GAP };
    const above = hero.b <= 0, below = hero.t >= mg.b, behind = hero.t >= m.top && hero.b <= m.bottom && hero.l >= m.left && hero.r <= m.right, beside = hero.r <= mg.l || hero.l >= mg.r;
    return { hero: [hero.l, hero.t, hero.r, hero.b].map(v => Math.round(v)), marquee: [m.left, m.top, m.right, m.bottom].map(v => Math.round(v)), how: above ? 'above the top' : below ? 'below the marquee' : behind ? 'behind the marquee' : beside ? 'beside the marquee' : 'CUT', img: img.split('/').pop(), natural: [im.naturalWidth, im.naturalHeight] };
  }, HERO, GAP, HERO_PHONE, WIN);
  await page.close();
  return { ...r, errors: pageErrors };
}

// the marquee status line in every state it takes: a MutationObserver records text + overflow at every change
const STATUS_REC = () => { window.__st = []; const put = () => { const e = document.getElementById('status'); if (e) window.__st.push({ t: e.textContent, sw: e.scrollWidth, cw: e.clientWidth }); };
  document.addEventListener('DOMContentLoaded', () => { put(); new MutationObserver(put).observe(document.getElementById('status'), { childList: true, characterData: true, subtree: true }); }); };
async function statusRun(url, vp, { picks, play = false, extraPicks = null }) {
  const { page, pageErrors } = await H.openGame(browser, { url, vp, onNewDoc: { fn: STATUS_REC } });
  const beat = await page.evaluate(() => (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--status-out-ms')) || 200) + 120);
  if (extraPicks) { for (const n of extraPicks) { await page.click(`#board .cell[data-index="${n}"]`); await H.sleep(beat); } await page.click('#clear'); await H.sleep(beat); }
  for (const n of picks) { await page.click(`#board .cell[data-index="${n}"]`); await H.sleep(beat); }
  if (play) { await page.click('#play'); await page.waitForFunction(() => document.documentElement.dataset.roundState === 'settled', { timeout: 30000 }); await H.sleep(900); }
  const st = await page.evaluate(() => window.__st);
  await page.close();
  return { st, errors: pageErrors };
}

// worst-case contrast of a label: its text colour vs its background stack, composited over white and over black
const CONTRAST = (sel) => {
  const e = document.querySelector(sel); if (!e || e.hidden || !e.getClientRects().length) return { sel, missing: true };
  const t = e.matches('.chip, .btn, .ladder-cap') ? e : e.querySelector('.chip') || e;
  const rgba = c => { const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return [0, 0, 0, 0]; const v = m[1].split(/[ ,/]+/).filter(Boolean).map(Number); return [v[0], v[1], v[2], v.length > 3 ? v[3] : 1]; };
  const chain = []; for (let n = t; n && n.nodeType === 1 && n !== document.body && n !== document.documentElement; n = n.parentElement) chain.push(n);
  const opac = chain.map(n => +getComputedStyle(n).opacity); const under = i => opac.slice(i).reduce((a, b) => a * b, 1);   // opacity of the label and every ancestor up to <body>
  const lin = v => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
  const L = c => 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);
  const over = (top, a, base) => base.map((b, k) => top[k] * a + b * (1 - a));
  const res = [255, 0].map(sceneV => {
    let bg = [sceneV, sceneV, sceneV];
    for (let i = chain.length - 1; i >= 0; i--) { const c = rgba(getComputedStyle(chain[i]).backgroundColor); if (c[3] > 0) bg = over(c, c[3] * under(i), bg); }
    const tc = rgba(getComputedStyle(t).color), fg = over(tc, tc[3] * under(0), bg);
    const a = L(fg), b = L(bg); return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  });
  return { sel, text: t.textContent.trim().slice(0, 40), color: getComputedStyle(t).color, worst: +Math.min(...res).toFixed(2), onWhite: +res[0].toFixed(2), onBlack: +res[1].toFixed(2) };
};
async function contrastProbe(url, vp) {
  const { page, pageErrors } = await H.openGame(browser, { url, vp });
  const idle = await page.evaluate(CONTRAST, '#ladderHint');
  for (const n of H.PICKS) { await page.click(`#board .cell[data-index="${n}"]`); await H.sleep(60); }
  await page.click('#play');
  await page.waitForFunction(() => document.documentElement.dataset.roundState === 'settled' && !document.getElementById('lucky').hidden, { timeout: 30000 });
  await H.sleep(600);
  const after = [];
  for (const sel of ['#lucky', '#quick', '#clear', '#ladderCap']) after.push(await page.evaluate(CONTRAST, sel));
  await page.close();
  return { list: [idle, ...after], errors: pageErrors };
}

async function probe(url, vp, css = null) {
  const { page, pageErrors } = await H.openGame(browser, { url, vp, css });
  const r = await page.evaluate(() => {
    const cells = [...document.querySelectorAll('#board .cell')], hits = [];
    const owner = (x, y) => { const e = document.elementFromPoint(x, y); return e && e.closest ? e.closest('.cell') : null; };
    cells.forEach(c => {
      const b = c.getBoundingClientRect(), cx = b.left + b.width / 2, cy = b.top + b.height / 2;
      const ext = (dx, dy) => { let d = 0; while (d < 80 && owner(cx + dx * (d + 0.25), cy + dy * (d + 0.25)) === c) d += 0.25; return d; };
      const L = ext(-1, 0), Rr = ext(1, 0), T = ext(0, -1), B = ext(0, 1);
      hits.push({ n: +c.dataset.index, art: [b.left, b.top, b.width, b.height].map(v => +v.toFixed(3)), hit: [cx - L, cy - T, cx + Rr, cy + B], w: L + Rr, h: T + B });
    });
    let overlaps = 0;
    for (let i = 0; i < hits.length; i++) for (let j = i + 1; j < hits.length; j++) { const a = hits[i].hit, b = hits[j].hit; if (a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3]) overlaps++; }
    // the layout box without transforms (the board swells +-3 px / +-0.25 deg, so bounding rects differ between loads)
    const rr = e => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; }, ov = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
    const S = cells[0].getBoundingClientRect().height, tiles = cells.map(rr), top = Math.min(...tiles.map(t => t[1])) - 0.49 * S;
    const obstacles = [['marquee', document.querySelector('.marquee')], ['pay ladder', document.querySelector('#ladder')], ['ladder hint', document.querySelector('#ladderHint')], ['plaque', document.querySelector('.bottom-zone')], ['PLAY', document.querySelector('#play')]]
      .filter(([, e]) => e && !e.hidden && e.getBoundingClientRect().height > 0).map(([n, e]) => [n, rr(e)]);
    const head = [Math.min(...tiles.map(t => t[0])), top, Math.max(...tiles.map(t => t[2])), Math.min(...tiles.map(t => t[1]))];
    const hitsOb = obstacles.filter(([, o]) => tiles.some(t => ov(t, o)) || ov(head, o)).map(([n]) => n);
    return { n: hits.length, minW: Math.min(...hits.map(h => h.w)), minH: Math.min(...hits.map(h => h.h)), art: hits.map(h => h.art), overlaps, clash: hitsOb, S: +S.toFixed(2) };
  });
  await page.close();
  return { ...r, errors: pageErrors };
}
try {
  for (const [name, vp] of VIEWS) {
    const a = await probe(H.gameUrl(H.SEEDS.lastHit), vp);
    R.verdict(a.n === 40 && !a.errors.length, `phone40 ${name}: the board shows 40 tiles`, `tiles ${a.n}${a.errors.length ? ' errors ' + a.errors.join(' | ') : ''}`);
    if (name !== 'desktop') R.verdict(a.minW >= 44 && a.minH >= 44 && a.overlaps === 0, `touch ${name}: every tile's measured hit area >= 44 x 44 CSS px, 0 overlaps`,
      `hit area min ${a.minW.toFixed(2)} x ${a.minH.toFixed(2)} (tile art ${a.art[0][2].toFixed(2)} x ${a.art[0][3].toFixed(2)}) · overlaps ${a.overlaps}`);
    if (name !== 'desktop') {
      // the tile button forced BELOW 44 (40 x 36) with every child layer gone: only the tile's own ::before hit box can make it >= 44
      const SHRINK = '#board .cell > * { display: none !important; } #board .cell { width: 40px !important; height: 36px !important; aspect-ratio: auto !important; justify-self: center; align-self: center; }';
      const x = await probe(H.gameUrl(H.SEEDS.lastHit), vp, SHRINK);
      R.verdict(x.minW >= 44 && x.minH >= 44 && x.overlaps === 0, `touch-explicit ${name}: tile button forced to 40 x 36 with every child layer display:none -> the tile's own ::before hit box still >= 44 x 44, 0 overlaps`,
        `hit area min ${x.minW.toFixed(2)} x ${x.minH.toFixed(2)} (button box ${x.art[0][2].toFixed(2)} x ${x.art[0][3].toFixed(2)}) · overlaps ${x.overlaps}`);
      const y = await probe(H.gameUrl(H.SEEDS.lastHit), vp, SHRINK + ' #board .cell::before { display: none !important; }');
      R.verdict(y.minW >= 44 && y.minH >= 44, `[control] touch-explicit ${name}, the same with the ::before hit box removed (must FAIL)`, `hit area min ${y.minW.toFixed(2)} x ${y.minH.toFixed(2)}`, true);
    }
    R.verdict(a.clash.length === 0, `layout ${name}: the r15 board (tile S ${a.S} px, rig headroom 0.49 S) clears the marquee, pay ladder and plaque`, `clashes ${JSON.stringify(a.clash)}`);
    if (name !== 'desktop') { const k = await probe(H.gameUrl(H.SEEDS.lastHit), vp, '#board .cell { clip-path: inset(35%); }');
      R.verdict(k.minW >= 44 && k.minH >= 44, `[control] touch ${name} with clip-path inset(35%) on every tile (must FAIL)`, `hit area min ${k.minW.toFixed(2)} x ${k.minH.toFixed(2)}`, true); }
    if (name === 'phone 393' || name === 'desktop') { const m = await probe(H.gameUrl(H.SEEDS.lastHit), vp, '.stage-wrap { translate: 0 120px; }');
      R.verdict(m.clash.length === 0, `[control] layout ${name} with the board forced 120 px down (must FAIL)`, `clashes ${JSON.stringify(m.clash)}`, true); }
  }
  // ---- M2b phone chrome ----
  for (const [name, vp] of [['phone 360', H.VIEWS.phone360], ['phone 393', H.VIEWS.phone393], ['pixel7 412', H.VIEWS.pixel7], ['iphone 390x844', IPHONE]]) {
    const h = await heroProbe(H.gameUrl(H.SEEDS.lastHit), vp);
    R.verdict(!h.err && h.how !== 'CUT' && !h.errors.length, `hero ${name}: no backdrop hero is cut by the marquee`, h.err || `hero band ${JSON.stringify(h.hero)} · marquee ${JSON.stringify(h.marquee)} (+${GAP} px) -> ${h.how} (${h.img} ${h.natural.join('x')})`);
  }
  { const h = await heroProbe(M2(H.SEEDS.lastHit), H.VIEWS.pixel7);
    R.verdict(!h.err && h.how !== 'CUT', '[control] hero pixel7 412 on the M2 build (must FAIL)', h.err || `hero band ${JSON.stringify(h.hero)} · marquee ${JSON.stringify(h.marquee)} -> ${h.how}`, true); }
  const TEN = [0, 1, 4];   // three more tiles for the 10-pick state (outside H.PICKS)
  for (const [name, vp] of [['phone 360', H.VIEWS.phone360], ['phone 393', H.VIEWS.phone393], ['pixel7 412', H.VIEWS.pixel7]]) {
    const runs = [await statusRun(H.gameUrl(H.SEEDS.lastHit), vp, { picks: H.PICKS, play: true, extraPicks: [...H.PICKS, ...TEN] }),
      await statusRun(H.gameUrl(H.SEEDS.noWin), vp, { picks: H.PICKS, play: true }), await statusRun(H.gameUrl(NO_PAY), vp, { picks: H.PICKS, play: true })];
    const all = runs.flatMap(r => r.st), seen = [...new Map(all.map(x => [x.t, x])).values()], over = seen.filter(x => x.sw > x.cw + 0.5);
    const has = re => seen.some(x => re.test(x.t));
    const states = { idle: has(/^pick 1/), '1 pick': has(/^1 picked/), '7 picks': has(/^7 picked/), '10 picks': has(/^10 picked/), drawing: has(/hits? · /), won: has(/· \+/), back: has(/· back /), 'no pay': has(/· no pay/) };
    const missing = Object.entries(states).filter(([, v]) => !v).map(([k]) => k), errs = runs.flatMap(r => r.errors);
    R.verdict(!over.length && !missing.length && !errs.length, `marquee fit ${name}: the status line never overflows (no ellipsis) in any state`,
      `${seen.length} distinct lines over ${Object.keys(states).length} states${missing.length ? ' · MISSING states ' + missing.join(', ') : ''} · overflowing ${over.length ? JSON.stringify(over.map(x => `${x.t} (${x.sw}>${x.cw})`)) : 'none'} · widest ${Math.max(...seen.map(x => x.sw))} / ${seen[0] ? seen[0].cw : '?'} px`);
  }
  { const r = await statusRun(M2(H.SEEDS.lastHit), H.VIEWS.phone360, { picks: [2, 7, 13] }), over = r.st.filter(x => x.sw > x.cw + 0.5);
    R.verdict(!over.length, '[control] marquee fit phone 360 on the M2 build with 3 picks (must FAIL)', `overflowing ${JSON.stringify(over.map(x => `${x.t} (${x.sw}>${x.cw})`))}`, true); }
  for (const [name, vp] of [['phone 360', H.VIEWS.phone360], ['phone 393', H.VIEWS.phone393], ['pixel7 412', H.VIEWS.pixel7]]) {
    const c = await contrastProbe(H.gameUrl(H.SEEDS.lastHit), vp), miss = c.list.filter(x => x.missing), low = c.list.filter(x => !x.missing && x.worst < 4.5);
    R.verdict(!miss.length && !low.length && !c.errors.length, `contrast ${name}: SAME NUMBERS, QUICK, CLEAR, ladder hint, ladder cap >= 4.5:1 worst case (plate over white AND over black)`,
      c.list.map(x => x.missing ? `${x.sel} NOT SHOWN` : `${x.text} ${x.worst} (white ${x.onWhite} / black ${x.onBlack})`).join(' · '));
  }
  { const c = await contrastProbe(M2(H.SEEDS.lastHit), H.VIEWS.phone393), low = c.list.filter(x => !x.missing && x.worst < 4.5);
    R.verdict(!low.length, '[control] contrast phone 393 on the M2 build (must FAIL)', c.list.map(x => x.missing ? `${x.sel} NOT SHOWN` : `${x.text} ${x.worst}`).join(' · '), true); }
  // ---- S10 M3f (simulated phone test) ----
  // PLATE vs TITLE: on the phones the win plate never covers the "SWOOB KENO" title, in normal motion AND under CALM (html[data-rm]):
  // the horizontal overlap of the plate and title rects, sampled 0 / 300 / 800 / 1500 ms after the plate shows. Control: the M3e build.
  const plateOverlap = async (url, vp, rm) => { const { page } = await H.openGame(browser, { url, vp, rm });
    for (const n of H.PICKS) { await page.tap(`#board .cell[data-index="${n}"]`); await H.sleep(120); }
    await page.tap('#play'); await page.waitForFunction(() => document.querySelector('#plate.show'), { timeout: 60000 });
    let worst = 0, t0 = Date.now();
    for (const t of [0, 300, 800, 1500]) { await H.sleep(Math.max(0, t - (Date.now() - t0)));
      worst = Math.max(worst, await page.evaluate(() => { const p = document.getElementById('plate').getBoundingClientRect(), ti = document.querySelector('.marquee .title').getBoundingClientRect();
        return Math.max(0, Math.min(p.right, ti.right) - Math.max(p.left, ti.left)) * (Math.min(p.bottom, ti.bottom) > Math.max(p.top, ti.top) ? 1 : 0); })); }
    await page.close(); return Math.round(worst); };
  { const res = []; for (const vp of ['pixel7', 'phone393']) for (const rm of [false, true]) res.push([`${vp} ${rm ? 'CALM' : 'normal'}`, await plateOverlap(H.gameUrl(H.SEEDS.lastHit), H.VIEWS[vp], rm)]);
    R.verdict(res.every(([, px]) => px === 0), 'PLATE phones: the win plate never covers the title (normal and CALM)', res.map(([k, px]) => `${k} ${px} px`).join(' · '));
    const k = await plateOverlap(H.snapUrl('s10-m3e-snapshot', `?serverSeeds=${H.SEEDS.lastHit}&clientSeed=int-c1`), H.VIEWS.pixel7, true);
    R.verdict(k === 0, '[control] PLATE pixel7 CALM on the M3e build (the desktop X centring under CALM) (must FAIL)', `${k} px`, true); }
  // SAFETY TOOLS reachable: on the phones, ONE tap on the drawer tab shows sound (mute) and CALM with no scrolling, each >= 44 x 44.
  // Scroll distance = how far the button lies outside the drawer body's visible box. Control: the M3e build (tools at the drawer's end).
  const reach = async url => { const out = [];
    for (const vp of ['pixel7', 'phone393']) { const { page } = await H.openGame(browser, { url, vp: H.VIEWS[vp] });
      await page.tap('#layoutDrawerToggle'); await H.sleep(700);
      out.push(await page.evaluate(vp => { const body = document.getElementById('layoutDrawerBody').getBoundingClientRect(), top = Math.max(0, body.top), bot = Math.min(innerHeight, body.bottom);
        const m = id => { const r = document.getElementById(id).getBoundingClientRect(); return { scroll: Math.round(Math.max(0, r.bottom - bot) + Math.max(0, top - r.top)), w: Math.round(r.width), h: Math.round(r.height) }; };
        return { vp, mute: m('mute'), calm: m('rustig') }; }, vp)); await page.close(); }
    return out; };
  { const a = await reach(H.gameUrl(H.SEEDS.lastHit)), ok = x => x.scroll === 0 && x.w >= 44 && x.h >= 44;
    R.verdict(a.every(x => ok(x.mute) && ok(x.calm)), 'SAFETY TOOLS phones: sound and CALM reachable with 1 tap (the drawer tab), 0 px scrolling, >= 44 x 44',
      a.map(x => `${x.vp}: taps 1 · mute scroll ${x.mute.scroll} px ${x.mute.w}x${x.mute.h} · CALM scroll ${x.calm.scroll} px ${x.calm.w}x${x.calm.h}`).join(' · '));
    const k = await reach(H.snapUrl('s10-m3e-snapshot', `?serverSeeds=${H.SEEDS.lastHit}&clientSeed=int-c1`));
    R.verdict(k.every(x => ok(x.mute) && ok(x.calm)), '[control] SAFETY TOOLS on the M3e build (the tools at the end of the drawer) (must FAIL)', k.map(x => `${x.vp}: mute scroll ${x.mute.scroll} px · CALM scroll ${x.calm.scroll} px`).join(' · '), true); }
} catch (err) { R.fault('crash', String(err && err.stack || err).split('\n').slice(0, 3).join(' | ')); }
finally { await close(); H.stopServer(); H.stopSnapServer(); }
R.out.forEach(l => console.log(l));
console.log(`server: ${server} · static layout (no timing, no CPU gate)`);
console.log(R.notRun.length ? 'NOT RUN / NIET UITGEVOERD: ' + R.notRun.join(' · ') : 'NOT RUN / NIET UITGEVOERD: none');
console.log(R.fails ? `RESULT FAIL (${R.fails} bad lines${R.faults ? `, of which ${R.faults} INSTRUMENT FAULT(s)` : ''})` : 'RESULT PASS (every line passes, every must-fail control fails)');
process.exit(R.fails ? 1 : 0);
