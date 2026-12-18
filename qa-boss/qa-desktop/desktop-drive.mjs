// ============================================================================================
// DESKTOP QA DRIVER — phase 282 free-roster playables (gargoyle-spear / lich-scythe / oni-tetsubo)
// Real Chrome (HEADFUL by default), real mouse clicks at element centres, DPR 1.
// Viewports: 1440x900 and 1920x1080.
// READ-ONLY: writes nothing outside qa-boss/qa-desktop/.
//
// Per (viewport x fighter) it drives:  title -> CHOOSE YOUR FIGHT -> VERSUS CPU BRUTE EASY ->
// CHOOSE YOUR FIGHTER (click the tile by aria-label) -> CONFIRM -> STAKE+FIGHT -> play exchanges
// with real clicks until the match receipt appears.
//
// It measures, from an in-page rAF recorder (never from a poll that can miss a 400ms clip):
//   * every character <video> that became visible (computed opacity > .5), its src, and whether its
//     currentTime ADVANCED while visible  -> "actually played"
//   * the FACING RULE wrapper's COMPUTED transform for each slot, plus the cumulative scaleX sign
//     of the whole ancestor chain (the honest on-screen answer)
//   * rAF frame timestamps for a frame-cost distribution
// plus, from node: console errors, failed requests, any response >= 400, layout overlap and
// horizontal overflow.
// ============================================================================================
import { createRequire } from 'module';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { mkdirSync, writeFileSync } from 'fs';
const HERE = dirname(fileURLToPath(import.meta.url));
const require = createRequire(join(HERE, '..', '..', 'noop.js'));
const puppeteer = require('puppeteer-core');
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const BASE = 'http://localhost:5362';
const URL = BASE + '/?dev=1';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const HEADLESS = process.argv.includes('--headless');

const VIEWPORTS = [
  { w: 1440, h: 900, tag: '1440x900' },
  { w: 1920, h: 1080, tag: '1920x1080' },
];
const TARGETS = [
  { id: 'gargoyle-spear', label: 'GARGOYLE SPEAR' },
  { id: 'lich-scythe', label: 'LICH SCYTHE' },
  { id: 'oni-tetsubo', label: 'ONI TETSUBO' },
];

// ── in-page recorder ────────────────────────────────────────────────────────────────────────
const RECORDER = () => {
  if (window.__qa) return;
  const qa = {
    clips: {},        // key "slot|src" -> record
    frames: [],       // rAF timestamps
    longFrames: [],
    started: performance.now(),
  };
  window.__qa = qa;
  const chainScaleX = (el) => {
    // Multiply the 'a' component of every ancestor transform up to (and including) .fr-stage.
    let prod = 1;
    const chain = [];
    for (let n = el; n && n !== document.documentElement; n = n.parentElement) {
      const t = getComputedStyle(n).transform;
      if (t && t !== 'none') {
        const nums = t.replace(/^matrix(3d)?\(/, '').replace(/\)$/, '').split(',').map(Number);
        const a = nums[0];
        if (Number.isFinite(a)) { prod *= a; chain.push((n.className || n.tagName) + ' => ' + t); }
      }
    }
    return { prod, chain };
  };
  const slotOf = (v) => {
    const f = v.closest('.fr-fighter');
    if (f) {
      const all = [...document.querySelectorAll('.fr-fighter')];
      const i = all.indexOf(f);
      return { where: 'fight', slot: i === 0 ? 'p1' : i === 1 ? 'p2' : 'p' + i, left: f.style.left };
    }
    const p = v.closest('.fr-select-preview');
    if (p) {
      const all = [...document.querySelectorAll('.fr-select-preview')];
      const i = all.indexOf(p);
      return { where: 'select', slot: i === 0 ? 'p1' : 'p2', left: p.style.left };
    }
    if (v.closest('.fr-impact-layer') || v.className.includes('impact')) return { where: 'impact', slot: '-', left: '' };
    return { where: 'other', slot: '-', left: '' };
  };
  const mirrorWrapperOf = (v) => {
    const f = v.closest('.fr-fighter');
    if (f) return [...f.children].find((c) => c.contains(v)) || null;
    const p = v.closest('.fr-select-preview');
    if (p) return p.querySelector('.fr-select-preview-inner');
    return null;
  };
  const tick = () => {
    const t = performance.now();
    if (qa.frames.length < 60000) qa.frames.push(t);
    for (const v of document.querySelectorAll('video')) {
      const op = Number(getComputedStyle(v).opacity);
      if (!(op > 0.5)) continue;
      const info = slotOf(v);
      const src = (v.currentSrc || v.src || '').split('/assets/').pop();
      const key = info.where + '|' + info.slot + '|' + src;
      let r = qa.clips[key];
      if (!r) {
        const wrap = mirrorWrapperOf(v);
        const cs = chainScaleX(v);
        r = qa.clips[key] = {
          where: info.where, slot: info.slot, fighterLeft: info.left, src,
          wrapperClass: wrap ? (wrap.className || '(anon div)') : null,
          wrapperTransform: wrap ? getComputedStyle(wrap).transform : null,
          wrapperInlineTransform: wrap ? (wrap.style.transform || '(none)') : null,
          chainScaleX: cs.prod, chainDetail: cs.chain,
          videoW: v.videoWidth, videoH: v.videoHeight,
          firstT: t, lastT: t, minCT: v.currentTime, maxCT: v.currentTime,
          samples: 0, advanced: false, readyStateMin: v.readyState, err: null,
          rectFirst: (() => { const b = v.getBoundingClientRect(); return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height) }; })(),
        };
      }
      r.samples++;
      r.lastT = t;
      if (v.currentTime > r.maxCT) { r.maxCT = v.currentTime; }
      if (v.currentTime < r.minCT) r.minCT = v.currentTime;
      if (r.maxCT - r.minCT > 0.02) r.advanced = true;
      if (v.readyState < r.readyStateMin) r.readyStateMin = v.readyState;
      if (v.error) r.err = v.error.code + ':' + v.error.message;
      // refresh the transform read every sample (the mirror wrapper must never change mid-clip)
      const wrap = mirrorWrapperOf(v);
      if (wrap) {
        const tr = getComputedStyle(wrap).transform;
        if (tr !== r.wrapperTransform) r.wrapperTransformChanged = (r.wrapperTransformChanged || []).concat(tr);
      }
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  try {
    new PerformanceObserver((l) => { for (const e of l.getEntries()) qa.longFrames.push({ start: Math.round(e.startTime), dur: Math.round(e.duration) }); })
      .observe({ entryTypes: ['longtask'] });
  } catch (e) { /* longtask unsupported */ }
};

// ── helpers ─────────────────────────────────────────────────────────────────────────────────
async function centreClick(page, handle, what) {
  const el = handle.asElement ? handle.asElement() : handle;
  if (!el) throw new Error('centreClick: no element for ' + what);
  await el.evaluate((e) => e.scrollIntoView({ block: 'center', inline: 'center' }));
  const box = await el.boundingBox();
  if (!box) throw new Error('centreClick: no box for ' + what);
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 3 });
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  return { x: Math.round(box.x + box.width / 2), y: Math.round(box.y + box.height / 2) };
}
async function clickText(page, sel, txt) {
  const h = await page.evaluateHandle((sel, txt) => [...document.querySelectorAll(sel)]
    .find((e) => (e.textContent || '').toUpperCase().includes(txt.toUpperCase())) || null, sel, txt);
  return centreClick(page, h, sel + ' :: ' + txt);
}
async function clickAria(page, sel, aria) {
  const h = await page.evaluateHandle((sel, aria) => document.querySelector(sel + '[aria-label="' + aria + '"]'), sel, aria);
  return centreClick(page, h, sel + ' [' + aria + ']');
}
const shot = (page, dir, name) => page.screenshot({ path: join(dir, name + '.png') });

// ── main per-run drive ──────────────────────────────────────────────────────────────────────
async function driveOne(browser, vp, target, log) {
  const tag = `${target.id}@${vp.tag}`;
  const page = await browser.newPage();
  const errors = [], pageErrors = [], failed = [], badStatus = [];
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push({ type: m.type(), text: m.text().slice(0, 400) }); });
  page.on('pageerror', (e) => pageErrors.push(String(e).slice(0, 400)));
  page.on('requestfailed', (r) => failed.push({ url: r.url().replace(BASE, ''), err: r.failure() && r.failure().errorText }));
  page.on('response', (r) => { if (r.status() >= 400) badStatus.push({ url: r.url().replace(BASE, ''), status: r.status() }); });

  await page.setViewport({ width: vp.w, height: vp.h, deviceScaleFactor: 1 });
  await page.goto(URL, { waitUntil: 'networkidle2' });
  await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); });
  await page.goto(URL, { waitUntil: 'networkidle2' });
  await page.evaluateOnNewDocument(RECORDER);
  await page.evaluate(RECORDER);
  await sleep(1200);

  const out = { tag, fighter: target.id, viewport: vp.tag, steps: [] };
  out.viewportSeen = await page.evaluate(() => ({ dpr: devicePixelRatio, w: innerWidth, h: innerHeight }));

  // TITLE
  out.steps.push({ step: 'PRESS TO BEGIN', at: await clickText(page, 'button', 'PRESS TO BEGIN') });
  await sleep(1000);
  out.modeTitle = await page.evaluate(() => { const e = document.querySelector('.fr-section-title'); return e ? e.textContent.trim() : null; });
  // MODE -> VERSUS CPU / BRUTE EASY
  out.steps.push({ step: 'BRUTE', at: await clickText(page, 'button.fr-plaque', 'BRUTE') });
  await sleep(1500);

  // CHAR SELECT
  out.selectTitle = await page.evaluate(() => { const e = document.querySelector('.fr-select-title'); return e ? e.textContent.trim() : null; });
  out.tilesBefore = await page.evaluate(() => [...document.querySelectorAll('button.fr-select-tile')].map((b) => b.getAttribute('aria-label')));
  out.steps.push({ step: 'tile ' + target.label, at: await clickAria(page, 'button.fr-select-tile', target.label) });
  await sleep(2600);   // let the idle clip actually start
  out.selectName = await page.evaluate(() => { const e = document.querySelector('.fr-select-name'); return e ? e.textContent.trim() : null; });

  // (a) TILE CUTOUT — the tile's <img> for our fighter really decoded
  out.tile = await page.evaluate((label) => {
    const b = document.querySelector('button.fr-select-tile[aria-label="' + label + '"]');
    if (!b) return null;
    const img = b.querySelector('img');
    const crop = b.querySelector('.fr-select-crop');
    const r = b.getBoundingClientRect();
    return {
      pressed: b.getAttribute('aria-pressed'),
      hasP1Chip: !!b.querySelector('.fr-p1-chip'),
      img: img ? { src: img.currentSrc.split('/assets/').pop(), complete: img.complete, nw: img.naturalWidth, nh: img.naturalHeight } : null,
      cropTransform: crop ? getComputedStyle(crop).transform : null,
      cropInline: crop ? (crop.style.transform || '(none)') : null,
      rect: { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) },
    };
  }, target.label);

  // (b) SELECT PREVIEW idle clip live?
  out.selectPreview = await page.evaluate(() => [...document.querySelectorAll('.fr-select-preview')].map((p, i) => {
    const v = p.querySelector('video');
    const img = p.querySelector('img');
    const inner = p.querySelector('.fr-select-preview-inner');
    return {
      slot: i === 0 ? 'p1' : 'p2', left: p.style.left,
      innerComputedTransform: inner ? getComputedStyle(inner).transform : null,
      innerInlineTransform: inner ? (inner.style.transform || '(none)') : null,
      stillSrc: img ? img.currentSrc.split('/assets/').pop() : null,
      stillOpacity: img ? getComputedStyle(img).opacity : null,
      video: v ? {
        src: (v.currentSrc || v.src).split('/assets/').pop(), readyState: v.readyState, paused: v.paused,
        currentTime: Number(v.currentTime.toFixed(3)), opacity: getComputedStyle(v).opacity,
        vw: v.videoWidth, vh: v.videoHeight, err: v.error ? v.error.code : null,
      } : null,
    };
  }));
  // second read 900ms later to prove the preview idle ADVANCES
  await sleep(900);
  out.selectPreviewAdvance = await page.evaluate(() => [...document.querySelectorAll('.fr-select-preview video')].map((v) => Number(v.currentTime.toFixed(3))));

  // layout audit on charSelect
  out.layoutSelect = await page.evaluate(() => {
    const box = (s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { s, x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }; };
    const names = ['.fr-select-title', '.fr-select-name', '.fr-select-bottom', '.fr-select-grid', '.fr-arena-row', '.fr-select-confirm', '.fr-back'];
    const boxes = names.map(box).filter(Boolean);
    const ov = [];
    for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i], b = boxes[j];
      const ea = document.querySelector(a.s), eb = document.querySelector(b.s);
      // ancestor/descendant pairs ALWAYS "overlap" — that is nesting, not a layout defect.
      if (ea.contains(eb) || eb.contains(ea)) continue;
      const ix = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
      const iy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
      if (ix > 2 && iy > 2) ov.push({ a: a.s, b: b.s, ix: Math.round(ix), iy: Math.round(iy) });
    }
    return {
      boxes, overlaps: ov,
      scrollW: document.documentElement.scrollWidth, innerW: innerWidth,
      scrollH: document.documentElement.scrollHeight, innerH: innerHeight,
      offRight: boxes.filter((b) => b.x + b.w > innerWidth + 1).map((b) => b.s),
      offBottom: boxes.filter((b) => b.y + b.h > innerHeight + 1).map((b) => b.s),
    };
  });
  await shot(page, HERE, `${target.id}-${vp.tag}-1-charselect`);

  // CONFIRM -> stake -> fight
  out.steps.push({ step: 'CONFIRM', at: await clickText(page, 'button.fr-select-confirm', 'CONFIRM') });
  await sleep(1200);
  await shot(page, HERE, `${target.id}-${vp.tag}-2-stake`);
  out.steps.push({ step: 'STAKE+FIGHT', at: await clickText(page, 'button', '+ FIGHT') });
  await sleep(4200);
  out.p1Name = await page.evaluate(() => { const e = document.querySelector('.fr-nameplate-p1 .fr-nameplate-name'); return e ? e.textContent.trim() : null; });
  out.p2Name = await page.evaluate(() => { const e = document.querySelector('.fr-nameplate-p2 .fr-nameplate-name'); return e ? e.textContent.trim() : null; });
  await shot(page, HERE, `${target.id}-${vp.tag}-3-intro`);
  // the in-fight fighter boxes: still <img> decoded, and the mirror wrapper's transform per slot
  out.fightBoxes = await page.evaluate(() => [...document.querySelectorAll('.fr-fighter')].map((f, i) => {
    const img = f.querySelector('.fr-fighter-breathe img');
    const wrap = [...f.children].find((c) => c.classList.contains('fr-fighter-breathe') ? false : c.querySelector('.fr-fighter-breathe')) || [...f.children][0];
    const r = f.getBoundingClientRect();
    return {
      slot: i === 0 ? 'p1' : 'p2', left: f.style.left,
      rect: { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) },
      wrapperClass: wrap ? (wrap.className || '(anon div)') : null,
      wrapperComputedTransform: wrap ? getComputedStyle(wrap).transform : null,
      wrapperInlineTransform: wrap ? (wrap.style.transform || '(none)') : null,
      still: img ? { src: img.currentSrc.split('/assets/').pop(), complete: img.complete, nw: img.naturalWidth, nh: img.naturalHeight, opacity: getComputedStyle(img).opacity } : null,
      videos: f.querySelectorAll('video').length,
    };
  }));

  // ---- perf window marker: reset the frame log now that the fight stage is mounted
  await page.evaluate(() => { window.__qa.frames.length = 0; window.__qa.longFrames.length = 0; window.__qa.perfStart = performance.now(); });
  const cdp = await page.target().createCDPSession();
  await cdp.send('Performance.enable');
  const m0 = await cdp.send('Performance.getMetrics');

  // ---- play exchanges until the receipt shows. Picks ROTATE strike/throw/block so every attack
  // state gets a chance to win an exchange (a purely random walk can miss `block` entirely).
  let exchanges = 0, midShot = false, attackShot = false, rr = 0;
  const playMatch = async (matchNo) => {
    for (let i = 0; i < 90; i++) {
      const st = await page.evaluate(() => ({
        pickbar: !!document.querySelector('.fr-pickbar'),
        enabled: document.querySelectorAll('.fr-pick:not([disabled])').length,
        receipt: !!document.querySelector('.fr-receipt'),
      }));
      if (st.receipt) return true;
      if (st.pickbar && st.enabled > 0) {
        const picks = await page.$$('.fr-pick:not([disabled])');
        await centreClick(page, picks[rr++ % picks.length], 'fr-pick');
        exchanges++;
        await sleep(600);
        if (!attackShot) {
          const hasAtk = await page.evaluate(() => [...document.querySelectorAll('.fr-fighter video')]
            .some((v) => Number(getComputedStyle(v).opacity) > 0.5 && /attack/.test(v.currentSrc || v.src)));
          if (hasAtk) { await shot(page, HERE, `${target.id}-${vp.tag}-4-attack`); attackShot = true; }
        }
        await sleep(2200);
        if (!midShot && exchanges >= 2) { await shot(page, HERE, `${target.id}-${vp.tag}-5-midfight`); midShot = true; }
      } else {
        await sleep(700);
      }
    }
    return false;
  };
  const m1done = await playMatch(1);
  out.reachedReceipt = m1done;
  out.match1 = await page.evaluate(() => {
    const rec = document.querySelector('.fr-receipt');
    const b = document.querySelector('.fr-banner');
    return { banner: b ? b.textContent.trim() : null, rows: rec ? [...rec.querySelectorAll('.fr-receipt-row')].map((r) => r.textContent.replace(/\s+/g, ' ').trim()) : [] };
  });
  await shot(page, HERE, `${target.id}-${vp.tag}-6-result`);
  // SECOND match via REMATCH — widens state coverage (ko / attack_block / the other special takes)
  let m2done = false;
  if (m1done) {
    try {
      await clickText(page, 'button', 'REMATCH');
      await sleep(4000);
      m2done = await playMatch(2);
    } catch (e) { out.rematchErr = e.message; }
  }
  out.reachedReceipt2 = m2done;
  out.match2 = await page.evaluate(() => {
    const rec = document.querySelector('.fr-receipt');
    const b = document.querySelector('.fr-banner');
    return { banner: b ? b.textContent.trim() : null, rows: rec ? [...rec.querySelectorAll('.fr-receipt-row')].map((r) => r.textContent.replace(/\s+/g, ' ').trim()) : [] };
  });
  out.exchanges = exchanges;

  const m1 = await cdp.send('Performance.getMetrics');
  out.perf = await page.evaluate(() => {
    const f = window.__qa.frames;
    const d = [];
    for (let i = 1; i < f.length; i++) d.push(f[i] - f[i - 1]);
    d.sort((a, b) => a - b);
    const pct = (p) => (d.length ? d[Math.min(d.length - 1, Math.floor(d.length * p))] : null);
    const wall = f.length ? f[f.length - 1] - f[0] : 0;
    return {
      frames: f.length, wallMs: Math.round(wall), fps: f.length > 1 ? Number((1000 * (f.length - 1) / wall).toFixed(2)) : null,
      medianDeltaMs: pct(0.5) != null ? Number(pct(0.5).toFixed(2)) : null,
      p95DeltaMs: pct(0.95) != null ? Number(pct(0.95).toFixed(2)) : null,
      maxDeltaMs: d.length ? Number(d[d.length - 1].toFixed(2)) : null,
      over20ms: d.filter((x) => x > 20).length, over33ms: d.filter((x) => x > 33).length, over50ms: d.filter((x) => x > 50).length,
      longTasks: window.__qa.longFrames.length,
      longTaskMsTotal: window.__qa.longFrames.reduce((a, b) => a + b.dur, 0),
      videoCount: document.querySelectorAll('video').length,
    };
  });
  const grab = (m, n) => { const e = m.metrics.find((x) => x.name === n); return e ? e.value : null; };
  out.perfCdp = {};
  for (const n of ['TaskDuration', 'LayoutDuration', 'RecalcStyleDuration', 'ScriptDuration', 'Timestamp', 'JSHeapUsedSize', 'Nodes', 'LayoutCount', 'RecalcStyleCount']) {
    const a = grab(m0, n), b = grab(m1, n);
    out.perfCdp[n] = a != null && b != null ? Number((b - a).toFixed(4)) : null;
  }
  out.perfCdp.wallSec = Number((out.perfCdp.Timestamp || 0).toFixed(3));

  // layout audit in-fight (taken while the receipt overlay may be up -> re-measure the stage boxes)
  out.layoutFight = await page.evaluate(() => {
    const box = (s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { s, x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }; };
    return {
      boxes: ['.fr-stage', '.fr-hud', '.fr-nameplate-p1', '.fr-nameplate-p2', '.fr-pickbar'].map(box).filter(Boolean),
      scrollW: document.documentElement.scrollWidth, innerW: innerWidth,
      scrollH: document.documentElement.scrollHeight, innerH: innerHeight,
    };
  });

  out.result = await page.evaluate(() => {
    const t = document.body.textContent;
    const rec = document.querySelector('.fr-receipt');
    const rows = rec ? [...rec.querySelectorAll('.fr-receipt-row')].map((r) => r.textContent.replace(/\s+/g, ' ').trim()) : [];
    const banner = document.querySelector('.fr-banner');
    return { banner: banner ? banner.textContent.trim() : null, rows, victory: /VICTORY/.test(t), defeat: /DEFEAT/.test(t) };
  });
  await shot(page, HERE, `${target.id}-${vp.tag}-7-result2`);

  out.clips = await page.evaluate(() => Object.values(window.__qa.clips).map((r) => ({
    where: r.where, slot: r.slot, fighterLeft: r.fighterLeft, src: r.src, samples: r.samples,
    advanced: r.advanced, minCT: Number(r.minCT.toFixed(3)), maxCT: Number(r.maxCT.toFixed(3)),
    visibleMs: Math.round(r.lastT - r.firstT), readyStateMin: r.readyStateMin, err: r.err,
    videoW: r.videoW, videoH: r.videoH,
    wrapperClass: r.wrapperClass, wrapperComputedTransform: r.wrapperTransform,
    wrapperInlineTransform: r.wrapperInlineTransform,
    chainScaleX: Number(r.chainScaleX.toFixed(4)), chainDetail: r.chainDetail,
    wrapperTransformChanged: r.wrapperTransformChanged ? [...new Set(r.wrapperTransformChanged)] : null,
    rectFirst: r.rectFirst,
  })));
  out.console = { errors, pageErrors, failed, badStatus };
  await page.close();
  log.push(out);
  return out;
}

// ── friend-mode run: put a NEW fighter into the p2 slot of the HOST page ─────────────────────
async function driveFriendP2(browser, vp, target, log) {
  const tag = `FRIEND-p2:${target.id}@${vp.tag}`;
  const host = await browser.newPage();      // picks GORVAK, so its p2 = the peer's fighter
  const peer = await browser.newPage();      // picks the NEW fighter -> relayed as host's p2
  const errors = [], failed = [], badStatus = [];
  for (const p of [host, peer]) {
    p.on('console', (m) => { if (m.type() === 'error') errors.push({ page: p === host ? 'host' : 'peer', text: m.text().slice(0, 300) }); });
    p.on('requestfailed', (r) => failed.push({ url: r.url().replace(BASE, ''), err: r.failure() && r.failure().errorText }));
    p.on('response', (r) => { if (r.status() >= 400) badStatus.push({ url: r.url().replace(BASE, ''), status: r.status() }); });
    await p.setViewport({ width: vp.w, height: vp.h, deviceScaleFactor: 1 });
    await p.goto(URL, { waitUntil: 'networkidle2' });
    await p.evaluate(() => { localStorage.clear(); sessionStorage.clear(); });
    await p.goto(URL, { waitUntil: 'networkidle2' });
    await p.evaluate(RECORDER);
    await sleep(600);
  }
  const out = { tag, fighter: target.id, viewport: vp.tag, mode: 'friend' };

  // HOST: title -> CREATE ROOM -> charSelect (keeps GORVAK) -> CONFIRM -> stake -> commit
  await clickText(host, 'button', 'PRESS TO BEGIN'); await sleep(900);
  await clickText(host, 'button', 'CREATE ROOM'); await sleep(1200);
  await clickText(host, 'button.fr-select-confirm', 'CONFIRM'); await sleep(900);
  await clickText(host, 'button', '+ FIGHT'); await sleep(2500);
  const code = await host.evaluate(() => { const e = document.querySelector('.fr-roomcode'); return e ? e.textContent.trim() : null; });
  out.roomCode = code;
  if (!code || code === '. . .') { out.blocked = 'no room code'; await host.close(); await peer.close(); log.push(out); return out; }

  // PEER: title -> type code -> JOIN -> charSelect pick the NEW fighter -> CONFIRM -> commit
  await clickText(peer, 'button', 'PRESS TO BEGIN'); await sleep(900);
  const input = await peer.$('input.fr-input');
  await centreClick(peer, input, 'room code input');
  await peer.keyboard.type(code, { delay: 60 });
  await clickText(peer, 'button', 'JOIN'); await sleep(1500);
  // the join path lands on charSelect via pendingStart; if it went straight to 'mode', bail honestly
  const peerPhase = await peer.evaluate(() => ({
    select: !!document.querySelector('.fr-select-title'),
    room: !!document.querySelector('.fr-roomcode'),
    stake: !!document.querySelector('.fr-stake-inner'),
    joinFailed: !!document.querySelector('.fr-danger-text'),
  }));
  out.peerPhaseAfterJoin = peerPhase;
  if (peerPhase.select) {
    await clickAria(peer, 'button.fr-select-tile', target.label); await sleep(1600);
    await clickText(peer, 'button.fr-select-confirm', 'CONFIRM'); await sleep(900);
  }
  if (await peer.$('button.fr-btn')) {
    try { await clickText(peer, 'button', '+ FIGHT'); } catch (e) { out.peerCommitErr = e.message; }
  }
  await sleep(5000);

  out.hostNames = await host.evaluate(() => ({
    p1: (document.querySelector('.fr-nameplate-p1 .fr-nameplate-name') || {}).textContent || null,
    p2: (document.querySelector('.fr-nameplate-p2 .fr-nameplate-name') || {}).textContent || null,
  }));
  await shot(host, HERE, `friend-${target.id}-${vp.tag}-host`);
  await shot(peer, HERE, `friend-${target.id}-${vp.tag}-peer`);

  // play a few exchanges on BOTH pages so the p2 clips actually fire on the host
  for (let i = 0; i < 24; i++) {
    const anyDone = await host.evaluate(() => !!document.querySelector('.fr-receipt'));
    if (anyDone) break;
    for (const p of [host, peer]) {
      const picks = await p.$$('.fr-pick:not([disabled])');
      if (picks.length) await centreClick(p, picks[Math.floor(Math.random() * picks.length)], 'fr-pick');
    }
    await sleep(3000);
    if (i === 1) await shot(host, HERE, `friend-${target.id}-${vp.tag}-host-midfight`);
  }
  await shot(host, HERE, `friend-${target.id}-${vp.tag}-host-end`);

  out.hostClips = await host.evaluate(() => Object.values(window.__qa.clips).map((r) => ({
    where: r.where, slot: r.slot, fighterLeft: r.fighterLeft, src: r.src, samples: r.samples,
    advanced: r.advanced, minCT: Number(r.minCT.toFixed(3)), maxCT: Number(r.maxCT.toFixed(3)),
    wrapperClass: r.wrapperClass, wrapperComputedTransform: r.wrapperTransform,
    wrapperInlineTransform: r.wrapperInlineTransform, chainScaleX: Number(r.chainScaleX.toFixed(4)),
    chainDetail: r.chainDetail, readyStateMin: r.readyStateMin, err: r.err,
  })));
  out.console = { errors, failed, badStatus };
  await host.close(); await peer.close();
  log.push(out);
  return out;
}

// ── run ─────────────────────────────────────────────────────────────────────────────────────
(async () => {
  mkdirSync(HERE, { recursive: true });
  const browser = await puppeteer.launch({
    executablePath: CHROME, headless: HEADLESS ? 'new' : false,
    args: ['--window-size=1980,1140', '--mute-audio', '--autoplay-policy=no-user-gesture-required'],
    defaultViewport: null,
  });
  const log = [];
  const which = process.argv.find((a) => a.startsWith('--only='));
  const vpOnly = process.argv.find((a) => a.startsWith('--vp='));
  const targets = which ? TARGETS.filter((t) => t.id === which.split('=')[1]) : TARGETS;
  const vps = vpOnly ? VIEWPORTS.filter((v) => v.tag === vpOnly.split('=')[1]) : VIEWPORTS;
  for (const vp of vps) {
    for (const t of targets) {
      try {
        const r = await driveOne(browser, vp, t, log);
        console.log('DONE', r.tag, '| exchanges', r.exchanges, '| receipt', r.reachedReceipt);
      } catch (e) {
        console.log('FAILED', t.id, vp.tag, e.message);
        log.push({ tag: `${t.id}@${vp.tag}`, fatal: e.message });
      }
    }
  }
  if (process.argv.includes('--friend')) {
    for (const vp of vps) for (const t of targets) {
      try { const r = await driveFriendP2(browser, vp, t, log); console.log('DONE FRIEND', r.tag, JSON.stringify(r.hostNames || r.blocked)); }
      catch (e) { console.log('FAILED FRIEND', t.id, vp.tag, e.message); log.push({ tag: `FRIEND:${t.id}@${vp.tag}`, fatal: e.message }); }
    }
  }
  writeFileSync(join(HERE, 'desktop-report' + (which ? '-' + which.split('=')[1] : '') + (process.argv.includes('--friend') ? '-friend' : '') + '.json'), JSON.stringify(log, null, 1));
  await browser.close();
  console.log('\nwrote', join(HERE, 'desktop-report.json'));
})();
