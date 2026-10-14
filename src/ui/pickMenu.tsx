// THE PICK MENU (concept C of the 2026-10-14 pick-menu preview, with Tim's change: the big glyph is the COMBAT MOVE).
//
// Three round ink discs with a gold rim, the move name under each. The glyph on the disc is the move (punch, throw,
// guard); a gold coin on the disc's rim carries the rock / scissors / paper hand sign, and the word ROCK / SCISSORS /
// PAPER sits under the move name, so a new player reads "this is a strike" AND "this is rock" at a glance.
//
// COUNTER LIGHT: hovering a disc (mouse), focusing it (keyboard) or holding it (touch) lights the other two with what
// that move does against them: "LOSES TO STRIKE" over the disc STRIKE beats (gold, good for you), "BEATS STRIKE" over
// the disc that beats it (red). Each tag is a sentence about the disc it sits on, so it can never be read as a
// neighbour's label. THE PREVIEW IS DISPLAY-ONLY: it changes no state the provider can see. The pick commits exactly
// as before, on the button's click (a touch-hold commits on RELEASE, never on press), and the 1/2/3 keys are
// unchanged in FightExperience.
//
// RG-C5: no prop here carries a stake, streak, multiplier or result; every timing is PICK_MS (pickMenuConsts.ts).
import { useState } from 'react';
import type { CSSProperties, PointerEvent as ReactPointerEvent, ReactElement } from 'react';
import type { Move } from '../engine/fightEngine';
import { CLOCK_DANGER_SECONDS } from './bladeAssets';
import { HandSign, MoveGlyph } from './pickGlyphs';
import { PICK_CSS_VARS, PICK_LABEL, PICK_ORDER, PICK_RPS, PICK_TIP, pickAria, relationTag } from './pickMenuConsts';

/** The move glyph with its rock-paper-scissors coin. Shared by the pick discs and the reveal plate, so the two never
 *  disagree. `coin` is off only where there is no room for it. */
export function MoveIcon({ move, coin = true }: { move: Move; coin?: boolean }): ReactElement {
  return (
    <span className="pk-icon">
      <MoveGlyph move={move} className="pk-icon-gl" />
      {coin && (
        <span className="pk-coin" aria-hidden="true">
          <HandSign sign={PICK_RPS[move].sign} className="pk-coin-gl" />
        </span>
      )}
    </span>
  );
}

export interface PickMenuProps {
  /** the player's pick is locked in (the buttons are disabled) */
  locked: boolean;
  /** which move is locked, when one is */
  chosen: Move | null;
  onPick: (m: Move) => void;
  /** whole seconds left on the shot clock */
  shotClockSeconds: number;
  /** a human is on the other end and has not answered yet (friend mode, opponent still connected) */
  waitingForOpponent: boolean;
}

function statusLine(state: 'idle' | 'locked' | 'low', waitingForOpponent: boolean): ReactElement {
  if (state === 'locked') {
    return waitingForOpponent ? (
      <>
        LOCKED IN · WAITING FOR OPPONENT
        <span className="pk-dot">.</span>
        <span className="pk-dot">.</span>
        <span className="pk-dot">.</span>
      </>
    ) : (
      <>LOCKED IN</>
    );
  }
  if (state === 'low') return <>RANDOM PICK AT 0</>;
  return (
    <>
      <span className="pk-hint-ptr">HOVER A MOVE TO SEE WHAT IT BEATS</span>
      <span className="pk-hint-touch">HOLD A MOVE TO SEE WHAT IT BEATS</span>
    </>
  );
}

export function PickMenu({ locked, chosen, onPick, shotClockSeconds, waitingForOpponent }: PickMenuProps): ReactElement {
  const [held, setHeld] = useState<Move | null>(null);
  // A locked menu previews nothing, whatever the pointer or the focus still says.
  const preview = locked ? null : held;
  const state: 'idle' | 'locked' | 'low' = locked ? 'locked' : shotClockSeconds <= CLOCK_DANGER_SECONDS ? 'low' : 'idle';
  const release = (m: Move): void => setHeld((cur) => (cur === m ? null : cur));

  return (
    <div className="fr-pickbar" style={PICK_CSS_VARS as CSSProperties}>
      <div className="pk" data-state={state} data-preview={preview ?? undefined}>
        <div className="pk-status" aria-live="polite">
          {statusLine(state, waitingForOpponent)}
        </div>
        <div className="pk-row" role="group" aria-label="Pick your move">
          {PICK_ORDER.map((m) => {
            const isChosen = locked && chosen === m;
            const tag = preview ? relationTag(preview, m) : null;
            const cls = ['pk-btn', `t-${m}`, isChosen ? 'chosen' : '', tag ? `rel-${tag.kind}` : ''].filter(Boolean).join(' ');
            return (
              <button
                key={m}
                type="button"
                className={cls}
                data-move={m}
                disabled={locked}
                onClick={() => onPick(m)}
                title={`${PICK_LABEL[m]} = ${PICK_RPS[m].name} · ${PICK_TIP[m]}`}
                aria-label={pickAria(m)}
                // Display-only preview. Mouse: hover. Touch / pen: while held. Keyboard: focus-visible.
                onPointerEnter={(e: ReactPointerEvent) => {
                  if (e.pointerType === 'mouse') setHeld(m);
                }}
                onPointerLeave={(e: ReactPointerEvent) => {
                  if (e.pointerType === 'mouse') release(m);
                }}
                onPointerDown={(e: ReactPointerEvent) => {
                  if (e.pointerType !== 'mouse') setHeld(m);
                }}
                onPointerUp={(e: ReactPointerEvent) => {
                  if (e.pointerType !== 'mouse') release(m);
                }}
                onPointerCancel={() => release(m)}
                onFocus={(e) => {
                  if (e.currentTarget.matches(':focus-visible')) setHeld(m);
                }}
                onBlur={() => release(m)}
              >
                {tag && (
                  <span className={`pk-tag k-${tag.kind}`} aria-hidden="true">
                    <span className="pk-tag-verb">{tag.verb}</span>
                    {tag.subject && <span className="pk-tag-subj">{tag.subject}</span>}
                  </span>
                )}
                <span className="pk-lift">
                  <span className="pk-disc">
                    <span className="pk-layer pk-rel-win" />
                    <span className="pk-layer pk-rel-lose" />
                    <span className="pk-layer pk-cool" />
                    <span className="pk-layer pk-ring" />
                    <span className="pk-layer pk-hot" />
                    <span className="pk-layer pk-em" />
                    <span className="pk-layer pk-face" />
                    <MoveIcon move={m} />
                  </span>
                  <span className="pk-namebg" />
                  <span className="pk-name">{PICK_LABEL[m]}</span>
                  <span className="pk-rps">{PICK_RPS[m].name}</span>
                  {isChosen && <span className="pk-seal">LOCKED</span>}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
