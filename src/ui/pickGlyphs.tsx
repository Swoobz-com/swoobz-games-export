// Pick-menu glyphs: clean inline SVG on a 64-unit grid, BLADE style (cream ink on an ink disc), no emoji.
//
// Two families, both built the same way (an ink outline pass under a currentColor fill pass, ink detail lines, an
// "over" part such as the thumb drawn on top with its own outline):
//   - MOVE glyphs, the big one on each disc: what the move DOES. STRIKE = a fist driving forward with speed lines,
//     THROW = a hand that hauls and flings along an arc, BLOCK = a raised guard palm with a ward behind it.
//   - HAND signs (rock / scissors / paper), the small one on the coin: what the move IS in rock-paper-scissors.
// Colour comes only from CSS (`color` = the fill, `--gl-line` = the outline), so a state change never swaps markup.
import type { ReactElement } from 'react';
import type { Move } from '../engine/fightEngine';
import type { HandSignId } from './pickMenuConsts';

interface Spec {
  /** filled, outlined bodies */
  body?: ReactElement;
  /** thick round strokes, each drawn outline-then-fill: [d, width] */
  strokes?: ReadonlyArray<readonly [string, number]>;
  /** ink detail lines on top of the body (finger creases) */
  details?: string;
  /** a part that reads IN FRONT of the body (the thumb), with its own outline */
  over?: ReactElement;
  /** loose marks in the fill colour (speed lines, arrowheads) */
  extra?: ReactElement;
}

const PAPER_BODY = (
  <>
    <rect x="13" y="10" width="8.5" height="27" rx="4.25" transform="rotate(-12 17 37)" />
    <rect x="24" y="5" width="8.5" height="32" rx="4.25" />
    <rect x="35" y="7" width="8.5" height="30" rx="4.25" transform="rotate(9 39 37)" />
    <rect x="45" y="15" width="7.5" height="22" rx="3.75" transform="rotate(20 49 37)" />
    <rect x="15" y="29" width="38" height="20" rx="9" />
    <rect x="21" y="45" width="26" height="13" rx="3" />
  </>
);
const PAPER_THUMB = <rect x="5.5" y="27" width="9" height="20" rx="4.5" transform="rotate(-40 10 37)" />;

const SPECS: Readonly<Record<HandSignId | Move, Spec>> = {
  // ---- hand signs ----
  rock: {
    body: (
      <>
        <rect x="12" y="15" width="10.5" height="20" rx="5.2" />
        <rect x="22.5" y="13" width="10.5" height="21" rx="5.2" />
        <rect x="33" y="14" width="10.5" height="20" rx="5.2" />
        <rect x="43.5" y="18" width="9.5" height="17" rx="4.7" />
        <rect x="12" y="25" width="41" height="22" rx="9" />
        <rect x="19" y="44" width="26" height="14" rx="3" />
      </>
    ),
    details: 'M22.6 18v9 M33 17v9 M43.5 21v8',
    over: <rect x="8.5" y="31.5" width="29" height="9.5" rx="4.75" transform="rotate(-8 23 36)" />,
  },
  scissors: {
    body: (
      <>
        <rect x="16.5" y="3" width="10" height="32" rx="5" transform="rotate(-13 21.5 33)" />
        <rect x="30" y="2" width="10" height="33" rx="5" transform="rotate(12 35 33)" />
        <rect x="36" y="24" width="14" height="11" rx="5.5" />
        <rect x="14" y="28" width="36" height="20" rx="9" />
        <rect x="20" y="44" width="26" height="14" rx="3" />
      </>
    ),
    details: 'M43 25.5v6',
    over: <rect x="19" y="35" width="25" height="9" rx="4.5" transform="rotate(-10 31.5 39.5)" />,
  },
  paper: { body: PAPER_BODY, over: PAPER_THUMB },

  // ---- combat moves ----
  strike: {
    // a fist from the side, wrist cuff trailing, driving right; speed lines behind it, impact ticks in front
    body: (
      <>
        <path d="M4 27 L27 21.5 L27 42.5 L4 38 Z" />
        <rect x="23" y="16" width="31" height="28" rx="9" />
      </>
    ),
    details: 'M41 20.5v19 M42 26.5h10.5 M42 33h11 M42 39h9.5',
    over: <rect x="26" y="12.5" width="21" height="8.5" rx="4.25" transform="rotate(5 36.5 16.75)" />,
    extra: (
      <>
        <path className="pk-gl-cfill" d="M0 13.5 L20 10.5 L20 14.5 Z" />
        <path className="pk-gl-cfill" d="M3 51 L21 46.5 L21 50.5 Z" />
        <path className="pk-gl-cstroke" d="M58 19 L62.5 14.5 M59 30 H64 M58 41 L62.5 45.5" />
      </>
    ),
  },
  throw: {
    // a gripping fist (bottom left) that hauls a big arc up and over; the arrowhead drops on the far side.
    // Keep x > 38 and y > 36 empty: the rock-paper-scissors coin sits there.
    body: (
      <>
        <rect x="3" y="38" width="22" height="19" rx="7.5" />
        <polygon points="40,21 60,21 50,36" />
      </>
    ),
    strokes: [['M13 40 C 9 4, 50 0, 50 24', 7]],
    details: 'M10 44v9 M16 44v9 M22 44v9',
  },
  block: {
    // a heater shield, quartered, with a blow glancing off its top corner
    body: <path d="M30 6 L52 12 V32 C52 46 42 55 30 60 C18 55 8 46 8 32 V12 Z" />,
    details: 'M30 12 V54 M13 30 H47',
    extra: <path className="pk-gl-cstroke" d="M55 3 L62 6 M58 15 L64 16 M50 0 L52 7" />,
  },
};

function GlyphShapes({ spec }: { spec: Spec }): ReactElement {
  const strokes = spec.strokes ?? [];
  return (
    <>
      {spec.body && <g className="pk-gl-out pk-gl-out-5">{spec.body}</g>}
      {strokes.map(([d, w]) => (
        <path key={`o${d}`} className="pk-gl-sout" d={d} strokeWidth={w + 5} />
      ))}
      {spec.body && <g className="pk-gl-cfill">{spec.body}</g>}
      {strokes.map(([d, w]) => (
        <path key={`f${d}`} className="pk-gl-sfill" d={d} strokeWidth={w} />
      ))}
      {spec.details && <path className="pk-gl-det" d={spec.details} />}
      {spec.over && <g className="pk-gl-out pk-gl-out-3">{spec.over}</g>}
      {spec.over && <g className="pk-gl-cfill">{spec.over}</g>}
      {spec.extra}
    </>
  );
}

function Glyph({ id, className }: { id: HandSignId | Move; className?: string }): ReactElement {
  return (
    <svg className={`pk-gl ${className ?? ''}`} viewBox="0 0 64 64" aria-hidden="true" focusable="false">
      <GlyphShapes spec={SPECS[id]} />
    </svg>
  );
}

/** The big glyph: what the move does. Also the reveal plate's icon, so the two always agree. */
export function MoveGlyph({ move, className }: { move: Move; className?: string }): ReactElement {
  return <Glyph id={move} className={className} />;
}

/** The small glyph: the rock / scissors / paper hand sign. */
export function HandSign({ sign, className }: { sign: HandSignId; className?: string }): ReactElement {
  return <Glyph id={sign} className={className} />;
}
