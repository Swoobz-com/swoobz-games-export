// Synthetic recorded sessions for testing the DRIVERS' gates through their real command line (`--from-raw`), without a browser.
// The exchanges are built like the ones src/audio/debug/syncProbe.ts records: a 24 fps clip played at CLIP_RATE 2, the game pausing the
// video for a known hitstop at each contact, so the hitstop control, the truth model and the liveness terms all see a coherent run.

import { CLIP_RATE, exchangeTruth } from './syncAnalysis.mjs';

const H = 100;

function frames(anchor, contactsClipMs, withFrames) {
  if (!withFrames) return [];
  return Array.from({ length: 160 }, (_, k) => {
    const media = k / 24;
    const pauses = contactsClipMs.filter((c) => media > c / 1000 + 1e-9).length;
    return [media, anchor + (media * 1000) / CLIP_RATE + pauses * H, anchor + media * 500];
  });
}

/**
 * One session. `share` is the fraction of clipHit exchanges that keep their frames (the rest never present a contact frame: missing-truth).
 * Contains >= 30 contacts (>= 5 at i >= 1), 3 clashes, 2 KO finals, 3 parries and 2 reduced-motion exchanges, so every liveness term is met.
 */
export function visualSession({ share = 1, cpuBefore = 20, cpuAfter = cpuBefore, label = 'fixture', counts = {} } = {}) {
  const n = { single: 24, double: 8, ko: 2, block: 3, clash: 3, reduced: 2, ...counts };
  const exchanges = [];
  let id = 0;
  // WI-5b fix round 3: the FE reports vetoed re-commits per exchange; the summary mark (here: none) proves the instrument was present
  // WI-5b-R6: and no held / expired exchange (the heldExpired summary mark, 0 included)
  // WI-5c: and no beat silenced or heard ahead of its picture (the leads summary mark, 0 included)
  const noVetoes = (begin) => [['vetoes:0', 0, begin + 100], ['heldExpired:0', 0, begin + 100], ['leads:0', 0, begin + 100]];
  const clipHit = (n, { contacts = [500], ko = false, block = false } = {}) => {
    for (let k = 0; k < n; k += 1) {
      const begin = 1000 + id * 6000;
      const keep = k / n < share;
      const anchor = begin + 10;
      exchanges.push({
        id: (id += 1), path: 'clipHit', outcomeKind: 'hit', move: block ? 'block' : 'strike', roundEnding: ko, hitstopMs: H, windowMs: 2400, beginPerf: begin, shield: false,
        clips: [{ side: 'p1', fighterId: 'x', state: 'attack_strike', take: 0, url: 'u', contactsClipMs: contacts, frames: frames(anchor, contacts, keep) }],
        beats: contacts.map((c, i) => ({ index: i, kind: 'contact', nominalMs: c / CLIP_RATE, final: i === contacts.length - 1, clamped: false, firedPerf: anchor + c / CLIP_RATE + i * H - 10 + (i ? 0 : 0), rafPerf: anchor + c / CLIP_RATE + i * H })),
        // WI-5b-R4: a single-contact exchange whose frames are kept carries one refinement move toward its truth (-12 -> -2 ms)
        marks: contacts.length === 1 && keep ? [...noVetoes(begin), ['moved:contact-0:refine:10.0', 0, anchor + contacts[0] / CLIP_RATE - 2]] : noVetoes(begin),
      });
    }
  };
  clipHit(n.single, { contacts: [500] });
  clipHit(n.double, { contacts: [500, 1500] });
  clipHit(n.ko, { contacts: [500], ko: true });
  clipHit(n.block, { contacts: [500], block: true });
  for (let k = 0; k < n.clash; k += 1) {
    const begin = 1000 + id * 6000;
    exchanges.push({
      id: (id += 1), path: 'clipClash', outcomeKind: 'clash', move: 'strike', roundEnding: false, hitstopMs: H, windowMs: 2400, beginPerf: begin, shield: false,
      clips: ['p1', 'p2'].map((side) => ({ side, fighterId: 'x', state: 'attack_strike', take: 0, url: 'u', contactsClipMs: [500], frames: frames(begin + 10, [500], true) })),
      beats: [{ index: 0, kind: 'clash', nominalMs: 250, final: false, clamped: false, firedPerf: begin + 260, rafPerf: begin + 270 }],
      marks: noVetoes(begin),
    });
  }
  for (let k = 0; k < n.reduced; k += 1) {
    const begin = 1000 + id * 6000;
    exchanges.push({
      id: (id += 1), path: 'reduced', outcomeKind: 'hit', move: 'strike', roundEnding: false, hitstopMs: H, windowMs: 1200, beginPerf: begin, shield: false, clips: [],
      beats: [{ index: 0, kind: 'contact', nominalMs: 120, final: true, clamped: false, firedPerf: null, rafPerf: null }],
      marks: noVetoes(begin),
    });
  }
  return { label, fighterName: 'FIXTURE', reduced: false, wallMs: 1000, cpuBefore, cpuAfter, exchanges };
}

/**
 * A recorded AUDIO run (`{ runA, runB }`, the shape `qa-audio-sync --raw` writes) that passes every measurement gate of the audio driver, so a
 * fixed-mode run reaches its JUDGE: calibration cues with exact truth (run B shifted by the +100 ms bias), every game beat served by a cue
 * placed at its truth with an onset 6 ms later, >= 60 measured pairs. On top of that one defect can be planted:
 *   untagged: ONE attributed onset loses its `reattack` tag (an instrument older than WI-5a);
 *   stray:    ONE extra onset that no cue claims, inside the first exchange window.
 * The judge's "no stray onset ..." check must PASS on the clean run and FAIL on each defect, by name.
 */
export function audioRaw({ untagged = false, stray = false, straySwing = false, cpuBefore = 30 } = {}) {
  const base = visualSession({ share: 1, cpuBefore, label: 'audio fixture', counts: { single: 40, double: 12, ko: 6, block: 6, clash: 6, reduced: 3 } });
  const cueLog = [];
  const onsets = [];
  let n = 0;
  const cue = (kind, intendedPerf, id = null, extra = {}) => {
    n += 1;
    const ctxStart = 1000 + n * 0.2;
    const c = { cueId: id ?? `${kind}#${n}`, kind, intendedPerf, ctxStart, syncMs: 0, rate: 1, via: 'synth', disposition: 'schedule', loggedPerf: intendedPerf - 300, ...extra };
    cueLog.push(c);
    onsets.push({ ctxS: ctxStart + 0.006, perf: intendedPerf + 6, peak: 0.1, reattack: false, prevCtxS: null });
    return c;
  };
  for (const rec of base.exchanges) {
    const t = exchangeTruth(rec);
    t.beats.forEach((b, k) => {
      if (b.truthPerf === null) return;
      if (b.kind === 'clash') cue('clash', b.truthPerf);
      else {
        if (k === 0 && rec.move === 'block' && rec.path === 'clipHit') cue('parry', b.truthPerf - 90);
        cue('contact', b.truthPerf);
        if (b.final && rec.roundEnding) cue('koSweet', b.truthPerf);
      }
    });
  }
  if (stray) onsets.push({ ctxS: 5000, perf: base.exchanges[0].beginPerf + 100, peak: 0.1, reattack: false, prevCtxS: null });
  // straySwing (fix round 3): ONE swing-tap event inside the first exchange window that no swing cue claims (the fixture schedules no game swing)
  const gameSwings = straySwing ? [{ onsetCtxS: 5000.1, peakCtxS: 5000.14, peak: 0.1, onsetPerf: base.exchanges[0].beginPerf + 260, peakPerf: base.exchanges[0].beginPerf + 300 }] : [];
  if (untagged) {
    delete onsets[5].reattack;
    delete onsets[5].prevCtxS;
  }
  const calSession = (bias, label) => {
    const calCues = [];
    const log = [];
    const ons = [];
    const swings = [];
    let k = 0;
    const add = (family, count) => {
      for (let i = 0; i < count; i += 1) {
        k += 1;
        const at = 900000 + k * 700;
        const ctx = 10 + k * 0.7;
        const id = `cal-${family}#${k}`;
        const e = (kind, perfAt, ctxAt, cid) => log.push({ cueId: cid, kind, intendedPerf: perfAt, ctxStart: ctxAt, syncMs: 0, rate: 1, via: 'synth', disposition: 'schedule', loggedPerf: perfAt - 300 });
        if (family === 'impact') {
          calCues.push({ cueId: id, family, intendedPerf: at });
          e('contact', at, ctx, id);
          ons.push({ ctxS: ctx + 0.006, perf: at + 6 + bias, peak: 0.1, reattack: false, prevCtxS: null });
        } else if (family === 'swing') {
          calCues.push({ cueId: id, family, intendedPerf: at });
          e('swing', at, ctx, id);
          swings.push({ onsetCtxS: ctx, peakCtxS: ctx + 0.04, peak: 0.1, onsetPerf: at - 40 + bias, peakPerf: at + 0.6 + bias });
        } else {
          const cid = `cal-block-counter#${k}`;
          calCues.push({ cueId: id, family, counterCueId: cid, intendedPerf: at });
          e('parry', at, ctx, id);
          e('counter', at + 90, ctx + 0.09, cid);
          ons.push({ ctxS: ctx + 0.006, perf: at + 6 + bias, peak: 0.1, reattack: false, prevCtxS: null });
          ons.push({ ctxS: ctx + 0.096, perf: at + 96 + bias, peak: 0.1, reattack: false, prevCtxS: ctx + 0.006 });
        }
      }
    };
    add('impact', 10);
    add('swing', 8);
    add('block', 8);
    return { calCues, log, ons, swings, label };
  };
  const a = calSession(0, base.label);
  const b = calSession(100, 'control');
  const session = (cal, extra) => ({
    label: cal.label, fighterName: 'FIXTURE', reduced: false, bias: 0, picks: 0, cpuBefore, cpuAfter: cpuBefore, wallMs: 1000, pageErrors: [], stats: {}, visLog: [],
    cueLog: [...cal.log, ...extra.cueLog], calCues: cal.calCues, exchanges: extra.exchanges,
    taps: { onsets: [...cal.ons, ...extra.onsets], swings: [...cal.swings, ...(extra.swings ?? [])], masterOnsets: [] },
  });
  return { runA: [session(a, { cueLog, exchanges: base.exchanges, onsets, swings: gameSwings })], runB: [session(b, { cueLog: [], exchanges: [], onsets: [] })] };
}
