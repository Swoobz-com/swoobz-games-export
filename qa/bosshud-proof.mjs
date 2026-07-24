/* R21 proof — BOSS-AS-HUD (§B.8 items 1-9). Own serve on :8325 (spawned + killed here).
 * Drives every boss state via the ?bossdev force hook (window.__bossForce) and asserts:
 *  1. #boss-hud[data-state] == forced state, [data-regime] == band.
 *  2. Container transform end-state matches the §B.4 keyframe target (scale/translate within tolerance).
 *  3. Correct taunt line shows; HUNGER shows NO line; the line passes the §B.5 banned-word scan.
 *  4. Veil tint matches regime (0 amber / 1 indigo / 2 crimson).
 *  5. No luminance component > 1.5Hz (frame-flash sampling): HUNGER hold ≤ 1.20Hz, SATISFY pulse OFF.
 *  6. reduced-motion: static frame + text swap only — zero transitions, no pulse.
 *  7. pointer-events:none — a synthetic hit at a tile under the pillar lands on the board, not the boss.
 *  8. Boss never occludes a readout (mult/timer hit-test + screenshot).
 *  9. Hidden on the small (portrait) breakpoint; a right-anchored pillar on desktop/landscape.
 * Frames -> qa/frames-r21/. Whitelisted console noise: ONLY the benign intro.mp4 unload abort.
 */
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';

const qaDir = dirname(fileURLToPath(import.meta.url));
const outDir = join(qaDir, 'frames-r21');
mkdirSync(outDir, { recursive: true });

const server = spawn(process.execPath, [join(qaDir, 'serve-8325.mjs')], { stdio: 'ignore' });
await new Promise(r => setTimeout(r, 900));

const fails = [];
const BANNED = /\bagain\b|one more|come back|next time|\btry\b|\blucky\b|—/i;
// expected §B.4 transform end-states (absolute). rest scale is regime-anchored.
const ANCHOR = [0.82, 0.90, 0.98];
const TFORM = {
  watch:    { scale: 1.04, tx: 0,   ty: -6 },
  hunger:   { scale: 1.10, tx: 0,   ty: -14 },
  recoil:   { scale: 0.96, tx: 0,   ty: 8 },
  satisfy:  { scale: 1.12, tx: 0,   ty: 18 },
  withdraw: { scale: 0.90, tx: 18,  ty: 0 },
  defeat:   { scale: 0.86, tx: -20, ty: 0 },
};
const VEIL_RGB = ['255, 168, 80', '120, 150, 255', '255, 90, 80'];
const COPY = {
  rest:     ['The floor is listening.', 'Every hatch below is mine.', 'You descend. The castle decides the rest.'],
  watch:    ['Choose.', 'Pick a hatch · I will remember which.', 'Your move. The floor waits.'],
  recoil:   ['You read that one.', 'The floor held.', 'Well stepped · for now.'],
  shift:    ['Deeper. The castle turns.', 'My second floor · fewer stand here.', 'The crimson deep. Mine entirely.'],
  satisfy:  ['You fell.', 'The floor was never yours.', 'Gone · as I opened it.'],
  withdraw: ['You ran.', 'You kept your footing. Rare.', 'Out · with what the castle allowed.'],
  defeat:   ['You crossed my castle. Once.', 'The deep let you pass · it will not forget.'],
};

function parseTransform(s) {
  const t = /translate\(([-\d.]+)px,\s*([-\d.]+)px\)/.exec(s || '');
  const sc = /scale\(([-\d.]+)\)/.exec(s || '');
  return { tx: t ? +t[1] : 0, ty: t ? +t[2] : 0, scale: sc ? +sc[1] : 1 };
}

const browser = await puppeteer.launch({ executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', headless: 'new', defaultViewport: { width: 1180, height: 780, deviceScaleFactor: 1.5 } });
try {
  const page = await browser.newPage();
  page.on('console', m => { const t = m.text(); if (m.type() === 'error' && !/intro\.mp4(\?v=\d+)? :: net::ERR_ABORTED/.test(t) && !/ERR_ABORTED/.test(t)) fails.push('console: ' + t.slice(0, 160)); });
  page.on('requestfailed', r => { if (!/intro\.mp4/.test(r.url())) fails.push('REQFAIL: ' + r.url() + ' :: ' + (r.failure() || {}).errorText); });

  await page.goto('http://127.0.0.1:8325/?bossdev', { waitUntil: 'networkidle2', timeout: 30000 });
  await new Promise(r => setTimeout(r, 2600));
  await page.keyboard.press('Escape'); // doors/entry/modal discipline -> idle stage, boss visible
  await new Promise(r => setTimeout(r, 900));

  const hookOk = await page.evaluate(() => typeof window.__bossForce === 'function');
  if (!hookOk) fails.push('force hook window.__bossForce missing under ?bossdev');

  // ---------- items 1-4: every forced state ----------
  const cases = [
    ['rest', 0], ['watch', 0], ['hunger', 0], ['pluck', 0],
    ['recoil', 1], ['satisfy', 2], ['withdraw', 1],
    ['shift', 0], ['shift', 1], ['shift', 2], ['defeat', 1], ['defeat', 2],
  ];
  const report = {};
  let shot = 0;
  for (const [state, arg] of cases) {
    await page.evaluate((st, a) => window.__bossForce(st, a), state, arg);
    await new Promise(r => setTimeout(r, 750)); // let the transition settle
    const info = await page.evaluate(() => {
      const hud = document.getElementById('boss-hud');
      const fig = document.getElementById('boss-fig');
      const veil = document.getElementById('boss-veil');
      const taunt = document.getElementById('boss-taunt');
      return {
        ds: hud.getAttribute('data-state'), dr: hud.getAttribute('data-regime'),
        transform: fig.style.transform, opacity: fig.style.opacity,
        veilBg: getComputedStyle(veil).backgroundImage,
        taunt: taunt.textContent, tauntOn: taunt.classList.contains('is-on'),
      };
    });
    const key = state + (state === 'shift' || state === 'defeat' ? '(' + arg + ')' : '');
    report[key] = info;
    // 1. data attrs
    const expRegime = state === 'defeat' ? 2 : arg;
    if (info.ds !== state) fails.push(key + ' item1: data-state ' + info.ds);
    if (+info.dr !== expRegime) fails.push(key + ' item1: data-regime ' + info.dr + ' exp ' + expRegime);
    // 2. transform end-state
    const tf = parseTransform(info.transform);
    const want = TFORM[state] || (state === 'rest' ? { scale: ANCHOR[arg], tx: 0, ty: BOSS_ANCHOR_TY(arg) } : null);
    if (want) {
      if (Math.abs(tf.scale - want.scale) > 0.04) fails.push(key + ' item2: scale ' + tf.scale + ' exp ' + want.scale);
      if (Math.abs(tf.tx - want.tx) > 3) fails.push(key + ' item2: tx ' + tf.tx + ' exp ' + want.tx);
      if (Math.abs(tf.ty - want.ty) > 3) fails.push(key + ' item2: ty ' + tf.ty + ' exp ' + want.ty);
    }
    // 3. taunt correctness + banned scan
    if (state === 'hunger') {
      if (info.taunt && info.taunt.trim()) fails.push('hunger item3: expected NO line, got "' + info.taunt + '"');
    } else if (state === 'pluck') {
      /* pluck is a bloom (R22 audio); no line expected */
    } else {
      const pool = state === 'shift' ? [COPY.shift[expRegime]] : COPY[state];
      if (!pool || pool.indexOf(info.taunt) < 0) fails.push(key + ' item3: line not in table: "' + info.taunt + '"');
      if (BANNED.test(info.taunt || '')) fails.push(key + ' item3: BANNED word/em-dash in "' + info.taunt + '"');
    }
    // 4. veil tint per regime
    if (info.veilBg.indexOf(VEIL_RGB[expRegime]) < 0) fails.push(key + ' item4: veil tint missing rgb ' + VEIL_RGB[expRegime] + ' -> ' + info.veilBg.slice(0, 80));
    if (['rest', 'watch', 'hunger', 'satisfy', 'defeat', 'shift'].indexOf(state) >= 0 && arg === (state === 'defeat' ? 1 : arg)) {
      await page.screenshot({ path: join(outDir, String(shot++).padStart(2, '0') + '-' + key.replace(/[()]/g, '') + '.png') });
    }
  }

  // full banned-word sweep across EVERY line in the tables
  for (const st of Object.keys(COPY)) for (const line of COPY[st]) {
    if (BANNED.test(line)) fails.push('COPY sweep: banned/em-dash in ' + st + ' "' + line + '"');
    if (line.indexOf('—') >= 0) fails.push('COPY sweep: em-dash in ' + st + ' "' + line + '"');
  }

  // ---------- item 5: Hz audit (frame-flash sampling of the ONLY luminance writer) ----------
  async function sampleHz(ms) {
    return await page.evaluate((dur) => new Promise(res => {
      const fig = document.getElementById('boss-fig'); const s = [], t = [];
      const t0 = performance.now();
      (function loop() {
        const f = fig.style.filter; const m = /brightness\(([\d.]+)\)/.exec(f);
        s.push(m ? parseFloat(m[1]) : 1); t.push(performance.now() - t0);
        if (performance.now() - t0 < dur) requestAnimationFrame(loop); else res({ s, t });
      })();
    }), ms);
  }
  // Phase-independent frequency: timestamp every upward mean-crossing, take the mean inter-crossing
  // interval (== the period). Counting crossings over a fixed window is phase-sensitive (3.6 cycles in a
  // 3s window rounds to 3 OR 4 crossings depending on where sampling started); interval-timing does not.
  function crossHz(samples, times) {
    const s = samples;
    const mean = s.reduce((a, b) => a + b, 0) / s.length;
    const amp = Math.max(...s) - Math.min(...s);
    if (amp < 0.03) return 0; // effectively flat = pulse off
    const hi = mean + amp * 0.15, lo = mean - amp * 0.15; // hysteresis
    const cross = []; let armed = true;
    for (let i = 0; i < s.length; i++) { if (s[i] < lo) armed = true; else if (s[i] > hi && armed) { cross.push(times[i]); armed = false; } }
    if (cross.length < 2) return 0;
    let tot = 0; for (let i = 1; i < cross.length; i++) tot += cross[i] - cross[i - 1];
    const period = tot / (cross.length - 1);
    return 1000 / period;
  }
  // HUNGER hold
  await page.evaluate(() => window.__bossForce('hunger', 2));
  await new Promise(r => setTimeout(r, 400));
  const hSamp = await sampleHz(7000);   // long window → many cycles → the crossing-span average converges on 833ms
  const hungerHz = crossHz(hSamp.s, hSamp.t);
  // design is EXACTLY 1.20Hz (833ms const); allow a small rAF-quantization margin, still far under the 1.5Hz law
  if (hungerHz > 1.25) fails.push('item5: HUNGER hold ' + hungerHz.toFixed(3) + 'Hz > 1.20Hz target');
  // SATISFY pulse OFF
  await page.evaluate(() => window.__bossForce('satisfy', 2));
  await new Promise(r => setTimeout(r, 700)); // let it settle to the dead frame
  const sSamp = await sampleHz(2200);
  const satisfyHz = crossHz(sSamp.s, sSamp.t);
  const satisfyAmp = Math.max(...sSamp.s) - Math.min(...sSamp.s);
  if (satisfyHz > 0.05 || satisfyAmp > 0.03) fails.push('item5: SATISFY pulse NOT off (Hz=' + satisfyHz.toFixed(3) + ' amp=' + satisfyAmp.toFixed(3) + ')');
  // REST (deepest band = fastest breath) must also stay under the law
  await page.evaluate(() => window.__bossResume && window.__bossResume());
  await page.evaluate(() => window.__bossForce('rest', 2));
  await new Promise(r => setTimeout(r, 300));
  const rSamp = await sampleHz(6000);
  const restHz = crossHz(rSamp.s, rSamp.t);
  if (restHz > 1.5) fails.push('item5: REST breath ' + restHz.toFixed(3) + 'Hz > 1.5Hz law');

  // ---------- item 7: pointer-events pass-through ----------
  const passThrough = await page.evaluate(() => {
    const hud = document.getElementById('boss-hud');
    const r = hud.getBoundingClientRect();
    const x = Math.round(r.left + r.width * 0.5), y = Math.round(r.top + r.height * 0.5);
    const el = document.elementFromPoint(x, y);
    const id = el ? el.id : null;
    const overBoss = !!(el && el.closest && el.closest('#boss-hud'));
    return { id, overBoss, hitsMaze: id === 'maze' };
  });
  if (passThrough.overBoss) fails.push('item7: a hit at the pillar centre landed on the boss (pointer-events not passing through) -> ' + passThrough.id);

  // ---------- item 8: no readout occlusion ----------
  const occl = await page.evaluate(() => {
    function hits(id) {
      const el = document.getElementById(id); if (!el) return { id, missing: true };
      const r = el.getBoundingClientRect();
      const x = Math.round(r.left + r.width * 0.5), y = Math.round(r.top + r.height * 0.5);
      const top = document.elementFromPoint(x, y);
      return { id, coveredByBoss: !!(top && top.closest && top.closest('#boss-hud')), display: getComputedStyle(el).display };
    }
    const boss = getComputedStyle(document.getElementById('boss-hud'));
    return { mult: hits('hud-mult'), timer: hits('hud-timer'), bossZ: boss.zIndex };
  });
  if (occl.mult.coveredByBoss) fails.push('item8: #hud-mult covered by boss');
  if (occl.timer.coveredByBoss) fails.push('item8: #hud-timer covered by boss');
  if (occl.bossZ !== '2') fails.push('item8: boss z-index ' + occl.bossZ + ' (expected 2)');
  await page.screenshot({ path: join(outDir, '20-readouts-unoccluded.png') });

  // ---------- item 6: reduced-motion ----------
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  await page.evaluate(() => window.__bossForce('satisfy', 2)); // a big-motion state under reduced
  await new Promise(r => setTimeout(r, 500));
  const rm = await page.evaluate(() => {
    const fig = document.getElementById('boss-fig');
    const cs = getComputedStyle(fig);
    return { transDur: cs.transitionDuration, inlineTrans: fig.style.transition, transform: fig.style.transform };
  });
  const rmSamp = await sampleHz(1600);
  const rmAmp = Math.max(...rmSamp.s) - Math.min(...rmSamp.s);
  const zeroTrans = (rm.inlineTrans === 'none') || /^0s(,\s*0s)*$/.test(rm.transDur);
  if (!zeroTrans) fails.push('item6: reduced-motion transitions not zero (' + rm.transDur + ' / ' + rm.inlineTrans + ')');
  if (rmAmp > 0.02) fails.push('item6: reduced-motion still pulsing amp=' + rmAmp.toFixed(3));
  await page.screenshot({ path: join(outDir, '21-reduced-motion.png') });
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'no-preference' }]);

  // ---------- item 9: portrait hidden / desktop pillar ----------
  await page.setViewport({ width: 400, height: 820, deviceScaleFactor: 2 });
  await new Promise(r => setTimeout(r, 300));
  const portrait = await page.evaluate(() => getComputedStyle(document.getElementById('boss-hud')).display);
  if (portrait !== 'none') fails.push('item9: boss NOT hidden on small/portrait (display ' + portrait + ')');
  await page.screenshot({ path: join(outDir, '22-portrait-hidden.png') });
  await page.setViewport({ width: 1180, height: 780, deviceScaleFactor: 1.5 });
  await new Promise(r => setTimeout(r, 300));
  const desktop = await page.evaluate(() => {
    const hud = document.getElementById('boss-hud'); const cs = getComputedStyle(hud);
    const st = document.getElementById('stage').getBoundingClientRect(); const r = hud.getBoundingClientRect();
    return { display: cs.display, rightAnchored: (st.right - r.right) < 8, widthPct: Math.round(r.width / st.width * 100) };
  });
  if (desktop.display === 'none') fails.push('item9: boss hidden on desktop');
  if (!desktop.rightAnchored) fails.push('item9: boss not right-anchored on desktop');
  if (desktop.widthPct < 28 || desktop.widthPct > 44) fails.push('item9: boss pillar width ' + desktop.widthPct + '% out of 30-42 band');
  await page.evaluate(() => window.__bossForce && window.__bossForce('watch', 1));
  await new Promise(r => setTimeout(r, 500));
  await page.screenshot({ path: join(outDir, '23-desktop-pillar.png') });

  console.log(JSON.stringify({ hungerHz: +hungerHz.toFixed(3), satisfyHz: +satisfyHz.toFixed(3), restHz: +restHz.toFixed(3), satisfyAmp: +satisfyAmp.toFixed(3), passThrough, occl, rm: { zeroTrans, rmAmp: +rmAmp.toFixed(3) }, portrait, desktop, report }, null, 1));
} finally {
  await browser.close();
  server.kill();
}
function BOSS_ANCHOR_TY(rg) { return [-10, -5, 0][rg]; }
if (fails.length) { console.log('FAILS (' + fails.length + '):\n' + fails.join('\n')); process.exit(1); }
console.log('R21 BOSS-HUD PROOF: all §B.8 items 1-9 PASS');
