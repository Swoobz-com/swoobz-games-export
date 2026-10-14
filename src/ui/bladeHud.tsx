// THE BLADE: the in-fight HUD (round-5 preview, concept A of round 3). Replaces the old lacquer plates.
//
//   health  = a katana. One length of steel per HP; a hit cracks the tip off and it falls and bleeds.
//   portrait = a living sumi painting: it flinches, stains red as health goes, burns to ash on a K.O.
//   clock   = an incense stick burning down over a bowl; the ember goes red at 2 s.
//   rounds  = cinnabar seals stamped into a tally. Wards (campaign shield nodes) = gold rings on the blade.
//
// PRESENTATION ONLY. This file reads numbers the provider already decided (hp, wins, shield pips, the
// shot-clock second) and never decides a thing. RG-C5: it looks and moves identically whatever the
// stake, streak or multiplier; the payout line is plain text and is never animated; every timing is a
// BLADE_MS module const (bladeAssets.ts).
//
// TIMING: the engine drops hp at the START of a resolve, ~1 s before the blow lands on screen. The
// parent therefore passes `deferHp` (true until the final contact beat of the exchange) and `deferWins`
// (true for the whole resolve), and each side keeps showing its last state until they release: the
// blade breaks when the blow lands, the seal stamps once the round-end banner has been read (BLADE_MS.SEAL_AFTER_BANNER).
import { useEffect, useId, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { BLADE_MS, BLADE_URL, BLADE_VARS, BLADE_WIDTH_SW, CLOCK_DANGER_SECONDS, CLOCK_SECONDS, ensureBladeFont } from './bladeAssets';
import { AbsorbFx, BURN_DELAY_MS, CrackPath, HitFx, Tide, anim, burnPortrait, clearBurn, fallSegment, flinchPortrait, playRepaint } from './bladeFx';
import type { HitGeom } from './bladeFx';
import { SealFlight } from './sealFlight';
import { sealMayFly } from './sealFlightConsts';

/** A request from one side to draw the big seal's flight in the HUD root's fly layer (an ordinary child of the HUD, never a portal: diff-guard rule 9). */
export interface FlightReq {
  getSlot: () => Element | null;
  onLand: () => void;
  onDone: () => void;
}

export interface BladeSideData {
  name: string;
  /** Square frontal bust (the -pfp plate). Never mirrored: see the medallion doctrine in FightExperience. */
  portrait: string;
  hp: number;
  /** Segment count: 3, or 3 + the buffer on a campaign bulk / guard bar. */
  total: number;
  wins: number;
  winsNeeded: number;
  /** Campaign shield node: the absorb buffer as gold rings on the blade. */
  shield: { remaining: number; total: number; key: number } | null;
  /** Extra blade length in stage widths for a longer bulk / guard bar: `center` grows the tip toward the clock,
   *  `outer` pushes the hilt toward the stage edge. Both 0 for a normal bar. */
  reach: { center: number; outer: number };
}

// ---- the blade drawing ----------------------------------------------------------------------------
const X0 = 214;
const X1_BASE = 992;

interface Geo {
  x1: number;
  vbw: number;
  top: (x: number) => number;
  bot: (x: number) => number;
}
function geo(reachSw: number): Geo {
  const ext = Math.round((reachSw / BLADE_WIDTH_SW) * 1000); // reachSw = total extra length in stage widths
  const x1 = X1_BASE + ext;
  return {
    x1,
    vbw: 1000 + ext,
    top: (x) => 18 - 6 * ((x - X0) / (x1 - X0)) ** 2,
    bot: (x) => 58 - 10 * ((x - X0) / (x1 - X0)) ** 2,
  };
}

/** Where segment `i` starts, in blade viewBox units, for the break effects (the same numbers BladeSvg draws from). */
function segGeom(i: number, total: number, reachSw: number): HitGeom {
  const { x1, top, bot } = geo(reachSw);
  const a = X0 + ((x1 - X0) * i) / total + (i ? 3 : 0);
  const b = X0 + ((x1 - X0) * (i + 1)) / total - (i < total - 1 ? 3 : 0);
  return { ax: a, ay: bot(a), yt: top(a), cx: a + (b - a) * 0.45 };
}

function BladeSvg({
  hp,
  total,
  reachSw,
  tall,
  coat,
  uid,
  crackIdx,
  reduced,
  fx,
}: {
  hp: number;
  total: number;
  reachSw: number;
  tall: boolean;
  coat: boolean;
  uid: string;
  /** The segment that is breaking right now (it carries the crack and falls), or null. */
  crackIdx: number | null;
  reduced: boolean;
  /** The break / absorb effect nodes, drawn in the blade's top layer. */
  fx: ReactNode;
}): JSX.Element {
  const { x1, vbw, top, bot } = geo(reachSw);
  const segs: JSX.Element[] = [];
  const ghosts: JSX.Element[] = [];
  const clips: JSX.Element[] = [];
  for (let i = 0; i < total; i++) {
    const a = X0 + ((x1 - X0) * i) / total + (i ? 3 : 0);
    const b = X0 + ((x1 - X0) * (i + 1)) / total - (i < total - 1 ? 3 : 0);
    const tip = i === total - 1;
    const xs = [0, 0.33, 0.66, 1].map((t) => a + (tip ? b - 16 - a : b - a) * t);
    let d = `M${a},${top(a)} ` + xs.slice(1).map((x) => `L${x.toFixed(1)},${top(x).toFixed(1)}`).join(' ');
    if (tip) d += ` L${b},${(top(b) + 6).toFixed(1)} L${b - 40},${(bot(b - 40) - 1).toFixed(1)}`;
    const back = [1, 0.66, 0.33, 0].map((t) => a + ((tip ? b - 40 : b) - a) * t);
    d += ' ' + back.map((x) => `L${x.toFixed(1)},${bot(x).toFixed(1)}`).join(' ') + ' Z';
    if (i < hp) {
      const hamon = back
        .slice()
        .reverse()
        .map((x, k) => `${k ? 'L' : 'M'}${x.toFixed(1)},${(bot(x) - 10 + (k % 2 ? 3.5 : -2.5)).toFixed(1)}`)
        .join(' ');
      const edge = back
        .slice()
        .reverse()
        .map((x, k) => `${k ? 'L' : 'M'}${x.toFixed(1)},${(bot(x) - 0.8).toFixed(1)}`)
        .join(' ');
      segs.push(
        <g key={i} className="seg" data-i={i}>
          <path d={d} fill="url(#frSteelPat)" />
          <path d={d} fill="url(#frSteelShade)" />
          <path d={hamon} fill="none" stroke="#fff" strokeOpacity=".6" strokeWidth="2" />
          <path d={edge} fill="none" stroke="#29e6ff" strokeOpacity=".35" strokeWidth="9" />
          <path d={edge} fill="none" stroke="#bff6fb" strokeWidth="3.2" />
          <path d={d} fill="none" stroke="#07080c" strokeOpacity=".7" strokeWidth="1" />
          {tip && <path d={`M${b - 40},${bot(b - 40)} L${b - 38},${top(b - 40) + 1}`} stroke="#fff" strokeOpacity=".5" strokeWidth="1" />}
          {crackIdx === i && <CrackPath g={segGeom(i, total, reachSw)} reduced={reduced} />}
        </g>,
      );
      clips.push(<path key={i} d={d} />);
    } else {
      ghosts.push(<path key={i} d={d} fill="rgba(7,8,12,.35)" stroke="rgba(242,243,239,.3)" strokeWidth="1.3" strokeDasharray="5 4" />);
    }
  }
  const lastA = X0 + ((x1 - X0) * hp) / total - 3;
  return (
    <svg className="a-blade" viewBox={`0 0 ${vbw} 80`} aria-hidden="true">
      <clipPath id={`bc${uid}`}>{clips}</clipPath>
      <rect x="6" y="24" width="146" height="30" rx="7" fill="url(#frIto)" stroke="#07080c" strokeWidth="1.5" />
      <rect x="0" y="22" width="12" height="34" rx="3" fill="url(#frGoldG)" />
      <ellipse cx="170" cy="39" rx="15" ry={tall ? 38 : 34} fill="#15120d" stroke="url(#frGoldG)" strokeWidth="5" />
      <rect x="186" y={top(214) - 2} width="30" height={bot(214) - top(214) + 4} rx="2" fill="url(#frGoldG)" />
      {ghosts}
      <g className="segs">{segs}</g>
      {coat && (
        <g className="coat" clipPath={`url(#bc${uid})`} opacity=".26">
          <rect x="0" y="0" width="1000" height="80" fill="url(#frGoldG)" />
          <path d="M260,36 L330,28 L360,42 L470,30 L520,46 L640,30 L700,40 L820,28" stroke="#fff1bf" strokeWidth="2" fill="none" opacity=".9" />
        </g>
      )}
      <g clipPath={`url(#bc${uid})`}>
        <rect className="glint" x="-260" y="0" width="90" height="80" fill="url(#frGlintG)" transform="skewX(-25)" opacity=".75" />
      </g>
      {hp === 1 && <ellipse className="heat" cx={lastA} cy={(top(lastA) + bot(lastA)) / 2} rx="30" ry="34" fill="url(#frHeatG)" />}
      <g className="fxl">{fx}</g>
    </svg>
  );
}

// ---- one side --------------------------------------------------------------------------------------
type KoPhase = 'none' | 'burning' | 'dead';
interface Live {
  hp: number;
  wins: number;
  sh: number;
}

function BladeSide(props: {
  side: 'p1' | 'p2';
  data: BladeSideData;
  deferHp: boolean;
  deferWins: boolean;
  reduced: boolean;
  /** Raise / drop this side's K.O. ink tide (rendered by the HUD root, which owns the full-stage fx layer). */
  onTide: (side: 'p1' | 'p2', on: boolean) => void;
  /** false = the warm-up mount (stake / match-start screens): fully built and painted, but not announced and not marked. */
  visible: boolean;
  /** The provider is in its round-end phase: the one phase in which a won seal may fly in (the match-end screen has no HUD). */
  roundEnd: boolean;
  /** Ask the HUD root to draw (req) or stop drawing (null) the big seal's flight in its fly layer. */
  onFlight: (req: FlightReq | null) => void;
}): JSX.Element {
  const { side, data, deferHp, deferWins, reduced, onTide, visible, roundEnd, onFlight } = props;
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const svgHost = useRef<HTMLDivElement>(null);
  const paintRef = useRef<HTMLDivElement>(null);
  const shRemaining = data.shield ? data.shield.remaining : 0;

  // What the side SHOWS: the props, except while the parent defers (then the last shown state stays).
  const [live, setLive] = useState<Live>({ hp: data.hp, wins: data.wins, sh: shRemaining });
  // Round-end order (Tim 2026-10-13: the seal flew into the tally BEFORE the round win was announced): the wins stay held for the whole resolve
  // AND for BLADE_MS.SEAL_AFTER_BANNER into the round-end phase, so the sequence reads K.O. card, round-end banner, then the seal stamps.
  const [sealHold, setSealHold] = useState(false);
  if (deferWins && !sealHold) setSealHold(true);
  // THE BIG SEAL (Tim 2026-10-14): when a round win is waiting, the seal does not just stamp into the tally: a big one slams in at the centre, rests
  // and flies to the winner's next empty slot (SealFlight), and the small seal lands where it arrives. The wins stay held for the whole flight.
  const [flying, setFlying] = useState(false);
  const flyOk = useRef(false);
  flyOk.current = sealMayFly(visible, roundEnd, true, data.wins > live.wins);
  const flown = useRef(false);
  useEffect(() => {
    if (deferWins || !sealHold || flying) return undefined;
    const t = setTimeout(() => {
      if (flyOk.current) setFlying(true);
      else setSealHold(false);
    }, BLADE_MS.SEAL_AFTER_BANNER);
    return () => clearTimeout(t);
  }, [deferWins, sealHold, flying]);
  // the round end is over before the seal could land (it cannot with the module consts; this is the net): the small seal stamps as before
  useEffect(() => {
    if (flying && !roundEnd) {
      setFlying(false);
      setSealHold(false);
    }
  }, [flying, roundEnd]);
  const sealsRef = useRef<HTMLDivElement>(null);
  // the flight is drawn by the HUD root (one fly layer for both sides); this side asks for it and is told when the seal has landed and when it is gone
  useEffect(() => {
    if (!flying) return undefined;
    const idx = live.wins;
    onFlight({
      getSlot: () => sealsRef.current?.children[idx] ?? null,
      onLand: () => {
        flown.current = true;
        setSealHold(false);
      },
      onDone: () => setFlying(false),
    });
    return () => onFlight(null);
    // one request per flight
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flying]);
  const want: Live = { hp: deferHp ? live.hp : data.hp, sh: deferHp ? live.sh : shRemaining, wins: deferWins || sealHold ? live.wins : data.wins };
  if (want.hp !== live.hp || want.sh !== live.sh || want.wins !== live.wins) setLive(want);

  // A drop in hp or in wards keeps the old drawing alive while the broken piece falls.
  const [seen, setSeen] = useState<Live>(live);
  const [holdHp, setHoldHp] = useState<number | null>(null);
  const [holdSh, setHoldSh] = useState<number | null>(null);
  const [warded, setWarded] = useState(false);
  if (seen !== live) {
    setSeen(live);
    if (live.hp < seen.hp) setHoldHp(seen.hp);
    else if (live.hp > seen.hp) setHoldHp(null);
    if (live.sh < seen.sh) setHoldSh(seen.sh);
    else if (live.sh > seen.sh) setHoldSh(null);
  }
  const shownHp = holdHp ?? live.hp;
  const shownSh = holdSh ?? live.sh;

  // hit: the crack, slash, bleed and shards are JSX (BladeSvg's fx layer); here the tip falls, the portrait flinches, and the
  // hold is released once the tip has fallen
  useEffect(() => {
    if (holdHp === null) return undefined;
    if (!reduced) flinchPortrait(paintRef.current, side, holdHp, data.total);
    const g = svgHost.current?.querySelector(`g.seg[data-i="${holdHp - 1}"]`);
    const tFall = setTimeout(() => void fallSegment(g, reduced), reduced ? 0 : BLADE_MS.CRACK);
    const tEnd = setTimeout(() => setHoldHp(null), reduced ? BLADE_MS.RM_FADE : BLADE_MS.CRACK + BLADE_MS.FALL);
    return () => {
      clearTimeout(tFall);
      clearTimeout(tEnd);
    };
    // data.total and reduced are stable for the life of one hit
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [holdHp]);

  // ward absorb: the highest ring falls (CSS), a gold ripple crosses the blade (AbsorbFx), the coat brightens, the cap reads WARDED
  useEffect(() => {
    if (holdSh === null) return undefined;
    if (!reduced) void anim(svgHost.current?.querySelector('g.coat'), [{ opacity: 0.26 }, { opacity: 0.85, offset: 0.2 }, { opacity: 0.26 }], 600, reduced, { fill: 'none' });
    setWarded(true);
    const t1 = setTimeout(() => setHoldSh(null), reduced ? BLADE_MS.RM_FADE : BLADE_MS.ABSORB_RING);
    return () => clearTimeout(t1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [holdSh]);
  // WARDED reads for WARDED_CAP, in its OWN effect: it used to share the cleanup above, and holdSh dropping back to null at ABSORB_RING (820 ms)
  // cleared the WARDED_CAP (1100 ms) timer before it fired, so the cap read WARDED for the rest of the round (seen 2026-10-14 under FINISH HIM on
  // the shield node, where it must read ONE CUT LEFT).
  useEffect(() => {
    if (!warded) return undefined;
    const t = setTimeout(() => setWarded(false), BLADE_MS.WARDED_CAP);
    return () => clearTimeout(t);
  }, [warded]);

  // K.O.: once the last piece has fallen the ink tide washes in and the portrait burns to ash
  const [ko, setKo] = useState<KoPhase>('none');
  const koRef = useRef<KoPhase>('none');
  useEffect(() => {
    const set = (v: KoPhase) => {
      koRef.current = v;
      setKo(v);
    };
    if (live.hp > 0) {
      if (koRef.current !== 'none') {
        clearBurn(paintRef.current);
        onTide(side, false);
        set('none');
      }
      return undefined;
    }
    if (koRef.current !== 'none') return undefined;
    const t1 = setTimeout(() => {
      onTide(side, true);
      burnPortrait(paintRef.current, reduced);
      set(reduced ? 'dead' : 'burning');
    }, reduced ? 0 : BLADE_MS.KO_AFTER_HIT);
    const t2 = setTimeout(() => set('dead'), reduced ? 0 : BLADE_MS.KO_AFTER_HIT + BURN_DELAY_MS + BLADE_MS.BURN);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [live.hp]);

  // a new round paints the blade back in; so does the moment the HUD first becomes visible
  const prevHp = useRef(0);
  const wasVisible = useRef(false);
  useEffect(() => {
    if (!visible) {
      wasVisible.current = false;
      prevHp.current = live.hp;
      return;
    }
    if (!wasVisible.current || live.hp > prevHp.current) void playRepaint(svgHost.current, reduced);
    wasVisible.current = true;
    prevHp.current = live.hp;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [live.hp, visible]);

  // a won seal stamps in
  const [popIdx, setPopIdx] = useState<number | null>(null);
  const [popLand, setPopLand] = useState(false);
  const prevWins = useRef(live.wins);
  useEffect(() => {
    if (live.wins > prevWins.current) {
      setPopIdx(live.wins - 1);
      setPopLand(flown.current);
      flown.current = false;
      const t = setTimeout(() => setPopIdx(null), BLADE_MS.SEAL_SLAM + 240);
      prevWins.current = live.wins;
      return () => clearTimeout(t);
    }
    prevWins.current = live.wins;
    return undefined;
  }, [live.wins]);

  const dead = live.hp === 0;
  const total = data.total;
  const stain = ((total - live.hp) / total) * 0.62;
  const cap = dead ? '' : warded ? 'WARDED' : live.hp === 1 ? 'ONE CUT LEFT' : data.shield && shownSh > 0 ? `WARD × ${shownSh}` : '';
  const capGold = warded || (live.hp > 1 && !!data.shield && shownSh > 0);
  const reachSw = data.reach.center + data.reach.outer;
  const vbw = geo(reachSw).vbw;
  const bladeW = (BLADE_WIDTH_SW * vbw) / 1000;
  // the hilt end moves toward the stage edge by `outer` (margin on the side the wrap is anchored to), the tip by `center` toward the clock
  const wrapStyle: CSSProperties = { width: `calc(var(--sw) * ${bladeW})`, [side === 'p1' ? 'marginLeft' : 'marginRight']: `calc(var(--sw) * ${-data.reach.outer})` };

  return (
    <div className={`a-side a-${side}`} data-side={side}>
      <div ref={paintRef} className={`a-paint${visible ? ' fr-portrait-frame' : ''}${ko !== 'none' ? ' ko' : ''}`} style={{ ['--stain' as string]: stain } as CSSProperties}>
        <div className={`clip${visible ? ' fr-portrait' : ''}`}>
          <img className="pfp" src={data.portrait} alt="" />
          <div className="stain" />
          <div className="ash" style={ko === 'dead' ? { clipPath: 'inset(0 0 0 0)' } : undefined} />
          <div className="ember" />
        </div>
        <div className="rim" />
      </div>
      <div ref={svgHost} className="a-bladewrap" style={wrapStyle}>
        <BladeSvg
          hp={shownHp}
          total={total}
          reachSw={reachSw}
          tall={!!data.shield && data.shield.total > 0}
          coat={!!data.shield && shownSh > 0}
          uid={uid}
          crackIdx={holdHp !== null ? holdHp - 1 : null}
          reduced={reduced}
          fx={
            <>
              {holdHp !== null && <HitFx key={`h${holdHp}`} g={segGeom(holdHp - 1, total, reachSw)} reduced={reduced} />}
              {holdSh !== null && !reduced && <AbsorbFx key={`a${holdSh}`} ringIndex={holdSh - 1} />}
            </>
          }
        />
        {data.shield && (
          <div className={visible ? 'fr-shieldpips' : 'fr-shieldpips-warm'} {...(visible ? { role: 'img', 'aria-label': `Enemy shield: ${shRemaining} of ${data.shield.total}` } : {})}>
            {Array.from({ length: data.shield.total }, (_, k) => (
              <span
                key={`${data.shield!.key}-${k}`}
                className={`${visible ? 'fr-shieldpip' : 'a-ward'}${k < shownSh ? (visible ? ' fr-shieldpip-filled' : ' a-ward-filled') : ''}${holdSh !== null && k === holdSh - 1 ? ' fr-shieldpip-falling' : ''}`}
                style={{ left: `${((222 + k * 22) / vbw) * 100}%`, width: `${(14 / vbw) * 100}%` }}
                aria-hidden="true"
              />
            ))}
          </div>
        )}
      </div>
      <div className={`a-name${ko !== 'none' ? ' dead' : ''}`}>{data.name}</div>
      <div ref={sealsRef} className={`a-seals${data.winsNeeded > 2 ? ' n3' : ''}`}>
        {Array.from({ length: data.winsNeeded }, (_, i) =>
          i < live.wins ? (
            <div key={i} className={`seal won${popIdx === i ? (popLand ? ' fr-seal-land' : ' fr-seal-pop') : ''}`}>
              勝
            </div>
          ) : (
            <div key={i} className="seal empty" />
          ),
        )}
      </div>
      <div className={`a-cap${capGold ? ' gold' : ''}`}>{cap}</div>
    </div>
  );
}

// ---- the incense clock -----------------------------------------------------------------------------
function BladeClock(props: { seconds: number; picking: boolean; round: number; finalRound: boolean; pay: string | null; hints: BladeHint[]; visible: boolean }): JSX.Element {
  const { seconds, picking, round, finalRound, pay, hints, visible } = props;
  const s = Math.max(0, seconds);
  const burn = Math.min(1, s / CLOCK_SECONDS);
  // the stick only ever burns DOWN: when the clock is reset (a new pick window) it re-lights without sliding back up
  const last = useRef(s);
  const rising = s > last.current;
  useEffect(() => {
    last.current = s;
  }, [s]);
  const danger = picking && s > 0 && s <= CLOCK_DANGER_SECONDS;
  const label = picking ? (s <= 0 ? 'FATE PICKS' : s <= CLOCK_DANGER_SECONDS ? 'NOW' : 'CHOOSE') : finalRound ? 'FINAL ROUND' : `ROUND ${round}`;
  return (
    <div className={`a-clock${danger ? ' danger' : ''}${rising ? ' relit' : ''}`} style={{ ['--b' as string]: burn } as CSSProperties}>
      <div className="a-stickwrap">
        <div className="a-stick" />
        <div className="a-fire">
          <div className="a-smoke" />
          <div className="a-smoke s2" />
          <div className="a-ember" />
        </div>
      </div>
      <div className="a-bowl">
        <div className={`a-num${visible ? ' fr-timer-digit' : ''}`}>{s}</div>
      </div>
      <div className={`a-round${picking && s <= CLOCK_DANGER_SECONDS ? ' red' : ''}`}>{label}</div>
      {pay && <div className="a-pay">{pay}</div>}
      {hints.map((h, i) => (
        <div key={h.kind} className={`a-hint${h.kind === 'guard' ? ' fr-guard-hint' : ''}`} style={{ ['--i' as string]: i } as CSSProperties}>
          {h.text}
        </div>
      ))}
    </div>
  );
}

function BladeDefs(): JSX.Element {
  return (
    <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true" focusable="false">
      <defs>
        {/* grey + crush to sumi: the portrait ink look. A STATIC filter on purpose (the preview's wet-bleed animate was dropped: it re-rasterises two portraits every frame) */}
        <filter id="frInkify" x="-5%" y="-5%" width="110%" height="110%">
          <feColorMatrix type="saturate" values="0" result="g" />
          <feComponentTransfer in="g" result="c">
            <feFuncR type="gamma" amplitude="1.5" exponent=".8" offset="-.02" />
            <feFuncG type="gamma" amplitude="1.5" exponent=".8" offset="-.02" />
            <feFuncB type="gamma" amplitude="1.45" exponent=".8" offset="-.03" />
          </feComponentTransfer>
          <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="7" result="t" />
          <feDisplacementMap in="c" in2="t" scale="5" xChannelSelector="R" yChannelSelector="G" />
        </filter>
        <filter id="frToRed">
          <feColorMatrix type="matrix" values="0 0 0 0 1  0 0 0 0 .25  0 0 0 0 .2  0 0 0 1 0" />
        </filter>
        <pattern id="frSteelPat" patternUnits="userSpaceOnUse" width="512" height="128">
          <image href={BLADE_URL.steel} width="512" height="128" preserveAspectRatio="none" />
        </pattern>
        <linearGradient id="frSteelShade" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0d0f15" stopOpacity=".55" />
          <stop offset=".45" stopColor="#ffffff" stopOpacity=".05" />
          <stop offset=".78" stopColor="#e8f7ff" stopOpacity=".45" />
          <stop offset="1" stopColor="#ffffff" stopOpacity=".7" />
        </linearGradient>
        <linearGradient id="frGoldG" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff1bf" />
          <stop offset=".5" stopColor="#ffc83d" />
          <stop offset="1" stopColor="#b8860b" />
        </linearGradient>
        <linearGradient id="frGlintG" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#fff" stopOpacity="0" />
          <stop offset=".5" stopColor="#fff" stopOpacity=".8" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <radialGradient id="frHeatG">
          <stop offset="0" stopColor="#ffd7cf" />
          <stop offset=".3" stopColor="#ff4135" stopOpacity=".9" />
          <stop offset="1" stopColor="#ff4135" stopOpacity="0" />
        </radialGradient>
        <pattern id="frIto" patternUnits="userSpaceOnUse" width="26" height="30">
          <rect width="26" height="30" fill="#1a0a0c" />
          <path d="M0 15 L13 2 L26 15 L13 28 Z" fill="#5e1b1f" />
          <path d="M4 15 L13 6 L22 15 L13 24 Z" fill="#e9e3d3" opacity=".9" />
          <path d="M8 15 L13 10 L18 15 L13 20 Z" fill="#1a0a0c" />
        </pattern>
      </defs>
    </svg>
  );
}

export interface BladeHint {
  text: string;
  kind: 'defense' | 'guard';
}

export interface BladeHudProps {
  p1: BladeSideData;
  p2: BladeSideData;
  /** Hold hp / ward changes until the blow lands (true during a resolve until the final contact beat). */
  deferHp: boolean;
  /** Hold the round-win seals until the round ends (true for the whole resolve). */
  deferWins: boolean;
  round: number;
  finalRound: boolean;
  seconds: number;
  picking: boolean;
  /** "FIRST TO 2 ROUNDS · PAYS ×1.32", plain text, campaign only. Never animated by value. */
  pay: string | null;
  hints: BladeHint[];
  reduced: boolean;
  /** false = warm-up mount: built and painted (so the first real paint is not the first use of the filters, masks and
   *  fonts) but at ~1 % opacity, aria-hidden and without the markers a driver reads. true = the live HUD. */
  visible: boolean;
  /** The provider's phase is the round end: a won seal flies in from the stage centre (sealFlight.tsx). */
  roundEnd: boolean;
}

export function BladeHud(props: BladeHudProps): JSX.Element {
  // the K.O. ink tides live on a full-stage layer above the HUD; each side raises / drops its own
  const [tides, setTides] = useState<{ p1: boolean; p2: boolean }>({ p1: false, p2: false });
  const onTide = (side: 'p1' | 'p2', on: boolean): void => setTides((t) => (t[side] === on ? t : { ...t, [side]: on }));
  // the fly layer of the round-won seal (above the banners): one plain child of the HUD, drawn when a side asks
  const flyRef = useRef<HTMLDivElement>(null);
  const [flight, setFlight] = useState<FlightReq | null>(null);
  useEffect(() => {
    void ensureBladeFont();
  }, []);
  return (
    <div className={`fr-blade${props.visible ? '' : ' fr-blade-warm'}`} style={BLADE_VARS} {...(props.visible ? {} : { 'aria-hidden': true })}>
      <BladeDefs />
      <BladeSide side="p1" data={props.p1} deferHp={props.deferHp} deferWins={props.deferWins} reduced={props.reduced} onTide={onTide} visible={props.visible} roundEnd={props.roundEnd} onFlight={setFlight} />
      <BladeSide side="p2" data={props.p2} deferHp={props.deferHp} deferWins={props.deferWins} reduced={props.reduced} onTide={onTide} visible={props.visible} roundEnd={props.roundEnd} onFlight={setFlight} />
      <BladeClock seconds={props.seconds} picking={props.picking} round={props.round} finalRound={props.finalRound} pay={props.pay} hints={props.hints} visible={props.visible} />
      <div className="a-fxhost" aria-hidden="true">
        {tides.p1 && <Tide side="p1" reduced={props.reduced} />}
        {tides.p2 && <Tide side="p2" reduced={props.reduced} />}
      </div>
      <div ref={flyRef} className="a-flyhost" aria-hidden="true">
        {flight && flyRef.current && <SealFlight host={flyRef.current} getSlot={flight.getSlot} reduced={props.reduced} onLand={flight.onLand} onDone={flight.onDone} />}
      </div>
    </div>
  );
}
