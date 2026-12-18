// FIGHTER-INTEGRITY QA (phase 282) — live drive of the three new FREE-ROSTER playables.
// Real Chrome via puppeteer-core (model: qa-boss/phase28-drive.mjs). Own port 5363.
//
// WHAT IT PROVES / MEASURES (every number comes from the running game):
//  1. DECODE CONTROL: before anything else, load public/assets/characters/thorn-warden/idle.webm in
//     the page and report readyState + videoWidth. If that control cannot decode, NOTHING below is
//     evidence about the new fighters (the measured extension-tab gotcha).
//  2. STATE COVERAGE AT RUNTIME: the Fighter component renders one <video> per DECLARED take of every
//     shipped state, opacity-toggled. So the element stack IS the runtime state coverage. Read it.
//  3. WHICH TAKE ACTUALLY PLAYS: dense polling through every resolve; a take counts as PLAYED when
//     computed opacity === 1 AND it is advancing (currentTime moved between two polls) — i.e. the
//     player is looking at it.
//  4. ANCHOR GEOMETRY ON SCREEN: during a stable picking phase, for every take element take
//     getBoundingClientRect() (real layout, real cal, real mirror) and combine it with the alpha
//     bbox of that clip's FRAME 0 decoded in an offscreen clone -> the absolute stage-pixel box the
//     anchor pose occupies. All takes of one fighter must land on the same box (anchor lock);
//     a take that does not is a visible jump when that take is picked.
//  5. SCREENSHOTS: full stage at a contact frame per state, plus element-clipped HUD medallions and
//     select tiles.
import { createRequire } from 'module';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { mkdirSync, writeFileSync, readFileSync } from 'fs';

const HERE = dirname(fileURLToPath(import.meta.url));
const require = createRequire(join(HERE, '..', '..', 'noop.js'));
const puppeteer = require('puppeteer-core');
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const SHOTS = join(HERE, 'shots');
mkdirSync(SHOTS, { recursive: true });
const URL = 'http://localhost:5363/?dev=1';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const TARGET = process.argv[2]; // 'gargoyle-spear' | 'lich-scythe' | 'oni-tetsubo'
const LABEL = { 'gargoyle-spear': 'GARGOYLE SPEAR', 'lich-scythe': 'LICH SCYTHE', 'oni-tetsubo': 'ONI TETSUBO' }[TARGET];
const MAX_EXCHANGES = Number(process.argv[3] || 150);
if (!LABEL) { console.error('usage: node drive-fighters.mjs <fighter-id> [maxExchanges] [tag]'); process.exit(2); }
const TAG = process.argv[4] || 'a';
// The DECLARED take list, straight out of the offline audit (which parsed the manifests). Needs are
// takes, so a state is only "covered" when every one of its takes has been seen on screen.
const NEED_TAKES = JSON.parse(readFileSync(join(HERE, 'geom-audit.json'), 'utf8'))[TARGET].rows
  .map((r) => ({ state: r.state, url: r.url.replace(/^assets\//, '') })); // POLL reports srcs relative to /assets/

async function clickText(page, sel, text) {
  const h = await page.evaluateHandle((sel, text) => [...document.querySelectorAll(sel)]
    .find((e) => (e.textContent || '').toUpperCase().includes(text.toUpperCase())) || null, sel, text);
  const el = h.asElement();
  if (!el) throw new Error('no ' + sel + ' :: ' + text);
  const box = await el.boundingBox();
  if (box) await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  else await el.click();
  return true;
}
async function clickAria(page, label) {
  const el = (await page.evaluateHandle((l) => document.querySelector(`[aria-label="${l}"]`), label)).asElement();
  if (!el) throw new Error('no aria-label ' + label);
  const box = await el.boundingBox();
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
}

// ---- one poll of every character <video>: which slot, which clip, is it the one on screen, moving?
const POLL = () => {
  const fighters = [...document.querySelectorAll('.fr-fighter')];
  const out = [];
  fighters.forEach((f, slotIdx) => {
    [...f.querySelectorAll('video')].forEach((v) => {
      const cs = getComputedStyle(v);
      out.push({
        slot: slotIdx === 0 ? 'p1' : 'p2',
        src: (v.currentSrc || v.src || '').split('/assets/')[1] || '',
        opacity: Number(cs.opacity),
        t: v.currentTime,
        rs: v.readyState,
        paused: v.paused,
        vw: v.videoWidth,
      });
    });
  });
  const txt = document.body.textContent || '';
  return { out, hasPickbar: !!document.querySelector('.fr-pickbar'), banner: (txt.match(/(FINISH THEM|ROUND \d|FIGHT!|WINS|VICTORY|DEFEAT)/) || [null])[0] };
};

(async () => {
  const browser = await puppeteer.launch({
    executablePath: CHROME, headless: 'new',
    args: ['--window-size=1400,900', '--mute-audio', '--autoplay-policy=no-user-gesture-required'],
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 1400, height: 860 });
  const consoleErrs = [];
  page.on('console', (m) => { if (m.type() === 'error') consoleErrs.push(m.text().slice(0, 300)); });
  page.on('pageerror', (e) => consoleErrs.push('PAGEERROR ' + String(e).slice(0, 300)));

  await page.goto(URL, { waitUntil: 'networkidle2' });

  // ---- 1. DECODE CONTROL --------------------------------------------------------------------
  const control = await page.evaluate(async () => {
    const probeOne = (url) => new Promise((res) => {
      const v = document.createElement('video');
      v.muted = true; v.src = url; v.preload = 'auto';
      const done = (why) => res({ url, why, rs: v.readyState, vw: v.videoWidth, vh: v.videoHeight, dur: v.duration });
      v.onloadeddata = () => done('loadeddata');
      v.onerror = () => done('error:' + (v.error && v.error.code));
      setTimeout(() => done('timeout'), 8000);
    });
    return {
      thorn: await probeOne('/assets/characters/thorn-warden/idle.webm'),
      canPlayWebmVp9: document.createElement('video').canPlayType('video/webm; codecs="vp9"'),
    };
  });
  console.log('CONTROL DECODE:', JSON.stringify(control));

  // ---- reach the fight ---------------------------------------------------------------------
  await page.evaluate(() => localStorage.clear());
  await page.goto(URL, { waitUntil: 'networkidle2' });
  await sleep(1200);
  await clickText(page, 'button', 'PRESS TO BEGIN');
  await sleep(900);
  // The mode screen ("CHOOSE YOUR FIGHT") is now up; its heading is not a button. Pick BRUTE EASY.
  await clickText(page, 'button.fr-plaque', 'BRUTE');
  await sleep(1400);

  // charSelect: is the target tile even offered from a FRESH profile?
  const roster = await page.evaluate(() => [...document.querySelectorAll('button.fr-select-tile')].map((b) => b.getAttribute('aria-label')));
  const lockedCount = await page.evaluate(() => document.querySelectorAll('.fr-select-locked').length);
  console.log('FRESH ROSTER TILES:', JSON.stringify(roster), 'locked:', lockedCount);
  await page.screenshot({ path: join(SHOTS, `${TARGET}-01-charselect-fresh.png`) });
  // element-clipped select tile for the target
  {
    const el = (await page.evaluateHandle((l) => document.querySelector(`[aria-label="${l}"]`), LABEL)).asElement();
    if (el) await el.screenshot({ path: join(SHOTS, `${TARGET}-02-select-tile.png`) });
  }
  await clickAria(page, LABEL);
  await sleep(900);
  await page.screenshot({ path: join(SHOTS, `${TARGET}-03-charselect-picked.png`) });
  const selName = await page.evaluate(() => document.querySelector('.fr-select-name')?.textContent?.trim());
  console.log('SELECT NAME PLATE:', selName);
  await clickText(page, 'button', 'CONFIRM');
  await sleep(900);
  await clickText(page, 'button', '+ FIGHT');
  await sleep(4200);

  // ---- 4. ANCHOR GEOMETRY, measured on the live layout ------------------------------------
  const anchors = await page.evaluate(async () => {
    const bboxOfFrame0 = (url) => new Promise((res) => {
      const v = document.createElement('video');
      v.muted = true; v.crossOrigin = 'anonymous'; v.src = url; v.preload = 'auto';
      const fail = (w) => res({ err: w });
      v.onerror = () => fail('decode-error');
      v.onloadeddata = () => {
        const go = () => {
          try {
            const c = document.createElement('canvas');
            c.width = v.videoWidth; c.height = v.videoHeight;
            const g = c.getContext('2d');
            g.clearRect(0, 0, c.width, c.height);
            g.drawImage(v, 0, 0);
            const d = g.getImageData(0, 0, c.width, c.height).data;
            let minX = c.width, maxX = -1, minY = c.height, maxY = -1;
            for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) {
              if (d[(y * c.width + x) * 4 + 3] >= 40) {
                if (x < minX) minX = x; if (x > maxX) maxX = x;
                if (y < minY) minY = y; if (y > maxY) maxY = y;
              }
            }
            res(maxX < 0 ? { err: 'empty-alpha' } : { vw: c.width, vh: c.height, minX, maxX, minY, maxY });
          } catch (e) { fail('canvas:' + e.message); }
        };
        if (v.currentTime === 0 && v.readyState >= 2) go();
        else { v.onseeked = go; v.currentTime = 0; }
      };
      setTimeout(() => fail('timeout'), 12000);
    });
    const stage = document.querySelector('.fr-stage') || document.body;
    const sr = stage.getBoundingClientRect();
    const res = [];
    const fighters = [...document.querySelectorAll('.fr-fighter')];
    for (let si = 0; si < fighters.length; si++) {
      for (const v of [...fighters[si].querySelectorAll('video')]) {
        const r = v.getBoundingClientRect();
        const url = v.currentSrc || v.src;
        const b = await bboxOfFrame0(url);
        const row = { slot: si === 0 ? 'p1' : 'p2', src: url.split('/assets/')[1], rect: { x: r.x - sr.x, y: r.y - sr.y, w: r.width, h: r.height }, stage: { w: sr.width, h: sr.height }, bbox: b };
        if (!b.err) {
          const sx = r.width / b.vw, sy = r.height / b.vh;
          // account for a mirrored ancestor: getBoundingClientRect is already the on-screen box, but
          // the bbox x inside it flips. Detect the mirror by the nearest ancestor scaleX<0.
          let mir = false;
          for (let n = v.parentElement; n && n !== document.body; n = n.parentElement) {
            const t = getComputedStyle(n).transform;
            const m = t && t !== 'none' && t.match(/^matrix\(([-\d.]+)/);
            if (m) { mir = Number(m[1]) < 0; break; }
          }
          const x0 = mir ? (b.vw - 1 - b.maxX) * sx : b.minX * sx;
          const x1 = mir ? (b.vw - 1 - b.minX) * sx : b.maxX * sx;
          row.mirrored = mir;
          row.screen = {
            x0: +(r.x - sr.x + x0).toFixed(1), x1: +(r.x - sr.x + x1).toFixed(1),
            cx: +(r.x - sr.x + (x0 + x1) / 2).toFixed(1),
            top: +(r.y - sr.y + b.minY * sy).toFixed(1),
            bottom: +(r.y - sr.y + b.maxY * sy).toFixed(1),
            h: +((b.maxY - b.minY + 1) * sy).toFixed(1),
          };
        }
        res.push(row);
      }
    }
    return res;
  });

  // ---- HUD medallions -----------------------------------------------------------------------
  const meds = await page.$$('.fr-portrait-frame');
  for (let i = 0; i < meds.length; i++) {
    await meds[i].screenshot({ path: join(SHOTS, `${TARGET}-04-medallion-${i === 0 ? 'p1-' + TARGET : 'p2-opponent'}.png`) });
  }
  await page.screenshot({ path: join(SHOTS, `${TARGET}-05-fight-idle.png`) });

  // ---- 3. play, densely polling -------------------------------------------------------------
  const played = new Map();   // "slot|src" -> {count, maxT}
  const seenStack = new Set();
  const shotTaken = new Set();
  let exchanges = 0, matches = 0;
  const needOrder = ['attack_strike', 'attack_throw', 'attack_block', 'special', 'victory', 'ko', 'hit'];
  const stateOfSrc = (src) => {
    const f = src.split('/').pop().replace('.webm', '');
    if (f === 'idle') return 'idle';
    if (f.startsWith('attack-strike')) return 'attack_strike';
    if (f.startsWith('attack-throw')) return 'attack_throw';
    if (f.startsWith('attack-block')) return 'attack_block';
    if (f.startsWith('special')) return 'special';
    if (f.startsWith('victory')) return 'victory';
    if (f.startsWith('ko')) return 'ko';
    if (f.startsWith('hit')) return 'hit';
    return f;
  };
  const myPlayedStates = () => new Set([...played.keys()].filter((k) => k.startsWith('p1|') && k.includes('/' + TARGET + '/')).map((k) => stateOfSrc(k.split('|')[1])));

  const t0 = Date.now();
  let lastPoll = null;
  const pickLog = [];
  let reloads = 0;
  while (exchanges < MAX_EXCHANGES && Date.now() - t0 < 8 * 60 * 1000) {
    let st;
    try { st = await page.evaluate(POLL); }
    catch (e) {
      // A page reload (e.g. someone editing src/ under a live HMR server) destroys the context.
      reloads++; console.log('POLL LOST CONTEXT (' + reloads + '):', String(e).slice(0, 80));
      if (reloads > 3) break;
      await sleep(2500); continue;
    }
    st.out.forEach((v) => { if (v.src) seenStack.add(v.slot + '|' + v.src); });
    if (lastPoll) {
      const prev = new Map(lastPoll.out.map((v) => [v.slot + '|' + v.src, v]));
      st.out.forEach((v) => {
        const k = v.slot + '|' + v.src;
        const p = prev.get(k);
        if (v.opacity === 1 && v.rs >= 2 && p && v.t !== p.t) {
          const e = played.get(k) || { count: 0, maxT: 0 };
          e.count++; e.maxT = Math.max(e.maxT, v.t);
          played.set(k, e);
        }
      });
    }
    lastPoll = st;

    // screenshot the first time we see each of MY states on screen
    const activeMine = st.out.find((v) => v.slot === 'p1' && v.opacity === 1 && v.src.includes('/' + TARGET + '/'));
    if (activeMine) {
      const s = stateOfSrc(activeMine.src);
      const key = activeMine.src;
      if (s !== 'idle' && !shotTaken.has(key) && activeMine.t > 0.25) {
        shotTaken.add(key);
        await page.screenshot({ path: join(SHOTS, `${TARGET}-06-${s}-${key.split('/').pop().replace('.webm', '')}.png`) });
      }
    }

    if (st.hasPickbar) {
      // NEED-DRIVEN PICK. Needs are TAKES (urls), not states: a state counts covered only when
      // EVERY declared take of it has been seen playing. The move is chosen so that WINNING it
      // plays the state we still need (strike->attack_strike, throw->attack_throw, block->
      // attack_block); special/victory need a ROUND-ENDING win, so we take the highest-win-rate
      // move (block beats brute's 55%-weighted strike); hit/ko need a LOSS, so we take throw
      // (which loses to that same 55% strike).
      const playedUrls = new Set([...played.keys()].filter((k) => k.startsWith('p1|')).map((k) => k.split('|')[1]));
      const openStates = new Set(NEED_TAKES.filter((t) => !playedUrls.has(t.url)).map((t) => t.state));
      const move = openStates.has('attack_strike') ? 'strike'
        : openStates.has('attack_throw') ? 'throw'
          : openStates.has('attack_block') ? 'block'
            : openStates.has('special') || openStates.has('victory') ? 'block'
              : openStates.has('hit') || openStates.has('ko') ? 'throw'
                : 'block';
      // Select the pick button by its LABEL span only. Matching on the whole button text is a trap:
      // the THROW tip reads "you can't block a grab", so a textContent search for BLOCK hits THROW.
      const ok = await page.evaluate((m) => {
        const btns = [...document.querySelectorAll('.fr-pick:not([disabled])')];
        if (!btns.length) return false;
        const want = btns.find((b) => (b.querySelector('.fr-pick-label')?.textContent || '').trim().toUpperCase() === m.toUpperCase());
        if (!want) return false;
        want.click();
        return true;
      }, move.toUpperCase());
      if (ok) { exchanges++; pickLog.push(move); }
      await sleep(90);
      continue;
    }
    // match over?
    const rematch = await page.evaluate(() => {
      const b = [...document.querySelectorAll('button')].find((x) => (x.textContent || '').trim().toUpperCase() === 'REMATCH');
      if (b) { b.click(); return true; }
      return false;
    });
    if (rematch) {
      matches++;
      await sleep(900);
      const commit = () => page.evaluate(() => {
        const b = [...document.querySelectorAll('button')].find((x) => (x.textContent || '').toUpperCase().includes('+ FIGHT'));
        if (b && !b.disabled) { b.click(); return true; }
        return false;
      });
      let committed = await commit();
      if (!committed) {
        // bank ran dry: open OPTIONS, restore the practice bank, commit again
        await page.evaluate(() => {
          const o = [...document.querySelectorAll('button, summary')].find((x) => (x.textContent || '').trim().toUpperCase() === 'OPTIONS');
          if (o) o.click();
        });
        await sleep(300);
        await page.evaluate(() => {
          const r = [...document.querySelectorAll('button')].find((x) => (x.textContent || '').toUpperCase().includes('RESET PRACTICE BANK'));
          if (r) r.click();
        });
        await sleep(400);
        committed = await commit();
      }
      if (!committed) { console.log('could not commit stake, stopping'); break; }
      await sleep(4000);
      continue;
    }
    await sleep(110);
  }

  await page.screenshot({ path: join(SHOTS, `${TARGET}-99-final.png`) });
  const out = {
    fighter: TARGET, tag: TAG, control, roster, lockedCount, selName, exchanges, matches,
    pickCounts: pickLog.reduce((a, m) => ((a[m] = (a[m] || 0) + 1), a), {}),
    elapsedSec: Math.round((Date.now() - t0) / 1000),
    stack: [...seenStack].sort(),
    played: [...played.entries()].map(([k, v]) => ({ key: k, polls: v.count, maxT: +v.maxT.toFixed(2) })).sort((a, b) => a.key.localeCompare(b.key)),
    anchors, reloads, consoleErrs: consoleErrs.slice(0, 20),
  };
  writeFileSync(join(HERE, `drive-${TARGET}-${TAG}.json`), JSON.stringify(out, null, 1));
  console.log('exchanges', exchanges, 'matches', matches, 'elapsed', out.elapsedSec + 's');
  console.log('PLAYED (p1 =', TARGET, '):');
  out.played.filter((p) => p.key.startsWith('p1|')).forEach((p) => console.log('   ', p.key.replace('p1|', ''), 'polls', p.polls, 'maxT', p.maxT));
  const playedUrls = new Set(out.played.filter((p) => p.key.startsWith('p1|')).map((p) => p.key.split('|')[1]));
  const missing = NEED_TAKES.filter((t) => !playedUrls.has(t.url));
  console.log('picks:', JSON.stringify(out.pickCounts));
  console.log('NEVER PLAYED (' + missing.length + '):', JSON.stringify(missing.map((m) => m.state + ' ' + m.url.split('/').pop())));
  console.log('console errors:', consoleErrs.length, JSON.stringify(consoleErrs.slice(0, 3)));
  await browser.close();
})().catch((e) => { console.error('FATAL', e); process.exit(1); });
