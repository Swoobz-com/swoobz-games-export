// VIEW CUES (Tim's ruling 2026-10-12, "finish line, wire everything"): three zero-parameter sounds that gameAudio.ts derives from the closed
// AudioView, next to the pick tick. Not on the provider facade (fightAudio.ts is the provider's door and its export set is pinned).
//   playUiConfirm()   the chosen global `uiConfirm`: a menu screen left FORWARD (gameAudio.ts MENU_FORWARD)
//   playUiBack()      the chosen global `uiBack`: a menu screen left BACK (gameAudio.ts MENU_BACK)
//   playFinishIt()    the announcer's "Finish it." (VOICE_SAMPLES.finish): the first time in a round a fighter stands at 1 HP, right after
//                     the exchange that put them there (gameAudio.ts callsFinishIt). A voice line ducks the music (cues.ts `voice` -> 'line').
//   playVsSting()     hud18: the dry MK-style sting under the VS card, landing with the card's slam-in (VS_STING_AT_MS after vsIntro begins)
// RG-C5: no parameters, fixed kinds, fixed slots, and the only offset is a module const (VS_STING_AT_MS); the same sound at any node, in any mode.
// Audio never throws.
import { getAudioEngine } from './engine';
import type { CueKind } from './cues';
import { announcerVoice, globalSelector, hypeVoice } from './sampleBank';
import type { CueVoice } from './scheduler';

const VIEW_SCOPE_KEY: object = Object.freeze({ scope: 'view-cues' });
let seq = 0;

const uiConfirm = globalSelector('uiConfirm', null);
const uiBack = globalSelector('uiBack', null);

function fire(name: string, voice: CueVoice | null, kind: CueKind, atMs: number = 0): void {
  try {
    if (voice === null) return;
    const e = getAudioEngine();
    const scope = e.scheduler.openScope(VIEW_SCOPE_KEY, { transient: true });
    seq += 1;
    e.scheduler.scheduleCue(scope, `${name}#${seq}`, e.backend.nowPerf() + atMs, voice, kind, { slot: name });
  } catch {
    // audio must never throw, block or delay the game
  }
}

/** 2026-10-13 Tim ("ik hoor de hele tijd tussen scenes een snare komen wat gek klinkt"): the menu confirm was the only cue that sounded on EVERY scene
 *  change and nowhere else (title -> mode -> map -> select, and the match end -> menu). Its sample, hype/confirmUi-13, is a 241 ms wooden thud with half
 *  its energy at 100-400 Hz and a 6 ms attack: a drum hit. The scene change is silent now; the cursor knock and the fighter's pick slam still answer the
 *  player's input. false = the old thud (then the old tone) comes back. A module const: it never sees the match. */
const UI_CONFIRM_SOUND = false;

export function playUiConfirm(): void {
  if (!UI_CONFIRM_SOUND) return;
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
  // hud18: scheduled VS_SLAM_AT_MS ahead (was "now"), so it is placed exactly like the sting instead of starting one output latency late
  fire('hype:vsSlam', hypeVoice('slamVs') ?? hypeVoice('vsSlam'), 'fanfare', VS_SLAM_AT_MS);
}

/** hud18 2026-10-14: the VS slam's file is HEARD this long after the phase enters vsIntro (its sync point, the -30 dBFS onset a few ms in, lands at
 *  VS_SLAM_AT_MS). Long enough that the source starts in the future on a usual output latency (so the scheduler places it exactly, disposition
 *  `schedule`); a longer latency starts it at once instead (late-play, inside the 60 ms window). Its riser peaks 180 ms into the file
 *  (scripts/audio/hype.mjs HEAD_TO_PEAK_MS), so the slam lands at 60 + 180 = VS_STING_AT_MS, with the sting and the card. A module const. */
export const VS_SLAM_AT_MS = 60;

/** hud18 2026-10-14 (Tim: "wanneer de banner op komt aan t begin moet er ook niet iets van een soundtrack komen ?"): where the VS card slams in, ms
 *  after the phase enters vsIntro. A copy of src/ui/vsCardConsts.ts PANEL.START.IN (src/audio never imports src/ui). The VS slam's riser is cut so its
 *  slam peaks at the same point of its own file (scripts/audio/hype.mjs HEAD_TO_PEAK_MS.slamVs), so slam and sting land together, with the card. */
export const VS_STING_AT_MS = 240;

/** hud18: the dry MK-style sting under the VS card (hype slot stingVs: a recorded CC0 drum/crunch/sub hit, no reverb), its onset VS_STING_AT_MS after
 *  the phase enters vsIntro. Scheduled ahead, so it is placed exactly (disposition `schedule`), never late. A fanfare kind: it ducks the music like the
 *  slam (cues.ts fanfare -> 'sting'). Silent unless the slot shipped and its switch is on. Zero parameters, fixed file, fixed offset (RG-C5). */
export function playVsSting(): void {
  fire('hype:vsSting', hypeVoice('stingVs'), 'fanfare', VS_STING_AT_MS);
}
