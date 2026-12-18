// ONI TETSUBO IN THE P2 SLOT — the one facing measurement the CPU sweep cannot reach.
// In quick-duel/CPU the opponent is derivedOpponentId = the FIRST OTHER registry key, which is
// always gargoyle-spear or lich-scythe, so oni-tetsubo can only ever be p1 there.
// Phase 283 repointed CAMPAIGN node 2 (ASHEN TORII) fighterId 'volta' -> 'oni-tetsubo', so the
// conquest path DOES put the oni in the p2 slot. Reached with ?dev=1's CONQUER NEXT.
// Also records the node-2 IDENTITY surfaces (nameplate / stake-card portrait vs the body that fights).
// READ-ONLY. Writes only into qa-boss/qa-desktop/.
import { createRequire } from 'module';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { writeFileSync } from 'fs';
const HERE = dirname(fileURLToPath(import.meta.url));
const require = createRequire(join(HERE, '..', '..', 'noop.js'));
const puppeteer = require('puppeteer-core');
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const BASE = 'http://localhost:5362';
const URL = BASE + '/?dev=1';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const RECORDER = () => {
  if (window.__qa) return;
  const qa = { clips: {} };
  window.__qa = qa;
  const chainScaleX = (el) => {
    let prod = 1; const chain = [];
    for (let n = el; n && n !== document.documentElement; n = n.parentElement) {
      const t = getComputedStyle(n).transform;
      if (t && t !== 'none') {
        const a = Number(t.replace(/^matrix(3d)?\(/, '').split(',')[0]);
        if (Number.isFinite(a)) { prod *= a; chain.push((n.className || n.tagName) + ' => ' + t); }
      }
    }
    return { prod, chain };
  };
  const tick = () => {
    for (const v of document.querySelectorAll('.fr-fighter video')) {
      if (!(Number(getComputedStyle(v).opacity) > 0.5)) continue;
      const f = v.closest('.fr-fighter');
      const i = [...document.querySelectorAll('.fr-fighter')].indexOf(f);
      const slot = i === 0 ? 'p1' : 'p2';
      const src = (v.currentSrc || v.src || '').split('/assets/').pop();
      const key = slot + '|' + src;
      let r = qa.clips[key];
      if (!r) {
        const wrap = [...f.children].find((c) => c.contains(v));
        const cs = chainScaleX(v);
        r = qa.clips[key] = {
          slot, fighterLeft: f.style.left, src,
          wrapperClass: wrap ? (wrap.className || '(anon div)') : null,
          wrapperComputedTransform: wrap ? getComputedStyle(wrap).transform : null,
          wrapperInlineTransform: wrap ? (wrap.style.transform || '(none)') : null,
          chainScaleX: cs.prod, chainDetail: cs.chain,
          minCT: v.currentTime, maxCT: v.currentTime, samples: 0, err: null,
        };
      }
      r.samples++;
      if (v.currentTime > r.maxCT) r.maxCT = v.currentTime;
      if (v.currentTime < r.minCT) r.minCT = v.currentTime;
      if (v.error) r.err = v.error.code;
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
};

async function centreClick(page, h, what) {
  const el = h.asElement ? h.asElement() : h;
  if (!el) throw new Error('no element for ' + what);
  const b = await el.boundingBox();
  if (!b) throw new Error('no box for ' + what);
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 3 });
  await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
}
async function clickText(page, sel, txt) {
  const h = await page.evaluateHandle((sel, txt) => [...document.querySelectorAll(sel)]
    .find((e) => (e.textContent || '').toUpperCase().includes(txt.toUpperCase())) || null, sel, txt);
  return centreClick(page, h, sel + ' :: ' + txt);
}

(async () => {
  const browser = await puppeteer.launch({
    executablePath: CHROME, headless: false,
    args: ['--window-size=1980,1140', '--mute-audio', '--autoplay-policy=no-user-gesture-required'],
    defaultViewport: null,
  });
  const results = [];
  for (const vp of [{ w: 1440, h: 900, tag: '1440x900' }, { w: 1920, h: 1080, tag: '1920x1080' }]) {
    const page = await browser.newPage();
    const errors = [], pageErrors = [], failed = [], badStatus = [];
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 300)); });
    page.on('pageerror', (e) => pageErrors.push(String(e).slice(0, 300)));
    page.on('requestfailed', (r) => failed.push({ url: r.url().replace(BASE, ''), err: r.failure() && r.failure().errorText }));
    page.on('response', (r) => { if (r.status() >= 400) badStatus.push({ url: r.url().replace(BASE, ''), status: r.status() }); });
    await page.setViewport({ width: vp.w, height: vp.h, deviceScaleFactor: 1 });
    await page.goto(URL, { waitUntil: 'networkidle2' });
    await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); });
    await page.goto(URL, { waitUntil: 'networkidle2' });
    await page.evaluate(RECORDER);
    await sleep(1200);
    const out = { viewport: vp.tag };

    await clickText(page, 'button', 'PRESS TO BEGIN'); await sleep(1000);
    await clickText(page, 'button', 'CONQUEST MAP'); await sleep(1500);
    // node 2 needs node 1 beaten -> one CONQUER NEXT
    await clickText(page, 'button', 'CONQUER NEXT'); await sleep(1200);
    await page.screenshot({ path: join(HERE, `p2oni-${vp.tag}-0-map.png`) });
    await clickText(page, 'button', 'ASHEN TORII'); await sleep(1400);
    // the node card: which enemy identity is advertised BEFORE the fight?
    out.nodeCard = await page.evaluate(() => ({
      node: (document.querySelector('.fr-nodecard-node') || {}).textContent || null,
      title: (document.querySelector('.fr-nodecard-title') || {}).textContent || null,
      lore: (document.querySelector('.fr-nodecard-lore') || {}).textContent || null,
      pfp: (() => { const i = document.querySelector('.fr-nodecard-pfp'); return i ? { src: i.currentSrc.split('/assets/').pop(), nw: i.naturalWidth, complete: i.complete } : null; })(),
    }));
    await page.screenshot({ path: join(HERE, `p2oni-${vp.tag}-1-nodecard.png`) });
    await clickText(page, 'button', 'FIGHT'); await sleep(4500);
    out.nameplates = await page.evaluate(() => ({
      p1: (document.querySelector('.fr-nameplate-p1 .fr-nameplate-name') || {}).textContent || null,
      p2: (document.querySelector('.fr-nameplate-p2 .fr-nameplate-name') || {}).textContent || null,
    }));
    out.fightBoxes = await page.evaluate(() => [...document.querySelectorAll('.fr-fighter')].map((f, i) => {
      const img = f.querySelector('.fr-fighter-breathe img');
      const wrap = [...f.children][0];
      return {
        slot: i === 0 ? 'p1' : 'p2', left: f.style.left, videos: f.querySelectorAll('video').length,
        wrapperComputedTransform: wrap ? getComputedStyle(wrap).transform : null,
        wrapperInlineTransform: wrap ? (wrap.style.transform || '(none)') : null,
        still: img ? { src: img.currentSrc.split('/assets/').pop(), nw: img.naturalWidth, complete: img.complete } : null,
      };
    }));
    out.p2Portrait = await page.evaluate(() => {
      const p = document.querySelectorAll('.fr-portrait');
      const last = p[p.length - 1];
      const img = last ? last.querySelector('img') : null;
      return img ? { src: img.currentSrc.split('/assets/').pop(), nw: img.naturalWidth } : null;
    });
    await page.screenshot({ path: join(HERE, `p2oni-${vp.tag}-2-intro.png`) });

    let rr = 0, atkShot = false;
    for (let i = 0; i < 60; i++) {
      const st = await page.evaluate(() => ({
        pick: document.querySelectorAll('.fr-pick:not([disabled])').length,
        done: !!document.querySelector('.fr-receipt') || /CONQUERED|TRIAL/i.test((document.querySelector('.fr-banner') || {}).textContent || ''),
        end: !!document.querySelector('.fr-campaign-receipt') || !!document.querySelector('.fr-receipt'),
      }));
      if (st.end) break;
      if (st.pick > 0) {
        const picks = await page.$$('.fr-pick:not([disabled])');
        await centreClick(page, picks[rr++ % picks.length], 'pick');
        await sleep(700);
        if (!atkShot) {
          const has = await page.evaluate(() => [...document.querySelectorAll('.fr-fighter video')]
            .some((v) => Number(getComputedStyle(v).opacity) > 0.5 && /oni-tetsubo\/attack/.test(v.currentSrc || v.src)));
          if (has) { await page.screenshot({ path: join(HERE, `p2oni-${vp.tag}-3-oni-attack.png`) }); atkShot = true; }
        }
        await sleep(2300);
      } else await sleep(800);
    }
    out.oniAttackShotCaptured = atkShot;
    await page.screenshot({ path: join(HERE, `p2oni-${vp.tag}-4-end`) + '.png' });
    out.clips = await page.evaluate(() => Object.values(window.__qa.clips).map((r) => ({
      slot: r.slot, left: r.fighterLeft, src: r.src, samples: r.samples,
      minCT: Number(r.minCT.toFixed(3)), maxCT: Number(r.maxCT.toFixed(3)), err: r.err,
      wrapperComputedTransform: r.wrapperComputedTransform, wrapperInlineTransform: r.wrapperInlineTransform,
      chainScaleX: r.chainScaleX, chainDetail: r.chainDetail,
    })));
    out.console = { errors, pageErrors, failed, badStatus };
    results.push(out);
    console.log('=== ASHEN TORII @' + vp.tag);
    console.log('  node card:', JSON.stringify(out.nodeCard));
    console.log('  nameplates:', JSON.stringify(out.nameplates), '| p2 HUD portrait:', JSON.stringify(out.p2Portrait));
    console.log('  fighter boxes:', JSON.stringify(out.fightBoxes));
    for (const c of out.clips) console.log('   ', c.slot, c.left, c.src, 'ct', c.minCT + '->' + c.maxCT,
      '| wrapper computed=' + c.wrapperComputedTransform, 'inline=' + c.wrapperInlineTransform, 'netScaleX=' + c.chainScaleX, 'err=' + c.err);
    console.log('  console:', JSON.stringify(out.console));
    await page.close();
  }
  writeFileSync(join(HERE, 'p2-oni-report.json'), JSON.stringify(results, null, 1));
  await browser.close();
})();
