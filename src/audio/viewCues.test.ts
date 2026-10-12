// Tim's ruling 2026-10-12 (finish line, wire everything): the pure parts of the three view cues (gameAudio.ts) and the KO fall timing (koFall.ts).
import { describe, expect, it } from 'vitest';
import { callsFinishIt, menuCueFor, oneHpOf, ROUND_PLAY_PHASES, type AudioPhase } from './gameAudio';
import { KO_FALL_LAND_CLIP_MS, KO_FALL_LAND_CLIP_MS_DEFAULT, KO_FALL_MIN_AFTER_CALL_MS, koFallAfterCallMs, koFallLandClipMs } from './koFall';
import { CLIP_RATE, KO_CALL_DELAY_MS } from '../fight/choreoConsts';
import { FIGHTERS } from '../characters';
import type { ExchangePlan } from '../fight/exchangePlan';

describe('menuCueFor: uiConfirm / uiBack from the phase change', () => {
  const cases: Array<[AudioPhase | null, AudioPhase, 'confirm' | 'back' | null]> = [
    [null, 'title', null],
    ['title', 'mode', 'confirm'],
    ['mode', 'charSelect', 'confirm'],
    ['mode', 'campaignMap', 'confirm'],
    ['campaignMap', 'charSelect', 'confirm'],
    ['charSelect', 'mode', 'back'],
    ['charSelect', 'campaignMap', 'back'],
    ['campaignMap', 'mode', 'back'],
    ['mode', 'title', 'back'],
    ['matchEnd', 'campaignMap', 'confirm'],
    ['matchEnd', 'charSelect', 'confirm'],
    ['picking', 'mode', 'back'],
    // the select screen's forward exit is the fighter confirm, never a click on top
    ['charSelect', 'vsIntro', null],
    // inside the match: never a click
    ['vsIntro', 'roundIntro', null],
    ['resolve', 'picking', null],
    ['roundEnd', 'roundIntro', null],
    ['mode', 'mode', null],
  ];
  for (const [from, to, want] of cases) it(`${String(from)} to ${to}: ${String(want)}`, () => expect(menuCueFor(from, to)).toBe(want));

  it('the wager screen (the one unlisted menu phase) sits after the select screen', () => {
    const listed: AudioPhase[] = ['title', 'mode', 'campaignMap', 'charSelect'];
    const menus: AudioPhase[] = ['title', 'mode', 'campaignMap', 'charSelect', 'stake'];
    const wager = menus.find((p) => !listed.includes(p)) as AudioPhase;
    expect(menuCueFor(wager, 'charSelect')).toBe('back');
    expect(menuCueFor(wager, 'campaignMap')).toBe('back');
    expect(menuCueFor('charSelect', wager)).toBe(null);
    expect(menuCueFor(wager, 'vsIntro')).toBe(null);
  });
});

describe('"Finish it.": the first time in a round a fighter stands at 1 HP, right after that exchange', () => {
  it('oneHpOf: exactly 1 HP on a side and nobody down', () => {
    expect(oneHpOf(1, 3)).toBe(true);
    expect(oneHpOf(3, 1)).toBe(true);
    expect(oneHpOf(1, 1)).toBe(true);
    expect(oneHpOf(2, 3)).toBe(false);
    expect(oneHpOf(1, 0)).toBe(false);
    expect(oneHpOf(0, 2)).toBe(false);
  });
  it('callsFinishIt: only resolve to picking, only at 1 HP, only once', () => {
    expect(callsFinishIt('resolve', 'picking', true, false)).toBe(true);
    expect(callsFinishIt('resolve', 'picking', true, true)).toBe(false);
    expect(callsFinishIt('resolve', 'picking', false, false)).toBe(false);
    // a round-ending exchange goes resolve -> roundEnd: never called
    expect(callsFinishIt('resolve', 'roundEnd', true, false)).toBe(false);
    // never while a pick is still open (reveal / picking come before the outcome is applied)
    expect(callsFinishIt('picking', 'reveal', true, false)).toBe(false);
    expect(callsFinishIt('reveal', 'resolve', true, false)).toBe(false);
    expect(callsFinishIt('fightBanner', 'picking', true, false)).toBe(false);
  });
  it('the once-per-round memory is kept only while the round is in play', () => {
    expect([...ROUND_PLAY_PHASES]).toEqual(['fightBanner', 'picking', 'reveal', 'resolve']);
  });
});

describe('koFall: the knocked-out body landing, a measured time after the KO call', () => {
  const plan = (contacts: number, extra: Record<string, unknown> = {}): ExchangePlan =>
    ({
      path: 'clipHit',
      defender: 'p2',
      defenderState: 'ko',
      hitstopMs: 120,
      beats: Array.from({ length: contacts }, (_, i) => ({ id: `contact-${i}`, kind: 'contact' })),
      ...extra,
    }) as unknown as ExchangePlan;

  it('every fighter of the roster has a measured landing time, inside its 4 s ko clip', () => {
    expect(Object.keys(KO_FALL_LAND_CLIP_MS).sort()).toEqual(Object.keys(FIGHTERS).sort());
    for (const ms of Object.values(KO_FALL_LAND_CLIP_MS)) expect(ms > 0 && ms < 4042).toBe(true);
    expect(koFallLandClipMs('not-a-fighter')).toBe(KO_FALL_LAND_CLIP_MS_DEFAULT);
  });
  it('one contact: contact 0 + hitstop + landing / CLIP_RATE, relative to the KO call', () => {
    const c0 = 1000;
    const koCall = c0 + 120 + KO_CALL_DELAY_MS;
    const want = c0 + 120 + KO_FALL_LAND_CLIP_MS['sora-yari'] / CLIP_RATE - koCall;
    expect(koFallAfterCallMs(plan(1), 'sora-yari', koCall, c0)).toBeCloseTo(want, 6);
  });
  it('a string of 3 contacts adds the 3 hitstops the ko clip holds through', () => {
    const c0 = 1000;
    const koCall = 2000;
    expect(koFallAfterCallMs(plan(3), 'eclipse-ofuda', koCall, c0)).toBeCloseTo(c0 + 3 * 120 + 2750 / CLIP_RATE - koCall, 6);
  });
  it('never sooner than the minimum after the call; none without a ko clip fall', () => {
    expect(koFallAfterCallMs(plan(1), 'oni-tetsubo', 5000, 1000)).toBe(KO_FALL_MIN_AFTER_CALL_MS);
    expect(koFallAfterCallMs(plan(1, { defenderState: 'hit' }), 'sora-yari', 2000, 1000)).toBe(null);
    expect(koFallAfterCallMs(plan(1, { path: 'reduced' }), 'sora-yari', 2000, 1000)).toBe(null);
    expect(koFallAfterCallMs(plan(1, { defender: null }), 'sora-yari', 2000, 1000)).toBe(null);
  });
});
