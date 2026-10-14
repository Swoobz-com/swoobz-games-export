// THE BLADE HUD: the one-shot effects, ported from the approved round-5 preview (hud5/blade-comic).
// A hit snaps a segment, a ward absorbs, a K.O. washes the side in ink. Only transform, opacity, clip-path
// and (on the small portrait) filter animate. Every duration is a BLADE_MS module const; nothing here reads
// a value (RG-C5).
//
// DECLARATIVE: every effect node is JSX that React mounts and unmounts. The only imperative call is
// Element.animate (WAAPI) on a node React rendered. There is no attribute, class or style write from
// script anywhere in src/ui (the G5 diff guard pins that for the whole folder).
//
// Reduced motion: `anim` turns every keyframe list into a plain opacity fade to its END state
// (BLADE_MS.RM_FADE, a single fade, never a flash train). No slam, no fall, no shake.
import { useEffect, useRef } from 'react';
import { BLADE_MS, BLADE_URL } from './bladeAssets';

/** The K.O. tide waits this long (ms) after it mounts before it slides in (fix1 MINOR-4: was an inline literal, same value). A module const (RG-C5). */
export const TIDE_DELAY_MS = 160;
/** The portrait burn (the ash wipe and the ember) starts this long (ms) after the burn is asked for; the dead state waits for it too (bladeHud.tsx). Same value as before, now named. */
export const BURN_DELAY_MS = 200;

interface AnimOpts {
  ease?: string;
  delay?: number;
  fill?: FillMode;
}

/** Run keyframes on `el`. Resolves when finished (or cancelled): never rejects. */
export function anim(el: Element | null | undefined, kf: Keyframe[], ms: number, reduced: boolean, o: AnimOpts = {}): Promise<void> {
  if (!el || typeof el.animate !== 'function') return Promise.resolve();
  if (reduced) {
    const end = kf[kf.length - 1].opacity;
    if (end === undefined || end === null) return Promise.resolve();
    const start = kf[0].opacity ?? getComputedStyle(el).opacity;
    return el
      .animate([{ opacity: start }, { opacity: end }], { duration: BLADE_MS.RM_FADE, delay: o.delay ?? 0, fill: o.fill ?? 'forwards' })
      .finished.then(() => undefined, () => undefined);
  }
  return el
    .animate(kf, { duration: ms, easing: o.ease ?? 'cubic-bezier(.2,.7,.2,1)', delay: o.delay ?? 0, fill: o.fill ?? 'forwards' })
    .finished.then(() => undefined, () => undefined);
}

/** A node's own transform box, so a scale / rotate animates about its centre (SVG). */
const FILL_BOX = { transformBox: 'fill-box', transformOrigin: 'center' } as const;

// ---- a hit ---------------------------------------------------------------------------------------------
export interface HitGeom {
  /** Segment start x, its top / bottom y at that x, and the slash x (all in blade viewBox units). */
  ax: number;
  ay: number;
  yt: number;
  cx: number;
}

/** The crack drawn ON the broken segment (rendered inside that segment's <g>, so it falls with it). */
export function CrackPath({ g, reduced }: { g: HitGeom; reduced: boolean }): JSX.Element {
  const ref = useRef<SVGPathElement>(null);
  useEffect(() => {
    if (!reduced) void ref.current?.animate([{ strokeDashoffset: 80 }, { strokeDashoffset: 0 }], { duration: BLADE_MS.CRACK, easing: 'linear', fill: 'forwards' });
  }, [reduced]);
  const { ax, ay, yt } = g;
  return (
    <path
      ref={ref}
      className="crack"
      d={`M${ax + 2},${yt} L${ax + 9},${yt + 9} L${ax + 3},${yt + 15} L${ax + 11},${ay - 6} L${ax + 4},${ay}`}
      stroke="#07080c"
      strokeWidth="2.4"
      fill="none"
      strokeDasharray="80"
      strokeDashoffset={reduced ? 0 : 80}
    />
  );
}

/** Slash flash, ink-red splash, a drop and steel shards at the break (children of the blade's <g className="fxl">). */
export function HitFx({ g, reduced }: { g: HitGeom; reduced: boolean }): JSX.Element {
  const glow = useRef<SVGLineElement>(null);
  const slash = useRef<SVGLineElement>(null);
  const red = useRef<SVGImageElement>(null);
  const drop = useRef<SVGEllipseElement>(null);
  const shards = useRef<SVGGElement>(null);
  useEffect(() => {
    for (const e of [glow.current, slash.current]) void anim(e, [{ opacity: 1 }, { opacity: 1, offset: 0.4 }, { opacity: 0 }], BLADE_MS.SLASH * 3, reduced);
    if (reduced) return;
    void anim(red.current, [{ opacity: 0, transform: 'scale(.3)' }, { opacity: 0.95, transform: 'scale(1)', offset: 0.14 }, { opacity: 0.8, transform: 'scale(1.05)', offset: 0.6 }, { opacity: 0, transform: 'scale(1.1)' }], BLADE_MS.BLOOD, reduced);
    void anim(drop.current, [{ transform: 'translateY(0)', opacity: 1 }, { transform: 'translateY(26px) scaleY(1.5)', opacity: 1, offset: 0.7 }, { transform: 'translateY(40px) scaleY(1.7)', opacity: 0 }], BLADE_MS.BLOOD, reduced, { ease: 'cubic-bezier(.5,0,.9,.6)' });
    Array.from(shards.current?.children ?? []).forEach((sh, q) => void anim(sh, [{ transform: 'translate(0,0) rotate(0)', opacity: 1 }, { transform: `translate(${10 + q * 16}px, ${70 + q * 30}px) rotate(${150 + q * 80}deg)`, opacity: 0 }], BLADE_MS.FALL * 0.8, reduced, { ease: 'cubic-bezier(.3,0,.8,.5)', delay: BLADE_MS.CRACK }));
  }, [reduced]);
  const { ax, ay, cx } = g;
  return (
    <>
      <line ref={glow} x1={cx - 34} y1={-26} x2={cx + 34} y2={104} stroke="#bff6fb" strokeOpacity=".45" strokeWidth="18" strokeLinecap="round" />
      <line ref={slash} x1={cx - 34} y1={-26} x2={cx + 34} y2={104} stroke="#fff" strokeWidth="5" strokeLinecap="round" />
      {!reduced && (
        <>
          <image ref={red} href={BLADE_URL.splash} x={ax - 95} y={ay - 110} width="190" height="190" filter="url(#frToRed)" opacity="0" style={FILL_BOX} />
          <ellipse ref={drop} cx={ax + 1} cy={ay} rx="4.5" ry="5.5" fill="#ff4135" />
          <g ref={shards}>
            {[0, 1, 2].map((q) => (
              <polygon key={q} points={`${ax},${ay - 8} ${ax + 9},${ay - 4} ${ax + 3},${ay + 3}`} fill="#dfe8f0" />
            ))}
          </g>
        </>
      )}
    </>
  );
}

/** The broken tip falls through the arena. `g` is the React-rendered segment <g>. */
export function fallSegment(g: Element | null | undefined, reduced: boolean): Promise<void> {
  return anim(
    g,
    [
      { transform: 'translate(0,0) rotate(0)', opacity: 1 },
      { transform: 'translate(10px,-16px) rotate(-7deg)', opacity: 1, offset: 0.14, easing: 'cubic-bezier(.45,0,.9,.55)' },
      { transform: 'translate(40px, 240px) rotate(28deg)', opacity: 1, offset: 0.82 },
      { transform: 'translate(44px, 280px) rotate(30deg)', opacity: 0 },
    ],
    BLADE_MS.FALL,
    reduced,
    { ease: 'cubic-bezier(.2,.6,.4,1)' },
  );
}

/** The portrait flinches and the red stain pulses to its new level (a small filter + transform animation on one 18-unit tile). */
export function flinchPortrait(paint: HTMLElement | null, side: 'p1' | 'p2', hpBefore: number, total: number): void {
  if (!paint) return;
  const dir = side === 'p1' ? -0.5 : 0.5;
  paint.animate(
    [{ transform: 'translate(0,0)', filter: 'brightness(1)' }, { transform: `translate(${dir}%, 0)`, filter: 'brightness(.45) sepia(1) saturate(4) hue-rotate(-30deg)', offset: 0.15 }, { transform: 'translate(0,0)', filter: 'brightness(1)' }],
    { duration: BLADE_MS.FLINCH, easing: 'cubic-bezier(.2,.7,.2,1)' },
  );
  const before = ((total - hpBefore) / total) * 0.62;
  const after = ((total - hpBefore + 1) / total) * 0.62;
  paint.querySelector('.stain')?.animate([{ opacity: before }, { opacity: 1, offset: 0.25 }, { opacity: after }], { duration: BLADE_MS.FLINCH * 2, easing: 'cubic-bezier(.2,.7,.2,1)' });
}

// ---- a ward absorbs --------------------------------------------------------------------------------------
/** A gold ripple crosses the blade and a flash runs along it. The ring itself falls in CSS; the coat flash is BladeSide's. */
export function AbsorbFx({ ringIndex }: { ringIndex: number }): JSX.Element {
  const rip = useRef<SVGEllipseElement>(null);
  const gl = useRef<SVGLineElement>(null);
  useEffect(() => {
    void anim(rip.current, [{ transform: 'scale(1)', opacity: 1 }, { transform: 'scale(9,2.4)', opacity: 0 }], BLADE_MS.ABSORB_RIPPLE, false);
    void anim(gl.current, [{ opacity: 1 }, { opacity: 1, offset: 0.4 }, { opacity: 0 }], 330, false);
  }, []);
  const cx = 222 + ringIndex * 22 + 7;
  const gx = cx + 23;
  return (
    <>
      <ellipse ref={rip} cx={cx} cy={48} rx="10" ry="30" fill="none" stroke="#ffc83d" strokeWidth="5" style={FILL_BOX} />
      <line ref={gl} x1={gx - 30} y1={-20} x2={gx + 30} y2={100} stroke="#fff1bf" strokeWidth="6" strokeLinecap="round" />
    </>
  );
}

// ---- a K.O. ------------------------------------------------------------------------------------------------
/** The ink tide that washes the loser's half of the HUD (child of the HUD's fx host). Stays until the next round. */
export function Tide({ side, reduced }: { side: 'p1' | 'p2'; reduced: boolean }): JSX.Element {
  const ref = useRef<HTMLDivElement>(null);
  const right = side === 'p2';
  useEffect(() => {
    if (reduced) {
      // reduced motion: the tide only fades in (a single opacity change), no slide
      void ref.current?.animate([{ opacity: 0 }, { opacity: 0.9 }], { duration: BLADE_MS.RM_FADE, delay: TIDE_DELAY_MS, fill: 'both' });
      return;
    }
    void anim(
      ref.current,
      right
        ? [{ transform: 'scaleX(-1) translateX(-105%)', opacity: 0.9 }, { transform: 'scaleX(-1) translateX(0)', opacity: 0.9 }]
        : [{ transform: 'translateX(-105%)', opacity: 0.9 }, { transform: 'translateX(0)', opacity: 0.9 }],
      BLADE_MS.TIDE,
      reduced,
      { ease: 'cubic-bezier(.15,.6,.3,1)', delay: TIDE_DELAY_MS },
    );
  }, [right, reduced]);
  // before its first keyframe the tide must not show: opacity 0 until the animation fills it in
  return <div ref={ref} className="a-tide" style={{ opacity: 0, ...(right ? { left: '53%', transform: 'scaleX(-1)' } : { right: '53%' }) }} />;
}

/** The portrait burns to ash and an ember climbs it (clip-path + opacity + bottom of the ember). */
export function burnPortrait(paint: HTMLElement | null, reduced: boolean): void {
  if (!paint || reduced) return; // reduced: the static 'dead' state (a JSX style) is the whole effect
  paint.querySelector('.ash')?.animate([{ clipPath: 'inset(100% 0 0 0)' }, { clipPath: 'inset(0 0 0 0)' }], { duration: BLADE_MS.BURN, easing: 'linear', delay: BURN_DELAY_MS, fill: 'forwards' });
  paint.querySelector('.ember')?.animate([{ bottom: '0%', opacity: 1 }, { bottom: '96%', opacity: 1, offset: 0.95 }, { bottom: '100%', opacity: 0 }], { duration: BLADE_MS.BURN, easing: 'linear', delay: BURN_DELAY_MS });
}

/** A new round: cancel what a K.O. left running on the portrait. */
export function clearBurn(paint: HTMLElement | null): void {
  paint?.querySelector('.ash')?.getAnimations().forEach((x) => x.cancel());
}

/** The blade is painted back in left to right (a round start). Clip-path only. */
export function playRepaint(el: Element | null, reduced: boolean): Promise<void> {
  if (!el) return Promise.resolve();
  if (reduced) return anim(el, [{ opacity: 0 }, { opacity: 1 }], BLADE_MS.RM_FADE, reduced, { fill: 'none' });
  return anim(el, [{ clipPath: 'inset(-40% 100% -40% 0)' }, { clipPath: 'inset(-40% 0% -40% 0)' }], BLADE_MS.REPAINT, reduced, { ease: 'cubic-bezier(.4,0,.2,1)', fill: 'none' });
}
