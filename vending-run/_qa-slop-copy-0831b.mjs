// Probe 11 SLOP GATE (brand-cohesion QA, feedback round A+B re-audit).
// Extracts every visible DOM string + computed font across ready / help /
// settled WIN / settled LOSS at 1280x800 and 390x844, scans for slop tells,
// runs a font census, checks the NET minus codepoint, counts cyan elements,
// and screenshots the code panel for the cohesion judgement.
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const URL = 'http://localhost:5297';
const SHOTS = 'shots-brand-0831b';
fs.mkdirSync(SHOTS, { recursive: true });

const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new' });

const grab = (page) => page.evaluate(() => {
  const out = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let n;
  while ((n = walker.nextNode())) {
    const t = n.textContent.trim();
    if (!t) continue;
    const el = n.parentElement;
    if (!el || el.closest('style,script')) continue;
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden') continue;
    out.push({ t, font: cs.fontFamily.split(',')[0].replace(/"/g, ''), size: cs.fontSize });
  }
  return out;
});

const cyanCount = (page) => page.evaluate(() => {
  const hits = [];
  for (const el of document.querySelectorAll('*')) {
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden') continue;
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) continue;
    const probe = [cs.color, cs.borderTopColor, cs.backgroundColor, cs.boxShadow, cs.backgroundImage].join('|');
    if (/(0,\s*240,\s*255|00F0FF)/i.test(probe)) {
      hits.push({
        tag: el.tagName.toLowerCase(),
        cls: (el.className && typeof el.className === 'string') ? el.className.slice(0, 40) : '',
        txt: el.textContent.trim().slice(0, 30),
        via: [
          /0,\s*240,\s*255/.test(cs.color) ? 'color' : '',
          /0,\s*240,\s*255/.test(cs.borderTopColor) ? 'border' : '',
          /0,\s*240,\s*255/.test(cs.backgroundColor) ? 'bg' : '',
          /0,\s*240,\s*255/.test(cs.boxShadow) ? 'shadow' : '',
          /0,\s*240,\s*255/.test(cs.backgroundImage) ? 'bgimg' : '',
        ].filter(Boolean).join('+'),
      });
    }
  }
  return hits;
});

const clickBtn = (page, re) => page.evaluate((src) => {
  const re = new RegExp(src);
  const b = [...document.querySelectorAll('button,summary')].find((e) => re.test(e.textContent.trim()));
  if (b) { b.click(); return b.textContent.trim().slice(0, 40); }
  return null;
}, re.source);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function driveViewport(vpName, width, height) {
  const page = await browser.newPage();
  await page.setViewport({ width, height, isMobile: width < 500, hasTouch: width < 500 });
  await page.goto(URL, { waitUntil: 'networkidle2' });
  await sleep(2500);

  const states = {};
  states.ready = await grab(page);
  const cyanReady = await cyanCount(page);
  await page.screenshot({ path: `${SHOTS}/${vpName}-ready.png` });

  // help modal
  const helpHit = await page.evaluate(() => {
    const el = document.querySelector('[aria-label="How it works"]')
      || [...document.querySelectorAll('button')].find((e) => e.textContent.trim() === '?');
    if (el) { el.click(); return true; }
    return false;
  });
  await sleep(600);
  if (helpHit) {
    states.help = await grab(page);
    await page.screenshot({ path: `${SHOTS}/${vpName}-help.png` });
    await page.keyboard.press('Escape');
    await sleep(500);
  }

  // cutscene off
  await clickBtn(page, /CUTSCENE\s*·\s*ON/);
  await sleep(300);

  // vend rounds until we have a WIN and a LOSS settled panel
  let haveWin = false, haveLoss = false, rounds = 0;
  const ariaLines = [];
  while ((!haveWin || !haveLoss) && rounds < 14) {
    rounds += 1;
    await clickBtn(page, /^VEND\b/);
    // sample aria-live during the vend
    for (let i = 0; i < 10; i += 1) {
      await sleep(450);
      const live = await page.evaluate(() =>
        [...document.querySelectorAll('[aria-live], [role="status"]')].map((e) => e.textContent.trim()).filter(Boolean));
      ariaLines.push(...live);
      const settled = await page.evaluate(() => /NET\s/.test(document.body.textContent));
      if (settled) break;
    }
    await sleep(600);
    const net = await page.evaluate(() => {
      const m = document.body.textContent.match(/NET\s*([+\u2212\u2013-])/u);
      return m ? m[1] : null;
    });
    if (net === '+' && !haveWin) {
      haveWin = true;
      states.settledWin = await grab(page);
      await page.screenshot({ path: `${SHOTS}/${vpName}-settled-win.png` });
    } else if (net && net !== '+' && !haveLoss) {
      haveLoss = true;
      states.settledLoss = await grab(page);
      // record the actual codepoint of the sign
      const cp = net.codePointAt(0).toString(16).toUpperCase();
      states.settledLoss.push({ t: `__NET_SIGN_CODEPOINT__ U+${cp}`, font: 'meta', size: '0' });
      await page.screenshot({ path: `${SHOTS}/${vpName}-settled-loss.png` });
    }
    await clickBtn(page, /COLLECT/);
    await sleep(700);
  }

  const uniqAria = [...new Set(ariaLines)];
  await page.close();
  return { states, cyanReady, uniqAria, rounds, haveWin, haveLoss };
}

const tells = [
  [/\u2014/u, 'EM DASH'],
  [/\u2013/u, 'EN DASH'],
  [/[\u2018\u2019\u201C\u201D]/u, 'curly quote'],
  [/\b(seamless|unleash|elevate|stunning|vibrant|immersive|journey|epic|delve|crucial|pivotal|showcase|testament|landscape|boasts?)\b/i, 'AI slop word'],
  [/!/, 'exclamation'],
  [/\b(simply|just|very|really|amazing|exciting)\b/i, 'filler/hype'],
];

for (const [vpName, w, h] of [['desktop-1280x800', 1280, 800], ['portrait-390x844', 390, 844]]) {
  const { states, cyanReady, uniqAria, rounds, haveWin, haveLoss } = await driveViewport(vpName, w, h);
  console.log(`\n############ VIEWPORT ${vpName} (rounds driven: ${rounds}, win:${haveWin} loss:${haveLoss}) ############`);

  const seen = new Set();
  const all = [];
  for (const [state, items] of Object.entries(states))
    for (const it of items) { const k = state + '|' + it.t; if (!seen.has(k)) { seen.add(k); all.push({ state, ...it }); } }

  const fonts = {};
  for (const it of all) if (it.font !== 'meta') fonts[it.font] = (fonts[it.font] || 0) + 1;
  console.log('=== FONT CENSUS ===', JSON.stringify(fonts));

  console.log('=== TELL FLAGS ===');
  let nFlags = 0;
  for (const it of all) {
    if (it.font === 'meta') { console.log(it.t); continue; }
    for (const [re, label] of tells)
      if (re.test(it.t)) { nFlags += 1; console.log(`[${it.state}] (${label}) [${it.font} ${it.size}] "${it.t.slice(0, 100)}"`); }
  }
  if (!nFlags) console.log('NONE');

  console.log('=== ARIA-LIVE LINES SEEN DURING VEND ===');
  for (const a of uniqAria) console.log(`"${a.slice(0, 120)}"`);

  console.log('=== NON-GEIST TEXT ===');
  let nonGeist = 0;
  for (const it of all) if (it.font !== 'meta' && !/^(Geist|Geist Mono)$/.test(it.font)) { nonGeist += 1; console.log(`[${it.state}] [${it.font} ${it.size}] "${it.t.slice(0, 80)}"`); }
  if (!nonGeist) console.log('NONE — 100% Geist / Geist Mono');

  console.log('=== PROSE > 30 CHARS (for stop-slop rubric) ===');
  for (const it of all) if (it.font !== 'meta' && it.t.length > 30) console.log(`[${it.state}] [${it.font} ${it.size}] ${it.t}`);

  console.log(`=== CYAN ELEMENTS (ready state): ${cyanReady.length} ===`);
  for (const c of cyanReady) console.log(`  <${c.tag} class="${c.cls}"> via:${c.via} txt:"${c.txt}"`);
}

await browser.close();
console.log('\nDONE');
