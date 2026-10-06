// Tests for the pure rules added by the orchestrator rulings of 2026-10-06:
//   (b) mono safety for music and ambience: fold-down loss <= 3 LU AND aphasemeter mean >= 0.2
//   (d) reroll planning: at most 2 rounds per slot, never music or ambience, one round behind, bounded counts
// NOT imported by the app. The .mjs helpers load through a file URL so tsc does not type them.
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = path.resolve(__dirname, '..', '..', '..');
const lib = (n: string) => pathToFileURL(path.join(ROOT, 'scripts', 'audio', 'lib', n)).href;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Any = any;
const rules: Any = await import(/* @vite-ignore */ lib('rules.mjs'));
const reroll: Any = await import(/* @vite-ignore */ lib('reroll.mjs'));
const pricing: Any = await import(/* @vite-ignore */ lib('pricing.mjs'));
const slotsLib: Any = await import(/* @vite-ignore */ lib('slots.mjs'));

describe('ruling (b): loop mono safety = fold-down loss <= 3 LU AND aphasemeter mean >= 0.2', () => {
  const ok = (phaseMean: number, foldLossLu: number, channels = 2) => rules.loopMonoSafe({ phaseMean, foldLossLu, channels }).ok;
  it('the pilot cues that spec C rejected now pass: mean 0.22-0.29 with a 1-2 LU loss', () => {
    for (const [m, l] of [[0.27, 1.19], [0.224, 1.79], [0.293, 1.49], [0.24, 1.09], [0.253, 1.39]]) expect(ok(m, l), `${m}/${l}`).toBe(true);
  });
  it('boundaries: 0.2 passes, 0.199 fails; loss 3.0 passes, 3.01 fails', () => {
    expect(ok(0.2, 0)).toBe(true);
    expect(ok(0.199, 0)).toBe(false);
    expect(ok(0.5, 3.0)).toBe(true);
    expect(ok(0.5, 3.01)).toBe(false);
  });
  it('NEGATIVE CONTROLS: a near-silent mean (0.087) fails; an anti-phase file (mean -0.4, huge loss) fails; both terms are required', () => {
    expect(ok(0.087, 1.09)).toBe(false);
    expect(ok(-0.4, 20)).toBe(false);
    expect(ok(0.9, 4.2)).toBe(false); // wide enough, but the fold-down damages it
    expect(ok(0.15, 0.5)).toBe(false); // clean fold, but under the mean floor
  });
  it('a mono source has nothing to fold; a missing measurement is a failure, not a pass', () => {
    expect(ok(NaN, NaN, 1)).toBe(true);
    expect(ok(NaN, 1)).toBe(false);
    expect(ok(0.5, NaN)).toBe(false);
  });
  it('the constants say 0.2 and 3', () => {
    expect(rules.LOOP_PHASE_MEAN_MIN).toBe(0.2);
    expect(rules.LOOP_FOLD_LOSS_MAX_LU).toBe(3);
  });
  it('post-loop.mjs uses the rule (no leftover 0.3 literal in the phase check)', () => {
    const src = fs.readFileSync(path.join(ROOT, 'scripts', 'audio', 'post-loop.mjs'), 'utf8');
    expect(src).toMatch(/loopMonoSafe\(/);
    expect(src).not.toMatch(/phase\.mean >= 0\.3/);
  });
});

describe('ruling (d): reroll planning', () => {
  const plan = {
    slots: [
      { slotId: 'f/strikeImpact', category: 'fighter', kind: 'sfx', variants: 3, batch: 'pilot', cls: 'impact' },
      { slotId: 'f/select', category: 'fighter', kind: 'sfx', variants: 1, batch: 'pilot', cls: 'select' },
      { slotId: 'voice/flawless', category: 'announcer', kind: 'voice', variants: 1, batch: 'pilot', cls: 'announcer' },
      { slotId: 'music/menu', category: 'music', kind: 'music', variants: 1, batch: 'pilot', cls: 'music' },
      { slotId: 'ambience/arena-docks', category: 'ambience', kind: 'ambience', variants: 1, batch: 'pilot', cls: 'ambience' },
    ],
  };
  const cand = (slotId: string, c: number, round: number, verdict: string, extra: Any = {}) => [
    { kind: 'candidate', assetId: slotId, slotId, cand: c, round, rawSha256: `${slotId}${c}${round}`, model: 'm', ...extra },
    { kind: 'post', assetId: slotId, cand: c, round, rawSha256: `${slotId}${c}${round}`, verdict },
  ];
  const base = [
    ...cand('f/strikeImpact', 0, 0, 'pass'), ...cand('f/strikeImpact', 1, 0, 'reject'), ...cand('f/strikeImpact', 2, 0, 'reject'), ...cand('f/strikeImpact', 3, 0, 'reject'),
    ...cand('f/select', 0, 0, 'pass'), ...cand('f/select', 1, 0, 'pass'),
    ...cand('voice/flawless', 0, 0, 'reject'),
    ...cand('music/menu', 0, 0, 'reject'), ...cand('music/menu', 1, 0, 'reject'),
    ...cand('ambience/arena-docks', 0, 0, 'reject'),
  ].flat();

  it('round 1 plans only the short SFX/voice slots, with 2 x deficit + 2 candidates (cap 8) numbered after the existing ones', () => {
    const jobs = reroll.planRerolls(plan, base, 1);
    const bySlot: Record<string, Any[]> = {};
    for (const j of jobs) (bySlot[j.slot.slotId] ??= []).push(j);
    expect(Object.keys(bySlot).sort()).toEqual(['f/strikeImpact', 'voice/flawless']);
    expect(bySlot['f/strikeImpact']).toHaveLength(6); // need 3, have 1: deficit 2 -> 6
    expect(bySlot['f/strikeImpact'].map((j) => j.cand)).toEqual([4, 5, 6, 7, 8, 9]);
    expect(bySlot['voice/flawless']).toHaveLength(4);
    expect(jobs.every((j: Any) => j.round === 1)).toBe(true);
  });
  it('NEVER music or ambience: short loops are not planned, and asking for them is refused', () => {
    const jobs = reroll.planRerolls(plan, base, 1);
    expect(jobs.some((j: Any) => j.slot.kind === 'music' || j.slot.kind === 'ambience')).toBe(false);
    expect(() => reroll.planRerolls(plan, base, 1, { categories: ['music'] })).toThrow(/no music rerolls/);
    expect(() => reroll.planRerolls(plan, base, 1, { categories: ['ambience'] })).toThrow(/no ambience rerolls/);
  });
  it('at most 2 rounds: round 3 is refused; round 2 only touches slots that were rerolled in round 1 and are still short', () => {
    expect(() => reroll.planRerolls(plan, base, 3)).toThrow(/at most 2/);
    expect(() => reroll.planRerolls(plan, base, 0)).toThrow();
    expect(reroll.planRerolls(plan, base, 2)).toEqual([]); // nothing was rerolled in round 1 yet
    const after1 = [...base, ...cand('f/strikeImpact', 4, 1, 'pass'), ...cand('f/strikeImpact', 5, 1, 'reject')].flat();
    const j2 = reroll.planRerolls(plan, after1, 2);
    expect(new Set(j2.map((j: Any) => j.slot.slotId))).toEqual(new Set(['f/strikeImpact']));
    expect(j2).toHaveLength(2 * 1 + 2); // need 3, have 2: deficit 1
    expect(reroll.planRerolls(plan, after1, 1).some((j: Any) => j.slot.slotId === 'f/strikeImpact')).toBe(false); // already rerolled in round 1
  });
  it('a slot that has enough passers is left alone, and --only / --count narrow and override', () => {
    expect(reroll.planRerolls(plan, base, 1).some((j: Any) => j.slot.slotId === 'f/select')).toBe(false);
    expect(reroll.planRerolls(plan, base, 1, { only: 'voice/' }).every((j: Any) => j.slot.slotId === 'voice/flawless')).toBe(true);
    expect(reroll.planRerolls(plan, base, 1, { only: 'voice/', count: 10 })).toHaveLength(10);
    expect(reroll.rerollCount(1)).toBe(4);
    expect(reroll.rerollCount(5)).toBe(8);
  });

  it('the ONE exception to the 2-round cap: a retry round 3 with an adjusted prompt, only for slots that carry a retry prompt and are still short', () => {
    const after2 = [...base, ...cand('f/strikeImpact', 4, 1, 'reject'), ...cand('f/strikeImpact', 5, 2, 'reject')].flat();
    expect(() => reroll.planRerolls(plan, after2, 3)).toThrow(/at most 2/); // refused by default
    expect(() => reroll.planRerolls(plan, after2, 3, { retrySlots: new Set() })).toThrow(/at most 2/); // and with an empty set
    expect(() => reroll.planRerolls(plan, after2, 4, { retrySlots: new Set(['f/strikeImpact']) })).toThrow(/at most 2/); // never a round 4
    const jobs = reroll.planRerolls(plan, after2, 3, { retrySlots: new Set(['f/strikeImpact']), count: 8 });
    expect(jobs).toHaveLength(8);
    expect(jobs.every((j: Any) => j.slot.slotId === 'f/strikeImpact' && j.round === 3)).toBe(true);
    // a slot without a retry prompt is not touched, even when short; a slot rerolled only in round 1 is not eligible for round 3
    expect(reroll.planRerolls(plan, after2, 3, { retrySlots: new Set(['voice/flawless']) })).toEqual([]);
    expect(reroll.planRerolls(plan, base, 3, { retrySlots: new Set(['f/strikeImpact']) })).toEqual([]);
    // music and ambience stay forbidden even if named
    expect(reroll.planRerolls(plan, after2, 3, { retrySlots: new Set(['music/menu', 'ambience/arena-docks']) })).toEqual([]);
  });
  it('the adjusted retry prompts of the 3 short pilot slots exist, fit 450 chars and differ from the original', () => {
    const want: Record<string, string> = { 'ir48-hex-paper-lord': 'parry', 'sora-yari': 'counterImpact' };
    for (const [fid, key] of Object.entries(want)) {
      const k = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts', 'audio', 'prompts', `${fid}.json`), 'utf8'));
      const e = k.slots[key];
      expect(e.retry, `${fid}/${key}`).toBeTruthy();
      for (let c = 0; c < 8; c++) {
        const r = reroll.retrySfxPrompt(e, c);
        expect(r.prompt.length).toBeLessThanOrEqual(450);
        expect(r.prompt).not.toBe(e.prompt);
        expect(r.durationS).toBeLessThanOrEqual(1.0);
      }
    }
    const ir = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts', 'audio', 'prompts', 'ir48-hex-paper-lord.json'), 'utf8'));
    expect(reroll.retrySfxPrompt(ir.slots.koFall, 0).prompt.length).toBeLessThanOrEqual(450);
    expect(reroll.retrySfxPrompt(ir.slots.strikeImpact, 0)).toBeNull(); // no retry on other slots
  });
  it('the reroll prompt caps a 1.2 s slot at 1.0 s, keeps a 1.8 s slot, adds a density hint, and stays under 450 chars', () => {
    const kit = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts', 'audio', 'prompts', 'ir48-hex-paper-lord.json'), 'utf8'));
    for (const [key, e] of Object.entries<Any>({ ...kit.slots, ...kit.specials })) {
      const cls = key.includes('/') ? (key.endsWith('contact') ? 'specialContact' : 'whoosh') : slotsLib.FIGHTER_SLOTS.find((s: Any) => s.slot === key).cls;
      for (let c = 4; c < 12; c++) {
        const r = reroll.rerollSfxPrompt(e, cls, c);
        expect(r.prompt.length, `${key} c${c}`).toBeLessThanOrEqual(450);
        if (e.durationS <= 1.5) expect(r.durationS).toBeLessThanOrEqual(1.0);
        else expect(r.durationS).toBe(e.durationS);
      }
    }
    const impact = reroll.rerollSfxPrompt(kit.slots.strikeImpact, 'impact', 4);
    expect(impact.prompt).toMatch(/duration ≈ 1 s/);
    expect(impact.prompt).toMatch(/· alt: /);
    expect(pricing.estimateMicro('fal-ai/elevenlabs/sound-effects/v2', impact.durationS * 1000)).toBe(2000); // 1 unit instead of 2
  });
});

describe('ruling (a): music at <= 60 s costs one minute-unit', () => {
  it('the music RESERVE is the worst case (the MEASURED rule: a 60 s request came back 60.0-60.07 s and billed 2 minutes), the BILL is 1 unit at 58 s', () => {
    const music = 'elevenlabs/music/v2.5';
    // reserve = ceil((ms + 2500) / 60000) units of $0.60: one more unit whenever the request is within 2.5 s of a minute boundary
    expect(pricing.MUSIC_BOUNDARY_MARGIN_MS).toBe(2500);
    expect(pricing.estimateMicro(music, 55_000)).toBe(600_000); // 57.5 s of margin: one unit is safe
    expect(pricing.estimateMicro(music, 57_500)).toBe(600_000); // exactly on the edge: 60.000 s, still one unit
    expect(pricing.estimateMicro(music, 57_501)).toBe(1_200_000); // one ms past the edge: worst case 2 units
    expect(pricing.estimateMicro(music, 58_000)).toBe(1_200_000); // what we request: reserves 2 units, bills 1 (the difference is released at settle)
    expect(pricing.estimateMicro(music, 60_000)).toBe(1_200_000);
    expect(pricing.estimateMicro(music, 75_000)).toBe(1_200_000);
    expect(pricing.estimateMicro(music, 117_500)).toBe(1_200_000);
    expect(pricing.estimateMicro(music, 117_501)).toBe(1_800_000);
    expect(slotsLib.MUSIC_REQUEST_S).toBe(58);
    expect(slotsLib.MUSIC_REQUEST_S).toBeLessThan(60); // the output runs a few tens of ms over the request
    const kit = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts', 'audio', 'prompts', 'music.json'), 'utf8'));
    for (const e of Object.values<Any>(kit.cues)) expect(e.lengthMs).toBe(58_000);
    // what a 58 s file BILLS, from the header: 1 unit = $0.60
    expect(pricing.settleFrom(music, { 'x-fal-billable-units': '1' }, 1_200_000).actualMicro).toBe(600_000);
    expect(pricing.settleFrom(music, { 'x-fal-billable-units': '2' }, 1_200_000).actualMicro).toBe(1_200_000);
  });
  it('unitsToMicro rounds a fractional unit count UP, exactly, with no float (PR2)', () => {
    expect(pricing.unitsToMicro('0.5', 3)).toBe(2); // 1.5 -> 2
    expect(pricing.unitsToMicro('0.333333', 3)).toBe(1); // 0.999999 -> 1
    expect(pricing.unitsToMicro('0.000001', 1)).toBe(1); // 1e-6 of a micro-dollar still costs 1
    expect(pricing.unitsToMicro('1', 3)).toBe(3);
    expect(pricing.unitsToMicro('0.018', 40_000)).toBe(720); // exact: no rounding artefact
    expect(pricing.unitsToMicro('0.0181', 40_000)).toBe(724); // 724.0 exactly
    expect(pricing.unitsToMicro('0.01801', 40_000)).toBe(721); // 720.4 -> 721 (up, not nearest)
    expect(pricing.unitsToMicro('43.2', 2000)).toBe(86_400);
    expect(pricing.unitsToMicro('abc', 2000)).toBeNull();
    expect(pricing.unitsToMicro('1.2345678', 2000)).toBeNull(); // more than 6 decimals is refused, not truncated
  });
  it('ambience at 19.5 s is 20 Mirelo units ($0.20), 20 s would be 21 ($0.21)', () => {
    expect(pricing.estimateMicro('mirelo-ai/sfx1.6/text-to-audio', 19_500)).toBe(10_000 * 21); // reserve = ceil + 1 unit, conservative
    expect(pricing.unitsToMicro('20', 10_000)).toBe(200_000);
    expect(pricing.unitsToMicro('21', 10_000)).toBe(210_000);
    expect(slotsLib.AMBIENCE_REQUEST_S).toBe(19.5);
  });
});
