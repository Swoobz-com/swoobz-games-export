// The preview's SOUND LISTS and one-shot player. Every sound of the chosen fighter, the global sounds and the announcer lines, each with the file
// it plays, and a button that fires it through the game's own scheduler (so buses, limiter and ducking are the game's). Preview-only.
import { getAudioEngine } from '../engine';
import type { CueKind } from '../cues';
import type { SynthId } from '../synthVoices';
import { FIGHTER_SAMPLES, GLOBAL_SAMPLES, VOICE_SAMPLES, type SampleSpec } from '../manifest';
import { PROVIDER_GLOBAL_SLOT, SPECIAL_TAKES, fighterSampleKey, fighterUrls, globalUrls, sampleUrl, voiceUrls } from '../sampleBank';
import { FIGHTER_SLOTS, GLOBAL_SLOTS, bindSoundset, type FighterSlot } from '../soundsets';
import { until } from './dom';

export interface Variant {
  readonly label: string;
  /** The file's url, or null for a synth voice. */
  readonly url: string | null;
  readonly syncMs: number;
  readonly synth: SynthId | null;
  /** What the button shows under it: the file name, or "synth". */
  readonly file: string;
}

export interface SoundRow {
  readonly name: string;
  readonly kind: CueKind;
  readonly variants: readonly Variant[];
  /** sample: a chosen file. synth: the game plays its synth voice. silent: the game plays nothing here. */
  readonly status: 'sample' | 'synth' | 'silent';
  /** True for a chosen sound no game hook plays yet. */
  readonly unhooked: boolean;
  readonly note: string;
}

/** The cue kind the exchange plan gives each fighter slot (cues.ts): it decides bus, priority and duck. */
const SLOT_KIND: Readonly<Record<FighterSlot, CueKind>> = Object.freeze({
  exert: 'exert',
  strikeWhoosh: 'swing',
  throwGrab: 'swing',
  quickWhoosh: 'swing',
  strikeImpact: 'contact',
  throwSlam: 'contact',
  hurtMaterial: 'contact',
  hurtVocal: 'exert',
  koVocal: 'exert',
  parry: 'parry',
  counterImpact: 'counter',
  clash: 'clash',
  specialCharge: 'charge',
  specialRelease: 'swing',
  specialContact: 'contact',
  select: 'ui',
  confirm: 'ui',
  victory: 'fanfare',
});

const PHASE_SLOT: Readonly<Record<string, FighterSlot>> = Object.freeze({ charge: 'specialCharge', release: 'specialRelease', contact: 'specialContact' });

const GLOBAL_KIND: Readonly<Record<string, CueKind>> = Object.freeze({
  koSweet: 'koSweet',
  clashSweet: 'clash',
  shieldAbsorb: 'shieldAbsorb',
  flawless: 'fanfare',
  victory: 'fanfare',
  defeat: 'fanfare',
  bankNote: 'fanfare',
});

function variantsOf(spec: SampleSpec, group: 'sfx' | 'global' | 'voice', owner: string | null, key: string): Variant[] {
  return spec.map(([syncMs], i) => {
    const url = sampleUrl(group, owner, key, i + 1);
    return { label: String(i + 1), url, syncMs, synth: null, file: url.split('/').pop() as string };
  });
}

function slotRow(id: string, slot: FighterSlot): SoundRow {
  const key = fighterSampleKey(id, slot);
  const spec = key ? FIGHTER_SAMPLES[id]?.[key] : undefined;
  const kind = SLOT_KIND[slot];
  if (key && spec && spec.length > 0) {
    const takeNote = slot.startsWith('special') && !key.startsWith('special/') ? ` (plays take ${key.split('/')[0].replace('special-', '').toUpperCase()}: the first take that has this sound)` : '';
    return { name: slot, kind, variants: variantsOf(spec, 'sfx', id, key), status: 'sample', unhooked: false, note: takeNote };
  }
  const v = bindSoundset(id)[slot]();
  if (typeof v === 'string') {
    const note = slot === 'quickWhoosh' ? 'the game plays its short synth flick here' : 'no chosen file: the game plays its synth voice';
    return { name: slot, kind, variants: [{ label: 'synth', url: null, syncMs: 0, synth: v, file: 'synth' }], status: 'synth', unhooked: false, note };
  }
  return { name: slot, kind, variants: [], status: 'silent', unhooked: false, note: 'no sound here in the game (silent)' };
}

/** Every sound slot of one fighter, in the order a fight uses them, then the chosen sounds no hook plays yet. */
export function fighterRows(id: string): SoundRow[] {
  const rows: SoundRow[] = FIGHTER_SLOTS.map((s) => slotRow(id, s));
  const all = FIGHTER_SAMPLES[id] ?? {};
  for (const take of SPECIAL_TAKES) {
    for (const phase of ['charge', 'release', 'contact']) {
      const key = `${take}/${phase}`;
      const slot = PHASE_SLOT[phase];
      if (all[key]?.length && key !== fighterSampleKey(id, slot)) {
        rows.push({
          name: `special ${take === 'special' ? 'A' : take.slice(-1).toUpperCase()} ${phase}`,
          kind: SLOT_KIND[slot],
          variants: variantsOf(all[key], 'sfx', id, key),
          status: 'sample',
          unhooked: true,
          note: 'not yet in the game (a match plays one special take)',
        });
      }
    }
  }
  if (all.koFall?.length) rows.push({ name: 'koFall', kind: 'contact', variants: variantsOf(all.koFall, 'sfx', id, 'koFall'), status: 'sample', unhooked: true, note: 'not yet in the game' });
  return rows;
}

export function globalRows(): SoundRow[] {
  const hooked = new Set<string>([...Object.values(PROVIDER_GLOBAL_SLOT), ...GLOBAL_SLOTS]);
  return Object.entries(GLOBAL_SAMPLES).map(([slot, spec]) => ({
    name: slot,
    kind: GLOBAL_KIND[slot] ?? 'ui',
    variants: variantsOf(spec, 'global', null, slot),
    status: 'sample' as const,
    unhooked: !hooked.has(slot),
    note: hooked.has(slot) ? '' : 'not yet in the game',
  }));
}

export function voiceRows(): SoundRow[] {
  return Object.entries(VOICE_SAMPLES).map(([line, spec]) => ({
    name: line,
    kind: 'voice' as const,
    variants: variantsOf(spec, 'voice', null, line),
    status: 'sample' as const,
    unhooked: false,
    note: '',
  }));
}

// ---- loading + firing ---------------------------------------------------------------------------------------------------------------------
const SCOPE_KEY: object = Object.freeze({ scope: 'audio-preview-oneshot' });
let seq = 0;

/** Ask the backend to fetch + decode everything the page may fire for these fighters (it does nothing before the first tap builds the graph). */
export function preload(ids: readonly string[]): void {
  const web = getAudioEngine().web;
  if (!web) return;
  web.loadSamples?.([...globalUrls(), ...voiceUrls(), ...ids.flatMap((id) => fighterUrls(id))]);
}

export function readiness(ids: readonly string[]): { have: number; total: number } {
  const web = getAudioEngine().web;
  const urls = [...new Set([...globalUrls(), ...voiceUrls(), ...ids.flatMap((id) => fighterUrls(id))])];
  return { have: web ? urls.filter((u) => web.hasSample(u)).length : 0, total: urls.length };
}

/** Wait (up to `ms`) until every sample of these fighters is decoded. */
export function whenReady(ids: readonly string[], ms: number): Promise<boolean> {
  preload(ids);
  return until(() => {
    const r = readiness(ids);
    return r.have >= r.total;
  }, ms);
}

/** Fire one variant now through the scheduler. Resolves with the scheduler's disposition. */
export async function fireVariant(v: Variant, kind: CueKind, label: string): Promise<string> {
  const e = getAudioEngine();
  const web = e.web;
  if (!web) return 'no Web Audio in this browser';
  if (v.url) {
    web.loadSamples?.([v.url]);
    if (!(await until(() => web.hasSample(v.url as string), 8000))) return `did not decode: ${v.url}`;
  }
  const scope = e.scheduler.openScope(SCOPE_KEY, { transient: true });
  seq += 1;
  const at = e.backend.nowPerf() + 20;
  const voice = v.url ? { url: v.url, syncMs: v.syncMs, fallback: null } : (v.synth as SynthId);
  return e.scheduler.scheduleCue(scope, `pv#${seq}`, at, voice, kind, { slot: `pv:${label}:${seq % 2}` });
}
