// useExchangeAudio (AUDIO-SPEC r3 §B, WI-5): the audio consumer of ONE ExchangeConductor. Glue only, no decision:
//   - the cue list comes from the pure `cuesForPlan(conductor.plan)` (src/audio/cues.ts),
//   - the sounds from `bindSoundset(p1Id)` / `bindSoundset(p2Id)` (zero-parameter selectors, src/audio/soundsets.ts),
//   - the TIMES from the conductor: a cue is scheduled ahead on the AudioContext exactly when its beat becomes
//     binding (`onBeatTimeKnown`, at `beat.perf`; the scheduler maps it through getOutputTimestamp, A6), and a
//     re-commit moves it through `recommitCue` in the same call that re-arms the visual timer (`onBeatMoved`).
//     So sound and sight hold one time per beat (A1 invariant); this file computes no beat time (its one offset: the KO fall, src/audio/koFall.ts).
//   - one exchange = one scheduler scope, keyed by the conductor object: at most one live source per cue id
//     (dispatch-once), and the returned teardown cancels the scope (stops every source of the exchange that is
//     scheduled or still sounding) when the effect is torn down: phase change, rematch, unmount, StrictMode re-run.
//
// NOT a React hook despite the `use` prefix (the name is the spec's, frozen by the G5 rule-7 call-site allowlist): it
// holds no React state and is called synchronously from the resolve effect, right after the conductor is built and
// before it starts, so no beat can bind before the audio consumer is attached.
//
// The argument type is EXACT and CLOSED (spec §B, pinned by rgc5Audio (d)): a conductor and two fighter ids. There is
// no other input, so nothing about the exchange other than its plan (which carries no amount of any kind) can reach a
// sound. Every entry point is wrapped: audio must never throw, block or delay the fight (§E friend mode).

import type { FIGHTERS } from '../characters';
import { getAudioEngine } from '../audio/engine';
import { contact0BeatId, cuesForPlan, type Cue } from '../audio/cues';
import { bindSoundset, GLOBAL_SOUNDS } from '../audio/soundsets';
import type { CueVoice, ScopeHandle } from '../audio/scheduler';
import { KO_FALL_KIND, KO_FALL_SLOT, koFallAfterCallMs, koFallVoice } from '../audio/koFall';
import { noteMatchFighters } from '../audio/announcerState';
import type { ExchangeConductor } from '../fight/exchangeConductor';

export type FighterId = keyof typeof FIGHTERS;

export interface ExchangeAudioArgs {
  conductor: ExchangeConductor;
  p1Id: FighterId;
  p2Id: FighterId;
}

const NOOP = (): void => undefined;

/** The KO fall's own transient scope (src/audio/koFall.ts): the resolve effect's teardown at the roundEnd phase change must not cut a body that
 *  lands after it. One key for every exchange; each fall has its own cue id. */
const KO_FALL_SCOPE_KEY: object = Object.freeze({ scope: 'ko-fall' });
let koFallSeq = 0;

/** Attach the audio consumer to `conductor`. Returns the teardown (cancel every source of this exchange). */
export function useExchangeAudio(args: ExchangeAudioArgs): () => void {
  try {
    const { conductor, p1Id, p2Id } = args;
    // the hype pass (Tim 2026-10-12): the match-end call shouts the WINNER's name, so the announcer remembers who is fighting (ids only)
    noteMatchFighters(p1Id, p2Id);
    const scheduler = getAudioEngine().scheduler;
    const scope = scheduler.openScope(conductor);
    const sets = { p1: bindSoundset(p1Id), p2: bindSoundset(p2Id) };
    const byBeat = new Map<string, Cue[]>();
    for (const cue of cuesForPlan(conductor.plan)) {
      const list = byBeat.get(cue.beatId) ?? [];
      list.push(cue);
      byBeat.set(cue.beatId, list);
    }
    const c0 = contact0BeatId(conductor.plan);
    const voiceOf = (cue: Cue): CueVoice => (cue.owner === null ? GLOBAL_SOUNDS[cue.slot]() : sets[cue.owner][cue.slot]());
    // The first contact (or the clash) as currently bound or predicted: the E-L1 reference for pre-contact layers.
    const contact0Perf = (): number | null => (c0 === null ? null : (conductor.bindingTime(c0) ?? conductor.predictedTime(c0)));
    let live = true;
    // Tim 2026-10-12 (wire everything): the KO fall rides the KO call beat at a fixed, measured distance (koFall.ts). It follows that beat's
    // silence and moves; it is NOT cancelled by the teardown below (its own transient scope), since the body may land after the phase change.
    const fallDefender = conductor.plan.defender === null ? null : conductor.plan.defender === 'p1' ? p1Id : p2Id;
    let fall: { scope: ScopeHandle; id: string; afterMs: number } | null = null;
    const scheduleFall = (koCallPerf: number): void => {
      if (fall !== null || fallDefender === null) return;
      const afterMs = koFallAfterCallMs(conductor.plan, fallDefender, koCallPerf, contact0Perf());
      const voice = afterMs === null ? null : koFallVoice();
      if (afterMs === null || voice === null) return;
      const fallScope = scheduler.openScope(KO_FALL_SCOPE_KEY, { transient: true });
      koFallSeq += 1;
      fall = { scope: fallScope, id: `${KO_FALL_SLOT}#${koFallSeq}`, afterMs };
      scheduler.scheduleCue(fallScope, fall.id, koCallPerf + afterMs, voice, KO_FALL_KIND, { owner: conductor.plan.defender, slot: `${conductor.plan.defender}:${KO_FALL_SLOT}` });
    };
    const detach = conductor.addConsumer({
      onBeatTimeKnown: (beat) => {
        // WI-5b-R6: an exchange whose clip never presented a frame within the hold cap is SILENT: its beats bind on the expiry
        // anchor (the fx still run), but no sound is scheduled, so nothing is heard ahead of a picture that is not there.
        // WI-5b-R7 ruling 3: and a beat clamped ahead of its picture after a hold is silent too (sound never leads the picture);
        // conductor.beatSilent answers both (the expired hold, the clamped beat)
        if (!live || conductor.beatSilent(beat.id)) return;
        for (const cue of byBeat.get(beat.id) ?? []) {
          try {
            scheduler.scheduleCue(scope, cue.id, beat.perf, voiceOf(cue), cue.kind, {
              owner: cue.owner,
              slot: `${cue.owner ?? 'global'}:${cue.slot}`,
              contact0Perf: cue.beforeContact0 ? contact0Perf() : null,
            });
          } catch {
            // never let one cue stop the others (the scheduler itself does not throw; this guards the selectors)
          }
        }
        if (beat.kind === 'koCall') {
          try {
            scheduleFall(beat.perf);
          } catch {
            // the fall never stops the exchange's own cues
          }
        }
      },
      // WI-5b fix round: the audio may VETO a re-commit before it happens (a started source cannot move, and a late one would
      // split from its beat). The conductor then keeps the bound time for the visuals too, so sight and sound never part.
      // WI-5b-R5: 'sounding' = a cue of this beat has already STARTED on the device clock (nothing can move it); the conductor keeps a
      // sounding pre-contact beat where it is (recorded) and moves the rest of its group, or holds the group for a sounding contact.
      canMove: (beat, newPerf, ctx) => {
        // WI-5c ruling 1: a SILENCED beat has no sound to keep in step (cut, or recorded as leadStarted): its fx may follow the picture
        if (!live || conductor.beatSilent(beat.id)) return true;
        const cues = byBeat.get(beat.id) ?? [];
        try {
          if (cues.some((cue) => scheduler.cueStarted(scope, cue.id))) return 'sounding';
        } catch {
          // a broken audio layer never pins the visuals
        }
        for (const cue of cues) {
          try {
            if (!scheduler.canRecommit(scope, cue.id, newPerf, cue.beforeContact0 ? ctx?.contact0Perf : undefined)) return false;
          } catch {
            // a broken audio layer never pins the visuals
          }
        }
        return true;
      },
      // WI-5b-R8: the conductor silenced a beat it had already bound (after a hold, a re-anchor clamps it ahead of its picture; WI-5c:
      // its picture is known to be later than its time and it could not move): cancel every cue of that beat by id, the KO call's included
      // (the conductor silences it with its final contact). WI-5c ruling 1: a cue whose source started more than one render quantum ago is
      // not cut; the answer 'leadStarted' lets the conductor record it (the sync judge fails it)
      onBeatSilenced: (beat) => {
        if (!live) return undefined;
        let started = false;
        if (beat.kind === 'koCall' && fall !== null) {
          try {
            scheduler.cancelCue(fall.scope, fall.id);
          } catch {
            // the scheduler never throws
          }
        }
        for (const cue of byBeat.get(beat.id) ?? []) {
          try {
            if (scheduler.cancelCue(scope, cue.id) === 'leadStarted') started = true;
          } catch {
            // the scheduler never throws; a broken audio layer never pins the visuals
          }
        }
        return started ? 'leadStarted' : undefined;
      },
      // EXECUTION (WI-5b-R4): the conductor has asked canMove above for this very move and EVERY consumer said yes; now the beat's
      // cues move as one chord or not at all (scheduler.recommitChord). FALSE = the audio could not follow after all (the context
      // clock crossed a start since the check): the conductor then puts the beat back at its bound time for the visual too and
      // records a 'failed' veto, so a visual never moves without its sound (round 3 checked AFTER the visual had moved: a split).
      onBeatMoved: (beat, _prev, ctx) => {
        if (!live || conductor.beatSilent(beat.id)) return true; // WI-5c: a silenced beat's fx follow the picture alone
        try {
          const moved = scheduler.recommitChord(scope, (byBeat.get(beat.id) ?? []).map((cue) => cue.id), beat.perf, ctx?.contact0Perf);
          // the fall keeps its distance to the KO call; if it cannot follow (already sounding), it stays where it is
          if (moved && beat.kind === 'koCall' && fall !== null) scheduler.recommitCue(fall.scope, fall.id, beat.perf + fall.afterMs);
          return moved;
        } catch {
          return true; // the scheduler never throws; a broken audio layer never pins the visuals (VS FRIEND)
        }
      },
    });
    return () => {
      if (!live) return;
      live = false;
      try {
        detach();
        scope.cancel();
      } catch {
        // teardown must never throw out of an effect cleanup
      }
    };
  } catch {
    return NOOP;
  }
}
