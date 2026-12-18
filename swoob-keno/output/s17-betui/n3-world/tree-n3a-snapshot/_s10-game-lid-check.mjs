// S10 M2 · V58 lid clearance (HIT-RULES-D14 S8.41 / S8.47) on the REAL game, ported from _s9-lid-check.mjs (which stays the
// preview's instrument). The table is the game's own cap computation, read through the DEV-only read-only inspector
// (window.__kenoDev.lidTable, js/board-fx.js): the alpha >= 0.1 hulls of the cropped art posed over one full bob / float period
// (120 samples), every frame the cap plays, every tile, the row above's columns c-1..c+1 in every state (raft + numeral ink,
// boat hull + rig, chest body + lid at every frame, badge), the marquee for the top row. PASS = min >= 6.0 CSS px.
// Layouts: desktop 1440 x 900 and phones 360 x 780, 393 x 852, 412 x 915, board 40 (the game has no 24-tile board: the keno
// board is 40 in js/math.js, a money file; the preview's desktop-24 and SCHAAL 1.00 layouts do not exist here).
// Controls on the tightest layout (computed hypotheticals, nothing applied): (must-fail) lid raised by (min - 5) px; (must-fail)
// step A forced; (must-fail) step C forced; (must-PASS) lid raised by (min - 7) px. Geometry cross-check: the model's rest-pose
// chest top and raft bottom of the binding pair vs the rendered alpha >= 0.1 pixels (isolated layers, DPR 2), within 1 CSS px.
// Font order (r12): fallback relayout first, font later -> the cap and every numeral transform equal the normal order.
// Static layout (no timing, no CPU gate). Run from swoob-keno/:  node _s10-game-lid-check.mjs
import * as H from './_s10-game-harness.mjs';

const R = H.reporter();
const server = await H.ensureServer();
const { browser, close } = await H.launch('v58');
const LAYOUTS = [['desktop 1440x900', H.VIEWS.desktop], ['phone 360x780', H.VIEWS.phone360], ['phone 393x852', H.VIEWS.phone393], ['phone 412x915', H.VIEWS.pixel7]];
const table = [];
const open = async vp => { const { page, pageErrors } = await H.openGame(browser, { url: H.gameUrl(H.SEEDS.lastHit), vp }); await H.sleep(1200); return { page, errs: pageErrors }; };
async function layerBox(page, selector) {
  await page.evaluate(sel => {
    document.getAnimations().forEach(a => a.cancel());
    let st = document.getElementById('iso'); if (!st) { st = document.createElement('style'); st.id = 'iso'; document.head.appendChild(st); }
    st.textContent = 'html,body{background:transparent!important} body *{visibility:hidden!important} ' + sel + ', ' + sel + ' *{visibility:visible!important}';
  }, selector);
  const b64 = await page.screenshot({ omitBackground: true, encoding: 'base64' });
  return page.evaluate(async b64 => {
    const im = new Image(); im.src = 'data:image/png;base64,' + b64; await im.decode();
    const cv = document.createElement('canvas'); cv.width = im.width; cv.height = im.height; const x = cv.getContext('2d'); x.drawImage(im, 0, 0);
    const d = x.getImageData(0, 0, im.width, im.height).data, k = im.width / innerWidth; let t = Infinity, b = -Infinity;
    for (let y = 0; y < im.height; y++) for (let i = 0; i < im.width; i++) if (d[(y * im.width + i) * 4 + 3] >= 26) { t = Math.min(t, y); b = Math.max(b, y + 1); }
    document.getElementById('iso').textContent = '';
    return { top: t / k, bottom: b / k };
  }, b64);
}
try {
  let tight = null;
  for (const [name, vp] of LAYOUTS) {
    const { page, errs } = await open(vp);
    const r = await page.evaluate(() => window.__kenoDev.lidTable());
    if (!r || !Array.isArray(r.steps)) { R.fault(`V58 ${name}`, 'no lid table'); await page.close(); continue; }
    const ch = r.steps.filter(s => s.step === r.step)[0];
    table.push(`${name.padEnd(17)} S ${String(r.S).padEnd(6)} step ${r.step}${r.failBelowC ? ' (floor, FAILS)' : ''} min ${r.min} px · ${r.steps.map(s => s.step + ' ' + s.min).join(' / ')} · per frame f0-f5 ${r.perFrame.map(p => p.min).join(' / ')} · binding tile ${ch.at.tile} vs ${ch.at.nb}`);
    R.verdict(r.pass && !errs.length, `V58 ${name}`, `step ${r.step} (frames ${r.frames.join(',')}, rest f${r.rest}) min ${r.min} px${errs.length ? ' errs ' + errs : ''}`);
    if (!tight || r.min < tight.min) tight = { name, vp, min: r.min };
    await page.close();
  }
  const { page } = await open(tight.vp);
  const lo = await page.evaluate(m => window.__kenoDev.lidTable({ raisePx: m - 5 }), tight.min);
  R.verdict(lo.min >= 6, `V58 ${tight.name} lid raised by (min - 5) = ${(tight.min - 5).toFixed(2)} px`, `min ${lo.min} px`, true);
  const fa = await page.evaluate(() => window.__kenoDev.lidTable({ force: 'A' }));
  R.verdict(fa.min >= 6, `V58 ${tight.name} step A forced`, `min ${fa.min} px`, true);
  const fc = await page.evaluate(() => window.__kenoDev.lidTable({ force: 'C' }));
  R.verdict(fc.min >= 6, `V58 ${tight.name} step C forced`, `min ${fc.min} px`, true);
  const hi = await page.evaluate(m => window.__kenoDev.lidTable({ raisePx: m - 7 }), tight.min);
  R.verdict(hi.min >= 6, `V58 ${tight.name} must-PASS control: lid raised by (min - 7) = ${(tight.min - 7).toFixed(2)} px`, `min ${hi.min} px`);
  await page.close();
  for (const [name, vp] of [LAYOUTS[0], LAYOUTS[2]]) {
    const { page } = await open({ ...vp, deviceScaleFactor: 2 });
    const geo = await import('./js/s8-art-data.js').then(m => m.LID_GEOM);
    const m = await page.evaluate(G => {
      const r = window.__kenoDev.lidTable(), c = r.steps.filter(s => s.step === r.step)[0], T = c.at.tile, M = +c.at.nb.split('#')[1], cell = n => document.querySelector(`#board .cell[data-n="${n}"]`);
      if (!Number.isFinite(M)) return { skip: 'binding neighbour is ' + c.at.nb };
      const rt = cell(T).getBoundingClientRect(), rm = cell(M).getBoundingClientRect(), ky = rt.height / 320, v = cell(M).dataset.raft;
      window.__kenoDev.showChest(T - 1, false, c.worstFrame);
      return { T, M, f: c.worstFrame, v, chestTop: rt.top + (G.chest[c.worstFrame].bbox[1] - 168) * ky, raftBottom: rm.top + (G.raft[v].bbox[3] - 168) * ky, min: c.min };
    }, geo);
    if (m.skip) { R.skip(`V58 geometry cross-check ${name}`, m.skip); await page.close(); continue; }
    const ch = await layerBox(page, `#board .cell[data-n="${m.T}"] .chB`), rf = await layerBox(page, `#board .cell[data-n="${m.M}"] .rafts`);
    const dC = Math.abs(ch.top - m.chestTop), dR = Math.abs(rf.bottom - m.raftBottom);
    R.verdict(dC <= 1 && dR <= 1, `V58 geometry cross-check ${name} (tile ${m.T} chest f${m.f} vs raft #${m.M} variant ${m.v}, rest pose)`,
      `chest top model ${m.chestTop.toFixed(2)} / pixels ${ch.top.toFixed(2)} (d ${dC.toFixed(2)}) · raft bottom model ${m.raftBottom.toFixed(2)} / pixels ${rf.bottom.toFixed(2)} (d ${dR.toFixed(2)}) · rest clearance pixels ${(ch.top - rf.bottom).toFixed(2)} px, worst bob ${m.min} px`);
    await page.close();
  }
  for (const [name, vp] of [LAYOUTS[0], LAYOUTS[2]]) {
    const { page, errs } = await open(vp);
    const r = await page.evaluate(async () => {
      const snap = () => { const x = window.__kenoDev.lidTable(); return { step: x.step, min: x.min, tf: [...document.querySelectorAll('#board .num')].map(n => n.style.transform).join('|') }; };
      const A = snap();
      let sheet, idx, text;
      for (const sh of document.styleSheets) { try { [...sh.cssRules].forEach((ru, i) => { if (ru instanceof CSSFontFaceRule && /Lilita One/.test(ru.cssText)) { sheet = sh; idx = i; text = ru.cssText; } }); } catch (e) {} }
      if (!sheet) return { error: 'no Lilita @font-face rule found' };
      sheet.deleteRule(idx);
      await new Promise(r => setTimeout(r, 300));
      const fallback = ![...document.fonts].some(f => /Lilita One/.test(f.family));
      dispatchEvent(new Event('resize')); await new Promise(r => setTimeout(r, 500));
      const mid = snap();
      sheet.insertRule(text, idx); await document.fonts.load('100px "Lilita One"'); await new Promise(r => setTimeout(r, 700));
      const B = snap();
      return { A, mid: { step: mid.step, min: mid.min, sameTf: mid.tf === A.tf }, B: { step: B.step, min: B.min }, sameTf: B.tf === A.tf, fallback };
    });
    if (r.error) { R.fault(`V58 ${name} font order`, r.error); await page.close(); continue; }
    R.verdict(r.fallback && r.B.step === r.A.step && r.B.min === r.A.min && r.sameTf && !errs.length, `V58 ${name} font order mask -> font (fallback relayout first, font later)`,
      `normal order step ${r.A.step} min ${r.A.min} · during fallback step ${r.mid.step} min ${r.mid.min} (numerals moved: ${!r.mid.sameTf}) · after the font step ${r.B.step} min ${r.B.min} · numerals equal to normal order ${r.sameTf}`);
    // the font-order case must be able to fail: the fallback state itself (numerals on the fallback font) must differ
    R.verdict(r.mid.sameTf, `V58 ${name} font-order control: during the fallback relayout the numerals equal the normal order (must FAIL: the fallback font moves them)`, `numerals moved during fallback: ${!r.mid.sameTf}`, true);
    await page.close();
  }
} catch (err) { R.fault('crash', String(err && err.stack || err).split('\n').slice(0, 3).join(' | ')); }
finally { await close(); H.stopServer(); }
R.skip('V58 desktop board 24 / scale 1.00', 'the game has one board (40, js/math.js) and one scale; the preview-only toggles are not ported');
console.log('LID TABLE (CSS px; step = highest cap passing L1, else the floor D and the layout FAILS):');
table.forEach(l => console.log('  ' + l));
R.out.forEach(l => console.log(l));
console.log(`server: ${server} · static layout (no timing, no CPU gate)`);
console.log(R.notRun.length ? 'NOT RUN / NIET UITGEVOERD (never counted as PASS): ' + R.notRun.join(' · ') : 'NOT RUN / NIET UITGEVOERD: none');
console.log(R.fails ? `RESULT FAIL (${R.fails} bad lines${R.faults ? `, of which ${R.faults} INSTRUMENT FAULT(s)` : ''})` : 'RESULT PASS (every line passes, every must-fail control fails)');
process.exit(R.fails ? 1 : 0);
