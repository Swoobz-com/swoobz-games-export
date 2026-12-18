// Phase 22 — stage living-layer probe. Proves the arena ambient loop (.fr-stage-video) mounts,
// plays, fades in, is keyed/gated correctly, respects reduced motion, and never double-mounts with
// the campaign-map video. Read-only against the running dev server (localhost:5340); no server is
// started or killed here.
import puppeteer from 'puppeteer-core';

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const BASE = 'http://localhost:5340/?dev=1';
const OUT = 'qa-phase22/shots/';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let PASS = 0, FAIL = 0;
function assert(cond, msg) {
  if (cond) { PASS++; console.log(`  PASS  ${msg}`); }
  else { FAIL++; console.log(`  FAIL  ${msg}`); }
}

async function clickSel(page, sel) {
  const ok = await page.evaluate((s) => { const e = document.querySelector(s); if (e) { e.click(); return true; } return false; }, sel);
  if (!ok) throw new Error(`no element ${sel}`);
}
async function clickText(page, sel, text) {
  const ok = await page.evaluate((s, t) => {
    const e = [...document.querySelectorAll(s)].find((x) => (x.textContent || '').includes(t));
    if (e) { e.click(); return true; } return false;
  }, sel, text);
  if (!ok) throw new Error(`no ${sel} containing "${text}"`);
}
async function phase(page) {
  // Cheap phase sniff from what's on screen (no engine access).
  return page.evaluate(() => {
    if (document.querySelector('.fr-map-frame')) return 'campaignMap';
    if (document.querySelector('.fr-select-grid')) return 'charSelect';
    if (document.querySelector('.fr-stake-inner')) return 'stake';
    if (document.querySelector('.fr-logo')) return 'title';
    if (document.querySelector('.fr-cards, .fr-campaign-enter')) return 'mode';
    return 'fight/other';
  });
}

// Snapshot the (single) stage video: src, paused, currentTime, computed opacity, live class, count.
async function stageVid(page) {
  return page.evaluate(() => {
    const vids = [...document.querySelectorAll('.fr-stage-video')];
    if (vids.length === 0) return { count: 0 };
    const v = vids[0];
    return {
      count: vids.length,
      src: v.currentSrc || v.src,
      paused: v.paused,
      currentTime: v.currentTime,
      opacity: parseFloat(getComputedStyle(v).opacity),
      display: getComputedStyle(v).display,
      live: v.classList.contains('fr-stage-video-live'),
      muted: v.muted,
    };
  });
}

async function newPage(browser, { reduced = false } = {}) {
  const page = await browser.newPage();
  await page.setViewport({ width: 1600, height: 900, deviceScaleFactor: 1.25 });
  if (reduced) await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  await page.goto(BASE, { waitUntil: 'networkidle2' });
  await sleep(500);
  return page;
}

// Quick-duel path: title -> pick CPU plaque -> charSelect (pick arena by name) -> CONFIRM -> stake.
async function toCharSelect(page) {
  await clickSel(page, '.fr-overlay');            // title
  await sleep(350);
  await clickSel(page, '.fr-plaque');             // first VERSUS CPU personality
  await sleep(500);
  if ((await phase(page)) !== 'charSelect') throw new Error('did not reach charSelect');
}
async function pickArena(page, name) {
  await clickText(page, 'button.fr-arena-tile', name); // aria-label "Arena: NAME" is in accessible text? use text fallback
}

const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ['--no-sandbox'] });

try {
  // ---------------------------------------------------------------------------------------------
  // (a) Quick duel on BAMBOO STREAM — pick via ARENA picker, assert the stage video plays + fades.
  // ---------------------------------------------------------------------------------------------
  console.log('\n=== (a) QUICK DUEL · BAMBOO STREAM ===');
  {
    const page = await newPage(browser);
    await toCharSelect(page);
    // ArenaTile aria-label = "Arena: BAMBOO STREAM"; click by aria-label.
    await page.evaluate(() => [...document.querySelectorAll('button')].find((b) => b.getAttribute('aria-label') === 'Arena: BAMBOO STREAM')?.click());
    await sleep(400);
    await clickSel(page, '.fr-select-confirm');
    await sleep(500);
    await clickText(page, 'button', '+ FIGHT');   // commit stake
    // Let vsIntro roll into the fight.
    await page.waitForFunction(() => !!document.querySelector('.fr-stage-video'), { timeout: 8000 });
    await sleep(2500);
    const s1 = await stageVid(page);
    await sleep(600);
    const s2 = await stageVid(page);
    assert(s1.count === 1, `exactly one stage video mounts (got ${s1.count})`);
    assert(/bamboo-loop\.mp4$/.test(s1.src), `src ends bamboo-loop.mp4 (${s1.src?.split('/').pop()})`);
    assert(s1.paused === false, 'video.paused === false');
    assert(s2.currentTime > s1.currentTime, `currentTime advances ${s1.currentTime.toFixed(2)} -> ${s2.currentTime.toFixed(2)}`);
    assert(s2.live === true && s2.opacity > 0.9, `faded in (opacity ${s2.opacity}, live=${s2.live})`);
    assert(s1.muted === true, 'video is muted');
    await page.screenshot({ path: `${OUT}a-bamboo-fight.png` });
    await page.close();
  }

  // ---------------------------------------------------------------------------------------------
  // (b) Campaign node 1 (docks): stake screen AND mid-fight both show the docks loop.
  // ---------------------------------------------------------------------------------------------
  console.log('\n=== (b) CAMPAIGN NODE 1 · DOCKS ===');
  {
    const page = await newPage(browser);
    await clickSel(page, '.fr-overlay');           // title
    await sleep(350);
    await clickText(page, 'button', 'CONQUEST MAP');
    await sleep(700);
    // Fresh progress so node 1 is the frontier and clickable.
    await clickText(page, 'button', 'RESET PROGRESS');
    await sleep(400);
    // Node buttons are DOM-ordered 1..10; node 1 is the frontier.
    await page.evaluate(() => document.querySelectorAll('button.fr-map-node')[0].click());
    await sleep(600);
    assert((await phase(page)) === 'stake', 'reached campaign stake screen');
    const stakeVid = await stageVid(page);
    assert(stakeVid.count === 1 && /docks-loop\.mp4$/.test(stakeVid.src), `stake screen shows docks loop (${stakeVid.src?.split('/').pop()}, count ${stakeVid.count})`);
    await page.waitForFunction(() => { const v = document.querySelector('.fr-stage-video'); return v && v.classList.contains('fr-stage-video-live'); }, { timeout: 8000 });
    const sk2 = await stageVid(page);
    assert(sk2.paused === false && sk2.live, `stake docks video playing + faded (opacity ${sk2.opacity})`);
    await page.screenshot({ path: `${OUT}b-docks-stake.png` });
    // Into the fight.
    await clickText(page, 'button', '+ FIGHT');
    await page.waitForFunction(() => !document.querySelector('.fr-stake-inner') && !!document.querySelector('.fr-stage-video'), { timeout: 8000 });
    await sleep(2500);
    const f1 = await stageVid(page);
    await sleep(600);
    const f2 = await stageVid(page);
    assert(f1.count === 1 && /docks-loop\.mp4$/.test(f1.src), `mid-fight shows docks loop (${f1.src?.split('/').pop()})`);
    assert(f1.paused === false && f2.currentTime > f1.currentTime, `mid-fight docks video advances ${f1.currentTime.toFixed(2)} -> ${f2.currentTime.toFixed(2)}`);
    assert(f2.opacity > 0.9, `mid-fight faded in (opacity ${f2.opacity})`);
    await page.screenshot({ path: `${OUT}b-docks-fight.png` });
    await page.close();
  }

  // ---------------------------------------------------------------------------------------------
  // (c) Campaign MAP: NO stage video, exactly one map video (the gate).
  // ---------------------------------------------------------------------------------------------
  console.log('\n=== (c) CAMPAIGN MAP · double-mount gate ===');
  {
    const page = await newPage(browser);
    await clickSel(page, '.fr-overlay');
    await sleep(350);
    await clickText(page, 'button', 'CONQUEST MAP');
    await page.waitForFunction(() => !!document.querySelector('.fr-map-frame'), { timeout: 8000 });
    await sleep(800);
    const counts = await page.evaluate(() => ({
      stage: document.querySelectorAll('.fr-stage-video').length,
      map: document.querySelectorAll('.fr-map-video').length,
    }));
    assert(counts.stage === 0, `NO fr-stage-video on the map (got ${counts.stage})`);
    assert(counts.map === 1, `exactly one map video decodes (got ${counts.map})`);
    await page.screenshot({ path: `${OUT}c-map.png` });
    await page.close();
  }

  // ---------------------------------------------------------------------------------------------
  // (d) Cathedral quick duel: loop-less arena => NO stage video, still renders.
  // ---------------------------------------------------------------------------------------------
  console.log('\n=== (d) CATHEDRAL · loop-less arena ===');
  {
    const page = await newPage(browser);
    await toCharSelect(page);
    await page.evaluate(() => [...document.querySelectorAll('button')].find((b) => b.getAttribute('aria-label') === 'Arena: FROZEN CATHEDRAL')?.click());
    await sleep(400);
    await clickSel(page, '.fr-select-confirm');
    await sleep(400);
    await clickText(page, 'button', '+ FIGHT');
    await sleep(3500);
    const s = await stageVid(page);
    const bg = await page.evaluate(() => getComputedStyle(document.querySelector('.fr-stage')).backgroundImage);
    assert(s.count === 0, `NO stage video for cathedral (got ${s.count})`);
    assert(/background\.png/.test(bg), `cathedral still renders as bg (${bg.slice(0, 60)}...)`);
    await page.screenshot({ path: `${OUT}d-cathedral-fight.png` });
    await page.close();
  }

  // ---------------------------------------------------------------------------------------------
  // (e) Reduced motion: video not mounted/painting, still visible.
  // ---------------------------------------------------------------------------------------------
  console.log('\n=== (e) REDUCED MOTION ===');
  {
    const page = await newPage(browser, { reduced: true });
    await toCharSelect(page);
    await page.evaluate(() => [...document.querySelectorAll('button')].find((b) => b.getAttribute('aria-label') === 'Arena: BAMBOO STREAM')?.click());
    await sleep(400);
    await clickSel(page, '.fr-select-confirm');
    await sleep(400);
    await clickText(page, 'button', '+ FIGHT');
    await sleep(3000);
    const s = await stageVid(page);
    const bg = await page.evaluate(() => getComputedStyle(document.querySelector('.fr-stage')).backgroundImage);
    const stageReduced = await page.evaluate(() => document.querySelector('.fr-stage').classList.contains('fr-reduced'));
    assert(stageReduced, 'stage carries .fr-reduced under prefers-reduced-motion');
    assert(s.count === 0, `reduced motion: stage video not mounted (got ${s.count})`);
    assert(/bamboo\.webp/.test(bg), `reduced motion: bamboo still renders (${bg.slice(0, 60)}...)`);
    await page.screenshot({ path: `${OUT}e-reduced.png` });
    await page.close();
  }

  // ---------------------------------------------------------------------------------------------
  // (f) Arena switch is keyed — a live swap in charSelect fully remounts (no stale frame).
  // ---------------------------------------------------------------------------------------------
  console.log('\n=== (f) ARENA SWITCH · keyed remount ===');
  {
    const page = await newPage(browser);
    await toCharSelect(page);
    // Select bamboo, wait for it to play + fade in, sample its currentTime.
    await page.evaluate(() => [...document.querySelectorAll('button')].find((b) => b.getAttribute('aria-label') === 'Arena: BAMBOO STREAM')?.click());
    await page.waitForFunction(() => { const v = document.querySelector('.fr-stage-video'); return v && v.classList.contains('fr-stage-video-live'); }, { timeout: 8000 });
    await sleep(1500);
    const before = await stageVid(page);
    assert(/bamboo-loop\.mp4$/.test(before.src), `charSelect bamboo preview live (${before.src?.split('/').pop()}, t=${before.currentTime.toFixed(2)})`);
    // Now swap to DOCKS. Keyed by arena id => React unmounts the bamboo <video> and mounts a fresh
    // one; the new element must start at ~0 (no carried-over bamboo frame/time) and carry the docks src.
    await page.evaluate(() => [...document.querySelectorAll('button')].find((b) => b.getAttribute('aria-label') === 'Arena: LANTERN JETTY')?.click());
    await sleep(120);
    const justAfter = await stageVid(page);
    assert(justAfter.count <= 1, `never more than one stage video during swap (got ${justAfter.count})`);
    assert(justAfter.count === 0 || /docks-loop\.mp4$/.test(justAfter.src), `swapped element is docks, never a stale bamboo (${justAfter.src?.split('/').pop() ?? 'remounting'})`);
    assert(justAfter.count === 0 || justAfter.currentTime < before.currentTime, `fresh element restarted (t=${justAfter.currentTime?.toFixed?.(2)} < bamboo ${before.currentTime.toFixed(2)})`);
    await page.waitForFunction(() => { const v = document.querySelector('.fr-stage-video'); return v && /docks-loop\.mp4$/.test(v.currentSrc || v.src) && v.classList.contains('fr-stage-video-live'); }, { timeout: 8000 });
    const after = await stageVid(page);
    assert(/docks-loop\.mp4$/.test(after.src) && after.live, `docks preview now live (${after.src?.split('/').pop()})`);
    await page.screenshot({ path: `${OUT}f-switch-docks.png` });
    await page.close();
  }

  console.log(`\n==== RESULT: ${PASS} pass / ${FAIL} fail ====`);
} finally {
  await browser.close();
}
process.exit(FAIL ? 1 : 0);
