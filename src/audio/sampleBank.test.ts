// sampleBank (preview bake-in): the chosen samples as voices. Pure; no browser.
import { describe, expect, it } from 'vitest';
import { FIGHTER_SAMPLES, GLOBAL_SAMPLES, VOICE_SAMPLES } from './manifest';
import { announcerVoice, fighterSampleKey, fighterSlotSelector, fighterUrls, globalUrls, m4aOf, providerVoice, sampleUrl, samplePreloadFor, voiceUrls } from './sampleBank';
import { GLOBAL_SOUNDS, bindSoundset } from './soundsets';

describe('sampleBank', () => {
  it('urls are derived: sfx/<fighter>/<slot>-<n>, special slots flatten their slash, m4a is the sibling', () => {
    expect(sampleUrl('sfx', 'gargoyle-spear', 'strikeImpact', 2)).toBe('assets/audio/sfx/gargoyle-spear/strikeImpact-2.opus');
    expect(sampleUrl('sfx', 'gargoyle-spear', 'special-b/charge', 1)).toBe('assets/audio/sfx/gargoyle-spear/special-b-charge-1.opus');
    expect(sampleUrl('global', null, 'pickTick', 1)).toBe('assets/audio/global/pickTick-1.opus');
    expect(sampleUrl('voice', null, 'fight', 1)).toBe('assets/audio/voice/fight-1.opus');
    expect(m4aOf('assets/audio/global/pickTick-1.opus')).toBe('assets/audio/global/pickTick-1.m4a');
  });

  it('a fighter slot rotates its variants and never repeats one twice running; a fighter or slot with nothing chosen has no selector', () => {
    const spec = FIGHTER_SAMPLES['gargoyle-spear'].strikeImpact;
    expect(spec.length).toBeGreaterThan(1);
    const sel = fighterSlotSelector('gargoyle-spear', 'strikeImpact', 'strike');
    expect(sel).not.toBeNull();
    let last = '';
    const seen = new Set<string>();
    for (let i = 0; i < 60; i += 1) {
      const v = (sel as () => { url: string; fallback: string })();
      expect(v.url).toMatch(/^assets\/audio\/sfx\/gargoyle-spear\/strikeImpact-\d\.opus$/);
      expect(v.fallback).toBe('strike');
      expect(v.url).not.toBe(last);
      last = v.url;
      seen.add(v.url);
    }
    expect(seen.size).toBe(spec.length);
    expect(fighterSlotSelector('gargoyle-spear', 'counterImpact', 'counter')).toBeNull(); // status none: the synth stays
    expect(fighterSlotSelector('gargoyle-spear', 'quickWhoosh', 'swingQuick')).toBeNull(); // no sample slot, by design
    expect(fighterSlotSelector('no-such-fighter', 'strikeImpact', 'strike')).toBeNull();
  });

  it('a special slot plays the first take of the fighter that has samples (oni-tetsubo has no first special, so its b take plays; sora-yari has none)', () => {
    expect(fighterSampleKey('gargoyle-spear', 'specialCharge')).toBe('special/charge');
    expect(fighterSampleKey('oni-tetsubo', 'specialRelease')).toBe('special-b/release');
    expect(fighterSampleKey('oni-tetsubo', 'specialContact')).toBe('special-b/contact');
    expect(fighterSampleKey('sora-yari', 'specialCharge')).toBeNull();
    expect(fighterSampleKey('gargoyle-spear', 'quickWhoosh')).toBeNull();
    const v = (fighterSlotSelector('oni-tetsubo', 'specialCharge', null) as () => { url: string })();
    expect(v.url).toBe('assets/audio/sfx/oni-tetsubo/special-b-charge-1.opus');
  });

  it('every selector takes no argument (RG-C5: nothing a fight is worth can reach the choice)', () => {
    const set = bindSoundset('gargoyle-spear');
    for (const slot of Object.keys(set) as Array<keyof typeof set>) expect(set[slot].length, slot).toBe(0);
    for (const g of Object.values(GLOBAL_SOUNDS)) expect(g.length).toBe(0);
  });

  it('provider cues and announcer lines come from the global and voice sets; unmapped provider hits keep their synth', () => {
    const tick = providerVoice('pickTick');
    expect(typeof tick).toBe('object');
    expect((tick as { url: string }).url).toMatch(/global\/pickTick-1\.opus$/);
    expect(providerVoice('strike')).toBe('strike');
    const line = announcerVoice('fight') as { url: string; fallback: unknown };
    expect(line.url).toMatch(/voice\/fight-1\.opus$/);
    expect(line.fallback).toBeNull(); // a voice line has no synth
    expect(announcerVoice('no-such-line')).toBeNull();
  });

  it('the preload is keyed by phase: title fetches nothing; select fetches select + confirm only; a match fetches both fighters in full', () => {
    expect(samplePreloadFor('title', 'gargoyle-spear', null, [])).toEqual([]);
    const ui = [...globalUrls(), ...voiceUrls()];
    expect(ui.length).toBe(Object.values(GLOBAL_SAMPLES).flat().length + Object.values(VOICE_SAMPLES).flat().length);
    const sel = samplePreloadFor('charSelect', 'gargoyle-spear', null, ['lich-scythe']);
    expect(sel).toEqual(expect.arrayContaining([...ui, 'assets/audio/sfx/lich-scythe/select-1.opus', 'assets/audio/sfx/lich-scythe/confirm-1.opus']));
    expect(sel.some((u) => u.includes('strikeImpact'))).toBe(false);
    const match = samplePreloadFor('vsIntro', 'gargoyle-spear', 'sora-yari', []);
    expect(match).toEqual(expect.arrayContaining([...fighterUrls('gargoyle-spear'), ...fighterUrls('sora-yari')]));
    expect(samplePreloadFor('mode', 'gargoyle-spear', null, [])).toEqual(ui);
  });
});
