// The preview's MOVES: one exchange (a strike, a throw, a block, a clash, a hit taken, a KO, a special) played on the stage with its clips AND its
// sounds, timed the way the game times them. Nothing here invents a time or a cue:
//   - planExchange / resolveBeatTimes (src/fight/exchangePlan.ts) give the beats, from each clip's own `contacts` (CLIP time, 24 fps) over CLIP_RATE;
//   - cuesForPlan (src/audio/cues.ts) gives the cue list, bindSoundset (soundsets.ts) the sounds of each fighter;
//   - the cues go to the real scheduler, so the buses, the limiter and the ducking (KO, banner, sting, voice line) are the game's.
// The anchor is the perf time the attacker clip's first frame was shown (requestVideoFrameCallback), as the game's conductor anchors its beats.
// Preview-only: nothing in the game imports this file.
import { getAudioEngine } from '../engine';
import { contact0BeatId, cuesForPlan, type Cue } from '../cues';
import { bindSoundset, GLOBAL_SOUNDS } from '../soundsets';
import type { CueVoice } from '../scheduler';
import { FIGHTER_SAMPLES } from '../manifest';
import { rotating, voicesOf } from '../sampleBank';
import type { SynthId } from '../synthVoices';
import { playDefeat, playFightBanner, playFlawless, playRoundBanner, playVictory } from '../fightAudio';
import { noteLocalFighter, playFighterConfirm, playFighterSelect } from '../fighterCues';
import { planExchange, resolveBeatTimes, type ExchangePlan, type TakePicks } from '../../fight/exchangePlan';
import type { ExchangeFacts } from '../../fight/exchangeFacts';
import type { Move } from '../../engine/fightEngine';
import { FIGHTERS } from '../../characters';
import { clipVariants, type FighterDef, type FighterState } from '../../characters/types';
import { sleep } from './dom';
import type { Side, Stage } from './stage';

export interface ExchangeSpec {
  readonly label: string;
  /** The side that lands the blow (null: a clash). */
  readonly winner: Side | null;
  readonly move: Move;
  readonly roundEnding: boolean;
  readonly picks: TakePicks;
  /** A line under the button. */
  readonly note?: string;
}

export interface CueLine {
  readonly atMs: number;
  readonly who: string;
  readonly what: string;
  readonly file: string;
  readonly result: string;
}

const LOSER_MOVE: Readonly<Record<Move, Move>> = { strike: 'throw', throw: 'block', block: 'strike' };

const TAKE_LETTER = ['A', 'B', 'C'];

/** `special.webm` -> 'special', `special-b.webm` -> 'special-b' (how the sample manifest names the three takes). */
function specialTakeName(def: FighterDef, take: number): string | null {
  const clip = clipVariants(def, 'special')[take];
  const m = clip ? /(special(?:-[bc])?)\.webm$/.exec(clip.url) : null;
  return m ? m[1] : null;
}

/** The buttons for a fighter. Every one is a real exchange the game can plan. */
export function exchangeSpecs(p1: FighterDef): ExchangeSpec[] {
  const out: ExchangeSpec[] = [];
  const attack: Array<[FighterState, Move, string]> = [
    ['attack_strike', 'strike', 'Strike'],
    ['attack_throw', 'throw', 'Throw'],
    ['attack_block', 'block', 'Block + counter'],
  ];
  for (const [state, move, name] of attack) {
    const n = clipVariants(p1, state).length;
    for (let i = 0; i < n; i += 1) out.push({ label: n > 1 ? `${name} ${TAKE_LETTER[i]}` : name, winner: 'p1', move, roundEnding: false, picks: { p1: i, p2: 0 } });
  }
  out.push({ label: 'Clash', winner: null, move: 'strike', roundEnding: false, picks: { p1: 0, p2: 0 } });
  out.push({ label: 'Hit taken', winner: 'p2', move: 'strike', roundEnding: false, picks: { p1: 0, p2: 0 }, note: 'the opponent strikes, you flinch' });
  out.push({ label: 'KO taken', winner: 'p2', move: 'strike', roundEnding: true, picks: { p1: 0, p2: 0 }, note: 'the opponent ends the round, you fall' });
  const specials = clipVariants(p1, 'special').length;
  for (let i = 0; i < specials; i += 1) {
    const letter = TAKE_LETTER[i];
    out.push({
      label: `Special ${letter}`,
      winner: 'p1',
      move: 'strike',
      roundEnding: true,
      picks: { p1: i, p2: 0 },
      note: i === 0 ? 'round-ending finisher' : 'plays its own sounds; a match plays take A’s (not yet in the game)',
    });
  }
  if (specials === 0) out.push({ label: 'Finisher KO', winner: 'p1', move: 'strike', roundEnding: true, picks: { p1: 0, p2: 0 }, note: 'no special clip: the plain strike ends the round' });
  return out;
}

const voiceCache = new Map<string, () => CueVoice>();
const PHASE_SYNTH: Readonly<Record<string, SynthId | null>> = { charge: null, release: 'swing', contact: 'strike' };

/** The sound a special cue plays for the take being shown (the game plays take A's; a b/c clip plays its own, so Tim can hear them). */
function specialVoice(id: string, take: string, slot: string): CueVoice | null {
  const phase = slot === 'specialCharge' ? 'charge' : slot === 'specialRelease' ? 'release' : slot === 'specialContact' ? 'contact' : null;
  if (!phase) return null;
  const key = `${take}/${phase}`;
  const spec = FIGHTER_SAMPLES[id]?.[key];
  if (!spec || spec.length === 0) return null;
  const ck = `${id}|${key}`;
  let sel = voiceCache.get(ck);
  if (!sel) {
    sel = rotating(voicesOf(spec, 'sfx', id, key, PHASE_SYNTH[phase]));
    voiceCache.set(ck, sel);
  }
  return sel();
}

export interface RunOptions {
  /** Called as soon as the cues are scheduled, with the list (for the page's cue panel). */
  readonly onScheduled?: (lines: CueLine[], plan: ExchangePlan) => void;
  /** Keep a KO'd fighter lying down at the end (the demo). */
  readonly holdKo?: boolean;
}

/** Play one exchange: clips, flashes and the game's cues. Resolves when its resolve window has passed. Never throws. */
export async function runExchange(stage: Stage, p1Id: string, p2Id: string, spec: ExchangeSpec, opts: RunOptions = {}): Promise<CueLine[]> {
  const lines: CueLine[] = [];
  try {
    const p1Def = FIGHTERS[p1Id];
    const p2Def = FIGHTERS[p2Id];
    const facts: ExchangeFacts = {
      outcome: spec.winner === null ? { kind: 'clash' } : { kind: 'hit', winner: spec.winner, move: spec.move, loserMove: LOSER_MOVE[spec.move] },
      clashMove: spec.winner === null ? spec.move : null,
      roundEnding: spec.roundEnding,
      absorb: 'none',
      guarded: false,
      reduced: false,
      p1Def,
      p2Def,
    };
    const plan = planExchange(facts, spec.picks);
    stage.p1.toIdle();
    stage.p2.toIdle();
    stage.say(spec.label);

    // 1. start the attacking clip(s); the anchor is the perf time their first frame was shown
    let a1 = performance.now() + 30;
    let a2 = a1;
    if (plan.path === 'clipHit' && plan.attacker && plan.attackerState) {
      a1 = a2 = await stage.fighter(plan.attacker).play(plan.attackerState, plan.attackerTake);
    } else if (plan.path === 'clipClash' && plan.clashState && plan.clashTakes) {
      [a1, a2] = await Promise.all([stage.p1.play(plan.clashState, plan.clashTakes.p1), stage.p2.play(plan.clashState, plan.clashTakes.p2)]);
    }
    const base = Math.min(a1, a2);
    const beats = resolveBeatTimes(plan, { anchorMs: { p1: a1 - base, p2: a2 - base }, resolveStartMs: 0 });

    // 2. the cues, exactly as the game attaches them to the beats
    const engine = getAudioEngine();
    const scope = engine.scheduler.openScope({});
    const sets = { p1: bindSoundset(p1Id), p2: bindSoundset(p2Id) };
    const ids = { p1: p1Id, p2: p2Id };
    const byBeat = new Map<string, Cue[]>();
    for (const cue of cuesForPlan(plan)) byBeat.set(cue.beatId, [...(byBeat.get(cue.beatId) ?? []), cue]);
    const c0 = contact0BeatId(plan);
    const c0Abs = c0 === null ? null : (beats.find((b) => b.id === c0)?.absMs ?? null);
    const attackerSpecial = plan.attackerState === 'special' && plan.attacker ? specialTakeName(plan.attacker === 'p1' ? p1Def : p2Def, plan.attackerTake) : null;
    for (const beat of beats) {
      for (const cue of byBeat.get(beat.id) ?? []) {
        let voice: CueVoice | null = null;
        if (attackerSpecial && cue.owner !== null && cue.owner === plan.attacker && cue.slot.startsWith('special')) voice = specialVoice(ids[cue.owner], attackerSpecial, cue.slot);
        if (!voice) voice = cue.owner === null ? GLOBAL_SOUNDS[cue.slot]() : sets[cue.owner][cue.slot]();
        const result = engine.scheduler.scheduleCue(scope, cue.id, base + beat.absMs, voice, cue.kind, {
          owner: cue.owner,
          slot: `${cue.owner ?? 'global'}:${cue.slot}`,
          contact0Perf: cue.beforeContact0 && c0Abs !== null ? base + c0Abs : null,
        });
        lines.push({
          atMs: Math.round(beat.absMs),
          who: cue.owner ?? 'global',
          what: cue.slot,
          file: typeof voice === 'string' ? `synth ${voice}` : (voice.url.split('/').pop() as string),
          result: String(result),
        });
      }
    }
    opts.onScheduled?.(lines, plan);

    // 3. the picture at each contact: a flash and the defender's reaction clip, on the same beat the blow's sound sits on
    const contacts = beats.filter((b) => b.kind === 'contact');
    const lastContact = contacts.length - 1;
    for (const b of contacts) {
      const wait = Math.max(0, base + b.absMs - performance.now());
      setTimeout(() => {
        if (!plan.defender) return;
        const def = stage.fighter(plan.defender);
        stage.flash(plan.defender);
        const final = b.index === lastContact;
        if (final && plan.defenderState === 'ko') void def.play('ko', plan.defenderTake, true);
        else if (def.has('hit')) void def.play('hit', plan.defenderState === 'hit' ? plan.defenderTake : 0);
      }, wait);
    }
    if (plan.path === 'clipClash') {
      const clash = beats.find((b) => b.kind === 'clash');
      if (clash) {
        setTimeout(() => {
          stage.flash('p1');
          stage.flash('p2');
        }, Math.max(0, base + clash.absMs - performance.now()));
      }
    }

    // 4. wait out the resolve window (the game's own length), then return to idle
    await sleep(Math.max(0, base + plan.windowMs - performance.now()));
    if (!(plan.roundEnding && opts.holdKo)) {
      stage.p1.toIdle();
      stage.p2.toIdle();
    } else if (plan.attacker) {
      stage.fighter(plan.attacker).toIdle();
    }
  } catch (err) {
    lines.push({ atMs: 0, who: 'preview', what: 'error', file: String((err as Error)?.message ?? err), result: 'error' });
  }
  stage.say('');
  return lines;
}

// ---- the non-exchange beats ---------------------------------------------------------------------------------------------------------------
/** The match victory: the victory clip, the fanfare, the announcer line and the fighter's own victory foley (the game's playVictory). */
export async function runVictory(stage: Stage, id: string): Promise<void> {
  stage.say('Victory');
  noteLocalFighter(id);
  void stage.p1.play('victory', 0);
  playVictory();
  await sleep(3600);
  stage.p1.toIdle();
  stage.say('');
}

/** The match is lost: the KO clip and the defeat sting. */
export async function runDefeat(stage: Stage): Promise<void> {
  stage.say('Defeat');
  void stage.p1.play('ko', 0, true);
  playDefeat();
  await sleep(2600);
  stage.p1.toIdle();
  stage.say('');
}

/** A tile taking the highlight / the select screen being left: the fighter's select and confirm foley. */
export function runSelect(id: string, hook: 'select' | 'confirm'): void {
  noteLocalFighter(id);
  if (hook === 'select') playFighterSelect();
  else playFighterConfirm();
}

export { playFlawless };

// ---- the auto demo ------------------------------------------------------------------------------------------------------------------------
export interface DemoControl {
  aborted(): boolean;
  /** Make sure music and ambience are playing (the demo plays over the arena's beds). */
  ensureBeds(): void;
  log(line: string): void;
  onScheduled(lines: CueLine[]): void;
}

/** About 35 s: round + fight, ten exchanges, the KO with its voice line and sweet, then the victory sting over the ducking music. */
export async function runDemo(stage: Stage, p1Id: string, p2Id: string, ctl: DemoControl): Promise<void> {
  const p1 = FIGHTERS[p1Id];
  const specs = exchangeSpecs(p1);
  const pick = (label: string): ExchangeSpec | undefined => specs.find((s) => s.label === label);
  const first = (...labels: string[]): ExchangeSpec | undefined => labels.map(pick).find((s) => s !== undefined);
  const finale = specs.find((s) => s.roundEnding && s.winner === 'p1');
  const steps: Array<ExchangeSpec | undefined> = [
    first('Strike', 'Strike A'),
    first('Throw', 'Throw A'),
    pick('Hit taken'),
    first('Block + counter', 'Block + counter A'),
    first('Strike B', 'Strike', 'Strike A'),
    pick('Clash'),
    pick('Hit taken'),
    first('Throw B', 'Throw', 'Throw A'),
    first('Block + counter B', 'Block + counter', 'Block + counter A'),
    pick('Hit taken'),
    finale,
  ];
  ctl.ensureBeds();
  stage.p1.toIdle();
  stage.p2.toIdle();
  stage.say('ROUND 1');
  ctl.log('round banner + announcer');
  playRoundBanner();
  await sleep(1900);
  if (ctl.aborted()) return end(stage);
  stage.say('FIGHT');
  ctl.log('fight banner + announcer');
  playFightBanner();
  await sleep(1300);
  for (const s of steps) {
    if (ctl.aborted()) return end(stage);
    if (!s) continue;
    ctl.log(s.label);
    const last = s === finale;
    await runExchange(stage, p1Id, p2Id, s, { onScheduled: (l) => ctl.onScheduled(l), holdKo: last });
    if (!last) await sleep(650);
  }
  if (ctl.aborted()) return end(stage);
  await sleep(500);
  ctl.log('victory');
  await runVictory(stage, p1Id);
  end(stage);
  ctl.log('demo finished');
}

function end(stage: Stage): void {
  stage.p1.toIdle();
  stage.p2.toIdle();
  stage.say('');
}
