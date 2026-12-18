// Phase 20 — CONQUEST-MAP enemy silhouette probe + screenshot battery.
// Proves the frontier silhouette (pointer-events:none) never steals a node's click across progress
// states (fresh / 4 conquered / 9 conquered), that exactly ONE silhouette renders and it sits on the
// frontier node, that a full-conquest map renders ZERO silhouettes, and captures the node-card
// unbeaten (silhouette + name) + beaten (full-colour PFP) reveals. Leaves progress RESET.
import puppeteer from 'puppeteer-core';

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const TARGET = 'http://localhost:5340/?dev=1';
const OUT = 'qa-phase20/shots/';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function clickByText(page, selector, text) {
  const ok = await page.evaluate((sel, t) => {
    const el = [...document.querySelectorAll(sel)].find((e) => (e.textContent || '').includes(t));
    if (el) { el.click(); return true; }
    return false;
  }, selector, text);
  if (!ok) throw new Error(`no ${selector} with text "${text}"`);
}

// elementFromPoint self-hit at each node's button-box center AND disc center, plus silhouette audit.
async function probeNodes(page) {
  return page.evaluate(() => {
    const nodes = [...document.querySelectorAll('button.fr-map-node')]; // DOM order == node id 1..10
    const idOf = (el) => {
      const btn = el && el.closest ? el.closest('button.fr-map-node') : null;
      const i = btn ? nodes.indexOf(btn) : -1;
      return i >= 0 ? i + 1 : (el ? el.className || el.tagName : 'null');
    };
    const rows = [];
    nodes.forEach((btn, i) => {
      const id = i + 1;
      const br = btn.getBoundingClientRect();
      const disc = btn.querySelector('.fr-map-disc');
      const dr = disc.getBoundingClientRect();
      const state = btn.classList.contains('fr-map-conquered') ? 'conquered'
        : btn.classList.contains('fr-map-frontier') ? 'frontier'
        : btn.classList.contains('fr-map-fogged') ? 'fogged' : '?';
      rows.push({
        id, state,
        boxCenter: idOf(document.elementFromPoint(br.left + br.width / 2, br.top + br.height / 2)),
        discCenter: idOf(document.elementFromPoint(dr.left + dr.width / 2, dr.top + dr.height / 2)),
      });
    });
    // Silhouette audit. Phase 20c re-layered the sil OUT of the button (standalone z-0 layer so
    // it can never paint over neighbour labels) - assert POSITION instead of parentage: the
    // figure's base center must sit on the frontier disc center (tolerance covers the sway).
    const sils = [...document.querySelectorAll('.fr-map-sil')];
    const frontierBtn = document.querySelector('button.fr-map-node.fr-map-frontier');
    const sil = sils[0];
    let silOnFrontier = false;
    if (sil && frontierBtn) {
      const disc = frontierBtn.querySelector('.fr-map-disc').getBoundingClientRect();
      const sr = sil.getBoundingClientRect();
      const dx = Math.abs(sr.left + sr.width / 2 - (disc.left + disc.width / 2));
      const dy = Math.abs(sr.bottom - (disc.top + disc.height / 2));
      silOnFrontier = dx <= 6 && dy <= 6;
    }
    const silLoaded = !!(sil && sil.complete && sil.naturalWidth > 0);
    return {
      rows,
      silCount: sils.length,
      silOnFrontier,
      silLoaded,
      frontierId: frontierBtn ? nodes.indexOf(frontierBtn) + 1 : null,
    };
  });
}

const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ['--no-sandbox'] });
const page = await browser.newPage();
await page.setViewport({ width: 1600, height: 900, deviceScaleFactor: 1.25 });
await page.goto(TARGET, { waitUntil: 'networkidle2' });
await sleep(600);
await page.click('.fr-overlay'); // title overlay
await sleep(400);
await clickByText(page, 'button', 'CONQUEST MAP');
await sleep(700);

let allOk = true;
const summary = [];

async function setProgress(conquers) {
  await clickByText(page, 'button', 'RESET PROGRESS');
  await sleep(300);
  for (let k = 0; k < conquers; k++) { await clickByText(page, 'button', 'CONQUER NEXT'); await sleep(160); }
  await sleep(500);
}

async function probeState(label, conquers, expectFrontier, expectSil) {
  await setProgress(conquers);
  const r = await probeNodes(page);
  await page.screenshot({ path: `${OUT}map-${label}.png` });
  let stateOk = true;
  console.log(`\n===== STATE ${label} (conquers=${conquers}) =====`);
  console.log('id | state     | boxCenter | discCenter');
  for (const row of r.rows) {
    const ok = row.boxCenter === row.id && row.discCenter === row.id;
    if (!ok) stateOk = false;
    console.log(`${String(row.id).padStart(2)} | ${row.state.padEnd(9)} | ${String(row.boxCenter).padStart(9)} | ${String(row.discCenter).padStart(9)}  ${ok ? 'OK' : 'BAD'}`);
  }
  const silOk = r.silCount === expectSil
    && (expectSil === 0 || (r.silOnFrontier && r.silLoaded && r.frontierId === expectFrontier));
  if (!silOk) stateOk = false;
  console.log(`silCount=${r.silCount} (expect ${expectSil}) onFrontier=${r.silOnFrontier} loaded=${r.silLoaded} frontierId=${r.frontierId} (expect ${expectFrontier})  ${silOk ? 'OK' : 'BAD'}`);
  if (!stateOk) allOk = false;
  summary.push(`${label}: nodes ${stateOk ? 'OK' : 'BAD'}, sil ${silOk ? 'OK' : 'BAD'}`);
  return r;
}

// a. Self-hit + silhouette audit across fresh / 4 / 9, plus full-conquest zero-silhouette.
await probeState('fresh', 0, 1, 1);   // frontier node 1 = Sora Yari silhouette
await probeState('after1', 1, 2, 1);  // flag on n1, Kitsune silhouette on n2
await probeState('after4', 4, 5, 1);
await probeState('after9', 9, 10, 1);  // boss silhouette at ZERO CITADEL (node 10)
await probeState('full', 10, null, 0); // full conquest — ZERO silhouettes

// b. Node card UNBEATEN (frontier): ALWAYS the full-colour PFP (Tim's darkhub.jpg ruling - the
// stake screen is the confrontation; no silhouette on the card, mystery is map-only).
await setProgress(0);
await page.evaluate(() => document.querySelector('button.fr-map-node.fr-map-frontier').click());
await sleep(600);
const cardUnbeaten = await page.evaluate(() => {
  const pfp = document.querySelector('.fr-nodecard-pfp');
  const title = document.querySelector('.fr-nodecard-title');
  const lore = document.querySelector('.fr-nodecard-lore');
  return {
    hasSil: !!document.querySelector('.fr-nodecard-sil'),
    hasPfp: !!pfp,
    pfpLoaded: !!(pfp && pfp.complete && pfp.naturalWidth > 0),
    title: title ? title.textContent : null,
    lore: lore ? lore.textContent : null,
  };
});
await page.screenshot({ path: `${OUT}nodecard-unbeaten.png` });
const cardUnbeatenOk = cardUnbeaten.hasPfp && cardUnbeaten.pfpLoaded && !cardUnbeaten.hasSil && cardUnbeaten.title === 'SORA YARI';
if (!cardUnbeatenOk) allOk = false;
console.log(`\n===== NODE CARD UNBEATEN =====\n${JSON.stringify(cardUnbeaten)}  ${cardUnbeatenOk ? 'OK' : 'BAD'}`);
summary.push(`nodecard-unbeaten: ${cardUnbeatenOk ? 'OK' : 'BAD'}`);
await clickByText(page, 'button', 'BACK');
await sleep(400);

// b. Node card BEATEN (replay): full-colour PFP. Conquer 2, open the conquered node 1.
await setProgress(2);
await page.evaluate(() => document.querySelector('button.fr-map-node.fr-map-conquered').click());
await sleep(600);
const cardBeaten = await page.evaluate(() => {
  const pfp = document.querySelector('.fr-nodecard-pfp');
  const title = document.querySelector('.fr-nodecard-title');
  return {
    hasPfp: !!pfp,
    pfpLoaded: !!(pfp && pfp.complete && pfp.naturalWidth > 0),
    hasSil: !!document.querySelector('.fr-nodecard-sil'),
    title: title ? title.textContent : null,
  };
});
await page.screenshot({ path: `${OUT}nodecard-beaten.png` });
const cardBeatenOk = cardBeaten.hasPfp && cardBeaten.pfpLoaded && !cardBeaten.hasSil && cardBeaten.title === 'SORA YARI';
if (!cardBeatenOk) allOk = false;
console.log(`\n===== NODE CARD BEATEN =====\n${JSON.stringify(cardBeaten)}  ${cardBeatenOk ? 'OK' : 'BAD'}`);
summary.push(`nodecard-beaten: ${cardBeatenOk ? 'OK' : 'BAD'}`);
await clickByText(page, 'button', 'BACK');
await sleep(400);

// c. Leave progress RESET.
await clickByText(page, 'button', 'RESET PROGRESS');
await sleep(300);

console.log('\n===== SUMMARY =====');
for (const s of summary) console.log(' ', s);
console.log(allOk ? '\nALL PROBES PASS' : '\nSOME PROBES FAILED');
await browser.close();
process.exit(allOk ? 0 : 1);
