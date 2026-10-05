// The WI-3 visual probe against a FAKE clock and a FAKE <video> (requestVideoFrameCallback), plus the pure
// helpers and the debug-flag parsing. Nothing here needs a browser.

import { describe, expect, it } from 'vitest';
import { CHO } from '../../fight/choreoConsts';
import { audioDebugFromSearch, SYNC_BIAS_LIMIT_MS, syncBiasFromSearch } from './debugFlags';
import { cssBeats, createSyncProbe, probeClip, syncProbe, type ProbeBeginArgs, type ProbeEnv } from './syncProbe';

type RvfcCb = (now: number, meta: { mediaTime: number; expectedDisplayTime?: number }) => void;

function harness() {
  let now = 1000;
  const raf: Array<() => void> = [];
  const callbacks = new Map<string, RvfcCb[]>();
  const present = (url: string, mediaTime: number, expected?: number): void => {
    const list = callbacks.get(url) ?? [];
    callbacks.set(url, []);
    for (const cb of list) cb(now, { mediaTime, expectedDisplayTime: expected });
  };
  const env: ProbeEnv = {
    now: () => now,
    findVideo: (url) => {
      if (url === 'missing.webm') return null;
      if (url === 'norvfc.webm') return {};
      return {
        requestVideoFrameCallback: (cb: RvfcCb) => {
          callbacks.set(url, [...(callbacks.get(url) ?? []), cb]);
          return 1;
        },
      };
    },
    raf: (fn) => raf.push(fn),
    reducedMotion: () => false,
    visibility: () => 'visible',
  };
  return {
    env,
    present,
    advance: (ms: number) => {
      now += ms;
    },
    flushRaf: () => raf.splice(0).forEach((f) => f()),
    pending: (url: string) => (callbacks.get(url) ?? []).length,
  };
}

const args = (over: Partial<ProbeBeginArgs> = {}): ProbeBeginArgs => ({
  path: 'clipHit',
  outcomeKind: 'hit',
  move: 'throw',
  roundEnding: false,
  shield: false,
  hitstopMs: 100,
  windowMs: 2000,
  clips: [probeClip('p1', 'thorn-warden', 'attack_throw', 0, { url: 'a.webm', contacts: [1917, 2208] })],
  beats: [
    { kind: 'contact', nominalMs: 958.5, final: false },
    { kind: 'contact', nominalMs: 1104, final: true },
  ],
  ...over,
});

describe('createSyncProbe', () => {
  it('records beats, the fire time, the next rAF, and every presented frame of the attacker video', () => {
    const h = harness();
    const p = createSyncProbe(h.env);
    p.begin(args());
    h.advance(50);
    h.present('a.webm', 0, 1060);
    h.advance(16);
    h.present('a.webm', 0.042); // no expectedDisplayTime: the callback time is used
    h.advance(900);
    p.fire(0);
    h.advance(16);
    h.flushRaf();
    const [rec] = p.exchanges();
    expect(rec.clips[0].videoFound).toBe(true);
    expect(rec.clips[0].rvfc).toBe(true);
    expect(rec.clips[0].frames).toEqual([
      [0, 1060, 1050],
      [0.042, 1066, 1066],
    ]);
    expect(rec.beats[0].firedPerf).toBe(1966);
    expect(rec.beats[0].rafPerf).toBe(1982);
    expect(rec.beats[1].firedPerf).toBeNull();
    expect(rec.beginPerf).toBe(1000);
  });

  it('a fire() never records twice and an unknown beat index is ignored', () => {
    const h = harness();
    const p = createSyncProbe(h.env);
    p.begin(args());
    p.fire(0);
    h.advance(100);
    p.fire(0);
    p.fire(7);
    const [rec] = p.exchanges();
    expect(rec.beats[0].firedPerf).toBe(1000);
  });

  it('flags a beat armed earlier than its own contact frame as clamped (the window clamp), and only that beat', () => {
    const h = harness();
    const p = createSyncProbe(h.env);
    p.begin(args({ clips: [probeClip('p1', 'lich-scythe', 'attack_block', 0, { url: 'a.webm', contacts: [3500] })], beats: [{ kind: 'contact', nominalMs: 1750, final: true }] }));
    expect(p.exchanges()[0].beats[0].clamped).toBe(false); // 3500 / 2 = 1750: exactly its own frame
    p.reset();
    p.begin(args({ clips: [probeClip('p1', 'lich-scythe', 'attack_block', 0, { url: 'a.webm', contacts: [3667] })], beats: [{ kind: 'contact', nominalMs: 1750, final: true }] }));
    expect(p.exchanges()[0].beats[0].clamped).toBe(true); // 3667 / 2 = 1833.5 > the 1750 the timer was armed at
  });

  it('WI-4: fire(i, true) ADDS the conductor`s absolute-time clamp; fire(i, false) never clears begin`s own flag', () => {
    const h = harness();
    const p = createSyncProbe(h.env);
    // contact 1 armed at 1204 (= 2208/2 + H): not clamped by begin(), clamped by the conductor at a late anchor
    p.begin(args({ beats: [{ kind: 'contact', nominalMs: 958.5, final: false }, { kind: 'contact', nominalMs: 1204, final: true }] }));
    expect(p.exchanges()[0].beats.map((b) => b.clamped)).toEqual([false, false]);
    p.fire(0, false);
    p.fire(1, true);
    expect(p.exchanges()[0].beats.map((b) => b.clamped)).toEqual([false, true]);
    // a beat begin() already flagged stays flagged whatever fire() says
    const q = createSyncProbe(h.env);
    q.begin(args({ beats: [{ kind: 'contact', nominalMs: 900, final: true }] })); // 900 < 958.5: begin() flags it
    q.fire(0, false);
    expect(q.exchanges()[0].beats[0].clamped).toBe(true);
    // the flag is applied only on the FIRST fire (a duplicate fire is ignored entirely)
    const r = createSyncProbe(h.env);
    r.begin(args());
    r.fire(0);
    r.fire(0, true);
    expect(r.exchanges()[0].beats[0].clamped).toBe(false);
  });

  it('WI-4 mark(): conductor events land on the CURRENT exchange with the probe clock, capped at 64', () => {
    const h = harness();
    const p = createSyncProbe(h.env);
    p.mark('before-any-begin', 0); // no exchange yet: ignored
    p.begin(args());
    h.advance(5);
    p.mark('hitstopBegin', 0);
    for (let i = 0; i < 70; i += 1) p.mark('x', i);
    const [rec] = p.exchanges();
    expect(rec.marks[0]).toEqual(['hitstopBegin', 0, 1005]);
    // an event stamped with its OWN time (fix round): a `waiting` that fired at 1002, logged at teardown
    const q = createSyncProbe(h.env);
    q.begin(args());
    h.advance(50);
    q.mark('waiting:counted', 0, 1002);
    expect(q.exchanges()[0].marks[0]).toEqual(['waiting:counted', 0, 1002]);
    expect(rec.marks).toHaveLength(64);
  });

  it('a clash beat is clamped against the LATER of the two first contacts', () => {
    const h = harness();
    const p = createSyncProbe(h.env);
    p.begin(
      args({
        path: 'clipClash',
        outcomeKind: 'clash',
        clips: [probeClip('p1', 'sora-yari', 'attack_strike', 0, { url: 'a.webm', contacts: [2667] }), probeClip('p2', 'gargoyle-spear', 'attack_strike', 0, { url: 'b.webm', contacts: [1083] })],
        beats: [{ kind: 'clash', nominalMs: 1280, final: false }],
      }),
    );
    expect(p.exchanges()[0].beats[0].clamped).toBe(true); // 2667 / 2 = 1333.5 > 1280
  });

  it('a StrictMode re-run (a second begin within 250 ms, nothing fired) replaces the first record', () => {
    const h = harness();
    const p = createSyncProbe(h.env);
    p.begin(args());
    h.advance(4);
    p.begin(args({ clips: [probeClip('p1', 'thorn-warden', 'attack_throw', 1, { url: 'a.webm', contacts: [1917, 2208] })] }));
    const recs = p.exchanges();
    expect(recs).toHaveLength(1);
    expect(recs[0].clips[0].take).toBe(1);
  });

  it('control: a begin() 2 s later (the next exchange) does NOT replace the previous one, even if it fired nothing (reduced motion)', () => {
    const h = harness();
    const p = createSyncProbe(h.env);
    p.begin(args({ path: 'reduced', clips: [], beats: cssBeats('hit', 'strike', false) }));
    h.advance(2000);
    p.begin(args({ path: 'reduced', clips: [], beats: cssBeats('hit', 'strike', false) }));
    expect(p.exchanges()).toHaveLength(2);
  });

  it('control: a fired record is never superseded, however soon the next begin comes', () => {
    const h = harness();
    const p = createSyncProbe(h.env);
    p.begin(args());
    p.fire(0);
    h.advance(10);
    p.begin(args());
    expect(p.exchanges()).toHaveLength(2);
  });

  it('a superseded record stops collecting frames (its rVFC loop is dead)', () => {
    const h = harness();
    const p = createSyncProbe(h.env);
    p.begin(args());
    h.advance(4);
    p.begin(args());
    h.present('a.webm', 0.5);
    const recs = p.exchanges();
    expect(recs).toHaveLength(1);
    expect(recs[0].clips[0].frames).toHaveLength(1); // only the live record's callback ran
  });

  it('stops re-arming the frame callback after its watch window', () => {
    const h = harness();
    const p = createSyncProbe(h.env);
    p.begin(args());
    h.present('a.webm', 0);
    expect(h.pending('a.webm')).toBe(1); // re-armed
    h.advance(10_000);
    h.present('a.webm', 1);
    expect(h.pending('a.webm')).toBe(0); // the window is over: not re-armed
  });

  it('a missing video, or one without rVFC, is recorded and never throws', () => {
    const h = harness();
    const p = createSyncProbe(h.env);
    p.begin(args({ clips: [probeClip('p1', 'x', 'attack_throw', 0, { url: 'missing.webm' }), probeClip('p2', 'y', 'attack_throw', 0, { url: 'norvfc.webm' })] }));
    const [rec] = p.exchanges();
    expect(rec.clips.map((c) => [c.videoFound, c.rvfc])).toEqual([
      [false, false],
      [true, false],
    ]);
  });

  it('the reduced path has no clips and records its CSS-family beats unfired', () => {
    const h = harness();
    const p = createSyncProbe(h.env);
    p.begin(args({ path: 'reduced', clips: [], beats: cssBeats('hit', 'block', true) }));
    const [rec] = p.exchanges();
    expect(rec.clips).toEqual([]);
    expect(rec.beats.map((b) => [b.kind, b.nominalMs, b.final, b.firedPerf])).toEqual([
      ['parry', CHO.LUNGE_MS, false, null],
      ['contact', CHO.LUNGE_MS + CHO.BLOCK_TINK_MS, true, null],
    ]);
  });
});

describe('cssBeats and probeClip', () => {
  it('the CSS-family beat times are exactly the choreography consts (120 / 330 / 120+210 / 120)', () => {
    expect(cssBeats('hit', 'strike', false)).toEqual([{ kind: 'contact', nominalMs: 120, final: false }]);
    expect(cssBeats('hit', 'throw', false)).toEqual([{ kind: 'contact', nominalMs: 330, final: false }]);
    expect(cssBeats('hit', 'block', false)).toEqual([
      { kind: 'parry', nominalMs: 120, final: false },
      { kind: 'contact', nominalMs: 210, final: false },
    ]);
    expect(cssBeats('clash', 'strike', false)).toEqual([{ kind: 'clash', nominalMs: 120, final: false }]);
    expect(cssBeats('hit', 'strike', true)[0].final).toBe(true);
  });

  it('probeClip: contacts supersedes contactMs; neither falls back to the default', () => {
    expect(probeClip('p1', 'f', 's', 0, { url: 'u', contacts: [1, 2], contactMs: 9 }).contactsClipMs).toEqual([1, 2]);
    expect(probeClip('p1', 'f', 's', 0, { url: 'u', contactMs: 9 }).contactsClipMs).toEqual([9]);
    expect(probeClip('p1', 'f', 's', 0, { url: 'u' }).contactsClipMs).toEqual([1600]);
  });
});

describe('debug flags: everything is inert unless ?audiodebug=1', () => {
  it('the probe singleton is null outside a browser page with the flag', () => {
    expect(syncProbe).toBeNull();
  });

  it('audiodebug must be exactly 1', () => {
    expect(audioDebugFromSearch('?audiodebug=1')).toBe(true);
    expect(audioDebugFromSearch('?audiodebug=0')).toBe(false);
    expect(audioDebugFromSearch('?audiodebug=true')).toBe(false);
    expect(audioDebugFromSearch('')).toBe(false);
  });

  it('syncbias needs the debug flag, is clamped, and ignores garbage', () => {
    expect(syncBiasFromSearch('?audiodebug=1&syncbias=100')).toBe(100);
    expect(syncBiasFromSearch('?syncbias=100')).toBe(0); // no debug flag: never honoured
    expect(syncBiasFromSearch('?audiodebug=1&syncbias=9999')).toBe(SYNC_BIAS_LIMIT_MS);
    expect(syncBiasFromSearch('?audiodebug=1&syncbias=-9999')).toBe(-SYNC_BIAS_LIMIT_MS);
    expect(syncBiasFromSearch('?audiodebug=1&syncbias=abc')).toBe(0);
    expect(syncBiasFromSearch('?audiodebug=1&syncbias=')).toBe(0);
    expect(syncBiasFromSearch('?audiodebug=1')).toBe(0);
  });
});
