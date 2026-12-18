// Phase 19 — campaign map probe (B1 label overlap + B2 hit-area/center resolution).
// Drives /?dev=1, walks fresh -> 2-conquered -> full-conquest, screenshots each and prints a
// per-node elementFromPoint table (button-box center AND disc center) resolving to the OWN node.
import puppeteer from 'puppeteer-core';

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const TARGET = 'http://localhost:5340/?dev=1';
const OUT = 'qa-phase19/shots/';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function clickByText(page, selector, text) {
  const ok = await page.evaluate((sel, t) => {
    const els = [...document.querySelectorAll(sel)];
    const el = els.find((e) => (e.textContent || '').includes(t));
    if (el) { el.click(); return true; }
    return false;
  }, selector, text);
  if (!ok) throw new Error(`no ${selector} with text "${text}"`);
  return ok;
}

// For every clickable node, sample elementFromPoint at (a) the button bounding-box center
// [what Playwright center-clicks] and (b) the disc center. Report which node id each resolves to.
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
      const bx = br.left + br.width / 2, by = br.top + br.height / 2;
      const disc = btn.querySelector('.fr-map-disc');
      const dr = disc.getBoundingClientRect();
      const dx = dr.left + dr.width / 2, dy = dr.top + dr.height / 2;
      const state = btn.classList.contains('fr-map-conquered') ? 'conquered'
        : btn.classList.contains('fr-map-frontier') ? 'frontier'
        : btn.classList.contains('fr-map-fogged') ? 'fogged' : '?';
      rows.push({
        id, state,
        boxCenter: idOf(document.elementFromPoint(bx, by)),
        discCenter: idOf(document.elementFromPoint(dx, dy)),
      });
    });
    return rows;
  });
}

// Detect visual label overlap among rendered labels (bounding-box intersection).
async function labelOverlaps(page) {
  return page.evaluate(() => {
    const labels = [...document.querySelectorAll('.fr-map-label')].map((el) => ({
      name: el.textContent.trim(), r: el.getBoundingClientRect(),
    }));
    const hits = [];
    for (let i = 0; i < labels.length; i++) {
      for (let j = i + 1; j < labels.length; j++) {
        const a = labels[i].r, b = labels[j].r;
        const ox = Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left));
        const oy = Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
        if (ox > 2 && oy > 2) hits.push(`${labels[i].name} <> ${labels[j].name} (${Math.round(ox)}x${Math.round(oy)}px)`);
      }
    }
    return hits;
  });
}

const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ['--no-sandbox'] });
const page = await browser.newPage();
await page.setViewport({ width: 1600, height: 900, deviceScaleFactor: 1 });
await page.goto(TARGET, { waitUntil: 'networkidle2' });
await sleep(600);

// title -> mode select -> CONQUEST MAP
await page.click('.fr-overlay'); // title is a full-screen overlay button
await sleep(400);
await clickByText(page, 'button', 'CONQUEST MAP');
await sleep(700);

async function state(label, conquers) {
  // reset then conquer N
  await clickByText(page, 'button', 'RESET PROGRESS');
  await sleep(300);
  for (let k = 0; k < conquers; k++) { await clickByText(page, 'button', 'CONQUER NEXT'); await sleep(180); }
  await sleep(500);
  const rows = await probeNodes(page);
  const ov = await labelOverlaps(page);
  await page.screenshot({ path: `${OUT}map-${label}.png` });
  console.log(`\n===== STATE: ${label} (conquers=${conquers}) =====`);
  console.log('id | state     | boxCenter->  | discCenter->');
  for (const r of rows) {
    const ok = r.boxCenter === r.id && r.discCenter === r.id ? 'OK ' : 'BAD';
    console.log(`${String(r.id).padStart(2)} | ${r.state.padEnd(9)} | ${String(r.boxCenter).padStart(11)} | ${String(r.discCenter).padStart(11)}  ${ok}`);
  }
  console.log('label overlaps:', ov.length ? ov : 'NONE');
  return { rows, ov };
}

await state('fresh', 0);
await state('two', 2);
await state('full', 10);

await browser.close();
console.log('\nDONE');
