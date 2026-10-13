// The hype pass (Tim 2026-10-12): the round call, the winner's name, the switches and the format table.
import { afterEach, describe, expect, it } from 'vitest';
import { CAMPAIGN_NODES } from '../engine/fightCampaign';
import { currentRoundCall, matchFighter, noteMatchFighters, noteRoundCall, resetAnnouncerStateForTests, roundCallFor } from './announcerState';
import { NODE_ROUNDS_TO_WIN, roundCallOf, roundsToWinOf, toAudioView } from './gameAudio';
import { HYPE_ENABLED } from './hypeEnabled';
import { HYPE_CANDIDATES, HYPE_LEFT_OUT, HYPE_SAMPLES } from './hypeManifest';
import { announcerVoice, hypeActive, hypeLineFor, hypeUrls, sampleUrl } from './sampleBank';
import { playVsSlam } from './viewCues';

afterEach(() => resetAnnouncerStateForTests());

describe('the round call names the round the banner names', () => {
  it('NODE_ROUNDS_TO_WIN is exactly the conquest table`s roundsToWin column (pinned, both directions)', () => {
    expect(Object.fromEntries(CAMPAIGN_NODES.map((n) => [n.id, n.roundsToWin]))).toEqual(NODE_ROUNDS_TO_WIN);
  });
  it('first to 2: ONE, TWO, FINAL; first to 3: ONE, TWO, THREE, FOUR, FINAL (2R - 1, as the banner)', () => {
    expect([1, 2, 3].map((r) => roundCallFor(r, 2))).toEqual(['round1', 'round2', 'final']);
    expect([1, 2, 3, 4, 5].map((r) => roundCallFor(r, 3))).toEqual(['round1', 'round2', 'round3', 'round4', 'final']);
  });
  it('on the round-end screen the call is the NEXT round; the format is 2 outside the conquest and the node`s inside', () => {
    expect(roundCallOf('roundEnd', 2, 2)).toBe('final');
    expect(roundCallOf('picking', 2, 2)).toBe('round2');
    expect(roundsToWinOf('cpu', 6)).toBe(2);
    expect(roundsToWinOf('campaign', 6)).toBe(3);
    expect(roundsToWinOf('campaign', null)).toBe(2);
    const v = toAudioView({ phase: 'roundEnd', mode: 'campaign', playerPick: { locked: false }, matchState: { p1: { hp: 0 }, p2: { hp: 2 }, round: 2 }, campaign: { nodeId: 10 } });
    expect(v.roundCall).toBe('round3');
  });
  it('the provider`s round line resolves to the noted call', () => {
    noteRoundCall('final');
    expect(currentRoundCall()).toBe('final');
    expect(hypeLineFor('round')).toBe('final');
  });
});

describe('the winner`s name', () => {
  it('victory = the local fighter (p1), defeat = the opponent (p2); no fighters noted = no hype line', () => {
    expect(hypeLineFor('victory')).toBeNull();
    expect(hypeLineFor('defeat')).toBeNull();
    noteMatchFighters('sora-yari', 'oni-tetsubo');
    expect(hypeLineFor('victory')).toBe('wins-sora-yari');
    expect(hypeLineFor('defeat')).toBe('wins-oni-tetsubo');
    noteMatchFighters('../x', 'oni-tetsubo');
    expect(matchFighter('p1')).toBeNull();
  });
  it('a shipped, switched-on wins line is what announcerVoice plays for the victory', () => {
    noteMatchFighters('sora-yari', 'oni-tetsubo');
    const v = announcerVoice('victory');
    if (hypeActive('wins-sora-yari')) expect(v && typeof v === 'object' && 'url' in v ? v.url : null).toMatch(/^assets\/audio\/hype\/wins-sora-yari-\d\.opus$/);
  });
});

describe('the switches (Tim: one per hype slot)', () => {
  it('every shipped slot has a switch; a left-out slot ships nothing, so its switch cannot add a sound', () => {
    for (const slot of Object.keys(HYPE_SAMPLES)) expect(Object.prototype.hasOwnProperty.call(HYPE_ENABLED, slot), slot).toBe(true);
    for (const slot of HYPE_LEFT_OUT) {
      expect(HYPE_SAMPLES[slot], slot).toBeUndefined();
      expect(hypeActive(slot), slot).toBe(false);
    }
    expect(Object.values(HYPE_ENABLED).every((v) => typeof v === 'boolean')).toBe(true);
  });
  it('only candidates that PASSED ship, and every url the game preloads is a shipped candidate', () => {
    for (const [slot, list] of Object.entries(HYPE_SAMPLES)) for (const s of list) expect(HYPE_CANDIDATES.find((c) => c.slot === slot && c.n === s.n)?.pass, `${slot}-${s.n}`).toBe(true);
    // the take number is one OR TWO digits (round d ships boomKo-12, hitCrunch-15, ...), so the shape is `-\d+`, and each preloaded url must be exactly a shipped take
    const shipped = new Set(Object.entries(HYPE_SAMPLES).flatMap(([slot, list]) => list.map((s) => sampleUrl('hype', slot, s.n))));
    for (const u of hypeUrls()) {
      expect(u).toMatch(/^assets\/audio\/hype\/[a-z0-9-]+-\d+\.opus$/i);
      expect(shipped.has(u), `${u} is a shipped take`).toBe(true);
    }
  });
  it('playVsSlam takes no parameter and never throws (silent while the slot is left out)', () => {
    expect(playVsSlam.length).toBe(0);
    expect(() => playVsSlam()).not.toThrow();
  });
});
