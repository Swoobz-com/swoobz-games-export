// VIEW CUES (Tim's ruling 2026-10-12, "finish line, wire everything"): three zero-parameter sounds that gameAudio.ts derives from the closed
// AudioView, next to the pick tick. Not on the provider facade (fightAudio.ts is the provider's door and its export set is pinned).
//   playUiConfirm()   the chosen global `uiConfirm`: a menu screen left FORWARD (gameAudio.ts MENU_FORWARD)
//   playUiBack()      the chosen global `uiBack`: a menu screen left BACK (gameAudio.ts MENU_BACK)
//   playFinishIt()    the announcer's "Finish it." (VOICE_SAMPLES.finish): the first time in a round a fighter stands at 1 HP, right after
//                     the exchange that put them there (gameAudio.ts callsFinishIt). A voice line ducks the music (cues.ts `voice` -> 'line').
// RG-C5: no parameters, fixed kinds, fixed slots, no offsets; the same sound at any node, in any mode. Audio never throws.
import { getAudioEngine } from './engine';
import type { CueKind } from './cues';
import { announcerVoice, globalSelector, hypeVoice } from './sampleBank';
import type { CueVoice } from './scheduler';

const VIEW_SCOPE_KEY: object = Object.freeze({ scope: 'view-cues' });
let seq = 0;

const uiConfirm = globalSelector('uiConfirm', null);
const uiBack = globalSelector('uiBack', null);

function fire(name: string, voice: CueVoice | null, kind: CueKind): void {
  try {
    if (voice === null) return;
    const e = getAudioEngine();
    const scope = e.scheduler.openScope(VIEW_SCOPE_KEY, { transient: true });
    seq += 1;
    e.scheduler.scheduleCue(scope, `${name}#${seq}`, e.backend.nowPerf(), voice, kind, { slot: name });
  } catch {
    // audio must never throw, block or delay the game
  }
}

export function playUiConfirm(): void {
  // round d (the SFX bake-off): the confirmUi slot when it shipped and is on, else the chosen global
  fire('uiConfirm', hypeVoice('confirmUi') ?? (uiConfirm ? uiConfirm() : null), 'ui');
}

export function playUiBack(): void {
  fire('uiBack', uiBack ? uiBack() : null, 'ui');
}

export function playFinishIt(): void {
  fire('voice:finish', announcerVoice('finish'), 'voice');
}

/** The hype pass (Tim 2026-10-12): the VS screen's riser-into-slam as the phase enters vsIntro. Silent unless the vsSlam slot shipped and its switch
 *  is on (2026-10-12: left out, no candidate passed the quality bar). A fanfare kind: it ducks the music (cues.ts fanfare -> 'sting'). */
export function playVsSlam(): void {
  // round d (the SFX bake-off): the slamVs slot (a riser into the slam) first, else the round-0 vsSlam
  fire('hype:vsSlam', hypeVoice('slamVs') ?? hypeVoice('vsSlam'), 'fanfare');
}
