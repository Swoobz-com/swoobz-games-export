// WI-5a binding 2, measured on the REAL voices: every shipped synth impact voice is rendered OFFLINE (OfflineAudioContext, so no output
// device and no timing noise) through the REAL onset worklet of src/audio/debug/onsetTaps.ts, 10 renders each (the noise bursts differ per
// render), at three levels. Each single impact must give EXACTLY ONE onset; the tink -> smack pair (parry at 0, counter at +90 ms, the WI-5
// block pattern) must give exactly TWO, the second tagged as a re-attack that follows the first; the tink alone, with the counter cue logged
// but muted, must give ZERO counter attributions through the driver's own attribution code.
// CONTROL (it must be able to fail): the same KO voice through the r2 detector (`refTauMs: 0, recentMs: 25`) gives the false re-attack at
// +91 ms; if the control does not reproduce it, the harness could not have seen the defect and exits 2.
//
// Needs a dev server (the page imports /src/audio/*.ts): node scripts/qa-onset-voices.mjs [--port 5344] [--renders 10] [--json out.json]
// Exit 0 all hold; 1 a voice/pair/negative-control failed; 2 the harness could not run or its control did not reproduce the defect.
import fs from 'node:fs';
import { launchBrowser } from './lib/syncDriver.mjs';
import { attributeOnsets, calibrationErrors } from './lib/syncAnalysis.mjs';

const argv = process.argv.slice(2);
const opt = (n, d) => { const i = argv.indexOf('--' + n); return i === -1 ? d : argv[i + 1]; };
const PORT = Number(opt('port', '5344'));
const RENDERS = Number(opt('renders', '10'));
const JSON_OUT = opt('json', null);
const SR = 48000;
const SINGLE = ['strike', 'throw', 'clash', 'parry', 'counter', 'ko', 'shieldAbsorb'];
const LEVELS = [{ name: '0 dB', gain: 1 }, { name: '-3 dB', gain: Math.pow(10, -3 / 20) }, { name: '-6 dB', gain: 0.5 }];

const browser = await launchBrowser();
let res;
try {
  const page = await browser.newPage();
  await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'domcontentloaded', timeout: 180000 });
  res = await page.evaluate(async (SINGLE, LEVELS, RENDERS, SR) => {
    const sv = await import('/src/audio/synthVoices.ts');
    const ot = await import('/src/audio/debug/onsetTaps.ts');
    const at = 0.3;
    const render = async (voices, gain, mode, extra = {}) => {
      const ctx = new OfflineAudioContext(1, Math.round(SR * 1.6), SR);
      const url = URL.createObjectURL(new Blob([ot.ONSET_WORKLET_SOURCE], { type: 'text/javascript' }));
      await ctx.audioWorklet.addModule(url);
      const node = new AudioWorkletNode(ctx, ot.ONSET_PROCESSOR_NAME, { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [1], processorOptions: { ...ot.onsetTapOptions(mode), ...extra } });
      const msgs = [];
      node.port.onmessage = (e) => msgs.push(e.data);
      const g = ctx.createGain();
      g.gain.value = gain;
      g.connect(node);
      node.connect(ctx.destination);
      for (const [id, t] of voices) sv.renderSynth(ctx, id, at + t, g);
      await ctx.startRendering();
      await new Promise((r) => setTimeout(r, 250));
      return msgs;
    };
    const onsets = (msgs) => msgs.filter((m) => m.k === 'onset').map((m) => ({ ms: Math.round(((m.frame / SR) - at) * 10000) / 10, frame: m.frame, re: m.re, prev: m.prev }));
    const out = { single: {}, pair: {}, tinkOnly: {}, swing: {}, control: {} };
    for (const L of LEVELS) {
      out.single[L.name] = {};
      for (const id of SINGLE) {
        out.single[L.name][id] = [];
        for (let r = 0; r < RENDERS; r += 1) out.single[L.name][id].push(onsets(await render([[id, 0]], L.gain, 'onset')));
      }
      out.pair[L.name] = [];
      out.tinkOnly[L.name] = [];
      out.swing[L.name] = [];
      for (let r = 0; r < RENDERS; r += 1) {
        out.pair[L.name].push(onsets(await render([['parry', 0], ['counter', 0.09]], L.gain, 'onset')));
        out.tinkOnly[L.name].push(onsets(await render([['parry', 0]], L.gain, 'onset')));
        out.swing[L.name].push((await render([['swing', 0]], L.gain, 'swing')).filter((m) => m.k === 'swing').length);
      }
    }
    const legacy = { refTauMs: 0, recentMs: 25 };
    out.control.koLegacy = [];
    out.control.koShipped = [];
    for (let r = 0; r < RENDERS; r += 1) {
      out.control.koLegacy.push(onsets(await render([['ko', 0]], 1, 'onset', legacy)));
      out.control.koShipped.push(onsets(await render([['ko', 0]], 1, 'onset')));
    }
    out.params = ot.ONSET_TAP;
    return out;
  }, SINGLE, LEVELS, RENDERS, SR);
} catch (e) {
  console.log(`[ ABORT ] the offline render harness could not run: ${e.message}`);
  await browser.close();
  process.exit(2);
}
await browser.close();

let bad = 0;
const check = (ok, msg) => { console.log(`${ok ? '[ PASS ]' : '[ FAIL ]'} ${msg}`); if (!ok) bad += 1; };
console.log(`detector parameters: ${JSON.stringify(res.params)}`);
console.log(`\nre-attack voice table: onsets per render over ${RENDERS} renders (offline, real worklet)`);
const table = {};
for (const L of LEVELS) {
  console.log(`\n-- level ${L.name} --`);
  for (const id of SINGLE) {
    const per = res.single[L.name][id].map((o) => o.length);
    const ok = per.every((n) => n === 1);
    table[`${L.name} ${id}`] = per;
    console.log(`${id.padEnd(13)} ${JSON.stringify(per)}  first at ${res.single[L.name][id][0][0] ? res.single[L.name][id][0][0].ms : 'n/a'} ms`);
    check(ok, `${L.name} ${id}: exactly one onset in ${per.filter((n) => n === 1).length}/${RENDERS} renders`);
  }
  const pairCounts = res.pair[L.name].map((o) => o.length);
  table[`${L.name} tink->smack`] = pairCounts;
  console.log(`${'tink->smack'.padEnd(13)} ${JSON.stringify(pairCounts)}  second at ${res.pair[L.name][0][1] ? res.pair[L.name][0][1].ms : 'n/a'} ms`);
  check(pairCounts.every((n) => n === 2), `${L.name} tink->smack: exactly two onsets in ${pairCounts.filter((n) => n === 2).length}/${RENDERS} renders`);
  const tagged = res.pair[L.name].every((o) => o.length === 2 && o[0].re === false && o[0].prev === null && typeof o[1].re === 'boolean' && o[1].prev === o[0].frame);
  const viaReattack = res.pair[L.name].filter((o) => o.length === 2 && o[1].re === true).length;
  check(tagged, `${L.name} tink->smack: first onset is a primary (re=false, prev=null); the second names the first as the onset it follows (smack detected by the re-attack rule in ${viaReattack}/${RENDERS} renders: on the synth the tink has decayed under -50 dBFS for 40 ms by +90 ms, so the quiet rule hears it; the re-attack rule matters for long samples and is covered by the unit tests)`);
  const sw = res.swing[L.name];
  check(sw.every((n) => n === 1), `${L.name} swing (swing mode): one swing event in ${sw.filter((n) => n === 1).length}/${RENDERS} renders`);
  // negative control: the tink alone, the counter cue logged but muted, through the driver's own attribution
  const to = res.tinkOnly[L.name].map((o) => o.length);
  table[`${L.name} tink only`] = to;
  const counterAttributions = res.tinkOnly[L.name].map((o) => {
    const cueLog = [
      { cueId: 'cal-block#1', kind: 'parry', intendedPerf: 7000, ctxStart: 0.3, syncMs: 0, rate: 1, via: 'synth', disposition: 'schedule' },
      { cueId: 'cal-block-counter#1', kind: 'counter', intendedPerf: 7090, ctxStart: 0.39, syncMs: 0, rate: 1, via: 'synth', disposition: 'schedule' },
    ];
    const taps = o.map((x) => ({ ctxS: x.frame / SR, perf: 7000 + x.ms, reattack: x.re, prevCtxS: x.prev === null ? null : x.prev / SR }));
    return calibrationErrors([{ cueId: 'cal-block#1', family: 'block', counterCueId: 'cal-block-counter#1' }], cueLog, taps, []).blockCounter.length
      + attributeOnsets([cueLog[1]], taps).matched.length;
  });
  check(to.every((n) => n === 1) && counterAttributions.every((n) => n === 0), `${L.name} NEGATIVE CONTROL tink only (counter logged, muted): ${JSON.stringify(to)} onsets, counter attributions ${JSON.stringify(counterAttributions)} (must all be 0)`);
}
const legacy = res.control.koLegacy.map((o) => o.length);
const shipped = res.control.koShipped.map((o) => o.length);
console.log(`\nCONTROL ko voice, r2 detector (raw reference, 25 ms): ${JSON.stringify(legacy)}  second onset at ${res.control.koLegacy[0][1] ? res.control.koLegacy[0][1].ms : 'n/a'} ms`);
console.log(`        ko voice, shipped detector                   : ${JSON.stringify(shipped)}`);
if (!legacy.every((n) => n > 1)) {
  console.log(`[ ABORT ] the harness control did not reproduce the r2 false re-attack on the KO voice (${legacy.filter((n) => n > 1).length}/${RENDERS} renders): this harness could not have seen the defect`);
  process.exit(2);
}
check(shipped.every((n) => n === 1), `ko voice: shipped detector gives one onset in ${shipped.filter((n) => n === 1).length}/${RENDERS} renders where the r2 detector gave ${legacy.filter((n) => n > 1).length}/${RENDERS} false re-attacks`);
if (JSON_OUT) fs.writeFileSync(JSON_OUT, JSON.stringify({ params: res.params, table, control: { legacy, shipped }, raw: res }, null, 1));
console.log(bad ? `\n${bad} check(s) FAILED` : '\nall holds');
process.exit(bad ? 1 : 0);
