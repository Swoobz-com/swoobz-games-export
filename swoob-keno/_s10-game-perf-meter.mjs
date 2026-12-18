// S10 M3b · the TEST phone PERF meter (js/perf.js, ported from REFERENCE-r15/perf.js) in the REAL game.
//  ABSENT without ?perf=1: no request for js/perf.js, no meter element, no PERF button, no meter CSS, no window.KenoPerf; on the DEV
//    host (localhost) and on a LAN-like host (below).
//  PRESENT with ?perf=1 on a LAN-like page: this gate's own Chrome maps keno.lan -> 127.0.0.1, so http://keno.lan:5330 is plain http,
//    NOT a secure context (no clipboard API) and NOT the game's DEV host - as a phone on the PC's LAN address: the meter opens by itself,
//    its observers attach while it is open, KOPIEER without a clipboard API falls back (execCommand, else the text selected) and says
//    so, SLUIT detaches every observer and leaves one PERF button. FINDING printed there: the GAME itself does not start on plain http
//    (framework/fair.js needs crypto.subtle, which only a secure context has), so the phone test needs localhost (USB port forward)
//    or https; the meter does not depend on it.
//  MEASURES with ?perf=1 on the DEV host (a secure context, the game runs): step 1 (selecteren) 3 tile taps -> 3 taps with a tap
//    p50; step 5 (trekking) a FULL round (PLAY -> settled) -> frames, 10 shots, spacing >= 150 - one frame, a refresh rate.
// Must-fail control: the M3 build (/snap/ server) with ?perf=1 has no meter -> the full-round measurement FAILS.
// Static (no timing bound): no CPU gate. Run from swoob-keno/:  node _s10-game-perf-meter.mjs
import * as H from './_s10-game-harness.mjs';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const R = H.reporter();
const server = await H.ensureServer();
await H.ensureSnapServer();
const profile = await mkdtemp(join(tmpdir(), 'swoob-keno-perfmeter-'));
const browser = await H.puppeteer.launch({ executablePath: H.CHROME, headless: 'new', userDataDir: profile, protocolTimeout: 300000,
  args: ['--no-sandbox', '--host-resolver-rules=MAP keno.lan 127.0.0.1'] });
const LAN = `http://keno.lan:${H.PORT}/index.html`;

async function open(url, vp = H.VIEWS.phone393, { game = true } = {}) {
  const page = await browser.newPage(); await page.setViewport(vp);
  const reqs = [], errors = []; page.on('request', r => reqs.push(r.url())); page.on('pageerror', e => errors.push(String(e).slice(0, 160)));
  await page.goto(url, { waitUntil: 'load' });
  if (game) await page.waitForFunction(() => document.documentElement.dataset.roundState === 'idle' && /^(spine|procedural)/.test(document.documentElement.dataset.rig || ''), { timeout: 20000 });
  else await H.sleep(2500);   // plain http: the game does not start (crypto.subtle); the meter must still work
  await H.sleep(500);
  return { page, reqs, errors };
}
const absent = page => page.evaluate(() => ({ meter: !!document.getElementById('perf'), fab: !!document.getElementById('perfbtn'), css: !!document.getElementById('kperf-css'), api: typeof window.KenoPerf }));
try {
  // ---- absent without ?perf=1 ----
  for (const [where, url, game] of [['DEV host (localhost)', H.gameUrl(H.SEEDS.lastHit), true], ['LAN-like host (keno.lan, plain http)', LAN, false]]) {
    const { page, reqs } = await open(url, H.VIEWS.phone393, { game }), a = await absent(page), loaded = reqs.filter(u => /perf\.js/.test(u));
    await page.close();
    R.verdict(!a.meter && !a.fab && !a.css && a.api === 'undefined' && !loaded.length, `PERF meter ABSENT without ?perf=1, ${where}: no script request, no element, no button, no CSS, no API`,
      `perf.js requests ${loaded.length} · meter ${a.meter} · button ${a.fab} · css ${a.css} · window.KenoPerf ${a.api}`);
  }
  // ---- present with ?perf=1 on a LAN-like page (plain http) ----
  { const { page, reqs, errors } = await open(LAN + '?perf=1', H.VIEWS.phone393, { game: false });
    const env = await page.evaluate(() => ({ secure: window.isSecureContext, clip: !!(navigator.clipboard && navigator.clipboard.writeText), dev: typeof window.__kenoDev, open: !!document.getElementById('perf') && !document.getElementById('perf').hidden,
      installed: window.KenoPerf && window.KenoPerf.installed(), support: window.KenoPerf && window.KenoPerf.support }));
    R.verdict(env.open && !env.secure && env.dev === 'undefined' && reqs.some(u => /js\/perf\.js/.test(u)) && (!env.support.longtask || env.installed.longtask) && (!env.support.eventTiming || env.installed.eventTiming),
      'PERF meter PRESENT with ?perf=1 on plain http (not a secure context, not the DEV host): opens by itself, observers attached while open',
      `open ${env.open} · secure context ${env.secure} · clipboard API ${env.clip} · DEV surface ${env.dev} · observers ${JSON.stringify(env.installed)} (supported ${JSON.stringify(env.support)})`);
    const idle = await page.evaluate(() => document.documentElement.dataset.roundState || 'never set');
    R.info(`FINDING (not the meter's): on plain http the GAME does not start: round state "${idle}", page errors ${JSON.stringify(errors)} (framework/fair.js uses crypto.subtle, which exists only in a secure context). The phone test needs http://localhost (USB port forwarding) or https.`);
    await page.click('#pf-copy'); await H.sleep(300);
    const cp = await page.evaluate(() => ({ msg: document.getElementById('pf-msg').textContent, how: document.getElementById('pf-msg').dataset.how, sel: String(getSelection()).length }));
    R.verdict(!env.clip && (cp.how === 'execCommand' || (cp.how === 'selected' && cp.sel > 100)) && cp.msg.length > 0, 'PERF meter KOPIEER without a clipboard API (plain http): falls back (execCommand copy, else the text selected) and says so',
      `clipboard API ${env.clip} · fallback ${cp.how} · message "${cp.msg}" · selected chars ${cp.sel}`);
    await page.click('#pf-close'); await H.sleep(200);
    const closed = await page.evaluate(() => ({ installed: window.KenoPerf.installed(), hidden: document.getElementById('perf').hidden, fab: !document.getElementById('perfbtn').hidden }));
    R.verdict(!closed.installed.longtask && !closed.installed.eventTiming && closed.hidden && closed.fab, 'PERF meter SLUIT: every observer detached (no cost when closed), one PERF button left to reopen it', JSON.stringify(closed));
    await page.close(); }
  // ---- the meter measures on a page where the game runs (the DEV host, a secure context) ----
  { const { page, errors } = await open(H.gameUrl(H.SEEDS.lastHit, '&perf=1'));
    await page.click('#perf [data-step="0"]');
    for (const n of [2, 7, 13]) { await page.tap(`#board .cell[data-index="${n}"]`); await H.sleep(250); }
    await page.click('#pf-stop'); await H.sleep(200);
    for (const n of [19, 26, 31, 38]) { await page.tap(`#board .cell[data-index="${n}"]`); await H.sleep(120); }
    await page.click('#perf [data-step="4"]');
    await page.click('#play');
    await page.waitForFunction(() => document.documentElement.dataset.roundState === 'settled', { timeout: 40000 });
    await H.sleep(600);
    await page.click('#pf-stop'); await H.sleep(300);
    const res = await page.evaluate(() => { const r = window.KenoPerf.results()[1]; return { s1: r[0], s5: r[4], text: window.KenoPerf.text(1) }; });
    R.verdict(res.s1 && res.s1.taps === 3 && res.s1.tapP50 != null, 'PERF meter step 1 (selecteren): 3 tile taps recorded with a tap latency', res.s1 ? `taps ${res.s1.taps} · tap p50 ${Math.round(res.s1.tapP50)} ms (${res.s1.tapMethod}) · long ${res.s1.longN}` : 'no step 1 result');
    const s5 = res.s5;
    R.verdict(s5 && s5.frames > 100 && s5.shots === 10 && s5.shotMin >= 150 - 16.7 && s5.hz > 0 && /stap5 trekking: tik/.test(res.text) && /schoten 10/.test(res.text) && !errors.length,
      'PERF meter step 5 (trekking): a FULL round measured (frames, 10 shots with their spacing, long tasks, frame p50 / p95, dropped %)',
      s5 ? `frames ${s5.frames} · ${s5.hz} Hz · frame p50 ${s5.ftP50 && s5.ftP50.toFixed(1)} p95 ${s5.ftP95 && s5.ftP95.toFixed(1)} ms · dropped ${s5.dropN} (${s5.dropPct.toFixed(1)} %) · long n${s5.longN} max ${Math.round(s5.longMax)} (${s5.longMethod}) · shots ${s5.shots} spacing min ${Math.round(s5.shotMin)} med ${Math.round(s5.shotMed)} ms · ${s5.dur.toFixed(1)} s${errors.length ? ' · errors ' + errors.join('; ') : ''}` : 'no step 5 result');
    await page.close(); }
  // ---- must-fail control: the M3 build with ?perf=1 has no meter ----
  { const { page } = await open(H.snapUrl('s10-m3-snapshot', `?serverSeeds=${H.SEEDS.lastHit}&clientSeed=int-c1&perf=1`)), api = await page.evaluate(() => typeof window.KenoPerf);
    await page.close();
    R.verdict(api === 'object', '[control] the M3 build with ?perf=1 (no meter ported): a full round cannot be measured (must FAIL)', `window.KenoPerf ${api}`, true); }
} catch (err) { R.fault('crash', String(err && err.stack || err).split('\n').slice(0, 3).join(' | ')); }
finally { try { await browser.close(); } finally { await rm(profile, { recursive: true, force: true }); } H.stopServer(); H.stopSnapServer(); }
R.out.forEach(l => console.log(l));
console.log(`server: ${server} · static (no timing bound, no CPU gate)`);
console.log(R.fails ? `RESULT FAIL (${R.fails} bad lines${R.faults ? `, of which ${R.faults} INSTRUMENT FAULT(s)` : ''})` : 'RESULT PASS (every line passes, the must-fail control fails)');
process.exit(R.fails ? 1 : 0);
