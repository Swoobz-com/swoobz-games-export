// Round b/c of the hype pass (Tim 2026-10-12: "het geluid zelf klinkt heel gek", "het aftellen wanneer de game start ook helemaal niks").
// Pins what ships: the two banners play FIXED taikoFight takes, the cursor is the knock on wood, and every slot that failed the gate is switched off
// and absent from the manifest (so a switch can never turn on a file that did not pass).
import { describe, expect, it } from 'vitest';
import { HYPE_ENABLED } from './hypeEnabled';
import { HYPE_LEFT_OUT, HYPE_SAMPLES } from './hypeManifest';
import { hypeActive, providerVoice, sampleUrl } from './sampleBank';

const urlOf = (v: unknown): string => (v as { url: string }).url;

describe('hype round b/c: the match start', () => {
  it('ROUND N and FIGHT! both play the one shipped taikoFight take, the same file every time', () => {
    expect(hypeActive('taikoFight')).toBe(true);
    expect(HYPE_SAMPLES.taikoFight).toHaveLength(1);
    const take = sampleUrl('hype', 'taikoFight', HYPE_SAMPLES.taikoFight[0].n);
    for (let k = 0; k < 5; k++) {
      expect(urlOf(providerVoice('fightBanner'))).toBe(take);
      expect(urlOf(providerVoice('roundBanner'))).toBe(take);
    }
    expect((providerVoice('fightBanner') as { fallback: string }).fallback).toBe('fightBanner');
  });

  it('the cursor is the knock on wood while its switch is on', () => {
    expect(hypeActive('rimKnock')).toBe(true);
    expect(urlOf(providerVoice('pickTick'))).toMatch(/hype\/rimKnock-\d+\.opus$/);
  });

  it('every left-out slot is switched off and ships no file', () => {
    for (const slot of ['cursorKnock', 'pickTaiko', 'taikoPick', 'roundHit', 'taikoRound', 'riseFight', 'drumRoll', 'fightSlam', 'tick', 'woodTick', 'heartbeat', 'hitBody', 'vsSlam', 'koBoom', 'hit'] as const) {
      expect(HYPE_ENABLED[slot], slot).toBe(false);
      expect(HYPE_LEFT_OUT, slot).toContain(slot);
      expect(HYPE_SAMPLES[slot], slot).toBeUndefined();
      expect(hypeActive(slot), slot).toBe(false);
    }
  });
});
