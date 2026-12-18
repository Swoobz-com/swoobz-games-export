// S9 gate V58 (HIT-RULES-D14 S8.41 / S8.47): lid clearance per layout, on the standalone preview in headless Chrome.
// The table comes from window.S8.lidReport(): the alpha >= 0.1 hulls of the cropped art (lid-geom.js) posed over one full bob /
// float period (120 samples), every frame the cap plays, every tile, the row above's columns c-1..c+1 in every state (raft +
// numeral ink, boat hull + rig, chest body + lid at every frame, badge), the HUD for the top row. PASS = min >= 6.0 CSS px.
// r10: ladder A -> B -> C -> D (D = rest at f2 50 deg, orchestrator ruling). Layouts: desktop 1440 x 900 board 40 + 24 at scale 1.00 + 1.15; phones 360 x 780, 393 x 852, 412 x 915 at board 40.
// Controls on the tightest layout: (must-fail) lid raised by (min - 5) px -> 5 px; (must-fail) step A forced; (must-fail) step C forced;
// (must-pass) lid raised by (min - 7) px -> 7 px. Geometry cross-check: the model's REST-pose chest top and raft bottom of the
// binding pair vs the rendered alpha >= 0.1 pixels (isolated layers, DPR 2), must agree within 1 CSS px.
// Run from swoob-keno/:  node _s9-lid-check.mjs
import { createRequire } from 'node:module';
const puppeteer = createRequire(new URL('../package.json', import.meta.url))('puppeteer-core');
import { mkdtemp, rm } from 'node:fs/promises'; import { tmpdir } from 'node:os'; import { join } from 'node:path'; import { pathToFileURL } from 'node:url';
const profile = await mkdtemp(join(tmpdir(), 'swoob-keno-v58-'));
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', userDataDir: profile, protocolTimeout: 180000, args: ['--no-sandbox'] });
const URL0 = pathToFileURL(process.cwd() + '/preview-s8/keno-s8-motions.html').href;
const D = { width: 1440, height: 900 };
const LAYOUTS = [['desktop 40 @1.15', D, ''], ['desktop 40 @1.00', D, '?scale=100'], ['desktop 24 @1.15', D, '?board=24'], ['desktop 24 @1.00', D, '?board=24&scale=100'],
  ['phone 360x780', { width: 360, height: 780, deviceScaleFactor: 3, isMobile: true, hasTouch: true }, ''], ['phone 393x852', { width: 393, height: 852, deviceScaleFactor: 3, isMobile: true, hasTouch: true }, ''],
  ['phone 412x915', { width: 412, height: 915, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true }, '']];
let fails = 0; const out = [], table = [];
const verdict = (ok, name, info, mustFail = false) => { const good = mustFail ? !ok : ok; if (!good) fails++; out.push(`${good ? 'OK  ' : 'BAD '} ${mustFail ? '[control ' + (ok ? 'PASSED = BAD' : 'FAILED = good') + '] ' : ''}${name} ${ok ? 'PASS' : 'FAIL'} ${info}`); };
const open = async (vp, q) => { const page = await browser.newPage(); await page.setViewport(vp); const errs = []; page.on('pageerror', e => errs.push(String(e))); await page.goto(URL0 + q, { waitUntil: 'load' }); await new Promise(r => setTimeout(r, 1500)); return { page, errs }; };

// rendered alpha >= 0.1 bbox (CSS px) of ONE layer: everything else hidden, transparent page, DPR-2 screenshot decoded in-page
async function layerBox(page, selector) {
  await page.evaluate(sel => {
    document.getAnimations().forEach(a => a.cancel());             // rest pose: every idle loop off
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
  for (const [name, vp, q] of LAYOUTS) {
    const { page, errs } = await open(vp, q);
    const r = await page.evaluate(() => window.S8.lidReport());
    const ch = r.steps.filter(s => s.step === r.step)[0];
    table.push(`${name.padEnd(18)} S ${String(r.S).padEnd(6)} step ${r.step}${r.failBelowC ? ' (floor, FAILS)' : ''} min ${r.min} px · ${r.steps.map(s => s.step + ' ' + s.min).join(' / ')} · per frame f0-f5 ${r.perFrame.map(p => p.min).join(' / ')} · binding tile ${ch.at.tile} vs ${ch.at.nb}`);
    verdict(r.pass && !errs.length, `V58 ${name}`, `step ${r.step} min ${r.min} px${errs.length ? ' errs ' + errs : ''}`);
    if (!tight || r.min < tight.min) tight = { name, vp, q, min: r.min };
    await page.close();
  }
  // controls + geometry cross-check on the tightest layout, and on desktop 40 @1.15
  const { page } = await open(tight.vp, tight.q);
  const lo = await page.evaluate(m => window.S8.lidReport({ raisePx: m - 5 }), tight.min);
  verdict(lo.min >= 6, `V58 ${tight.name} lid raised by (min - 5) = ${(tight.min - 5).toFixed(2)} px`, `min ${lo.min} px`, true);
  const fa = await page.evaluate(() => window.S8.lidReport({ force: 'A' }));
  verdict(fa.min >= 6, `V58 ${tight.name} step A forced`, `min ${fa.min} px`, true);
  const fc = await page.evaluate(() => window.S8.lidReport({ force: 'C' }));
  verdict(fc.min >= 6, `V58 ${tight.name} step C forced`, `min ${fc.min} px`, true);
  const hi = await page.evaluate(m => window.S8.lidReport({ raisePx: m - 7 }), tight.min);
  verdict(hi.min >= 6, `V58 ${tight.name} must-PASS control: lid raised by (min - 7) = ${(tight.min - 7).toFixed(2)} px`, `min ${hi.min} px`);
  await page.close();
  for (const [name, vp, q] of [LAYOUTS[0], LAYOUTS[5]]) {
    const { page } = await open({ ...vp, deviceScaleFactor: 2 }, q);
    const m = await page.evaluate(() => {
      const r = window.S8.lidReport(), c = r.steps.filter(s => s.step === r.step)[0], T = c.at.tile, M = +c.at.nb.split('#')[1], G = window.S8_LID_GEOM, cell = n => window.S8.cells[n];
      const rt = cell(T).getBoundingClientRect(), rm = cell(M).getBoundingClientRect(), ky = rt.height / 320, v = cell(M).dataset.raft;
      window.S8draw.probeChest(T, false, c.worstFrame);
      return { T, M, f: c.worstFrame, v, chestTop: rt.top + (G.chest[c.worstFrame].bbox[1] - 168) * ky, raftBottom: rm.top + (G.raft[v].bbox[3] - 168) * ky, min: c.min };
    });
    const ch = await layerBox(page, `.cell[data-n="${m.T}"] .chB`), rf = await layerBox(page, `.cell[data-n="${m.M}"] .rafts`);
    const dC = Math.abs(ch.top - m.chestTop), dR = Math.abs(rf.bottom - m.raftBottom);
    verdict(dC <= 1 && dR <= 1, `V58 geometry cross-check ${name} (tile ${m.T} chest f${m.f} vs raft #${m.M} variant ${m.v}, rest pose)`,
      `chest top model ${m.chestTop.toFixed(2)} / pixels ${ch.top.toFixed(2)} (d ${dC.toFixed(2)}) · raft bottom model ${m.raftBottom.toFixed(2)} / pixels ${rf.bottom.toFixed(2)} (d ${dR.toFixed(2)}) · rest clearance pixels ${(ch.top - rf.bottom).toFixed(2)} px, worst bob ${m.min} px`);
    await page.close();
  }
  // r12 (fable MAJOR): font-order case. Normal order first; then the numeral font is removed (the @font-face rule deleted), a relayout
  // runs with the fallback font (as when the water mask lands before the font), and the font is put back. The cap in force after the
  // font arrives must equal the normal order's step and min px, and every numeral transform must equal the normal-order one.
  for (const [name, vp, q] of [LAYOUTS[0], LAYOUTS[5]]) {
    const { page, errs } = await open(vp, q);
    const r = await page.evaluate(async () => {
      const snap = () => { const x = window.S8.lidReport(); return { step: x.step, min: x.min, tf: window.S8.cells.filter(Boolean).map(c => c.querySelector('.num').style.transform).join('|') }; };
      const A = snap();
      let sheet, idx, text;
      for (const sh of document.styleSheets) { try { [...sh.cssRules].forEach((ru, i) => { if (ru instanceof CSSFontFaceRule && /Lilita One/.test(ru.cssText)) { sheet = sh; idx = i; text = ru.cssText; } }); } catch (e) {} }
      sheet.deleteRule(idx);
      await new Promise(r => setTimeout(r, 300));
      const fallback = ![...document.fonts].some(f => /Lilita One/.test(f.family));   // fonts.check() is true for a family with no face
      dispatchEvent(new Event('resize')); await new Promise(r => setTimeout(r, 400));
      const mid = snap();
      sheet.insertRule(text, idx); await document.fonts.load('100px "Lilita One"'); await new Promise(r => setTimeout(r, 600));
      const B = snap();
      return { A, mid: { step: mid.step, min: mid.min, sameTf: mid.tf === A.tf }, B: { step: B.step, min: B.min }, sameTf: B.tf === A.tf, fallback };
    });
    verdict(r.fallback && r.B.step === r.A.step && r.B.min === r.A.min && r.sameTf && !errs.length, `V58 ${name} font order mask -> font (fallback relayout first, font later)`,
      `normal order step ${r.A.step} min ${r.A.min} · during fallback step ${r.mid.step} min ${r.mid.min} (numerals moved: ${!r.mid.sameTf}) · after the font step ${r.B.step} min ${r.B.min} · numerals equal to normal order ${r.sameTf}`);
    await page.close();
  }
} finally { await browser.close(); await rm(profile, { recursive: true, force: true }); }
console.log('LID TABLE (CSS px; step = highest cap passing L1, else the floor D and the layout FAILS -> the px go to Tim):');
table.forEach(l => console.log('  ' + l));
out.forEach(l => console.log(l));
console.log(fails ? `RESULT FAIL (${fails} bad lines)` : 'RESULT PASS');
process.exit(fails ? 1 : 0);
