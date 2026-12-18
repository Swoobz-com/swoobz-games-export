// node round.mjs <desktop|phone> [env0] [nostub] [reduced]
// Plays real rounds with the BFS bot in exact 60 Hz frames (game + animations in lockstep) and records:
// amount roll, meter steps, strike step-back, banner win + loss, the main button through fake and real wardens,
// and a string audit (the real span always holds the game's string) on every frame.
import { launch, open, rect, shot, dir, pad3 } from './lib.mjs';
import fs from 'node:fs';
const a = process.argv.slice(2);
const dev = a[0] || 'desktop', env = !a.includes('env0'), stub = !a.includes('nostub'), reduced = a.includes('reduced');
const phone = dev === 'phone';
const tag = dev + (env ? '' : '_env0') + (stub ? '' : '_nostub') + (reduced ? '_rm' : '');
const vp = phone ? { w: 390, h: 844, dpr: 2, mobile: true } : { w: 1600, h: 900, dpr: 1 };
const b = await launch(); const p = await open(b, { ...vp, env, stub, reduced });
for (let i = 0; i < 6; i++) await p.evaluate(() => window.__frame());
const AUDIT = () => {
  const P = window.SwoobahXLPlay, h = P.hud(), st = P.roundState();
  const want = { 'hud-meter': window.SwoobahXL.formatMultiplier(h.multiplierBps), 'hud-value': P.formatUnits(h.valueLamports),
    'hud-balance': P.formatUnits(h.balanceLamports), 'bet-amt': P.formatUnits(st.wagerLamports) };
  const out = { ok: 0, bad: [], rest: 0, moving: 0 };
  for (const [id, s] of Object.entries(want)) {
    const el = document.getElementById(id);
    if (el.textContent === s) out.ok++; else out.bad.push([id, el.textContent, s]);
    if (el.parentNode.querySelector('.ov')) out.moving++; else out.rest++;
  }
  return out;
};
const log = { tag, frames: 0, audit: { checks: 0, ok: 0, bad: [], restSamples: 0, movingSamples: 0 }, events: [], approaches: [], strips: [] };
async function frame() {
  const s = await p.evaluate(() => window.__frame());
  const au = await p.evaluate(AUDIT);
  log.frames++; log.audit.checks += 4; log.audit.ok += au.ok; log.audit.restSamples += au.rest; log.audit.movingSamples += au.moving;
  if (au.bad.length && log.audit.bad.length < 20) log.audit.bad.push(au.bad);
  return s;
}
async function strip(name, sel, n, padPx = 10, before = null) {
  const D = dir(tag + '/' + name); const clip = await rect(p, sel, padPx);
  if (before) fs.copyFileSync(before.file, D + '000_before.png');
  const rows = [];
  for (let f = 1; f <= n; f++) {
    const s = await frame();
    rows.push(await p.evaluate((q) => { const e = document.querySelector(q); return [e.textContent, !!document.querySelector('.ov')]; }, sel));
    await shot(p, D + pad3(f) + '.png', clip);
  }
  log.strips.push({ name, sel, rows });
  return rows;
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// 1. amount change via a real click on +
{
  const D = dir(tag + '/amount_plus');
  const clip = await rect(p, '.bet .rb', 14);
  await shot(p, D + '000_before.png', clip);
  const bb = await (await p.$('#bet-up')).boundingBox();
  await p.mouse.click(bb.x + bb.width / 2, bb.y + bb.height / 2);
  const rows = [];
  for (let f = 1; f <= 14; f++) { await frame(); rows.push(await p.evaluate(() => [document.getElementById('bet-amt').textContent, !!document.querySelector('.bet .ov')])); await shot(p, D + pad3(f) + '.png', clip); }
  log.strips.push({ name: 'amount_plus', rows });
}
const busyOf = () => p.evaluate(() => { const P = window.SwoobahXLPlay; return typeof P.hunterBusy === 'function' ? P.hunterBusy() : null; });
let seenFake = 0, seenReal = 0, meterStrips = 0, strike = 0, lossBanner = 0, winBanner = 0, rounds = 0;
const goClip = await rect(p, '#go', 6);
async function playRound(mode) {
  rounds++;
  await p.evaluate((m) => { window.__bot.mode = m; window.__bot.cashAfterDots = 0; }, mode);
  const bb = await (await p.$('#go')).boundingBox();
  await p.mouse.click(bb.x + bb.width / 2, bb.y + bb.height / 2);
  await sleep(50);
  let prev = await frame(), settledAt = -1;
  for (let i = 0; i < 4000; i++) {
    const s = await frame();
    // meter steps up (first two) and a strike step-back
    if (s.meter !== prev.meter && s.phase !== 'settled') {
      const down = s.meter < prev.meter && s.meter.length === prev.meter.length || s.meter.length < prev.meter.length;
      if (down && strike < 1 && s.meter !== '0.000x') { strike++; log.events.push(['strike', s.clock, prev.meter, s.meter]); await strip('meter_strike', '#grp-money .cell', 16); prev = s; continue; }
      if (!down && meterStrips < 2) { meterStrips++; log.events.push(['meter', prev.meter, s.meter]); await strip('meter_step_' + meterStrips, '#grp-money .cell', 12); prev = s; continue; }
    }
    if (s.hunter && !prev.hunter) {
      // a warden: record the main button every frame until it withdraws or 40 frames after the catch
      const k = log.approaches.length; const D = dir(tag + '/approach_' + k);
      const rec = { k, frames: [] }; log.approaches.push(rec);
      let st = s, caughtAt = -1, j = 0;
      const bannerBefore = s.banner;
      while (true) {
        const busy = await busyOf();
        rec.frames.push({ j, stage: st.hunter, phase: st.phase, go: st.go, goDis: st.goDis, banner: st.banner, busy });
        await shot(p, D + pad3(j) + '_' + (st.hunter || 'none') + '.png', goClip);
        if (st.banner !== bannerBefore && st.banner === 'THE BUSTER GOT YOU' && lossBanner < 1) {
          lossBanner++; log.events.push(['loss-banner', j]);
          await strip('banner_loss', '#banner', 12, 40); st = await p.evaluate(() => window.__snap()); j += 12;
        }
        if (st.hunter === 'caught' && caughtAt < 0) caughtAt = j;
        if (!st.hunter || (caughtAt >= 0 && j - caughtAt > 30)) break;
        st = await frame(); j++;
      }
      const stages = rec.frames.map((f) => f.stage);
      rec.kind = stages.includes('withdraw') ? 'fake' : stages.includes('caught') ? 'real' : 'unknown';
      if (rec.kind === 'fake') seenFake++; else if (rec.kind === 'real') seenReal++;
      log.events.push(['approach', k, rec.kind, rec.frames.length]);
      prev = await p.evaluate(() => window.__snap());
      if (rec.kind === 'real') break;
      continue;
    }
    if (s.banner !== prev.banner && /CASHED|CAP/.test(s.banner) && winBanner < 1) {
      winBanner++; log.events.push(['win-banner', s.banner]);
      await strip('banner_win', '#banner', 12, 40);
    }
    if (s.phase === 'settled' && !s.hunter) { if (settledAt < 0) settledAt = i; if (i - settledAt > 30) break; }
    prev = s;
  }
}
while ((seenReal < 1 || seenFake < 1 || strike < 1) && rounds < (+process.env.MAXR || 8)) await playRound('eat');
let tries = 0;
while (winBanner < 1 && tries++ < 4) await playRound('cash');
log.summary = { rounds, seenFake, seenReal, strike, meterStrips, lossBanner, winBanner };
log.errs = p.__errs;
fs.writeFileSync(new URL('round_' + tag + '.json', import.meta.url), JSON.stringify(log, null, 1));
console.log(tag, JSON.stringify(log.summary), 'frames', log.frames, 'audit', log.audit.checks, 'ok', log.audit.ok, 'rest', log.audit.restSamples, 'moving', log.audit.movingSamples, 'bad', JSON.stringify(log.audit.bad.slice(0, 3)));
console.log('errs', JSON.stringify(p.__errs));
for (const ap of log.approaches) {
  const pre = ap.frames.filter((f) => f.stage === 'approach' || f.stage === 'search');
  const bad = ap.frames.filter((f) => f.stage && f.stage !== 'caught' && (!f.goDis || f.go !== 'PLAY'));
  console.log('approach', ap.k, ap.kind, 'frames', ap.frames.length, 'pre-reveal', pre.length, 'enabled/NEW-ROUND while warden walking:', bad.length,
    'first caught', ap.frames.findIndex((f) => f.stage === 'caught'), 'go after:', JSON.stringify(ap.frames.at(-1)));
}
await b.close();
