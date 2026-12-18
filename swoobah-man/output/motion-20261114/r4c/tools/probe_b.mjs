// r4c copy: REAL P.cues() (stand-in off), ENV=0 for the default page, TAG env for the file name.
// (b) a round at the lowest and at the highest bet gives the same list of cues, node parameters and
// relative start times; (c) counter rise to node start <= 2 frames. Instrumented AudioContext (lib AUDIO_SPY),
// suspended after the gesture so currentTime stands still and every relative time is exact.
// node probe_b.mjs [cashSeed] [bustSeed]
import { launch, open, RUN, click, save } from './lib.mjs';
import crypto from 'node:crypto';
const ENV = process.env.ENV !== '0';
const SEEDS = { cash: +(process.argv[2] || 4242), bust: +(process.argv[3] || 5) };   // seed 5: the bot is caught after a search hold (seedscan.mjs)
const b = await launch();
const MAP = { commit: 'playStart', dot: 'playDot', power: 'playPower', rope: 'playRopeDrop', ropeLive: 'playRopeLive', cashout: 'playCashout', strike: 'playStrike', step: 'playStep', search: 'playSearch', lunge: 'playLunge', caught: 'playCatch', withdraw: 'playWithdraw' };
const out = { seeds: SEEDS, runs: {} };
for (const scen of ['cash', 'bust']) {
  for (const bet of ['min', 'max']) {
    const p = await open(b, { manual: true, env: ENV, seed: SEEDS[scen], standin: false });
    const info = await p.evaluate((bet, scen) => {
      const P = window.SwoobahXLPlay, R = window.SwoobahXLRound, W = R.WAGER_PRESETS;
      P.setWager(bet === 'min' ? W[0] : W[W.length - 1]);
      window.__bot.mode = 'cash'; window.__bot.cashAfterDots = scen === 'cash' ? 30 : 1e9;
      const X = window.SwoobahXLSfx;
      for (const k of Object.keys(X)) if (/^play/.test(k)) { const f = X[k]; X[k] = function () { window.__AC.log.push([window.__AC.frame, 'cue', k]); return f.apply(this, arguments); }; }
      return { wager: String(P.roundState().wagerLamports), presets: W.map(String) };
    }, bet, scen);
    await p.evaluate(() => window.__runRaf(16.667));
    await click(p, '#go');   // the gesture: creates the context, starts the round
    await p.evaluate(async () => { await window.__AC.ctx.suspend(); window.__AC.log.length = 0; window.__RISE.length = 0; window.__HT.length = 0; window.__AC.frame = 0; });
    const frames = await p.evaluate(RUN, 30000, "const pl=P.__play(), h=pl.hunter; if (P.roundState().phase.kind==='settled' && (!h || h.stage==='caught')) { window.__tail=(window.__tail||0)+1; } return window.__tail>120;");
    const r = await p.evaluate(() => ({ log: window.__AC.log, rise: window.__RISE.map((e) => [e[0], e[1]]), mult: window.__RISE.filter((e) => e[2] > 1).length, ht: window.__HT, banner: window.SwoobahXLPlay.banner(), made: window.__AC.made, state: window.__AC.ctx.state }));
    // (c) latency: each rise -> first play of its cue at or after that frame
    const cues = r.log.filter((e) => e[1] === 'cue');
    const lat = []; const used = new Set();
    for (const [f, k] of r.rise) {
      const i = cues.findIndex((c, j) => !used.has(j) && c[2] === MAP[k] && c[0] >= f);
      if (i >= 0) { used.add(i); lat.push(cues[i][0] - f); } else lat.push(null);
    }
    // first node start offset of each cue (seconds after currentTime at the call)
    const firstStart = []; let open1 = false;
    for (const e of r.log) { if (e[1] === 'cue') open1 = true; else if (open1 && e[1] === 'start') { firstStart.push(e[3]); open1 = false; } }
    const strip = JSON.stringify(r.log);
    out.runs[scen + '_' + bet] = { info, frames, banner: r.banner, made: r.made, ctxState: r.state, rises: r.rise.length, cuesPlayed: cues.length,
      multiRise: r.mult, riseCounts: r.rise.reduce((o, [, k]) => ((o[k] = (o[k] || 0) + 1), o), {}),
      cueCounts: cues.reduce((o, [, , k]) => ((o[k] = (o[k] || 0) + 1), o), {}),
      latencyFrames: { max: Math.max(...lat.filter((x) => x !== null)), unplayed: lat.filter((x) => x === null).length, hist: lat.reduce((o, x) => ((o[x] = (o[x] || 0) + 1), o), {}) },
      firstStartOffsetMaxS: Math.max(...firstStart), logEntries: r.log.length, logMd5: crypto.createHash('md5').update(strip).digest('hex'),
      riseMd5: crypto.createHash('md5').update(JSON.stringify(r.rise)).digest('hex'), errs: p.__errs };
    out['log_' + scen + '_' + bet] = r.log; out['rise_' + scen + '_' + bet] = r.rise; out['ht_' + scen + '_' + bet] = r.ht;
    console.log(scen, bet, JSON.stringify({ ...out.runs[scen + '_' + bet] }));
    await p.close();
  }
  out[scen + '_identical'] = out.runs[scen + '_min'].logMd5 === out.runs[scen + '_max'].logMd5 && out.runs[scen + '_min'].info.wager !== out.runs[scen + '_max'].info.wager;
  console.log(scen, 'IDENTICAL', out[scen + '_identical']);
}
save('probe_b_' + (process.env.TAG || '') + (ENV ? 'env_' : 'def_') + SEEDS.cash + '_' + SEEDS.bust + '.json', out);
await b.close();
