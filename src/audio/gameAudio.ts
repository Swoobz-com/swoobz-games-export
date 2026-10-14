// THE ONE DOOR from the UI to the game's sound (orchestrator ruling WI-5b-R4, "RG-C5 by architecture, not by flow tracing").
//
// FightExperience.tsx makes NO direct audio reference. Every sound that originates in the UI is derived HERE, from state
// transitions, and the UI reaches this file through exactly one byte-literal call, `useGameAudio(toAudioView(ctl))` (the G5 diff
// guard's rule 9 enforces the literal text, its single occurrence, its place at the top of the component, and that the UI imports
// nothing else that reaches src/audio except the frozen allowlist; rgc5Audio (d) pins the type below).
//
//   toAudioView(ctl) -> AudioView   a CLOSED, value-free view of the controller: the phase, the mode and whether the local pick is
//                                   locked. No amount of any kind (no wager, no winnings, no multiplier, no money integer): the
//                                   parameter type below does not even LET this function read one, and the return type is pinned
//                                   key-for-key by test (rgc5Audio (d')).
//   useGameAudio(view)              derives every UI-originated cue. Today that is ONE sound, the pick tick of the character-select
//                                   screen (HEAD had three direct playPickTick() calls in the UI: arrow keys, a fighter tile, an arena
//                                   tile). It is derived from the VISIBLE SELECTION HIGHLIGHT itself (WI-5b-R5 ruling 3): while the
//                                   view says 'charSelect', a MutationObserver watches the `class` attribute INSIDE the two frozen
//                                   regions marked `data-sfx="pickTick"` (never document.body). A tile (base class `fr-select-tile` /
//                                   `fr-arena-tile`) that GAINS its highlight class (`fr-select-selected` / `fr-arena-selected`, the
//                                   class the stylesheet draws as the selection) while rendered visible plays the tick once. So the
//                                   sound and the highlight are ONE state: a tick conditioned on anything is a highlight conditioned
//                                   on the same thing, on screen. A re-click on the selected tile changes no class and is silent, as
//                                   at HEAD; arrow keys and clicks are the same transition. aria-pressed plays no part (round 4 read
//                                   it, and it could be decoupled from the highlight). The diff guard's rule 9 pins every data-sfx,
//                                   aria-pressed and highlight-class site in src/ui (and bans audio APIs outside src/audio).
//
// WI-6b (the per-fighter identity hooks, fighterCues.ts) rides the same two derivations, adding no door:
//   select    the SAME highlight transition also sounds the highlighted fighter's select hook, once (a tile of the fighter grid names its
//             fighter by its portrait file; the audio layer remembers who is highlighted, the provider is never asked);
//   confirm   the view's phase leaving 'charSelect' forward (not Back) sounds that fighter's confirm hook, once.
// The third hook, the fighter's victory foley, sounds from the provider's existing victory point (playVictory()), not from here.
//
// Tim's ruling 2026-10-12 (finish line, wire everything) adds three more derivations from the same view (src/audio/viewCues.ts):
//   uiConfirm  a menu screen left forward (menuCueFor: 'confirm'), except where a sound already plays (the fighter confirm, the match-entry chime)
//   uiBack     a menu screen left back (menuCueFor: 'back')
//   finish     the announcer's "Finish it.": the FIRST time in a round a fighter stands at exactly 1 HP (the view's `oneHp`), right after the
//              exchange that put them there, i.e. when the phase goes from 'resolve' back to 'picking' (callsFinishIt). A KO ends the round
//              instead, so the exchange that ends a round never calls it. Both picks of that exchange were locked long before, so it tells
//              nobody anything a choice could still use; in VS FRIEND both clients derive it from the same match state.
//
// The exchange's impact layers do NOT come through here: they are scheduled from the ExchangeConductor's video-anchored beat times
// by useExchangeAudio (the second, frozen entry on the rule-9 allowlist, closed argument type), because only the conductor knows
// when a contact frame is on screen. That is a time source, not a value source: its argument is a conductor and two fighter ids.
//
// RG-C5: the tick is the zero-parameter facade call playPickTick(), at its module-const level and timing; nothing about any amount
// can reach it (the view has none), and it sounds the same on every selection.

import { useEffect, useRef } from 'react';
import { playPickTick } from './fightAudio';
import { playFinishIt, playUiBack, playUiConfirm, playVsSlam, playVsSting } from './viewCues';
import { noteRoundCall, roundCallFor, type RoundCall } from './announcerState';
import { FIGHTER_ID_ATTR, fighterIdFromTileAttr, noteLocalFighter, playFighterConfirm, playFighterSelect } from './fighterCues';

/** The provider's phases (mirrors `Phase` of src/provider/fightProvider.ts; rgc5Audio (d') pins the two equal, both directions).
 *  Declared here because src/audio may not import the provider (rgc5 (b): no audio -> provider edge). One member is the NAME of the
 *  wager screen's phase; it is the single exact-line exemption of the rgc5 (c) vocabulary scan in this file (a phase name, no value). */
export type AudioPhase =
  | 'title'
  | 'mode'
  | 'campaignMap'
  | 'charSelect'
  | 'stake'
  | 'vsIntro'
  | 'roundIntro'
  | 'fightBanner'
  | 'picking'
  | 'reveal'
  | 'resolve'
  | 'roundEnd'
  | 'matchEnd';
/** The provider's `Mode` (pinned equal by rgc5Audio (d)). */
export type AudioMode = 'cpu' | 'friend' | 'campaign';

/** The CLOSED view audio may see. Adding a field is a reviewed change: rgc5Audio (d) pins this exact key set and value types. */
export interface AudioView {
  readonly phase: AudioPhase;
  readonly mode: AudioMode | null;
  readonly pickLocked: boolean;
  /** A fighter stands at exactly 1 HP and neither is down (Tim 2026-10-12, the "Finish it." moment). A flag, never the HP itself. */
  readonly oneHp: boolean;
  /** The hype pass (Tim 2026-10-12): the round the NEXT round banner names (the round in play; on the round-end screen, the round about to start),
   *  as the announcer line: ROUND ONE..FOUR or FINAL ROUND. The same fact the banner prints; a phase fact, never an amount. */
  readonly roundCall: RoundCall;
}

/** The ONLY controller fields toAudioView can read (a structural subset of the provider's FightController). */
export interface AudioSource {
  readonly phase: AudioPhase;
  readonly mode: AudioMode | null;
  readonly playerPick: { readonly locked: boolean };
  /** The two fighters' HP (the round's hit points, what the HP bars draw) and the 1-based round number. Only `oneHp` and `roundCall` leave this function. */
  readonly matchState: { readonly p1: { readonly hp: number }; readonly p2: { readonly hp: number }; readonly round: number };
  /** The conquest node in play (null outside one): only its match FORMAT (first to 2 or 3) is read, through NODE_ROUNDS_TO_WIN. */
  readonly campaign: { readonly nodeId: number | null };
}

/** The frozen key list of AudioView, for the runtime half of the pin. */
export const AUDIO_VIEW_KEYS = Object.freeze(['phase', 'mode', 'pickLocked', 'oneHp', 'roundCall'] as const);

/** The match format of each conquest node (first to 2 or 3 round wins), so the round call matches the banner's FINAL ROUND. A copy of the node
 *  table's `roundsToWin` column only (src/audio may not import the conquest module, rgc5 (b)); hypeCalls.test.ts pins it equal to that table. */
export const NODE_ROUNDS_TO_WIN: Readonly<Record<number, 2 | 3>> = Object.freeze({ 1: 2, 2: 2, 3: 2, 4: 2, 5: 2, 6: 3, 7: 3, 8: 2, 9: 2, 10: 3 });

/** First to how many round wins: the node's format inside the conquest, 2 everywhere else (as FightExperience's `roundsNeeded`). */
export function roundsToWinOf(mode: AudioMode | null, nodeId: number | null): 2 | 3 {
  return mode === 'campaign' && nodeId !== null && Object.prototype.hasOwnProperty.call(NODE_ROUNDS_TO_WIN, nodeId) ? NODE_ROUNDS_TO_WIN[nodeId] : 2;
}

/** The round the next round banner names: on the round-end screen the next round, otherwise the round in play. */
export function roundCallOf(phase: AudioPhase, round: number, roundsToWin: 2 | 3): RoundCall {
  return roundCallFor(phase === 'roundEnd' ? round + 1 : round, roundsToWin);
}

/** The HP the "Finish it." line waits for. */
export const FINISH_HP = 1;

/** A fighter at exactly FINISH_HP and neither at 0. */
export function oneHpOf(p1Hp: number, p2Hp: number): boolean {
  return (p1Hp === FINISH_HP || p2Hp === FINISH_HP) && p1Hp > 0 && p2Hp > 0;
}

/** Build the closed view from the controller. Copies three primitives and one derived flag; never spreads, never passes the controller on. */
export function toAudioView(ctl: AudioSource): AudioView {
  return {
    phase: ctl.phase,
    mode: ctl.mode,
    pickLocked: ctl.playerPick.locked === true,
    oneHp: oneHpOf(ctl.matchState.p1.hp, ctl.matchState.p2.hp),
    roundCall: roundCallOf(ctl.phase, ctl.matchState.round, roundsToWinOf(ctl.mode, ctl.campaign.nodeId)),
  };
}

/** The phases of a round in play. Any other phase ends the round's "Finish it." memory (the next round may call it again). */
export const ROUND_PLAY_PHASES: readonly AudioPhase[] = Object.freeze(['fightBanner', 'picking', 'reveal', 'resolve'] as const);

/** The "Finish it." moment: back to picking right after an exchange (resolve -> picking), a fighter at 1 HP, not yet called this round. */
export function callsFinishIt(from: AudioPhase | null, to: AudioPhase, oneHp: boolean, calledThisRound: boolean): boolean {
  return from === 'resolve' && to === 'picking' && oneHp && !calledThisRound;
}

/** The phases of a match itself (intro to end). Every other phase is a menu screen. */
export const MATCH_PHASES: readonly AudioPhase[] = Object.freeze(['vsIntro', 'roundIntro', 'fightBanner', 'picking', 'reveal', 'resolve', 'roundEnd', 'matchEnd'] as const);
/** The menu screens in their forward order; the wager screen (the one menu phase not listed) is the last step before the match. */
export const MENU_ORDER: readonly AudioPhase[] = Object.freeze(['title', 'mode', 'campaignMap', 'charSelect'] as const);
const menuRank = (p: AudioPhase): number => (MENU_ORDER.includes(p) ? MENU_ORDER.indexOf(p) : MENU_ORDER.length);
const isMenu = (p: AudioPhase): boolean => !MATCH_PHASES.includes(p);

/** Which UI click a phase change sounds: 'confirm' (a menu step forward, or out of the match end onto a menu), 'back' (a menu step back, or out
 *  of a running match onto a menu), or null. The select screen's forward exit is the fighter's own confirm (confirmsSelection), and entering the
 *  match from the wager screen has its own chime, so neither gets a click on top. */
export function menuCueFor(from: AudioPhase | null, to: AudioPhase): 'confirm' | 'back' | null {
  if (from === null || from === to || !isMenu(to)) return null;
  if (isMenu(from)) {
    if (confirmsSelection(from, to)) return null;
    const d = menuRank(to) - menuRank(from);
    return d > 0 ? 'confirm' : d < 0 ? 'back' : null;
  }
  return from === 'matchEnd' ? 'confirm' : 'back';
}

/** The UI cues an element may name in a LITERAL `data-sfx` attribute, each a zero-parameter facade call. */
export const SFX_CUES: Readonly<Record<string, () => void>> = Object.freeze({ pickTick: playPickTick });

/** The attribute the two frozen regions are marked with. */
export const SFX_ATTR = 'data-sfx';
/** The attribute whose change is the cue: the element's CLASS, which carries the visible highlight (never aria-pressed). */
export const HIGHLIGHT_ATTR = 'class';
/** highlight class -> the base class of the tile it highlights (fight.css draws `.fr-select-tile.fr-select-selected` and
 *  `.fr-arena-tile.fr-arena-selected` as the selection). Frozen: rule 9 pins every site of these tokens in src/ui. */
export const SELECTION_HIGHLIGHTS: Readonly<Record<string, string>> = Object.freeze({ 'fr-select-selected': 'fr-select-tile', 'fr-arena-selected': 'fr-arena-tile' });

/** One highlight change as the observer reports it (the DOM-free part, unit-tested in node). */
export interface SelectionChange {
  /** The `data-sfx` value of the nearest marked ancestor, null outside any marked region. */
  readonly region: string | null;
  readonly oldClass: string | null;
  readonly newClass: string | null;
  /** The element is rendered: not inside a `hidden` ancestor, it has a layout box, and neither it nor any ancestor up to its region is
   *  `opacity: 0` / `visibility: hidden`. An invisible element cannot sound. */
  readonly visible: boolean;
  /** WI-5b-R7 ruling 2: the element is a TILE, i.e. a BUTTON rendered directly in its region (what the frozen `<CharacterTile/>` /
   *  `<ArenaTile/>` call sites render). Any other element gaining the class (a ghost span, a nested node) never sounds. */
  readonly tile: boolean;
  /** WI-6b: the fighter the tile names (its frozen `data-fighter-id`, WI-7-R1 #3), null for any other tile (an arena tile, a mystery tile). Optional: absent = none. */
  readonly fighter?: string | null;
}

const tokens = (c: string | null): Set<string> => new Set((c ?? '').split(/\s+/).filter(Boolean));

/**
 * Which cue a batch of highlight changes plays: one cue per VISIBLE tile that GAINED its highlight class (with its own base class) inside a
 * marked region whose name is a frozen cue. Losing the highlight is the other half of the same selection and is silent.
 */
export function cuesForSelection(changes: readonly SelectionChange[]): Array<() => void> {
  const out: Array<() => void> = [];
  for (const c of changes) {
    if (c.region === null || !c.visible || !c.tile) continue;
    const before = tokens(c.oldClass);
    const after = tokens(c.newClass);
    const gained = Object.entries(SELECTION_HIGHLIGHTS).some(([hl, base]) => after.has(hl) && after.has(base) && !before.has(hl));
    if (!gained) continue;
    const play = Object.prototype.hasOwnProperty.call(SFX_CUES, c.region) ? SFX_CUES[c.region] : undefined;
    if (play) {
      out.push(play);
      // WI-6b: a fighter tile gaining the highlight also names the highlighted fighter and sounds ITS select hook (once per selection)
      const fighter = typeof c.fighter === 'string' && c.fighter !== '' ? c.fighter : null;
      if (fighter !== null) {
        out.push(() => {
          noteLocalFighter(fighter);
          playFighterSelect();
        });
      }
    }
  }
  return out;
}

/** The phases the select screen's Back returns to. Leaving the select screen for any OTHER phase is leaving it forward (the confirm). */
export const SELECT_BACK_PHASES: readonly AudioPhase[] = Object.freeze(['mode', 'campaignMap'] as const);

/** WI-6b: which phase transitions CONFIRM the fighter selection: the select screen left forward (its Back goes to SELECT_BACK_PHASES). */
export function confirmsSelection(from: AudioPhase | null, to: AudioPhase): boolean {
  return from === 'charSelect' && to !== 'charSelect' && !SELECT_BACK_PHASES.includes(to);
}

/** WI-6b: the fighter a root's highlighted tile shows (the initial selection is on screen before any highlight CHANGES), null when none. */
export function selectedFighterIn(root: { querySelector(sel: string): { getAttribute(name: string): string | null } | null }): string | null {
  const tile = root.querySelector('.fr-select-tile.fr-select-selected');
  return fighterIdFromTileAttr(tile?.getAttribute(FIGHTER_ID_ATTR) ?? null);
}

/** The slice of a MutationRecord this module reads (so the mapping is node-testable with plain objects). */
export interface RecordLike {
  readonly type: string;
  readonly attributeName: string | null;
  readonly oldValue: string | null;
  readonly target: NodeLike & {
    getAttribute(name: string): string | null;
    closest(selector: string): (NodeLike & { getAttribute(name: string): string | null }) | null;
    getClientRects?(): { readonly length: number };
    readonly tagName?: string;
    /** Element.checkVisibility (Chrome 105+): false when it or an ANCESTOR is display:none / content-visibility hidden, and with these
     *  options also opacity:0 / visibility:hidden anywhere up the tree. Absent elsewhere: the walk below decides alone. */
    checkVisibility?(opts: { opacityProperty: boolean; visibilityProperty: boolean }): boolean;
  };
}

/** The ancestry a record's element exposes (`parentElement`, up to the document root). */
export interface NodeLike {
  readonly parentElement?: NodeLike | null;
}

/** The two computed-style facts that make an element invisible (null = unknown, e.g. without a DOM). */
export type StyleOf = (el: NodeLike) => { readonly opacity: string; readonly visibility: string } | null;

/** WI-5b-R8: below this EFFECTIVE opacity (the product of the element's and every ancestor's computed opacity) a tile is not visible. */
export const MIN_VISIBLE_OPACITY = 0.1;

/**
 * WI-5b-R8 (verifier MAJOR 2): neither `el` nor ANY ancestor up to the document root is `visibility: hidden`, and the effective
 * opacity (the product along that chain) is at least MIN_VISIBLE_OPACITY. Round 7 stopped the walk at the region, so a money-conditioned
 * `opacity: 0` on a wrapper ABOVE the grid hid the tiles while they still ticked (5 of 5, live).
 */
function opaque(el: NodeLike, styleOf: StyleOf): boolean {
  let effective = 1;
  for (let n: NodeLike | null | undefined = el, k = 0; n && k < 256; n = n.parentElement, k += 1) {
    const s = styleOf(n);
    if (!s) continue;
    if (s.visibility === 'hidden') return false;
    const o = Number(s.opacity);
    if (Number.isFinite(o)) effective *= o;
    if (effective < MIN_VISIBLE_OPACITY) return false;
  }
  return true;
}

/** Map observer records to highlight changes: only `class` changes count (an aria-pressed change is not the highlight). */
export function selectionChangesFrom(records: readonly RecordLike[], styleOf: StyleOf = () => null): SelectionChange[] {
  const out: SelectionChange[] = [];
  for (const r of records) {
    if (r.type !== 'attributes' || r.attributeName !== HIGHLIGHT_ATTR) continue;
    const el = r.target;
    const region = el.closest(`[${SFX_ATTR}]`);
    const boxed = el.closest('[hidden]') === null && (typeof el.getClientRects === 'function' ? el.getClientRects().length > 0 : false);
    // the browser's own answer when it has one (ancestors included), AND the walk to the root (the fallback, and the effective opacity)
    const browserSays = typeof el.checkVisibility === 'function' ? el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) : true;
    const visible = boxed && region !== null && browserSays && opaque(el, styleOf);
    // WI-5b-R7: only a BUTTON rendered DIRECTLY in its region is a tile (the frozen call sites render exactly that)
    const tile = region !== null && String(el.tagName ?? '').toUpperCase() === 'BUTTON' && el.parentElement === region;
    const fighter = tile ? fighterIdFromTileAttr(el.getAttribute(FIGHTER_ID_ATTR)) : null;
    out.push({ region: region ? region.getAttribute(SFX_ATTR) : null, oldClass: r.oldValue, newClass: el.getAttribute(HIGHLIGHT_ATTR), visible, tile, fighter });
  }
  return out;
}

/**
 * THE hook. Called once, at the top of FightExperience, as `useGameAudio(toAudioView(ctl))`. Audio must never throw, block or delay
 * the game: every DOM / audio step is guarded, and without a DOM (node, SSR) it does nothing.
 */
export function useGameAudio(view: AudioView): void {
  const selecting = view.phase === 'charSelect';
  // WI-6b confirm: the phase LEAVING the select screen forward. The previous phase lives in a ref; it is updated on every phase change.
  const lastPhase = useRef<AudioPhase | null>(null);
  // Tim 2026-10-12: "Finish it." at most once per round (cleared whenever the phase leaves the round in play)
  const finishCalled = useRef(false);
  useEffect(() => {
    const from = lastPhase.current;
    lastPhase.current = view.phase;
    if (confirmsSelection(from, view.phase)) playFighterConfirm();
    const click = menuCueFor(from, view.phase);
    if (click === 'confirm') playUiConfirm();
    else if (click === 'back') playUiBack();
    if (!ROUND_PLAY_PHASES.includes(view.phase)) finishCalled.current = false;
    if (callsFinishIt(from, view.phase, view.oneHp, finishCalled.current)) {
      finishCalled.current = true;
      playFinishIt();
    }
    // the hype pass (Tim 2026-10-12): the VS screen's slam as it appears (silent unless that slot shipped and is switched on)
    if (view.phase === 'vsIntro' && from !== 'vsIntro') {
      playVsSlam();
      // hud18 2026-10-14: the dry sting under the VS card, scheduled to land with the card's slam-in (viewCues.ts VS_STING_AT_MS)
      playVsSting();
    }
    // the phase change is the trigger; oneHp is read as it stands at that change
  }, [view.phase]);
  // the hype pass: the round the next round banner names, for the provider's round call (announcerState.ts; read when the banner fires)
  useEffect(() => {
    noteRoundCall(view.roundCall);
  }, [view.roundCall]);
  useEffect(() => {
    if (!selecting || typeof MutationObserver === 'undefined' || typeof document === 'undefined' || !document.body) return undefined;
    let observer: MutationObserver | null = null;
    try {
      observer = new MutationObserver((records) => {
        try {
          const styleOf: StyleOf = (el) => {
            try {
              const s = window.getComputedStyle(el as unknown as Element);
              return { opacity: s.opacity, visibility: s.visibility };
            } catch {
              return null;
            }
          };
          for (const play of cuesForSelection(selectionChangesFrom(records as unknown as RecordLike[], styleOf))) play();
        } catch {
          // a broken observer callback never reaches the game
        }
      });
      // ONLY the frozen regions (rule 9 pins them), never the whole document: a selection outside them cannot sound
      for (const region of Array.from(document.querySelectorAll(`[${SFX_ATTR}]`))) {
        observer.observe(region, { subtree: true, attributes: true, attributeFilter: [HIGHLIGHT_ATTR], attributeOldValue: true });
        // the highlight already on screen when the select screen opens is a selection too (no change event names it)
        const initial = selectedFighterIn(region);
        if (initial !== null) noteLocalFighter(initial);
      }
    } catch {
      observer = null;
    }
    return () => {
      try {
        observer?.disconnect();
      } catch {
        // teardown never throws out of an effect cleanup
      }
    };
  }, [selecting]);
}
