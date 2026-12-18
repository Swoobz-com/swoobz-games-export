// T3: render every cue with an OfflineAudioContext (48 kHz mono) through the audition copy of xlsfx.js,
// plus the dot tick at 8 per second for 5 s, two real bot rounds from probe_b logs (cue frame / 60 = seconds),
// and every cue at once (the ceiling test). Writes wav/<name>.wav (16-bit PCM). node render.mjs [cashLog] [catchLog]
import { launch, OUT } from './lib.mjs';
import fs from 'node:fs';
const SR = 48000;
const CUES = ['playStart', 'playDot', 'playPower', 'playRopeDrop', 'playRopeLive', 'playCashout', 'playStrike', 'playStep', 'playSearch', 'playLunge', 'playCatch', 'playWithdraw'];
const NAME = { playStart: 'round_start', playDot: 'dot_tick', playPower: 'power_pellet', playRopeDrop: 'rope_drop', playRopeLive: 'rope_live', playCashout: 'cash_out', playStrike: 'ghost_strike', playStep: 'warden_step', playSearch: 'warden_search', playLunge: 'warden_lunge', playCatch: 'catch', playWithdraw: 'warden_withdraw' };
fs.mkdirSync(OUT + 'wav', { recursive: true });
const pbCash = JSON.parse(fs.readFileSync(OUT + (process.argv[2] || 'probe_b_4242_5.json'), 'utf8'));
const pbCatch = JSON.parse(fs.readFileSync(OUT + (process.argv[3] || 'probe_b_4242_6.json'), 'utf8'));   // seed 6: an 18 s round that ends in a catch
const seq = (log) => log.filter((e) => e[1] === 'cue').map((e) => [e[0] / 60, e[2]]);
const b = await launch();
const p = await b.newPage();
p.on('pageerror', (e) => console.log('pageerror', e));
await p.setContent('<!doctype html><title>render</title>');
await p.addScriptTag({ path: OUT + 'audition/xlsfx.js' });
// events: [[seconds, playName], ...]; plays grouped per render quantum (offline suspend is quantum-exact)
const render = (events, secs) => p.evaluate(async (events, secs, SR) => {
  const X = window.SwoobahXLSfx, oc = new OfflineAudioContext(1, Math.ceil(secs * SR), SR);
  X.__ctx(oc);
  const at0 = events.filter((e) => e[0] === 0);
  for (const e of at0) X[e[1]]();
  const q = new Map();
  for (const e of events) if (e[0] > 0) { const k = Math.round(e[0] * SR / 128) * 128 / SR; if (!q.has(k)) q.set(k, []); q.get(k).push(e[1]); }
  for (const [t, names] of q) oc.suspend(t).then(() => { for (const n of names) X[n](); oc.resume(); });
  const buf = await oc.startRendering();
  return Array.from(buf.getChannelData(0));
}, events, secs, SR);
function wav(name, data) {
  const n = data.length, buf = Buffer.alloc(44 + n * 2);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 2, 4); buf.write('WAVE', 8); buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22); buf.writeUInt32LE(SR, 24);
  buf.writeUInt32LE(SR * 2, 28); buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36); buf.writeUInt32LE(n * 2, 40);
  let clip = 0, peak = 0;
  for (let i = 0; i < n; i++) { const v = data[i]; peak = Math.max(peak, Math.abs(v)); if (Math.abs(v) >= 1) clip++; buf.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(v * 32767))), 44 + i * 2); }
  fs.writeFileSync(OUT + 'wav/' + name + '.wav', buf);
  console.log(name, 'samples', n, 'floatPeak', peak.toFixed(5), 'dBFS', (20 * Math.log10(peak || 1e-9)).toFixed(2), 'clipped', clip);
  return { name, floatPeak: peak, clipped: clip };
}
const rep = [];
for (const c of CUES) rep.push(wav(NAME[c], await render([[0, c]], c === 'playCashout' || c === 'playCatch' ? 1.2 : 0.6)));
rep.push(wav('warden_step_b', await render([[0, 'playStep'], [0.5, 'playStep']], 1.0)));   // both round-robin variants
rep.push(wav('dot_tick_8ps_5s', await render(Array.from({ length: 40 }, (_, i) => [i * 0.125, 'playDot']), 5.2)));
for (const [k, ev] of [['cash', seq(pbCash.log_cash_min)], ['catch', seq(pbCatch.log_bust_min)]]) {
  rep.push(wav('round_typical_' + k, await render(ev, ev[ev.length - 1][0] + 1.5)));
}
rep.push(wav('all_cues_at_once', await render([...['playCatch', ...CUES.filter((c) => c !== 'playCatch')].map((c) => [0, c]), [0.02, 'playDot'], [0.04, 'playDot']], 1.4)));
fs.writeFileSync(OUT + 'render.json', JSON.stringify(rep, null, 1));
await b.close();
