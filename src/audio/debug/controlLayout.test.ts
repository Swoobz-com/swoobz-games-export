// WI-7-R4: unit test of the viewport gate's JUDGE (scripts/lib/controlLayout.mjs judgeProbe). The live gate (qa-audio-ui VP) only ever feeds it
// what the page happens to show; these fixtures pin what it must refuse, so a judge that silently waves a cover through cannot pass review.
import { describe, expect, it } from 'vitest';

type Under = { part: string; kind: string; el: string; text: string; n: number };
type Probe = {
  present: boolean;
  count: number;
  open: boolean;
  curtain: boolean;
  phase: string;
  boxes: Record<string, { w: number; h: number }>;
  onTop: Record<string, boolean>;
  inView: boolean;
  sliders: Array<{ label: string; box: { w: number; h: number }; onTop: boolean; owned: number; ownedOf: number }>;
  under: Under[];
};
type Entry = { state: string; phase: string; vp: string; part: string; kind: string; el: string };
type Judge = (m: Probe | null, o: { vpKey: string; phase: string; open: boolean; portrait?: boolean; accept?: readonly Entry[] }) => { bad: string[]; accepted: string[] };

// @ts-expect-error the gate library is plain .mjs (the drivers are not TypeScript); this test exercises the very code the gate runs
const L = await import('../../../scripts/lib/controlLayout.mjs');
const judgeProbe = L.judgeProbe as Judge;

const probe = (o: Partial<Probe> = {}): Probe => ({
  present: true,
  count: 1,
  open: false,
  curtain: false,
  phase: 'stake',
  boxes: { mute: { w: 44, h: 44 }, more: { w: 44, h: 44 } },
  onTop: { mute: true, more: true },
  inView: true,
  sliders: [],
  under: [],
  ...o,
});
const sliders = (w = 120, h = 44, onTop = true, owned = 25): Probe['sliders'] => ['MASTER', 'MUSIC', 'AMBIENCE'].map((label) => ({ label, box: { w, h }, onTop, owned, ownedOf: 25 }));
const u = (part: string, kind: string, el: string, text = ''): Under => ({ part, kind, el, text, n: 1 });
const TILE: Under = u('panel', 'PRESSABLE', 'button.fr-select-tile.fr-select-selected');
const TILE_ENTRY: Entry = { state: 'open', phase: 'charSelect', vp: '844x390', part: 'panel', kind: 'PRESSABLE', el: 'button.fr-select-tile.fr-select-selected' };

describe('controlLayout judgeProbe (WI-7-R3 / R4 rulings)', () => {
  it('a clean closed probe and a clean open probe pass; the module exports the gate lists the driver checks', () => {
    expect(judgeProbe(probe(), { vpKey: '844x390', phase: 'stake', open: false, accept: [] })).toEqual({ bad: [], accepted: [] });
    expect(judgeProbe(probe({ open: true, sliders: sliders() }), { vpKey: '844x390', phase: 'picking', open: true, accept: [] })).toEqual({ bad: [], accepted: [] });
    const keys = (L.GATE_VIEWPORTS as Array<{ key: string }>).map((v) => v.key);
    for (const k of ['844x390', '915x412', '740x360', '667x375', '640x300', '1024x768', '1366x768', '1920x1080', '390x844', '412x915']) expect(keys, k).toContain(k);
    expect(L.TIMED_PHASES).toEqual(['stake', 'picking']);
  });

  it('missing / duplicated control, the wrong open state, a small or covered button, an out-of-view part each fail', () => {
    expect(judgeProbe(probe({ present: false }), { vpKey: '844x390', phase: 'stake', open: false, accept: [] }).bad).toHaveLength(1);
    expect(judgeProbe(null, { vpKey: '844x390', phase: 'stake', open: false, accept: [] }).bad).toHaveLength(1);
    expect(judgeProbe(probe({ count: 2 }), { vpKey: '844x390', phase: 'stake', open: false, accept: [] }).bad).toHaveLength(1);
    expect(judgeProbe(probe({ open: true, sliders: sliders() }), { vpKey: '844x390', phase: 'stake', open: false, accept: [] }).bad.join()).toMatch(/panel open, wanted closed/);
    expect(judgeProbe(probe({ boxes: { mute: { w: 43, h: 44 }, more: { w: 44, h: 44 } } }), { vpKey: '844x390', phase: 'stake', open: false, accept: [] }).bad.join()).toMatch(/mute button 43x44 < 44/);
    expect(judgeProbe(probe({ onTop: { mute: true, more: false } }), { vpKey: '844x390', phase: 'stake', open: false, accept: [] }).bad.join()).toMatch(/more button covered/);
    expect(judgeProbe(probe({ inView: false }), { vpKey: '844x390', phase: 'stake', open: false, accept: [] }).bad.join()).toMatch(/leaves the viewport/);
  });

  it('open: exactly three sliders, each hit box >= 44 x 44, topmost at its centre and owning its whole box', () => {
    const j = (s: Probe['sliders']) => judgeProbe(probe({ open: true, sliders: s }), { vpKey: '844x390', phase: 'title', open: true, accept: [] }).bad.join();
    expect(j(sliders().slice(0, 2))).toMatch(/2 sliders, want 3/);
    expect(j(sliders(120, 43))).toMatch(/hit box 120x43 < 44/);
    expect(j(sliders(43, 44))).toMatch(/hit box 43x44 < 44/);
    expect(j(sliders(120, 44, false))).toMatch(/covered at its centre/);
    // WI-7-R4: a caption (or anything) lying inside the input's box swallows taps: every grid point of the box must hit the input itself
    expect(j(sliders(120, 44, true, 20))).toMatch(/owns 20\/25 of its hit box/);
  });

  it('the rotate curtain must be up exactly on a portrait viewport (a gate run without touch emulation cannot pass a portrait row)', () => {
    expect(judgeProbe(probe({ curtain: false }), { vpKey: '390x844', phase: 'stake', open: false, portrait: true, accept: [] }).bad.join()).toMatch(/rotate curtain down, wanted up/);
    expect(judgeProbe(probe({ curtain: true }), { vpKey: '844x390', phase: 'stake', open: false, portrait: false, accept: [] }).bad.join()).toMatch(/rotate curtain up, wanted down/);
    expect(judgeProbe(probe({ curtain: true }), { vpKey: '390x844', phase: 'stake', open: false, portrait: true, accept: [] }).bad).toEqual([]);
  });

  it('CLOSED: pressable, text, money and paint under a button each fail; only an exactly-named PAINT entry is accepted (R4 2), never text / money / pressable', () => {
    for (const kind of ['PRESSABLE', 'TEXT', 'MONEY', 'PAINT:media']) {
      expect(judgeProbe(probe({ under: [u('mute', kind, 'div.x')] }), { vpKey: '667x375', phase: 'picking', open: false, accept: [] }).bad.join(), kind).toMatch(/CLOSED control covers/);
    }
    // backdrop / empty container / invisible / full-screen target are not findings
    for (const kind of ['backdrop', 'empty-container', 'invisible', 'fullscreen-target']) {
      expect(judgeProbe(probe({ under: [u('mute', kind, 'div.x')] }), { vpKey: '667x375', phase: 'picking', open: false, accept: [] }).bad, kind).toEqual([]);
    }
    const art = u('mute', 'PAINT:media', 'video.fr-fighter-video');
    const artEntry: Entry = { state: 'closed', phase: 'picking', vp: '667x375', part: 'mute', kind: 'PAINT:media', el: 'video.fr-fighter-video' };
    expect(judgeProbe(probe({ under: [art] }), { vpKey: '667x375', phase: 'picking', open: false, accept: [artEntry] })).toEqual({ bad: [], accepted: ['mute:PAINT:media video.fr-fighter-video x1'] });
    // a closed entry can never accept text, money or a pressable, even if it names it exactly
    for (const kind of ['TEXT', 'MONEY', 'PRESSABLE']) {
      const f = u('mute', kind, 'span.fr-hud-bank', '$5.00');
      expect(judgeProbe(probe({ under: [f] }), { vpKey: '667x375', phase: 'picking', open: false, accept: [{ ...artEntry, kind, el: 'span.fr-hud-bank' }] }).bad.join(), kind).toMatch(/CLOSED control covers/);
    }
  });

  it('OPEN: a cover is accepted PER ELEMENT (state + phase + viewport + part + kind + element); a new element in an accepted pair fails', () => {
    const at = (under: Under[], o: Partial<{ vpKey: string; phase: string }> = {}, accept: Entry[] = [TILE_ENTRY]) =>
      judgeProbe(probe({ open: true, sliders: sliders(), under }), { vpKey: o.vpKey ?? '844x390', phase: o.phase ?? 'charSelect', open: true, accept });
    expect(at([TILE])).toEqual({ bad: [], accepted: ['panel:PRESSABLE button.fr-select-tile.fr-select-selected x1'] });
    // the per-element property: the SAME (phase, viewport) pair, a different element -> FAIL (the old (phase, viewport) allowlist passed it)
    expect(at([TILE, u('panel', 'PRESSABLE', 'button.fr-btn.fr-btn-confirm')]).bad.join()).toMatch(/OPEN control covers panel:PRESSABLE button\.fr-btn\.fr-btn-confirm/);
    // every field of the entry must match
    expect(at([TILE], { vpKey: '740x360' }).bad).toHaveLength(1);
    expect(at([TILE], { phase: 'title' }).bad).toHaveLength(1);
    expect(at([{ ...TILE, part: 'more' }]).bad).toHaveLength(1);
    expect(at([{ ...TILE, kind: 'TEXT' }]).bad).toHaveLength(1);
    expect(at([TILE], {}, [{ ...TILE_ENTRY, state: 'closed' }]).bad).toHaveLength(1);
  });

  it('OPEN during stake / picking: nothing is ever accepted, whatever the list says (R3 2)', () => {
    for (const phase of ['stake', 'picking']) {
      const entry: Entry = { ...TILE_ENTRY, phase };
      const r = judgeProbe(probe({ open: true, sliders: sliders(), under: [TILE] }), { vpKey: '844x390', phase, open: true, accept: [entry] });
      expect(r.bad.join(), phase).toMatch(/OPEN control covers/);
      expect(r.accepted, phase).toEqual([]);
    }
  });

  it('the shipped allowlist obeys the rulings: no timed-phase entry, no closed entry that is not art, every entry fully named', () => {
    const list = L.COVER_ACCEPTED as readonly Entry[];
    for (const e of list) {
      expect(['open', 'closed']).toContain(e.state);
      for (const k of ['phase', 'vp', 'part', 'kind', 'el'] as const) expect(typeof e[k] === 'string' && e[k].length > 0, `${JSON.stringify(e)} ${k}`).toBe(true);
      if (e.state === 'open') expect(['stake', 'picking']).not.toContain(e.phase);
      else expect(e.kind.startsWith('PAINT:'), JSON.stringify(e)).toBe(true);
    }
  });
});
