// sampleBank (preview bake-in): the chosen samples as voices. Pure; no browser.
import { describe, expect, it } from 'vitest';
import { GLOBAL_CANDIDATES, GLOBAL_SAMPLES, SHARED_SAMPLES, UNIVERSAL_HIT_CANDIDATES, UNIVERSAL_HIT_RECOMMENDED, VOICE_SAMPLES, VOICE_SET_SAMPLES } from './manifest';
import { UNIVERSAL_HIT_ACTIVE } from './universalHit';
import { HYPE_SAMPLES } from './hypeManifest';
import { announcerVoice, hypeActive, hypeUrls, fighterSampleSource, fighterSlotSelector, fighterUrls, globalUrls, m4aOf, providerVoice, rotating, sampleUrl, samplePreloadFor, universalHitSpecs, universalHitUrls, voiceUrls } from './sampleBank';
import { GLOBAL_SOUNDS, bindSoundset } from './soundsets';
import { VOICE_MAP, voiceOf } from './voiceMap';
import { MUTED_ACTIONS, actionMuted } from './mutedActions';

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

  it('the voice map names a male or female voice for every fighter, with a reason; every vocal slot of both sets holds 1-3 variants OR is muted', () => {
    expect(FIGHTERS.length).toBe(12);
    for (const id of FIGHTERS) {
      expect(['male', 'female']).toContain(VOICE_MAP[id].voice);
      expect(VOICE_MAP[id].why.length, id).toBeGreaterThan(10);
      expect(voiceOf(id)).toBe(VOICE_MAP[id].voice);
    }
    expect(voiceOf('no-such-fighter')).toBeNull();
    // pv13 (Tim's "past niet" marks): a vocal action whose every take was marked and for which no CC0 replacement passed the gate has NO variants
    // and is switched off in mutedActions.ts; it is never silently missing, and a slot that has takes is never muted
    for (const kind of ['male', 'female']) {
      for (const key of Object.keys(VOICE_SET_SAMPLES[kind])) expect(VOCALS, `${kind}/${key}`).toContain(key);
      for (const slot of VOCALS) {
        const n = VOICE_SET_SAMPLES[kind][slot]?.length ?? 0;
        expect(n, `${kind}/${slot}`).toBeLessThanOrEqual(3);
        expect(actionMuted(kind, slot), `${kind}/${slot}`).toBe(n === 0);
      }
    }
    // 2026-10-12: select-shared.mjs drops the shared variants that are too sharp (SHARP_HF_DB), but every slot keeps at least one and never more than 3
    for (const [slot, spec] of Object.entries(SHARED_SAMPLES)) {
      expect(spec.length, slot).toBeGreaterThanOrEqual(1);
      expect(spec.length, slot).toBeLessThanOrEqual(3);
    }
    // the ten shared slots: each ships OR is muted (pv13: clash, 0 of 12 CC0 candidates passed), never both
    for (const key of ['clash', 'confirm', 'koFall', 'parry', 'select', 'special/charge', 'special/release', 'strikeWhoosh', 'throwGrab', 'victory']) {
      const muted = actionMuted('shared', key);
      expect(Boolean(SHARED_SAMPLES[key]?.length) !== muted, key).toBe(true);
    }
    expect(Object.keys(SHARED_SAMPLES).length + Object.keys(MUTED_ACTIONS).filter((k) => k.startsWith('shared/')).length).toBe(10);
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
        // a muted shared action (mutedActions.ts) binds the `muted:` voice for EVERY fighter: no sample, no synth stand-in
        if (actionMuted('shared', slot)) expect((bindSoundset(id)[slot as 'clash']() as { url: string }).url, `${id}/${slot}`).toBe(`muted:${slot}`);
        else expect(fighterSampleSource(id, slot)?.group, `${id}/${slot}`).toBe('shared');
      }
      for (const slot of VOCALS) {
        const voice = VOICE_MAP[id].voice;
        if (actionMuted(voice, slot)) expect((bindSoundset(id)[slot as 'exert']() as { url: string }).url, `${id}/${slot}`).toBe(`muted:${slot}`);
        else expect(fighterSampleSource(id, slot), `${id}/${slot}`).toEqual({ group: voice, key: slot });
      }
    }
    // the vocal slots differ only by voice: a female fighter's hurt take is a female-set file (pv13: female/hurtVocal kept one take)
    const female = (fighterSlotSelector('eclipse-ofuda', 'hurtVocal', null) as () => { url: string })();
    expect(female.url).toMatch(/vox\/female\/hurtVocal-\d\.opus$/);
    expect(fighterSlotSelector('gargoyle-spear', 'hurtVocal', null)).toBeNull(); // male/hurtVocal is muted: no take, no selector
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
    // the hype pass (Tim 2026-10-12): the cursor move replaces the tick while it ships and is switched on (hypeEnabled.ts)
    expect((tick as { url: string }).url).toMatch(hypeActive('rimKnock') ? /hype\/rimKnock-\d+\.opus$/ : hypeActive('cursor') ? /hype\/cursor-\d\.opus$/ : /global\/pickTick-1\.opus$/); // round c: the knock on wood first
    expect(providerVoice('strike')).toBe('strike');
    const line = announcerVoice('fight') as { url: string; fallback: unknown };
    expect(line.url).toMatch(hypeActive('fight') ? /hype\/fight-\d\.opus$/ : /voice\/fight-1\.opus$/);
    expect(line.fallback).toBeNull(); // a voice line has no synth
    expect(announcerVoice('no-such-line')).toBeNull();
  });

  it("the universal hit (Tim 2026-10-11, all six rotate 2026-10-12): every hit slot of every fighter plays one of the listed candidates, never the same one twice running; hurtMaterial plays nothing", () => {
    expect(UNIVERSAL_HIT_CANDIDATES.map((c) => c.n)).toEqual([1, 2, 3, 4, 5, 6]);
    expect([...UNIVERSAL_HIT_ACTIVE]).toEqual([1, 2, 3, 4, 5, 6]); // Tim: "je mag alle hit effect gebruiken"
    for (const n of UNIVERSAL_HIT_ACTIVE) expect(UNIVERSAL_HIT_CANDIDATES.some((c) => c.n === n), `universalHit.ts names candidate ${n}`).toBe(true);
    expect(UNIVERSAL_HIT_CANDIDATES.some((c) => c.n === UNIVERSAL_HIT_RECOMMENDED)).toBe(true);
    const urlOf = (n: number): string => `assets/audio/universal/hit-${n}.opus`;
    expect(sampleUrl('universal', 'hit', 3)).toBe(urlOf(3));
    expect(universalHitUrls()).toEqual(UNIVERSAL_HIT_ACTIVE.map(urlOf));
    const fallbacks = { strikeImpact: 'strike', counterImpact: 'counter', throwSlam: 'throw', specialContact: 'strike' } as const;
    for (const id of FIGHTERS) {
      const set = bindSoundset(id);
      for (const slot of ['strikeImpact', 'counterImpact', 'throwSlam', 'specialContact'] as const) {
        expect(fighterSampleSource(id, slot), `${id}/${slot}`).toEqual({ group: 'universal', key: 'hit' });
        // 60 draws: each is a listed candidate with ITS OWN fixed gain and sync, none repeats the one before, and all of them turn up.
        // Which list: the hype slot that takes precedence (sampleBank.ts fighterSlotSelector: hitCrunch, then hit) while its switch is on AND it shipped,
        // else the six old ones. Read from the switches so the test stays right when one is flipped back.
        const hitSlot = hypeActive('hitCrunch') ? 'hitCrunch' : hypeActive('hit') ? 'hit' : null;
        const expectedHits: ReadonlyArray<{ url: string; syncMs: number; gainDb?: number }> = hitSlot
          ? HYPE_SAMPLES[hitSlot].map((h) => ({ url: sampleUrl('hype', hitSlot, h.n), syncMs: h.syncMs, ...(h.gainDb ? { gainDb: h.gainDb } : {}) }))
          : UNIVERSAL_HIT_ACTIVE.map((x) => {
              const c = UNIVERSAL_HIT_CANDIDATES.find((y) => y.n === x);
              return { url: urlOf(x), syncMs: c?.syncMs as number, gainDb: c?.gainDb };
            });
        const seen = new Set<string>();
        let last = '';
        for (let k = 0; k < 60; k++) {
          const v = set[slot]() as { url: string; syncMs: number; fallback: unknown; gainDb?: number };
          const e = expectedHits.find((x) => x.url === v.url);
          expect(e, `${id}/${slot} draw ${k}: ${v.url}`).toBeDefined();
          expect(v, `${id}/${slot}`).toEqual({ ...e, fallback: fallbacks[slot] });
          expect(v.url, `${id}/${slot} repeats`).not.toBe(last);
          last = v.url;
          seen.add(v.url);
        }
        expect([...seen].sort(), `${id}/${slot}`).toEqual(expectedHits.map((x) => x.url).sort());
      }
      expect(fighterSampleSource(id, 'hurtMaterial')).toBeNull();
      expect(set.hurtMaterial()).toEqual({ url: 'removed:hurtMaterial', syncMs: 0, fallback: null }); // deliberately empty: no sample, no synth
      expect(fighterUrls(id).filter((u) => u.includes('/universal/'))).toEqual(UNIVERSAL_HIT_ACTIVE.map(urlOf)); // every rotating one is preloaded
    }
    // narrowed to one candidate, the rotation is that one file (no draw): the order in the list is the order of the variants
    expect(rotating(universalHitSpecs().slice(0, 1).map((c) => ({ url: urlOf(c.n), syncMs: c.syncMs, fallback: null, gainDb: c.gainDb })))()).toMatchObject({ url: urlOf(1) });
    for (const gone of ['strikeImpact', 'counterImpact', 'throwSlam', 'hurtMaterial', 'special/contact']) expect(SHARED_SAMPLES[gone], gone).toBeUndefined();
    // every rotating candidate starts at sample 0 and carries no whistle tone; #4 and #5 peak late (8.6 and 14.5 ms) and #5/#6 clip in the raw file, which Tim
    // accepted knowingly on 2026-10-12 ("alle hit effect"): the peak bound is therefore 15 ms, not the 5 ms of the `eligible` flag
    for (const c of UNIVERSAL_HIT_CANDIDATES.filter((x) => UNIVERSAL_HIT_ACTIVE.includes(x.n))) {
      expect(c.syncMs, `hit-${c.n}`).toBeLessThanOrEqual(0.5);
      expect(c.peakMs, `hit-${c.n}`).toBeLessThanOrEqual(15);
      expect(c.tone, `hit-${c.n}`).toBe(false);
    }
    // Tim 2026-10-12: every candidate carries ONE fixed gain (scripts/audio/hit-gain.mjs, clamped to [-3, +6] dB); it is data of the file, so every hit of every fighter gets the same
    for (const c of UNIVERSAL_HIT_CANDIDATES) {
      expect(Number.isFinite(c.gainDb), `hit-${c.n}`).toBe(true);
      expect(c.gainDb, `hit-${c.n}`).toBeGreaterThanOrEqual(-3);
      expect(c.gainDb, `hit-${c.n}`).toBeLessThanOrEqual(6);
    }
  });

  it('the warm global set (Tim 2026-10-12): every slot ships its variants; when the candidates are published, 3 per slot and the shipped variants are the passing ones with the lowest energy above 4 kHz', () => {
    const slots = Object.keys(GLOBAL_SAMPLES).sort();
    // fix1 2026-10-14 (M1): the unchosen candidates are no longer shipped (emit-manifest.mjs PUBLISH_CANDIDATES false), so GLOBAL_CANDIDATES is empty by default and
    // names no file that is missing (candidateFiles.test.ts). The per-slot shipped counts are checked from GLOBAL_SAMPLES either way; the candidate checks run whenever the table has rows.
    const published = GLOBAL_CANDIDATES.length > 0;
    if (published) expect([...new Set(GLOBAL_CANDIDATES.map((c) => c.slot))].sort()).toEqual(slots);
    for (const slot of slots) {
      const three = ['koSweet', 'shieldAbsorb', 'clashSweet'].includes(slot);
      expect(GLOBAL_SAMPLES[slot].length, slot).toBeGreaterThanOrEqual(three ? 2 : 1);
      expect(GLOBAL_SAMPLES[slot].length, slot).toBeLessThanOrEqual(three ? 3 : 1);
      if (!published) continue;
      const cands = GLOBAL_CANDIDATES.filter((c) => c.slot === slot);
      expect(cands.map((c) => c.k), slot).toEqual([1, 2, 3]);
      const shipped = cands.filter((c) => c.variant > 0).sort((a, b) => a.variant - b.variant);
      expect(shipped.length, slot).toBe(GLOBAL_SAMPLES[slot].length);
      expect(shipped.map((c) => c.variant), slot).toEqual(shipped.map((_, i) => i + 1));
      expect(shipped.every((c) => c.pass), `${slot}: only passing candidates ship`).toBe(true);
      expect(shipped.map((c) => [c.syncMs, c.durMs]), slot).toEqual(GLOBAL_SAMPLES[slot].map(([s, d]) => [s, d]));
      expect(shipped.length, slot).toBeLessThanOrEqual(['koSweet', 'shieldAbsorb', 'clashSweet'].includes(slot) ? 3 : 1);
      if (['koSweet', 'shieldAbsorb', 'clashSweet'].includes(slot)) expect(shipped.length, slot).toBeGreaterThanOrEqual(2);
      // the first variant is the passing candidate with the lowest HF (1 dB steps; inside a step the objective rank decides, which is not in the manifest)
      const bestHf = Math.min(...cands.filter((c) => c.pass).map((c) => c.hfDb));
      expect(shipped[0].hfDb, slot).toBeLessThanOrEqual(bestHf + 1);
      for (const c of shipped) expect(c.hfDb, `${slot} c${c.k}`).toBeLessThan(0);
    }
  });

  it('the preload is keyed by phase: title fetches nothing; select fetches select + confirm only; a match fetches the shared set once plus both voice sets', () => {
    expect(samplePreloadFor('title', 'gargoyle-spear', null, [])).toEqual([]);
    const ui = [...globalUrls(), ...voiceUrls(), ...hypeUrls()];
    expect(ui.length).toBe(Object.values(GLOBAL_SAMPLES).flat().length + Object.values(VOICE_SAMPLES).flat().length + hypeUrls().length);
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
