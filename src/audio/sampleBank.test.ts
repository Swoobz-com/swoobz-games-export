// sampleBank (preview bake-in): the chosen samples as voices. Pure; no browser.
import { describe, expect, it } from 'vitest';
import { GLOBAL_SAMPLES, SHARED_SAMPLES, UNIVERSAL_HIT_CANDIDATES, UNIVERSAL_HIT_RECOMMENDED, VOICE_SAMPLES, VOICE_SET_SAMPLES } from './manifest';
import { UNIVERSAL_HIT_ACTIVE } from './universalHit';
import { announcerVoice, fighterSampleSource, fighterSlotSelector, fighterUrls, globalUrls, m4aOf, providerVoice, sampleUrl, samplePreloadFor, voiceUrls } from './sampleBank';
import { GLOBAL_SOUNDS, bindSoundset } from './soundsets';
import { VOICE_MAP, voiceOf } from './voiceMap';

const VOCALS = ['exert', 'hurtVocal', 'koVocal'];
const FIGHTERS = Object.keys(VOICE_MAP);

describe('sampleBank', () => {
  it('urls are derived: shared/<slot>-<n>, vox/<voice>/<slot>-<n>, special slots flatten their slash, m4a is the sibling', () => {
    expect(sampleUrl('shared', 'strikeImpact', 2)).toBe('assets/audio/shared/strikeImpact-2.opus');
    expect(sampleUrl('shared', 'special/charge', 1)).toBe('assets/audio/shared/special-charge-1.opus');
    expect(sampleUrl('male', 'exert', 3)).toBe('assets/audio/vox/male/exert-3.opus');
    expect(sampleUrl('female', 'koVocal', 1)).toBe('assets/audio/vox/female/koVocal-1.opus');
    expect(sampleUrl('global', 'pickTick', 1)).toBe('assets/audio/global/pickTick-1.opus');
    expect(sampleUrl('voice', 'fight', 1)).toBe('assets/audio/voice/fight-1.opus');
    expect(m4aOf('assets/audio/global/pickTick-1.opus')).toBe('assets/audio/global/pickTick-1.m4a');
  });

  it('the voice map names a male or female voice for every fighter, with a reason; both sets hold all three vocal slots, 3 variants each', () => {
    expect(FIGHTERS.length).toBe(12);
    for (const id of FIGHTERS) {
      expect(['male', 'female']).toContain(VOICE_MAP[id].voice);
      expect(VOICE_MAP[id].why.length, id).toBeGreaterThan(10);
      expect(voiceOf(id)).toBe(VOICE_MAP[id].voice);
    }
    expect(voiceOf('no-such-fighter')).toBeNull();
    for (const kind of ['male', 'female']) {
      expect(Object.keys(VOICE_SET_SAMPLES[kind]).sort()).toEqual([...VOCALS].sort());
      for (const slot of VOCALS) expect(VOICE_SET_SAMPLES[kind][slot].length, `${kind}/${slot}`).toBe(3);
    }
    // 2026-10-12: select-shared.mjs drops the shared variants that are too sharp (SHARP_HF_DB), but every slot keeps at least one and never more than 3
    for (const [slot, spec] of Object.entries(SHARED_SAMPLES)) {
      expect(spec.length, slot).toBeGreaterThanOrEqual(1);
      expect(spec.length, slot).toBeLessThanOrEqual(3);
    }
    expect(Object.keys(SHARED_SAMPLES).length).toBe(10);
  });

  it('a slot rotates its variants and never repeats one twice running; a slot with no sample has no selector', () => {
    const spec = SHARED_SAMPLES.strikeWhoosh;
    expect(spec.length).toBeGreaterThan(1);
    const sel = fighterSlotSelector('gargoyle-spear', 'strikeWhoosh', 'swing');
    expect(sel).not.toBeNull();
    let last = '';
    const seen = new Set<string>();
    for (let i = 0; i < 60; i += 1) {
      const v = (sel as () => { url: string; fallback: string })();
      expect(v.url).toMatch(/^assets\/audio\/shared\/strikeWhoosh-\d\.opus$/);
      expect(v.fallback).toBe('swing');
      expect(v.url).not.toBe(last);
      last = v.url;
      seen.add(v.url);
    }
    expect(seen.size).toBe(spec.length);
    expect(fighterSlotSelector('gargoyle-spear', 'quickWhoosh', 'swingQuick')).toBeNull(); // no sample slot, by design
    expect(fighterSlotSelector('no-such-fighter', 'exert', null)).toBeNull(); // an id the voice map does not list binds the placeholders whole
    expect(fighterSlotSelector('no-such-fighter', 'strikeImpact', 'strike')).toBeNull();
  });

  it('every fighter plays the SAME shared set; only the three vocal slots differ, and only by voice', () => {
    for (const id of FIGHTERS) {
      for (const slot of ['strikeWhoosh', 'throwGrab', 'parry', 'clash', 'select', 'confirm', 'victory', 'specialCharge', 'specialRelease']) {
        expect(fighterSampleSource(id, slot), `${id}/${slot}`).toEqual(fighterSampleSource('gargoyle-spear', slot));
        expect(fighterSampleSource(id, slot)?.group, `${id}/${slot}`).toBe('shared');
      }
      for (const slot of VOCALS) expect(fighterSampleSource(id, slot), `${id}/${slot}`).toEqual({ group: VOICE_MAP[id].voice, key: slot });
    }
    const male = (fighterSlotSelector('gargoyle-spear', 'exert', null) as () => { url: string })();
    const female = (fighterSlotSelector('eclipse-ofuda', 'exert', null) as () => { url: string })();
    expect(male.url).toMatch(/vox\/male\/exert-\d\.opus$/);
    expect(female.url).toMatch(/vox\/female\/exert-\d\.opus$/);
  });

  it('a special slot plays the one shared special set (no fighter has its own take any more)', () => {
    expect(fighterSampleSource('gargoyle-spear', 'specialCharge')).toEqual({ group: 'shared', key: 'special/charge' });
    expect(fighterSampleSource('sora-yari', 'specialRelease')).toEqual({ group: 'shared', key: 'special/release' }); // sora-yari had none of its own before
    expect(fighterSampleSource('oni-tetsubo', 'specialContact')).toEqual({ group: 'universal', key: 'hit' }); // the contact is the universal hit (2026-10-11)
    expect(fighterSampleSource('gargoyle-spear', 'quickWhoosh')).toBeNull();
    const v = (fighterSlotSelector('oni-tetsubo', 'specialCharge', null) as () => { url: string })();
    expect(v.url).toMatch(/^assets\/audio\/shared\/special-charge-\d\.opus$/);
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

  it("the universal hit (Tim 2026-10-11): every hit slot of every fighter plays the ONE active candidate; hurtMaterial plays nothing", () => {
    expect(UNIVERSAL_HIT_CANDIDATES.map((c) => c.n)).toEqual([1, 2, 3, 4, 5, 6]);
    const active = UNIVERSAL_HIT_CANDIDATES.find((c) => c.n === UNIVERSAL_HIT_ACTIVE);
    expect(active, 'universalHit.ts names a real candidate').toBeDefined();
    expect(UNIVERSAL_HIT_CANDIDATES.some((c) => c.n === UNIVERSAL_HIT_RECOMMENDED)).toBe(true);
    const url = `assets/audio/universal/hit-${UNIVERSAL_HIT_ACTIVE}.opus`;
    expect(sampleUrl('universal', 'hit', UNIVERSAL_HIT_ACTIVE)).toBe(url);
    const fallbacks = { strikeImpact: 'strike', counterImpact: 'counter', throwSlam: 'throw', specialContact: 'strike' } as const;
    for (const id of FIGHTERS) {
      const set = bindSoundset(id);
      for (const slot of ['strikeImpact', 'counterImpact', 'throwSlam', 'specialContact'] as const) {
        expect(fighterSampleSource(id, slot), `${id}/${slot}`).toEqual({ group: 'universal', key: 'hit' });
        // twice: one file, no variant rotation
        for (let k = 0; k < 2; k++) expect(set[slot](), `${id}/${slot}`).toEqual({ url, syncMs: active?.syncMs, fallback: fallbacks[slot], gainDb: active?.gainDb });
      }
      expect(fighterSampleSource(id, 'hurtMaterial')).toBeNull();
      expect(set.hurtMaterial()).toEqual({ url: 'removed:hurtMaterial', syncMs: 0, fallback: null }); // deliberately empty: no sample, no synth
      expect(fighterUrls(id).filter((u) => u.includes('/universal/'))).toEqual([url]); // only the active one is preloaded
    }
    for (const gone of ['strikeImpact', 'counterImpact', 'throwSlam', 'hurtMaterial', 'special/contact']) expect(SHARED_SAMPLES[gone], gone).toBeUndefined();
    // the onset sits at sample 0 and the transient peak within 5 ms (measured on the decoded file by scripts/audio/universal-hit.mjs)
    expect(active?.syncMs).toBeLessThanOrEqual(0.5);
    expect(active?.peakMs).toBeLessThanOrEqual(5);
    expect(active?.tone).toBe(false);
    // Tim 2026-10-12: every candidate carries ONE fixed gain (scripts/audio/hit-gain.mjs, clamped to [-3, +6] dB); it is data of the file, so every hit of every fighter gets the same
    for (const c of UNIVERSAL_HIT_CANDIDATES) {
      expect(Number.isFinite(c.gainDb), `hit-${c.n}`).toBe(true);
      expect(c.gainDb, `hit-${c.n}`).toBeGreaterThanOrEqual(-3);
      expect(c.gainDb, `hit-${c.n}`).toBeLessThanOrEqual(6);
    }
  });

  it('the preload is keyed by phase: title fetches nothing; select fetches select + confirm only; a match fetches the shared set once plus both voice sets', () => {
    expect(samplePreloadFor('title', 'gargoyle-spear', null, [])).toEqual([]);
    const ui = [...globalUrls(), ...voiceUrls()];
    expect(ui.length).toBe(Object.values(GLOBAL_SAMPLES).flat().length + Object.values(VOICE_SAMPLES).flat().length);
    const sel = samplePreloadFor('charSelect', 'gargoyle-spear', null, ['lich-scythe']);
    expect(sel).toEqual(expect.arrayContaining([...ui, 'assets/audio/shared/select-1.opus', 'assets/audio/shared/confirm-1.opus']));
    expect(sel.some((u) => u.includes('strikeImpact'))).toBe(false);
    const match = samplePreloadFor('vsIntro', 'gargoyle-spear', 'eclipse-ofuda', []);
    expect(match).toEqual(expect.arrayContaining([...fighterUrls('gargoyle-spear'), ...fighterUrls('eclipse-ofuda')]));
    expect(new Set(match).size).toBe(match.length); // each url once, however many fighters share the set
    expect(fighterUrls('eclipse-ofuda').some((u) => u.includes('/vox/female/'))).toBe(true);
    expect(fighterUrls('eclipse-ofuda').some((u) => u.includes('/vox/male/'))).toBe(false);
    expect(samplePreloadFor('mode', 'gargoyle-spear', null, [])).toEqual(ui);
  });
});
