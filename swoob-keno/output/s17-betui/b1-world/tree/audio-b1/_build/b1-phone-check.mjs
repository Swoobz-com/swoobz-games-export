// B1 phone check (CDP, iPhone 390x844, cache off): (1) every request until network idle with NO input, then 2 s more: audio bytes
// before the first gesture; (2) the first gesture = a real touch tap on a tile, 7 picks, PLAY, one NORMAL round; then a fresh page
// (cache still off) with turbo on, one TURBO round: audio bytes per format after the gesture; (3) cue timing from the module's own log:
// per played cue the HEARD onset (start mapped through the context->performance clock pair the module logged, + the file's onset) minus
// the intended visible time tDoc (anchor + table offset): the added lag of the audio path.
// usage: KENO_PORT=5455 node b1-phone-check.mjs <label> <out.json> [extra query, e.g. &bedfmt=aac]
import * as H from '../../_s10-game-harness.mjs';
import { writeFile } from 'node:fs/promises';
const LABEL = process.argv[2] || 'tree', OUT = process.argv[3], EXTRA = process.argv[4] || '';
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1';
const VP = { width: 390, height: 844, deviceScaleFactor: 3, isMobile: true, hasTouch: true };
const AUDIO = /\/audio-b1\/|keno-audio-data/;
const { browser, close } = await H.launch('b1-phone');
const res = { label: LABEL, extra: EXTRA, rounds: [] };
async function openPhone() {
  const page = await browser.newPage(); await page.setUserAgent(UA); await page.setViewport(VP);
  await page.evaluateOnNewDocument(() => { try { localStorage.clear(); } catch (e) {} });
  await page.evaluateOnNewDocument(H.RECORDER);
  await page.evaluateOnNewDocument(() => { window.__poll = []; const f = () => { const A = window.KenoAudio; if (A) { const s = A.state(); const k = s.ctx + '|' + s.data + '|' + (s.files ? s.files.length : (s.packsLoaded || []).length); if (!window.__poll.length || window.__poll[window.__poll.length - 1].k !== k) window.__poll.push({ t: Math.round(performance.now()), k }); } setTimeout(f, 5); }; f(); });
  const cdp = await page.createCDPSession(); await cdp.send('Network.enable'); await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
  const req = new Map(), done = []; let phase = 'before-gesture';
  cdp.on('Network.requestWillBeSent', e => req.set(e.requestId, { url: e.request.url.replace(/^https?:\/\/[^/]+/, ''), phase }));
  cdp.on('Network.loadingFinished', e => { const r = req.get(e.requestId); if (r) done.push({ ...r, bytes: e.encodedDataLength }); });
  const errors = []; page.on('pageerror', e => errors.push(String(e).slice(0, 200)));
  return { page, done, errors, setPhase: p => { phase = p; } };
}
const sum = a => a.reduce((s, r) => s + r.bytes, 0);
function timing(log) {
  const out = {};
  for (const r of log.filter(x => x.status === 'played' && x.when != null && x.tDoc != null && x.cT != null && x.pT != null)) {
    const heard = r.pT + (r.when - r.cT) * 1000 + (r.onsetIn || 0), off = heard - r.tDoc;
    (out[r.cue] = out[r.cue] || []).push(+off.toFixed(2));
  }
  const st = {};
  for (const [k, v] of Object.entries(out)) { const s = [...v].sort((a, b) => a - b); st[k] = { n: s.length, min: s[0], med: s[Math.floor(s.length / 2)], max: s[s.length - 1] }; }
  return { perCue: st, raw: out };
}
async function round(turbo) {
  const P = await openPhone(), { page } = P;
  await page.goto(H.gameUrl(H.SEEDS.lastHit, EXTRA), { waitUntil: 'networkidle0', timeout: 60000 });
  await page.waitForFunction(() => document.documentElement.dataset.roundState === 'idle', { timeout: 30000 });
  await H.sleep(2000);
  const pre = await page.evaluate(() => ({ st: window.KenoAudio.state(), played: window.KenoAudio.log().filter(x => x.status === 'played').length }));
  const before = P.done.filter(r => r.phase === 'before-gesture');
  P.setPhase('after-gesture');
  if (turbo) { await page.evaluate(() => document.getElementById('turbo').click()); await page.waitForFunction(() => document.documentElement.classList.contains('turbo'), { timeout: 5000 }); }
  const mark0 = await page.evaluate(() => window.KenoAudio.log().length);
  for (const c of H.PICKS) { await page.tap(`#board .cell[data-index="${c}"]`); await H.sleep(260); }
  await page.waitForFunction(() => window.KenoAudio.state().data === 'ready', { timeout: 30000 }).catch(() => {});
  const firstCues = await page.evaluate(m => window.KenoAudio.log().slice(m).filter(x => x.cue === 'GESTURE' || x.cue === 'PRESS' || x.cue === 'BREAK' || x.cue === 'LAND').slice(0, 4).map(x => ({ cue: x.cue, status: x.status, at: Math.round(x.at) })), mark0);
  const poll = await page.evaluate(() => window.__poll.slice(0, 14));
  await H.sleep(600);
  const mark = await page.evaluate(() => window.KenoAudio.log().length);
  if (await page.evaluate(() => { const b = document.getElementById('play'); return getComputedStyle(b).visibility !== 'hidden' && b.getClientRects().length > 0; })) await page.tap('#play'); else { await page.evaluate(() => document.activeElement && document.activeElement.blur()); await page.keyboard.press('Enter'); }   // the phone layout of this tree hides #play: the game's own Enter key path
  await page.waitForFunction(() => window.__rec.trace.some(t => t.type === 'round-settled'), { timeout: 60000 });
  await H.sleep(1500);
  const r = await page.evaluate(m => ({ log: window.KenoAudio.log().slice(m), st: window.KenoAudio.state() }), mark);
  const cnt = {}; r.log.filter(x => x.cue && x.status).forEach(x => { const k = x.cue + ':' + x.status; cnt[k] = (cnt[k] || 0) + 1; });
  const after = P.done.filter(x => x.phase === 'after-gesture');
  const rec = { turbo, beforeGesture: { allBytes: sum(before), allRequests: before.length, audioBytes: sum(before.filter(x => AUDIO.test(x.url))), audio: before.filter(x => AUDIO.test(x.url)),
      moduleData: pre.st.data, moduleFiles: pre.st.files, ctx: pre.st.ctx, played: pre.played },
    afterGesture: { audioBytes: sum(after.filter(x => AUDIO.test(x.url))), audio: after.filter(x => AUDIO.test(x.url)).map(x => ({ url: x.url, bytes: x.bytes })), format: r.st.bedFormat, formats: r.st.packsLoaded },
    firstCues, poll, counts: cnt, timing: timing(r.log), errors: P.errors };
  await page.close();
  return rec;
}
try {
  res.rounds.push(await round(false));
  res.rounds.push(await round(true));
} finally {
  await close();
  if (OUT) await writeFile(OUT, JSON.stringify(res, null, 1));
}
for (const r of res.rounds) {
  console.log(`${LABEL} ${r.turbo ? 'TURBO' : 'NORMAL'} · before gesture: ${r.beforeGesture.allRequests} req ${r.beforeGesture.allBytes} B, audio ${r.beforeGesture.audioBytes} B (${r.beforeGesture.audio.length} req), module data ${r.beforeGesture.moduleData} · after: audio ${r.afterGesture.audioBytes} B format ${JSON.stringify(r.afterGesture.formats)} · first ${JSON.stringify(r.firstCues)} · poll ${JSON.stringify(r.poll)} · errors ${r.errors.length}`);
  console.log('  timing', JSON.stringify(r.timing.perCue));
  console.log('  counts', JSON.stringify(r.counts));
}
