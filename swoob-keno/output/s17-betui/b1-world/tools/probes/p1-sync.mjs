// A1: board landed count vs every readout, sampled per animation frame through ball 10. Forced draw, hits on balls 2,4,6,8,10. Modes: normal, turbo, rm+turbo (info).
import { launch, open, sleep, press, pick, out } from './vlib.mjs';
const DRAW = [5, 2, 9, 7, 20, 13, 33, 19, 1, 26], PICKS = [2, 7, 13, 19, 26, 31, 38];
const vps = process.argv.slice(2); const all = {}; const b = await launch();
try {
  for (const vp of vps) for (const mode of ['normal', 'turbo', 'rm-turbo']) {
    const errs = []; const page = await open(b, vp, 'forceDraw=' + DRAW.join(','), { errors: errs, rm: mode === 'rm-turbo' });
    await pick(page, PICKS);
    if (mode !== 'normal') { await press(page, '#v2Turbo'); await sleep(250); }
    const turboOn = await page.evaluate(() => document.documentElement.classList.contains('turbo') + '/' + document.getElementById('v2Turbo').getAttribute('aria-pressed'));
    await page.evaluate(() => {
      window.__S = []; window.__go = true; const wheel = document.querySelector('#v2Fire .lkc-wheel');
      const f = t => {
        const cells = [...document.querySelectorAll('#board .cell')];
        const landed = cells.filter(c => c.classList.contains('hit') || c.classList.contains('drawn')).length, bHit = cells.filter(c => c.classList.contains('hit')).length;
        const line = (document.querySelector('.lkn-line') || {}).textContent || ''; const m = /Ball ([0-9]+) of 10 · ([0-9]+)[/]([0-9]+) hit/.exec(line);
        const fi = (document.querySelector('#v2Fire .lkn-fl i') || {}).textContent || ''; const fm = /^([0-9]+)[/]10$/.exec(fi.trim());
        const pan = (document.querySelector('.lkn-dp-t') || {}).textContent || ''; const pm = /[Bb]all ([0-9]+)/.exec(pan);
        window.__S.push({ t: Math.round(t), landed, bHit, flags: document.querySelectorAll('.lkn-flag.up').length, fHit: document.querySelectorAll('.lkn-flag.hit').length,
          hBall: m ? +m[1] : null, hHit: m ? +m[2] : null, line, fire: fm ? +fm[1] : null, panel: pm ? +pm[1] : null, wheel: Math.round((parseFloat(getComputedStyle(wheel).rotate) || 0) / 36 * 100) / 100,
          pegs: document.querySelectorAll('.lkn-pegs i.on').length, phase: document.documentElement.dataset.lknPhase, mode: window.__lkn.mode });
        if (window.__go) requestAnimationFrame(f);
      };
      requestAnimationFrame(f);
    });
    await sleep(200); await press(page, '#v2Fire');
    await page.waitForFunction(() => window.__lkn.mode === 'result', { timeout: 30000 }); await sleep(900);
    const S = await page.evaluate(() => { window.__go = false; return window.__S; });
    const draw = S.filter(s => s.mode === 'draw');
    const span = fn => { let mx = -99, mn = 99; const bad = []; for (const s of draw) { const v = fn(s); if (v == null) continue; mx = Math.max(mx, v); mn = Math.min(mn, v); if (v !== 0) bad.push({ t: s.t, landed: s.landed, bHit: s.bHit, d: v }); } return { max: mx, min: mn, framesOff: bad.length, first: bad.slice(0, 3) }; };
    const res = { vp, mode, turboOn, frames: S.length, drawFrames: draw.length, drawSpanMs: draw.length ? draw.at(-1).t - draw[0].t : 0, lastLanded: Math.max(...draw.map(s => s.landed)), maxHits: Math.max(...draw.map(s => s.bHit)),
      lead_flags: span(s => s.landed - s.flags), lead_flagHits: span(s => s.bHit - s.fHit), lead_header: span(s => (s.hBall == null ? (s.landed ? s.landed : null) : s.landed - s.hBall)),
      lead_headerHits: span(s => (s.hHit == null ? null : s.bHit - s.hHit)), lead_fire: span(s => (s.fire == null ? null : s.landed - s.fire)), lead_panel: span(s => (s.panel == null ? null : s.landed - s.panel)),
      lead_pegs: span(s => s.landed - s.pegs), lead_wheelTarget: span(s => s.landed - Math.round(s.wheel)), headerNullFrames: draw.filter(s => s.hBall == null && s.landed > 0).length, nullLines: [...new Set(draw.filter(s => s.hBall == null).map(s => s.line))].slice(0, 4),
      ballsSeen: [...new Set(draw.map(s => s.landed))], errors: errs };
    console.log(JSON.stringify(res));
    all[vp + '-' + mode] = res; await out('a1-sync-' + vp + '-' + mode + '.json', { res, samples: S });
    await page.close();
  }
} finally { await b.close(); }
await out('a1-sync-all.json', all);
