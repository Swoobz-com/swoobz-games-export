// The preview's SOUND LISTS and one-shot player. Every sound of the chosen fighter (the shared set plus its voice set), the global sounds and the
// announcer lines, each with the file it plays, and a button that fires it through the game's own scheduler (so buses, limiter and ducking are the game's). Preview-only.
import { getAudioEngine } from '../engine';
import type { CueKind } from '../cues';
import type { SynthId } from '../synthVoices';
import { GLOBAL_CANDIDATES, GLOBAL_SAMPLES, SHARED_SAMPLES, UNIVERSAL_HIT_CANDIDATES, VOICE_CANDIDATES, VOICE_SAMPLES, VOICE_SET_SAMPLES, type GlobalCandidate, type SampleSpec, type UniversalHitCandidate } from '../manifest';
import { REMOVED_SLOTS, UNIVERSAL_HIT_ACTIVE } from '../universalHit';
import { PROVIDER_GLOBAL_SLOT, fighterSampleSource, fighterUrls, globalUrls, sampleUrl, universalHitSpecs, voiceUrls, type SampleGroup } from '../sampleBank';
import { voiceOf, type VoiceKind } from '../voiceMap';
import { FIGHTER_SLOTS, GLOBAL_SLOTS, bindSoundset, type FighterSlot } from '../soundsets';
import { until } from './dom';
import { HYPE_CANDIDATES, type HypeCandidate } from '../hypeManifest';
import { hypeActive } from '../sampleBank';

export interface Variant {
  readonly label: string;
  /** The file's url, or null for a synth voice. */
  readonly url: string | null;
  readonly syncMs: number;
  readonly synth: SynthId | null;
  /** What the button shows under it: the file name, or "synth". */
  readonly file: string;
  /** The file's length in ms (0 for a synth voice). */
  readonly durMs: number;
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

const GLOBAL_KIND: Readonly<Record<string, CueKind>> = Object.freeze({
  koSweet: 'koSweet',
  clashSweet: 'clash',
  shieldAbsorb: 'shieldAbsorb',
  flawless: 'fanfare',
  victory: 'fanfare',
  defeat: 'fanfare',
  bankNote: 'fanfare',
});

function variantsOf(spec: SampleSpec, group: SampleGroup, key: string): Variant[] {
  return spec.map(([syncMs, durMs], i) => {
    const url = sampleUrl(group, key, i + 1);
    return { label: String(i + 1), url, syncMs, synth: null, file: url.split('/').pop() as string, durMs };
  });
}

function slotRow(id: string, slot: FighterSlot): SoundRow {
  const src = fighterSampleSource(id, slot);
  const kind = SLOT_KIND[slot];
  if (src && src.group === 'universal') {
    const variants: Variant[] = universalHitSpecs().map((c) => {
      const url = sampleUrl('universal', 'hit', c.n);
      return { label: `#${c.n}`, url, syncMs: c.syncMs, synth: null, file: url.split('/').pop() as string, durMs: c.durMs };
    });
    return { name: slot, kind, variants, status: 'sample', unhooked: false, note: `the universal hits #${UNIVERSAL_HIT_ACTIVE.join(', #')} rotate (every hit, every fighter)` };
  }
  if (REMOVED_SLOTS.has(slot)) {
    return { name: slot, kind, variants: [], status: 'silent', unhooked: false, note: 'removed (Tim 2026-10-11): a hit plays only the universal hit' };
  }
  if (src) {
    const spec = src.group === 'shared' ? SHARED_SAMPLES[src.key] : VOICE_SET_SAMPLES[src.group as VoiceKind][src.key];
    const note = src.group === 'shared' ? 'shared set (every fighter)' : `${src.group} voice set (${id} speaks with it)`;
    return { name: slot, kind, variants: variantsOf(spec, src.group, src.key), status: 'sample', unhooked: false, note };
  }
  const v = bindSoundset(id)[slot]();
  if (typeof v === 'string') {
    const note = slot === 'quickWhoosh' ? 'the game plays its short synth flick here' : 'no chosen file: the game plays its synth voice';
    return { name: slot, kind, variants: [{ label: 'synth', url: null, syncMs: 0, synth: v, file: 'synth', durMs: 0 }], status: 'synth', unhooked: false, note };
  }
  return { name: slot, kind, variants: [], status: 'silent', unhooked: false, note: 'no sound here in the game (silent)' };
}

/** Every sound slot of one fighter, in the order a fight uses them (shared set + its voice set), then the shared sound no hook plays yet. */
export function fighterRows(id: string): SoundRow[] {
  const rows: SoundRow[] = FIGHTER_SLOTS.map((s) => slotRow(id, s));
  if (voiceOf(id) && SHARED_SAMPLES.koFall?.length) {
    rows.push({ name: 'koFall', kind: 'contact', variants: variantsOf(SHARED_SAMPLES.koFall, 'shared', 'koFall'), status: 'sample', unhooked: false, note: 'shared set; the knocked-out body landing (koFall.ts, after the KO call)' });
  }
  return rows;
}

/** The shared set, in the order a fight uses it (the same for every fighter). */
const SHARED_ORDER: readonly (readonly [string, FighterSlot | null])[] = [
  ['select', 'select'],
  ['confirm', 'confirm'],
  ['strikeWhoosh', 'strikeWhoosh'],
  ['strikeImpact', 'strikeImpact'],
  ['throwGrab', 'throwGrab'],
  ['throwSlam', 'throwSlam'],
  ['parry', 'parry'],
  ['counterImpact', 'counterImpact'],
  ['clash', 'clash'],
  ['hurtMaterial', 'hurtMaterial'],
  ['special/charge', 'specialCharge'],
  ['special/release', 'specialRelease'],
  ['special/contact', 'specialContact'],
  ['koFall', null],
  ['victory', 'victory'],
];

export function sharedRows(): SoundRow[] {
  return SHARED_ORDER.filter(([key]) => SHARED_SAMPLES[key]?.length).map(([key, slot]) => ({
    name: slot ?? key,
    kind: slot ? SLOT_KIND[slot] : 'contact',
    variants: variantsOf(SHARED_SAMPLES[key], 'shared', key),
    status: 'sample' as const,
    unhooked: false,
    note: key === 'koFall' ? 'the knocked-out body landing (koFall.ts, after the KO call)' : '',
  }));
}

/** The universal hit candidates (Tim 2026-10-11), numbered 1-6 as Tim picks them; `active` marks the one the game plays. */
export function universalHitRows(): { readonly c: UniversalHitCandidate; readonly url: string; readonly active: boolean }[] {
  return UNIVERSAL_HIT_CANDIDATES.map((c) => ({ c, url: sampleUrl('universal', 'hit', c.n), active: UNIVERSAL_HIT_ACTIVE.includes(c.n) }));
}

/** Every candidate of the hype pass (Tim 2026-10-12), slot by slot: `c.chosen` = it passed the quality bar and ships, `on` = it ships AND its
 *  switch in hypeEnabled.ts is on (the game plays it). A rejected candidate carries its reason in `c.note`. */
export function hypeCandidateRows(): { readonly c: HypeCandidate; readonly url: string; readonly on: boolean }[] {
  return HYPE_CANDIDATES.map((c) => ({ c, url: sampleUrl('hype', c.slot, c.n), on: c.chosen && hypeActive(c.slot) }));
}

/** Round d, the SFX bake-off (Tim 2026-10-12, "ja probeer wat uit"): the six slots where recorded CC0 samples (Track A) and two other fal SFX models
 *  (Track B) compete through the same gate, with what each replaces in the game. */
export const SFX_BAKEOFF_SLOTS: Readonly<Record<string, string>> = Object.freeze({
  hitCrunch: 'universal hit (6 rotate)',
  slamPick: 'pick slam',
  slamVs: 'VS slam (riser into slam)',
  boomKo: 'K.O. boom (replaces koSweet)',
  tickClock: 'shot-clock tick',
  confirmUi: 'menu confirm (replaces uiConfirm)',
});
/** Short track label of a candidate's source: CC0 (recorded) or the fal model. */
export function bakeoffTrack(source: string): string {
  if (source.startsWith('CC0')) return 'CC0 opname (Kenney)';
  if (source.includes('stable-audio-3')) return 'fal: stable-audio-3 sfx';
  if (source.includes('mmaudio')) return 'fal: mmaudio-v2';
  return source;
}

/** Every candidate of the warm, low global set (Tim 2026-10-12), slot by slot, numbered 1-3 as generated; `variant` > 0 marks the ones the game plays. */
export function globalCandidateRows(): { readonly c: GlobalCandidate; readonly url: string }[] {
  return GLOBAL_CANDIDATES.map((c) => ({ c, url: sampleUrl('globalcand', c.slot, c.k) }));
}

/** One voice set (male or female): the three vocal slots. */
export function voiceSetRows(kind: VoiceKind): SoundRow[] {
  return (['exert', 'hurtVocal', 'koVocal'] as const)
    .filter((slot) => VOICE_SET_SAMPLES[kind]?.[slot]?.length)
    .map((slot) => ({
      name: slot,
      kind: SLOT_KIND[slot],
      variants: variantsOf(VOICE_SET_SAMPLES[kind][slot], kind, slot),
      status: 'sample' as const,
      unhooked: false,
      note: '',
    }));
}

export function globalRows(): SoundRow[] {
  // uiConfirm / uiBack: gameAudio.ts menuCueFor (Tim 2026-10-12, wire everything)
  const hooked = new Set<string>([...Object.values(PROVIDER_GLOBAL_SLOT), ...GLOBAL_SLOTS, 'uiConfirm', 'uiBack']);
  return Object.entries(GLOBAL_SAMPLES).map(([slot, spec]) => ({
    name: slot,
    kind: GLOBAL_KIND[slot] ?? 'ui',
    variants: variantsOf(spec, 'global', slot),
    status: 'sample' as const,
    unhooked: !hooked.has(slot),
    note: hooked.has(slot) ? '' : 'not yet in the game',
  }));
}

export function voiceRows(): SoundRow[] {
  const rows: SoundRow[] = Object.entries(VOICE_SAMPLES).map(([line, spec]) => ({
    name: line,
    kind: 'voice' as const,
    variants: variantsOf(spec, 'voice', line),
    status: 'sample' as const,
    unhooked: false,
    note: line === 'finish' ? '"Finish it." - the first time in a round a fighter is at 1 HP (gameAudio.ts callsFinishIt)' : '',
  }));
  // Tim 2026-10-12: every take of the later lines, numbered as generated; the one the game plays is marked
  for (const line of [...new Set(VOICE_CANDIDATES.map((c) => c.line))]) {
    const takes = VOICE_CANDIDATES.filter((c) => c.line === line);
    rows.push({
      name: `${line} - alle takes`,
      kind: 'voice',
      variants: takes.map((c) => {
        const url = sampleUrl('voicecand', line, c.k);
        return { label: `#${c.k}${c.variant > 0 ? ' (game)' : ''}`, url, syncMs: c.syncMs, synth: null, file: url.split('/').pop() as string, durMs: c.durMs };
      }),
      status: 'sample',
      unhooked: false,
      note: takes.map((c) => `#${c.k}: rank ${c.rank ?? '-'}, ${c.durMs} ms, ${c.lufs ?? '-'} LUFS${c.variant > 0 ? ', the game plays this one' : ''}`).join(' | '),
    });
  }
  return rows;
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
