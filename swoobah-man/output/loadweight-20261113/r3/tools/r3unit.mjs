// r3unit.mjs (load weight r3, 2026-11-14): finding 1 + 3 + the fallback-once table, in a real Chrome against r3srv.mjs.
// One fresh browser context per case (cache disabled). The image is assets/pellets/dot.png handed to SwoobahImgTier.setSrc
// exactly as js/boardxl.js loadPellets does; at ACT_MS the "loader" cancels / re-points / replaces handlers while the tier
// file is still in flight (the server holds it DELAY_MS). Expected outcome of every case = the PNG path (?img=png, the
// PNG itself held DELAY_MS) with the same action: the same handlers fire, the same number of times, with an Event,
// and the element ends on the same picture. Requests are counted from the server log after the action.
// usage: node r3unit.mjs --port=<r3srv port> --out=<json>
import puppeteer from 'puppeteer-core'; import fs from 'node:fs'; import path from 'node:path';
const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const PORT = +arg('port'), OUT = arg('out'), BASE = 'http://127.0.0.1:' + PORT;
const DELAY_MS = 800, ACT_MS = 300, SETTLE_MS = 2600;
const SRC = 'assets/pellets/dot.png', OTHER = 'assets/pellets/power.png';
const get = async (p) => (await fetch(BASE + p)).text();
const rules = (r) => get('/__rules?r=' + encodeURIComponent(JSON.stringify(r)));
const ACTIONS = ['none', 'cancel-null', 'cancel-keep', 'retarget', 'replace'];
const CONDS = { slow: 'ok', missing: '404', corrupt: 'corrupt', zero: 'zero' };

const PAGE_FN = async (a) => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const hashOf = (img) => {
    if (!img.complete || !img.naturalWidth) return null;
    const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight;
    const g = c.getContext('2d'); g.drawImage(img, 0, 0); const d = g.getImageData(0, 0, c.width, c.height).data;
    let h = 2166136261 >>> 0; for (let i = 0; i < d.length; i++) { h ^= d[i]; h = Math.imul(h, 16777619) >>> 0; } return h.toString(16);
  };
  const ref = async (u) => { const r = new Image(); r.src = u; try { await r.decode(); } catch (e) { return null; } return hashOf(r); };
  const IT = window.SwoobahImgTier;
  const rec = { tier: IT.tier, active: IT.active, calls: [], raw: [] };
  const im = new Image();
  const t0 = performance.now();
  const mk = (n) => function (ev) { rec.calls.push({ h: n, ev: ev ? ev.type : null, isEvent: ev instanceof Event, thisIsIm: this === im, t: Math.round(performance.now() - t0), file: (im.currentSrc || '').startsWith('blob:') ? 'blob' : (im.currentSrc || '').split('/').pop() }); };
  /* raw spies, as an addEventListener caller would see the element (finding 3) */
  im.addEventListener('load', () => rec.raw.push('load:' + ((im.currentSrc || '').startsWith('blob:') ? 'blob' : (im.currentSrc || '').split('/').pop())));
  im.addEventListener('error', () => rec.raw.push('error:' + ((im.currentSrc || '').startsWith('blob:') ? 'blob' : (im.currentSrc || '').split('/').pop())));
  im.onload = mk('oldL'); im.onerror = mk('oldE');
  if (IT.active) IT.setSrc(im, a.SRC); else im.src = a.SRC;
  if (a.action !== 'none') {
    await sleep(a.ACT_MS);
    rec.srvAct = +(await (await fetch('/__now', { cache: 'no-store' })).text());
    rec.actT = Math.round(performance.now() - t0);
    rec.callsBeforeAct = rec.calls.length;
    if (a.action === 'cancel-null') { im.onload = null; im.onerror = null; im.src = ''; }          /* js/envworld.js h.cancel */
    if (a.action === 'cancel-keep') { im.src = ''; }
    if (a.action === 'retarget') { im.src = a.OTHER; }
    if (a.action === 'replace') { im.onload = mk('newL'); im.onerror = mk('newE'); rec.getterSeesNew = im.onload !== null; }
  }
  await sleep(a.SETTLE_MS);
  rec.final = { w: im.naturalWidth, h: im.naturalHeight, srcAttr: im.getAttribute('src'), file: (im.currentSrc || '').startsWith('blob:') ? 'blob' : (im.currentSrc || '').split('/').pop(), complete: im.complete,
    shimLeft: !!Object.getOwnPropertyDescriptor(im, 'onload') || !!Object.getOwnPropertyDescriptor(im, 'onerror'), hash: hashOf(im) };
  rec.stats = IT.stats();
  rec.refs = { dotPng: await ref(a.SRC + '?ref'), powerPng: await ref(a.OTHER + '?ref') };
  return rec;
};

const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--no-first-run', '--no-sandbox'] });
const results = [];
async function run(tier, cond, action) {
  const re = tier === 'png' ? '^/assets/pellets/dot\\.png$' : '^/assets/pellets/_img/' + tier + '/dot\\.webp$';
  await get('/__reset');
  /* 'late': the tier file fails AT ONCE and its PNG fallback is the request held in flight, so the action lands in the PNG phase */
  await rules(cond === 'late' ? [{ re, mode: '404', d: 0 }, { re: '^/assets/pellets/dot\\.png$', mode: 'ok', d: DELAY_MS }]
    : [{ re, mode: tier === 'png' ? 'ok' : CONDS[cond], d: DELAY_MS }]);
  const ctx = await browser.createBrowserContext(); const page = await ctx.newPage();
  const cdp = await page.createCDPSession(); await cdp.send('Network.enable'); await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
  const off = []; page.on('request', (r) => { if (!r.url().startsWith(BASE) && !r.url().startsWith('blob:') && !r.url().startsWith('data:')) off.push(r.url()); });
  const cons = []; page.on('console', (m) => cons.push(m.type() + ': ' + m.text().slice(0, 160)));
  await page.goto(BASE + '/__t.html?img=' + tier, { waitUntil: 'load' });
  const rec = await page.evaluate(PAGE_FN, { SRC, OTHER, action, ACT_MS, SETTLE_MS });
  await ctx.close();
  const log = JSON.parse(await get('/__log')).filter((r) => r.path.startsWith('/assets/pellets/') && !r.q);
  const after = rec.srvAct != null ? log.filter((r) => r.t >= rec.srvAct) : [];
  const name = (p) => p.replace('/assets/pellets/', '');
  const row = { tier, cond: tier === 'png' ? 'png-held' : cond, action, calls: rec.calls.map((c) => c.h).join(',') || '-',
    evOk: rec.calls.every((c) => c.isEvent && c.thisIsIm), callsBeforeAct: rec.callsBeforeAct, final: rec.final.file || '-', w: rec.final.w, h: rec.final.h,
    pngPixels: rec.final.hash !== null && rec.final.hash === rec.refs.dotPng, shimLeft: rec.final.shimLeft, raw: rec.raw.join(','),
    reqs: log.map((r) => name(r.path) + (r.closed !== null ? '[x]' : '') + '(' + r.status + ')').join(' '),
    pngReqAfterAct: after.filter((r) => r.path === '/' + SRC).length, tierReqAfterAct: after.filter((r) => r.path.includes('/_img/')).length,
    offOrigin: off.length, fallback: rec.stats.fallback.length, webp: rec.stats.webp, mapped: rec.stats.mapped, warn: cons.filter((c) => c.startsWith('warn')).length };
  results.push({ row, rec, log, cons });
  console.log([row.tier, row.cond, row.action, 'calls=' + row.calls, 'ev=' + row.evOk, 'final=' + row.final, row.w + 'x' + row.h, 'pngPx=' + row.pngPixels, 'shim=' + row.shimLeft, 'pngAfter=' + row.pngReqAfterAct, 'tierAfter=' + row.tierReqAfterAct, 'fb=' + row.fallback, 'raw=' + row.raw, 'reqs=' + row.reqs].join(' | '));
  return row;
}
try {
  for (const action of ACTIONS) await run('png', 'held', action);
  for (const tier of ['ship', 'sd90']) {
    for (const cond of ['slow', 'missing', 'corrupt', 'late']) for (const action of ACTIONS) await run(tier, cond, action);
    await run(tier, 'zero', 'none');
  }
} finally { await browser.close(); }
/* verdict per case: the same handlers, same count, same order, Event passed, same picture as the PNG path for that action */
const base = {}; for (const r of results.filter((x) => x.row.tier === 'png')) base[r.row.action] = r.row;
const logical = (f) => (f === 'dot.png' || f === 'dot.webp' || f === 'blob') ? 'dot' : f === 'power.png' ? 'power' : f;
let fails = 0;
for (const r of results) {
  const b = base[r.row.action], row = r.row;
  const ok = row.calls === b.calls && row.evOk && logical(row.final) === logical(b.final) && row.w === b.w && row.h === b.h && !row.shimLeft && row.offOrigin === 0 &&
    (r.row.action.startsWith('cancel') ? row.pngReqAfterAct === 0 : true) && (row.action === 'retarget' ? row.pngReqAfterAct === 0 : true) &&
    (row.tier !== 'png' && row.action === 'none' && row.cond !== 'slow' ? (row.fallback === 1 && row.pngPixels && row.final === 'dot.png' && row.calls === 'oldL') : true) &&
    (row.tier !== 'png' && row.action !== 'none' ? row.fallback === 0 || row.action === 'replace' || row.cond === 'late' : true);
  row.sameAsPngPath = ok; if (!ok) fails++;
}
fs.mkdirSync(path.dirname(OUT), { recursive: true }); fs.writeFileSync(OUT, JSON.stringify(results, null, 1));
console.log('CASES ' + results.length + ' FAIL ' + fails);
for (const r of results) if (!r.row.sameAsPngPath) console.log('  DIFF', r.row.tier, r.row.cond, r.row.action, 'got', r.row.calls, r.row.final, 'png path', base[r.row.action].calls, base[r.row.action].final);
