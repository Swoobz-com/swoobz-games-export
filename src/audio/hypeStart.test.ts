// Round b/c of the hype pass (Tim 2026-10-12: "het geluid zelf klinkt heel gek", "het aftellen wanneer de game start ook helemaal niks").
// Pins what ships: the two banners play FIXED taikoFight takes, the cursor is the knock on wood, and every slot that failed the gate is switched off
// and absent from the manifest (so a switch can never turn on a file that did not pass).
import { describe, expect, it } from 'vitest';
import { HYPE_ENABLED } from './hypeEnabled';
import { HYPE_LEFT_OUT, HYPE_SAMPLES } from './hypeManifest';
import { hypeActive, providerVoice, sampleUrl } from './sampleBank';
import { DISPOSITION_CLASS, LATE_PLAY_MS } from './clock';
import { VS_STING_AT_MS, playVsSting } from './viewCues';

const urlOf = (v: unknown): string => (v as { url: string }).url;

describe('hype round b/c: the match start', () => {
  // hud18 2026-10-14 (Tim: "en geluid tijdens de first roundpanels"): the banners play the new dry accentBanner take, ahead of the taiko (which still ships).
  it('ROUND N and FIGHT! both play the one shipped accentBanner take, the same file every time (hud18; the taikoFight take is behind it)', () => {
    expect(hypeActive('taikoFight')).toBe(true);
    expect(HYPE_SAMPLES.taikoFight).toHaveLength(1);
    expect(hypeActive('accentBanner')).toBe(true);
    expect(HYPE_SAMPLES.accentBanner).toHaveLength(1);
    const take = sampleUrl('hype', 'accentBanner', HYPE_SAMPLES.accentBanner[0].n);
    for (let k = 0; k < 5; k++) {
      expect(urlOf(providerVoice('fightBanner'))).toBe(take);
      expect(urlOf(providerVoice('roundBanner'))).toBe(take);
    }
    expect((providerVoice('fightBanner') as { fallback: string }).fallback).toBe('fightBanner');
    expect((providerVoice('roundBanner') as { fallback: string }).fallback).toBe('roundBanner');
  });

  it('hud18: the VS slam always fits its late window (it was dropped as stale in ~74 % of matches at syncMs 60.85)', () => {
    // played "now": lateness = syncMs / rate, and the cosmetic rate can come out as low as 0.97 (+-3 %)
    expect(hypeActive('slamVs')).toBe(true);
    for (const h of HYPE_SAMPLES.slamVs) expect(h.syncMs / 0.97, `slamVs-${h.n}`).toBeLessThan(LATE_PLAY_MS[DISPOSITION_CLASS.fanfare] / 2);
  });

  it('hud18: the VS sting is one fixed file at a module-const lead, zero parameters, never throws', () => {
    expect(hypeActive('stingVs')).toBe(true);
    expect(HYPE_SAMPLES.stingVs).toHaveLength(1);
    expect(VS_STING_AT_MS).toBe(240);
    expect(playVsSting.length).toBe(0);
    expect(() => playVsSting()).not.toThrow();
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
