// MOBILE PAYLOAD + PLAYABILITY MEASUREMENT.
// Tim: "does the game also work on mobile it s not to much mb for the game".
//
// `dist` is 258MB, but that is what is ON DISK, not what a phone DOWNLOADS. This drives a real
// emulated phone through a real match against the PRODUCTION server (server.mjs serving dist, the
// thing that would actually ship) and records every byte that crosses the wire, staged so the
// answer is per-screen rather than one lump:
//
//   BOOT      cold load to a playable title screen   <- the number that decides if a phone bounces
//   SELECT    title -> mode -> conquest map
//   MATCH     node card -> stake -> a live fight     <- where the character clips arrive
//
// Transfer size is CDP's `encodedDataLength` (bytes on the wire incl. headers, post-compression),
// not Content-Length, because gzip is exactly the thing that makes the disk figure misleading.
//
// Run:  npm run build && (PORT=5344 node server.mjs &) && node scripts/qa-mobile-payload.mjs --port 5344
import puppeteer from 'puppeteer-core';

const CHROME = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const argPort = process.argv.indexOf('--port');
const PORT = argPort > -1 ? process.argv[argPort + 1] : process.env.QA_PORT || '5344';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const mb = (b) => (b / 1048576).toFixed(2);
const kb = (b) => (b / 1024).toFixed(1);

// Pixel 7, LANDSCAPE. Portrait is deliberately curtained by a rotate prompt (phase 293), so
// landscape is the only orientation in which the game is playable and therefore the only one whose
// payload means anything.
const PIXEL7_LANDSCAPE = {
  viewport: { width: 915, height: 412, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true, isLandscape: true },
  userAgent: 'Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36',
};

const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ['--no-sandbox'] });
const page = await browser.newPage();
await page.emulate(PIXEL7_LANDSCAPE);

// Cold cache, or the whole measurement is a lie about a returning visitor.
const cdp = await page.createCDPSession();
await cdp.send('Network.enable');
await cdp.send('Network.clearBrowserCache');
await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });

const seen = [];
cdp.on('Network.loadingFinished', (e) => {
  const r = inflight.get(e.requestId);
  if (r) seen.push({ ...r, bytes: e.encodedDataLength, stage: STAGE });
});
const inflight = new Map();
cdp.on('Network.responseReceived', (e) => {
  inflight.set(e.requestId, { url: e.response.url, status: e.response.status, type: e.type });
});

let STAGE = 'BOOT';
const stageTotals = {};
const mark = (name) => { STAGE = name; };

const tap = async (needle, wait = 900) => {
  const ok = await page.evaluate((nn) => {
    const el = [...document.querySelectorAll('button,[role=button],.fr-btn,.fr-map-node')]
      .filter((e) => e.offsetParent !== null)
      .find((e) => ((e.getAttribute('aria-label') || e.textContent || '')).toUpperCase().includes(nn.toUpperCase()));
    if (el) { el.click(); return true; }
    return false;
  }, needle);
  await sleep(wait);
  return ok;
};

// ---- BOOT ---------------------------------------------------------------------------------
const t0 = Date.now();
await page.goto(`http://localhost:${PORT}/`, { waitUntil: 'networkidle2', timeout: 60000 });
await sleep(1200);
const bootMs = Date.now() - t0;
const playable = await page.evaluate(() => /PRESS TO BEGIN/i.test(document.body.innerText));

// ---- SELECT -------------------------------------------------------------------------------
mark('SELECT');
await tap('PRESS TO BEGIN', 700);
await tap('CONQUEST MAP', 1400);

// ---- MATCH --------------------------------------------------------------------------------
mark('MATCH');
await tap('KUROHAMA', 1200);
await tap('STAKE', 4000);
await sleep(3000); // let the idle clips settle in
const inFight = await page.evaluate(() => !!document.querySelector('.fr-timer-digit'));

// A phone in PORTRAIT must be curtained, not broken — the other half of "does it work on mobile".
await page.setViewport({ width: 412, height: 915, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true, isLandscape: false });
await sleep(900);
const portraitCurtain = await page.evaluate(() => ({
  curtain: document.querySelectorAll('.fr-rotate').length === 1,
  stageInert: document.querySelector('.fr-stage')?.hasAttribute('inert') ?? null,
}));

await browser.close();

// ---- REPORT -------------------------------------------------------------------------------
for (const r of seen) stageTotals[r.stage] = (stageTotals[r.stage] || 0) + r.bytes;
const total = seen.reduce((a, r) => a + r.bytes, 0);
const byType = {};
for (const r of seen) {
  const ext = (r.url.split('?')[0].match(/\.(\w+)$/) || [, 'other'])[1];
  byType[ext] = (byType[ext] || { n: 0, bytes: 0 });
  byType[ext].n += 1; byType[ext].bytes += r.bytes;
}

console.log('\n=== MOBILE PAYLOAD — Pixel 7 landscape, COLD cache, production server ===\n');
console.log(`  playable title screen reached : ${playable}  (${bootMs} ms to networkidle2)`);
console.log(`  reached a live fight          : ${inFight}`);
console.log(`  portrait shows rotate curtain : ${portraitCurtain.curtain}  (stage inert: ${portraitCurtain.stageInert})`);
console.log('\n  --- transferred, by stage (cumulative journey) ---');
for (const s of ['BOOT', 'SELECT', 'MATCH']) {
  console.log(`    ${s.padEnd(8)} ${String(mb(stageTotals[s] || 0)).padStart(7)} MB`);
}
console.log(`    ${'TOTAL'.padEnd(8)} ${String(mb(total)).padStart(7)} MB   (${seen.length} requests)`);
console.log('\n  --- by file type ---');
for (const [ext, v] of Object.entries(byType).sort((a, b) => b[1].bytes - a[1].bytes)) {
  console.log(`    ${ext.padEnd(6)} ${String(mb(v.bytes)).padStart(7)} MB  (${v.n})`);
}
console.log('\n  --- 8 heaviest single files ---');
for (const r of seen.sort((a, b) => b.bytes - a.bytes).slice(0, 8)) {
  console.log(`    ${String(kb(r.bytes)).padStart(9)} kB  ${r.url.replace(`http://localhost:${PORT}`, '')}`);
}
const failures = seen.filter((r) => r.status >= 400);
console.log(`\n  non-2xx/3xx responses: ${failures.length}`);
for (const f of failures.slice(0, 10)) console.log(`    ${f.status} ${f.url}`);
console.log('');
