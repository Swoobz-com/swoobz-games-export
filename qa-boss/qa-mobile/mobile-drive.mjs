// MOBILE QA driver — phase 282 free-roster fighters (gargoyle-spear / lich-scythe / oni-tetsubo).
// Drives the REAL game in real Chrome at two mobile viewports with TOUCH only, and measures:
//   1 full journey to a result and back      2 touch-target floor (>=44x44 CSS px)
//   3 no horizontal page scroll + no overlap 4 thumb reachability of STRIKE/THROW/BLOCK
//   5 the three new fighters actually render 6 frame cost during an exchange
// Modelled on qa-boss/phase28-drive.mjs (createRequire + puppeteer-core + real Chrome).
import { createRequire } from 'module';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { mkdirSync, writeFileSync, readFileSync } from 'fs';
import { createHash } from 'crypto';

const HERE = dirname(fileURLToPath(import.meta.url));
const require = createRequire(join(HERE, '..', '..', 'noop.js'));
const puppeteer = require('puppeteer-core');
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const SHOTS = HERE;
mkdirSync(SHOTS, { recursive: true });
const URL = 'http://localhost:5361/?dev=1';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const DEVICES = [
  { key: 'pixel7', name: 'Pixel 7', width: 412, height: 915, dsf: 2.625 },
  { key: 'iphone14pro', name: 'iPhone 14 Pro', width: 393, height: 852, dsf: 3 },
];
const NEW_FIGHTERS = [
  { id: 'gargoyle-spear', label: 'GARGOYLE SPEAR' },
  { id: 'lich-scythe', label: 'LICH SCYTHE' },
  { id: 'oni-tetsubo', label: 'ONI TETSUBO' },
];
const CONTROL_CLIP = 'assets/characters/thorn-warden/idle.webm';
const INTERACTIVE = 'button, [role="button"], input, select, textarea, a[href], [tabindex]:not([tabindex="-1"])';

const RESULT = { control: null, devices: {}, treeHashes: [] };

// TREE GUARD — another session edits src/ live in this repo; a mid-run HMR swap already corrupted one
// leg. Hash the files the gates depend on before/after every journey so any measurement taken over a
// mutating tree is FLAGGED, never silently reported.
const WATCH = ['src/characters/index.ts', 'src/characters/rosterGating.ts', 'src/ui/FightExperience.tsx',
  'src/ui/fight.css', 'src/engine/fightCampaign.ts', 'src/provider/fightProvider.ts',
  'src/characters/gargoyle-spear.ts', 'src/characters/lich-scythe.ts', 'src/characters/oni-tetsubo.ts'];
const REPO = process.env.QA_TREE_ROOT || join(HERE, '..', '..');
function treeHash() {
  const h = {};
  for (const f of WATCH) {
    try { h[f] = createHash('md5').update(readFileSync(join(REPO, f))).digest('hex').slice(0, 10); }
    catch (e) { h[f] = 'MISSING'; }
  }
  h.__combined = createHash('md5').update(JSON.stringify(h)).digest('hex').slice(0, 12);
  return h;
}

// ---------------------------------------------------------------------------------------------
function measureScreen(page, screenName) {
  return page.evaluate(
    (SEL, screenName) => {
      const desc = (el) => {
        const cls = el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/).join('.') : '';
        const al = el.getAttribute('aria-label');
        const txt = (el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 30);
        return el.tagName.toLowerCase() + cls + (al ? `[aria-label="${al}"]` : '') + (txt ? ` <<${txt}>>` : '');
      };
      const vis = (el) => {
        const cs = getComputedStyle(el);
        if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) === 0) return false;
        const r = el.getBoundingClientRect();
        return r.width > 0 && r.height > 0;
      };
      const controls = [...document.querySelectorAll(SEL)].filter(vis).map((el) => {
        const r = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
        const inVp = cx >= 0 && cy >= 0 && cx <= innerWidth && cy <= innerHeight;
        let hit = null;
        if (inVp) {
          const t = document.elementFromPoint(cx, cy);
          hit = t ? (t === el || el.contains(t) ? 'self' : desc(t)) : 'none';
        }
        return {
          sel: desc(el), w: +r.width.toFixed(2), h: +r.height.toFixed(2),
          x: +r.left.toFixed(1), y: +r.top.toFixed(1), cx: +cx.toFixed(1), cy: +cy.toFixed(1),
          disabled: !!el.disabled, pe: cs.pointerEvents, centreInViewport: inVp, hitTest: hit,
        };
      });
      const se = document.scrollingElement || document.documentElement;
      const stage = document.querySelector('.fr-stage');
      const sr = stage ? stage.getBoundingClientRect() : null;
      return {
        screen: screenName,
        vp: { w: innerWidth, h: innerHeight, dpr: devicePixelRatio },
        scroll: { scrollWidth: se.scrollWidth, clientWidth: se.clientWidth, scrollHeight: se.scrollHeight, clientHeight: se.clientHeight, bodyScrollWidth: document.body.scrollWidth },
        stage: sr ? { w: +sr.width.toFixed(1), h: +sr.height.toFixed(1), x: +sr.left.toFixed(1), y: +sr.top.toFixed(1) } : null,
        sw: stage ? getComputedStyle(stage).getPropertyValue('--sw').trim() : null,
        sh: stage ? getComputedStyle(stage).getPropertyValue('--sh').trim() : null,
        controls,
      };
    },
    INTERACTIVE, screenName,
  );
}

function overlapReport(page, groups) {
  return page.evaluate((groups) => {
    const out = {};
    const stage = document.querySelector('.fr-stage');
    const sr = stage ? stage.getBoundingClientRect() : null;
    for (const name of Object.keys(groups)) {
      const sel = groups[name];
      const items = [...document.querySelectorAll(sel)].map((el, i) => {
        const r = el.getBoundingClientRect();
        const al = el.getAttribute('aria-label') || (el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 18);
        const cls = typeof el.className === 'string' && el.className ? '.' + el.className.trim().split(/\s+/).join('.') : el.tagName;
        return { i, tag: `${cls}#${i}${al ? '«' + al + '»' : ''}`, l: r.left, t: r.top, rt: r.right, b: r.bottom, w: +r.width.toFixed(1), h: +r.height.toFixed(1) };
      });
      const pairs = [];
      for (let a = 0; a < items.length; a++) for (let b = a + 1; b < items.length; b++) {
        const A = items[a], B = items[b];
        const ox = Math.min(A.rt, B.rt) - Math.max(A.l, B.l);
        const oy = Math.min(A.b, B.b) - Math.max(A.t, B.t);
        if (ox > 0.5 && oy > 0.5) pairs.push({ a: A.tag, b: B.tag, ow: +ox.toFixed(1), oh: +oy.toFixed(1) });
      }
      const clipped = sr ? items.filter((it) => it.l < sr.left - 0.5 || it.rt > sr.right + 0.5 || it.t < sr.top - 0.5 || it.b > sr.bottom + 0.5)
        .map((it) => ({ tag: it.tag, box: [+it.l.toFixed(1), +it.t.toFixed(1), it.w, it.h] })) : [];
      const offVp = items.filter((it) => {
        const cx = (it.l + it.rt) / 2, cy = (it.t + it.b) / 2;
        return cx < 0 || cy < 0 || cx > innerWidth || cy > innerHeight;
      }).map((it) => ({ tag: it.tag, centre: [+((it.l + it.rt) / 2).toFixed(1), +((it.t + it.b) / 2).toFixed(1)] }));
      out[name] = { count: items.length, stageBox: sr ? [+sr.left.toFixed(1), +sr.top.toFixed(1), +sr.width.toFixed(1), +sr.height.toFixed(1)] : null, overlaps: pairs, clippedByStage: clipped, centreOffViewport: offVp };
    }
    return out;
  }, groups);
}

const phaseOf = (page) => page.evaluate(() => {
  const has = (s) => !!document.querySelector(s);
  const txt = document.body.textContent || '';
  if (has('.fr-press')) return 'title';
  if (has('.fr-select-grid')) return 'charSelect';
  if (has('.fr-map-overlay')) return 'campaignMap';
  if (has('.fr-stake-overlay')) return 'stake';
  if (has('.fr-pickbar')) return 'picking';
  if (/REMATCH/.test(txt)) return 'matchEnd';
  if (has('.fr-cards') || /CHOOSE YOUR FIGHT/.test(txt)) return 'mode';
  return 'inFight';
});

const shot = (page, name) => page.screenshot({ path: join(SHOTS, name + '.png') });

// Single TOUCH tap at the element's true centre. kind: 'text' | 'aria' | 'sel'
async function touchTap(page, kind, a, b) {
  const info = await page.evaluate((kind, a, b) => {
    let el = null;
    if (kind === 'text') el = [...document.querySelectorAll(a)].find((e) => (e.textContent || '').toUpperCase().includes(String(b).toUpperCase())) || null;
    else if (kind === 'aria') el = document.querySelector(`${a}[aria-label="${b}"]`);
    else el = document.querySelector(a);
    if (!el) return { found: false };
    const r = el.getBoundingClientRect();
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    const inVp = cx >= 0 && cy >= 0 && cx <= innerWidth && cy <= innerHeight;
    let hit = 'n/a';
    if (inVp) {
      const t = document.elementFromPoint(cx, cy);
      hit = t ? (t === el || el.contains(t) ? 'self' : (typeof t.className === 'string' && t.className ? '.' + t.className.trim().split(/\s+/).join('.') : t.tagName)) : 'none';
    }
    return { found: true, cx: +cx.toFixed(1), cy: +cy.toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1), inVp, hit };
  }, kind, a, b);
  const tag = `${kind}:${a}${b ? '/' + b : ''}`;
  if (!info.found) return { tag, ok: false, why: 'NOT FOUND', info };
  if (!info.inVp) return { tag, ok: false, why: `CENTRE OFF-VIEWPORT (${info.cx},${info.cy}) — untappable`, info };
  if (info.hit !== 'self') return { tag, ok: false, why: 'CENTRE OCCLUDED by ' + info.hit, info };
  await page.touchscreen.tap(info.cx, info.cy);
  return { tag, ok: true, info };
}

// Fallback that is NOT a touch pass — used only so the journey can continue; always reported.
async function forceClick(page, kind, a, b) {
  return page.evaluate((kind, a, b) => {
    let el = null;
    if (kind === 'text') el = [...document.querySelectorAll(a)].find((e) => (e.textContent || '').toUpperCase().includes(String(b).toUpperCase())) || null;
    else if (kind === 'aria') el = document.querySelector(`${a}[aria-label="${b}"]`);
    else el = document.querySelector(a);
    if (!el) return false;
    el.click();
    return true;
  }, kind, a, b);
}

async function waitPhase(page, want, ms = 15000) {
  const wants = Array.isArray(want) ? want : [want];
  const t0 = Date.now();
  let p = await phaseOf(page);
  while (Date.now() - t0 < ms) {
    if (wants.includes(p)) return p;
    await sleep(250);
    p = await phaseOf(page);
  }
  return p;
}

const videoProbe = (page) => page.evaluate(() => [...document.querySelectorAll('video')].map((v) => {
  const r = v.getBoundingClientRect();
  return {
    src: (v.currentSrc || v.src || '').split('/assets/')[1] || '',
    rs: v.readyState, t: +v.currentTime.toFixed(3), paused: v.paused,
    vw: v.videoWidth, vh: v.videoHeight, w: +r.width.toFixed(1), h: +r.height.toFixed(1),
    cls: v.className, err: v.error ? v.error.code : null,
  };
}));

const imgProbe = (page) => page.evaluate(() => [...document.querySelectorAll('.fr-select-tile img')].map((im) => {
  const tile = im.closest('.fr-select-tile');
  const r = im.getBoundingClientRect();
  return {
    tile: tile ? tile.getAttribute('aria-label') : null,
    src: (im.currentSrc || im.src || '').split('/assets/')[1] || '',
    complete: im.complete, nW: im.naturalWidth, nH: im.naturalHeight,
    rW: +r.width.toFixed(1), rH: +r.height.toFixed(1),
  };
}));

// ---------------------------------------------------------------------------------------------
// PERF: main-thread cost over a window. CDP Performance metrics (real main-thread task time) plus
// a rAF-delta trace for context. "time inside frame" = TaskDuration / wall over the same window.
async function perfWindow(page, cdp, ms, actFn) {
  await page.evaluate(() => {
    window.__raf = [];
    window.__lt = [];
    try {
      window.__po = new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__lt.push(+e.duration.toFixed(2)); });
      window.__po.observe({ entryTypes: ['longtask'] });
    } catch (e) { window.__ltErr = String(e); }
    let last = performance.now();
    const step = (now) => { window.__raf.push(+(now - last).toFixed(3)); last = now; window.__rafId = requestAnimationFrame(step); };
    window.__rafId = requestAnimationFrame(step);
  });
  const m0 = await cdp.send('Performance.getMetrics');
  const t0 = Date.now();
  if (actFn) await actFn();
  const remain = ms - (Date.now() - t0);
  if (remain > 0) await sleep(remain);
  const m1 = await cdp.send('Performance.getMetrics');
  const wall = Date.now() - t0;
  const trace = await page.evaluate(() => {
    cancelAnimationFrame(window.__rafId);
    try { window.__po.disconnect(); } catch (e) {}
    return { raf: window.__raf.slice(1), lt: window.__lt, ltErr: window.__ltErr || null };
  });
  const g = (m, k) => { const e = m.metrics.find((x) => x.name === k); return e ? e.value : null; };
  const d = (k) => { const a = g(m0, k), b = g(m1, k); return a == null || b == null ? null : +((b - a) * 1000).toFixed(2); };
  const raf = trace.raf.filter((x) => x > 0).sort((a, b) => a - b);
  const pct = (p) => (raf.length ? raf[Math.min(raf.length - 1, Math.floor(raf.length * p))] : null);
  return {
    wallMs: wall, frames: raf.length,
    taskMs: d('TaskDuration'), scriptMs: d('ScriptDuration'), layoutMs: d('LayoutDuration'), styleMs: d('RecalcStyleDuration'),
    mainThreadBusyPct: d('TaskDuration') != null ? +((d('TaskDuration') / wall) * 100).toFixed(1) : null,
    msPerFrameMainThread: d('TaskDuration') != null && raf.length ? +(d('TaskDuration') / raf.length).toFixed(3) : null,
    rafMedianMs: pct(0.5), rafP95Ms: pct(0.95), rafMaxMs: raf.length ? raf[raf.length - 1] : null,
    longTasks: trace.lt.length, longTaskTotalMs: +trace.lt.reduce((s, x) => s + x, 0).toFixed(1), longTaskErr: trace.ltErr,
  };
}

// ---------------------------------------------------------------------------------------------
async function controlClipCheck(page) {
  await page.goto(URL, { waitUntil: 'networkidle2' });
  return page.evaluate(async (src) => {
    const mk = (u) => new Promise((res) => {
      const v = document.createElement('video');
      v.muted = true; v.playsInline = true; v.src = u;
      const done = () => res({ url: u, rs: v.readyState, vw: v.videoWidth, err: v.error ? v.error.code : null, t: +v.currentTime.toFixed(3) });
      v.addEventListener('canplay', () => { v.play().then(() => setTimeout(done, 700), () => done()); });
      v.addEventListener('error', done);
      setTimeout(done, 6000);
      document.body.appendChild(v);
    });
    return mk(src);
  }, CONTROL_CLIP);
}

// ---------------------------------------------------------------------------------------------
async function journey(page, cdp, dev, fighter, D, wantPerf) {
  const tag = `${dev.key}-${fighter.id}`;
  const hashBefore = treeHash();
  const steps = [];
  const rec = async (kind, a, b, expectPhases, stepName) => {
    const r = await touchTap(page, kind, a, b);
    let phase = null, fell = false;
    if (r.ok) phase = await waitPhase(page, expectPhases);
    if (!r.ok || !expectPhases.includes(phase)) {
      fell = await forceClick(page, kind, a, b);
      if (fell) phase = await waitPhase(page, expectPhases);
    }
    steps.push({ step: stepName, touchOk: r.ok, why: r.why || null, box: r.info ? [r.info.w, r.info.h] : null, centre: r.info ? [r.info.cx, r.info.cy] : null, phaseAfter: phase, neededMouseFallback: fell });
    return phase;
  };

  // FRESH PROFILE
  await page.goto(URL, { waitUntil: 'networkidle2' });
  await page.evaluate(() => localStorage.clear());
  await page.goto(URL, { waitUntil: 'networkidle2' });
  await sleep(1400);

  D.screens.title = D.screens.title || await measureScreen(page, 'title');
  if (!D.shotDone) await shot(page, `${dev.key}-01-title`);

  await rec('sel', '.fr-overlay', null, ['mode'], 'title -> mode (tap PRESS TO BEGIN overlay)');
  await sleep(600);
  D.screens.mode = D.screens.mode || await measureScreen(page, 'mode');
  if (!D.shotDone) await shot(page, `${dev.key}-02-mode`);

  await rec('text', 'button.fr-plaque', 'BRUTE', ['charSelect'], 'mode -> charSelect (tap VERSUS CPU BRUTE EASY)');
  await sleep(1200);
  const cs = await measureScreen(page, 'charSelect');
  D.screens.charSelect = D.screens.charSelect || cs;
  D.overlap.charSelect = D.overlap.charSelect || await overlapReport(page, {
    selectTiles: '.fr-select-tile', arenaTiles: '.fr-arena-tile', selectButtons: '.fr-overlay button',
  });
  D.tileImgs = D.tileImgs || await imgProbe(page);
  if (!D.shotDone) await shot(page, `${dev.key}-03-charselect`);

  // Pick THIS fighter by its tile aria-label, by touch.
  const pick = await touchTap(page, 'aria', 'button.fr-select-tile', fighter.label);
  let pickedByTouch = false;
  if (pick.ok) {
    await sleep(500);
    pickedByTouch = await page.evaluate((l) => {
      const el = document.querySelector(`button.fr-select-tile[aria-label="${l}"]`);
      return !!el && el.getAttribute('aria-pressed') === 'true';
    }, fighter.label);
  }
  let pickFallback = false;
  if (!pickedByTouch) { pickFallback = await forceClick(page, 'aria', 'button.fr-select-tile', fighter.label); await sleep(500); }
  const tileState = await page.evaluate((l) => {
    const el = document.querySelector(`button.fr-select-tile[aria-label="${l}"]`);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    const im = el.querySelector('img');
    return {
      pressed: el.getAttribute('aria-pressed'), w: +r.width.toFixed(1), h: +r.height.toFixed(1),
      cx: +(r.left + r.width / 2).toFixed(1), cy: +(r.top + r.height / 2).toFixed(1),
      img: im ? { src: (im.currentSrc || im.src).split('/assets/')[1], complete: im.complete, nW: im.naturalWidth, nH: im.naturalHeight, rW: +im.getBoundingClientRect().width.toFixed(1) } : null,
      nameShown: (document.querySelector('.fr-select-name') || {}).textContent || null,
    };
  }, fighter.label);
  steps.push({ step: `pick tile ${fighter.label}`, touchOk: pick.ok, why: pick.why || null, box: pick.info ? [pick.info.w, pick.info.h] : null, centre: pick.info ? [pick.info.cx, pick.info.cy] : null, pressedAfter: tileState && tileState.pressed, neededMouseFallback: pickFallback });
  await shot(page, `${dev.key}-04-selected-${fighter.id}`);

  await rec('text', 'button.fr-select-confirm', 'CONFIRM', ['stake', 'picking', 'inFight'], 'charSelect -> stake (tap CONFIRM)');
  await sleep(900);
  const stk = await measureScreen(page, 'stake');
  D.screens.stake = D.screens.stake || stk;
  if (!D.shotDone) await shot(page, `${dev.key}-05-stake`);

  await rec('text', 'button', '+ FIGHT', ['picking', 'inFight'], 'stake -> fight (tap STAKE + FIGHT)');
  let ph = await waitPhase(page, ['picking'], 20000);
  await sleep(500);
  const fightScreen = await measureScreen(page, 'fight-picking');
  D.screens.fight = D.screens.fight || fightScreen;
  D.overlap.fight = D.overlap.fight || await overlapReport(page, {
    moveButtons: '.fr-pick', hudPlates: '.fr-nameplate, .fr-portrait-frame, .fr-timer', hudAndPicks: '.fr-pick, .fr-nameplate, .fr-portrait-frame, .fr-timer',
  });
  await shot(page, `${dev.key}-06-fight-${fighter.id}`);

  // Thumb reach of the three move buttons
  D.reach = D.reach || await page.evaluate(() => [...document.querySelectorAll('.fr-pick')].map((b) => {
    const r = b.getBoundingClientRect();
    return { label: (b.getAttribute('aria-label') || '').split(':')[0], w: +r.width.toFixed(1), h: +r.height.toFixed(1), yCentre: +(r.top + r.height / 2).toFixed(1), yFrac: +((r.top + r.height / 2) / innerHeight).toFixed(3), bottomFrac: +(r.bottom / innerHeight).toFixed(3) };
  }));

  // ---- run the match by TOUCH, probing this fighter's own videos ----
  const vidSeen = new Map(); // src -> {maxT, rs, advanced}
  const noteVids = (probe) => {
    for (const v of probe) {
      if (!v.src) continue;
      const prev = vidSeen.get(v.src) || { minT: v.t, maxT: v.t, rs: v.rs, vw: v.vw, w: v.w, h: v.h, err: v.err };
      prev.maxT = Math.max(prev.maxT, v.t); prev.minT = Math.min(prev.minT, v.t);
      prev.rs = Math.max(prev.rs, v.rs); prev.vw = Math.max(prev.vw, v.vw);
      prev.w = Math.max(prev.w, v.w); prev.h = Math.max(prev.h, v.h);
      if (v.err != null) prev.err = v.err;
      vidSeen.set(v.src, prev);
    }
  };
  noteVids(await videoProbe(page));

  let picks = 0, perf = null;
  for (let i = 0; i < 70; i++) {
    const p = await phaseOf(page);
    if (p === 'matchEnd') break;
    if (p === 'picking') {
      const enabled = await page.evaluate(() => [...document.querySelectorAll('.fr-pick:not([disabled])')].length);
      if (enabled > 0) {
        // one exchange measured for perf (first exchange only)
        const doPick = async () => {
          const t = await touchTap(page, 'sel', '.fr-pick:not([disabled])', null);
          if (!t.ok) { await forceClick(page, 'sel', '.fr-pick:not([disabled])', null); D.pickFallback = (D.pickFallback || 0) + 1; D.pickFallbackWhy = t.why; }
          picks++;
          for (let k = 0; k < 8; k++) { await sleep(300); noteVids(await videoProbe(page)); }
        };
        if (wantPerf && !perf && picks === 0) perf = await perfWindow(page, cdp, 3000, doPick);
        else await doPick();
        continue;
      }
    }
    noteVids(await videoProbe(page));
    await sleep(500);
  }
  const endPhase = await waitPhase(page, ['matchEnd'], 20000);
  await shot(page, `${dev.key}-07-result-${fighter.id}`);
  const me = await measureScreen(page, 'matchEnd');
  D.screens.matchEnd = D.screens.matchEnd || me;
  const resultText = await page.evaluate(() => {
    const m = (document.body.textContent || '').match(/(VICTORY|DEFEAT)/);
    return m ? m[1] : null;
  });

  // back to a playable state, by touch
  const backPhase = await rec('text', 'button.fr-btn', 'REMATCH', ['picking', 'inFight', 'stake'], 'matchEnd -> playable (tap REMATCH)');
  await shot(page, `${dev.key}-08-after-rematch-${fighter.id}`);

  D.shotDone = true;
  const hashAfter = treeHash();
  const treeStable = hashBefore.__combined === hashAfter.__combined;
  RESULT.treeHashes.push({ leg: tag, before: hashBefore.__combined, after: hashAfter.__combined, stable: treeStable });
  if (!treeStable) console.log(`  ⛔ TREE MUTATED DURING ${tag}: ${hashBefore.__combined} -> ${hashAfter.__combined}`);
  const jsErrors = D.jsErrors ? D.jsErrors.slice() : [];
  const own = [...vidSeen.entries()].filter(([s]) => s.includes('characters/' + fighter.id + '/'));
  return {
    fighter: fighter.id, treeStable, treeHashBefore: hashBefore.__combined, treeHashAfter: hashAfter.__combined, jsErrors,
    steps, picks, endPhase, resultText, backPhase,
    tileState, perf,
    ownVideos: own.map(([src, v]) => ({ src, readyState: v.rs, tMin: +v.minT.toFixed(3), tMax: +v.maxT.toFixed(3), advanced: v.maxT > 0, videoWidth: v.vw, cssBox: [v.w, v.h], err: v.err })),
    allVideoSrcs: [...vidSeen.keys()],
  };
}

// ---------------------------------------------------------------------------------------------
(async () => {
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ['--mute-audio', '--autoplay-policy=no-user-gesture-required'] });
  try {
    // CONTROL clip decode check on a plain page first
    {
      const p = await browser.newPage();
      await p.setViewport({ width: 412, height: 915, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true });
      RESULT.control = await controlClipCheck(p);
      console.log('CONTROL CLIP:', JSON.stringify(RESULT.control));
      await p.close();
    }
    for (const dev of DEVICES) {
      const page = await browser.newPage();
      const D = { screens: {}, overlap: {}, shotDone: false, jsErrors: [] };
      page.on('pageerror', (e) => { D.jsErrors.push('pageerror: ' + String(e).slice(0, 160)); console.log(`  [pageerror ${dev.key}]`, String(e).slice(0, 200)); });
      page.on('console', (m) => { if (m.type() === 'error') { D.jsErrors.push('console: ' + m.text().slice(0, 160)); console.log(`  [console.error ${dev.key}]`, m.text().slice(0, 200)); } });
      await page.setViewport({ width: dev.width, height: dev.height, deviceScaleFactor: dev.dsf, isMobile: true, hasTouch: true, isLandscape: false });
      const cdp = await page.target().createCDPSession();
      await cdp.send('Performance.enable');
      const runs = [];
      for (let i = 0; i < NEW_FIGHTERS.length; i++) {
        console.log(`\n### ${dev.name} :: ${NEW_FIGHTERS[i].label}`);
        const r = await journey(page, cdp, dev, NEW_FIGHTERS[i], D, i === 0);
        console.log('  steps:', JSON.stringify(r.steps));
        console.log('  picks:', r.picks, 'endPhase:', r.endPhase, 'result:', r.resultText, 'backPhase:', r.backPhase);
        console.log('  ownVideos:', JSON.stringify(r.ownVideos));
        if (r.perf) console.log('  PERF:', JSON.stringify(r.perf));
        runs.push(r);
      }
      // 4x CPU-throttled exchange on the first device, for device truth
      let throttled = null;
      if (dev.key === 'pixel7') {
        await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
        const r = await journey(page, cdp, dev, NEW_FIGHTERS[0], D, true);
        throttled = r.perf;
        console.log('  PERF @4x CPU throttle:', JSON.stringify(throttled));
        await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
      }
      RESULT.devices[dev.key] = { device: dev, runs, screens: D.screens, overlap: D.overlap, reach: D.reach, tileImgs: D.tileImgs, pickFallback: D.pickFallback || 0, pickFallbackWhy: D.pickFallbackWhy || null, throttledPerf: throttled };
      await page.close();
    }
  } finally {
    await browser.close();
  }
  writeFileSync(join(SHOTS, 'mobile-qa-raw.json'), JSON.stringify(RESULT, null, 2));
  // ---- summary ----
  for (const key of Object.keys(RESULT.devices)) {
    const d = RESULT.devices[key];
    console.log(`\n================ ${d.device.name} ${d.device.width}x${d.device.height} @${d.device.dsf} ================`);
    for (const sName of Object.keys(d.screens)) {
      const s = d.screens[sName];
      const under = s.controls.filter((c) => c.w < 44 || c.h < 44);
      const off = s.controls.filter((c) => !c.centreInViewport);
      const occ = s.controls.filter((c) => c.centreInViewport && c.hitTest !== 'self' && c.pe !== 'none');
      console.log(`-- ${sName}: vp ${s.vp.w}x${s.vp.h} dpr ${s.vp.dpr} | stage ${s.stage && s.stage.w}x${s.stage && s.stage.h} @(${s.stage && s.stage.x},${s.stage && s.stage.y}) | --sw ${s.sw} --sh ${s.sh}`);
      console.log(`   scrollWidth ${s.scroll.scrollWidth} vs clientWidth ${s.scroll.clientWidth} -> ${s.scroll.scrollWidth <= s.scroll.clientWidth ? 'NO H-SCROLL' : 'H-SCROLL!'}`);
      console.log(`   controls ${s.controls.length} | UNDER 44: ${under.length} | centre off-viewport: ${off.length} | centre occluded: ${occ.length}`);
      for (const c of under) console.log(`      UNDER44  ${c.w}x${c.h}  ${c.sel}`);
      for (const c of off) console.log(`      OFFVIEW  centre(${c.cx},${c.cy})  ${c.w}x${c.h}  ${c.sel}`);
      for (const c of occ) console.log(`      OCCLUDED by ${c.hitTest} :: ${c.sel}`);
    }
    console.log('-- overlap:', JSON.stringify(d.overlap, null, 1).slice(0, 4000));
    console.log('-- reach:', JSON.stringify(d.reach));
    console.log('-- tile imgs:', JSON.stringify(d.tileImgs));
    console.log('-- pick tap fallbacks:', d.pickFallback, d.pickFallbackWhy);
  }
  console.log('\nRAW JSON:', join(SHOTS, 'mobile-qa-raw.json'));
})();
