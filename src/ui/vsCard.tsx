// THE COMIC-CON VS CARD (overlay). See vsCardConsts.ts for the design and the RG-C5 contract.
//
// It is DECORATIVE: aria-hidden, pointer-events none, never focusable, never a barrier. It animates only
// transform, opacity and clip-path (the face drop-shadow is a static filter). `will-change` is set only
// while a card is live. Both strip images and the speed-line tiles are decoded BEFORE the card can show
// (preloadVsCard, called from charSelect / stake) and a hidden warm pass paints one card early so the first
// slam does not pay for raster.
import { useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import {
  type MatchEndTone,
  CLIP_BOT,
  CLIP_TOP,
  FINISH_HEAD_LAND,
  INNER,
  OUTER,
  PANEL,
  SHAKE_PX,
  SLASH_DEG,
  SLASH_Y,
  VICTORY_KEY_BASE,
  WARM_NUDGE_MS,
  cropUrl,
  facePlacement,
  fallbackUrl,
  finishExitDelayFit,
  finishLines,
  finishSub,
  headlineScale,
  koExitDelay,
  matchEndWord,
  raysUri,
  victorySub,
} from './vsCardConsts';

export interface VsStrip {
  side: 'p1' | 'p2';
  /** Fighter id the crop is keyed by (a campaign card uses the ENEMY's identity, like the medallion). */
  id: string;
  name: string;
}
export interface VsCardSpec {
  kind: 'start' | 'ko' | 'victory' | 'finish';
  /** Re-keys the card: a new key mounts a fresh card. */
  key: number;
  /** "ROUND ONE" / "FINAL ROUND" (the folder tab) */
  title: string;
  toWin: number;
  /** K.O. only: the hold in ms, fitted to the resolve window (koHoldFit). Absent = PANEL's hold. */
  holdMs?: number;
  /** START: top = p1, bottom = p2. K.O. and VICTORY: top = the winner, bottom = the loser (slumped, grey).
   *  FINISH: top = the attacker, bottom = the fighter standing at 1 HP (slumped, grey: the one about to be finished). */
  top: VsStrip;
  bot: VsStrip;
  /** FINISH only: HIM or HER (finishWordFor, the voice's own map). */
  finishWord?: 'HIM' | 'HER';
  /** VICTORY only: 'defeat' when the PLAYER lost the match (the word is DEFEAT, in the cooler steel treatment); absent = 'victory'. Same timeline and motion either way. */
  tone?: MatchEndTone;
}

// ---- assets: decoded once, kept referenced so the decode is not evicted ------------------------------
let TEX: Record<string, string> | null = null;
const texOf = (): Record<string, string> => {
  if (!TEX) TEX = { p1near: raysUri('p1', 'near'), p1far: raysUri('p1', 'far'), p2near: raysUri('p2', 'near'), p2far: raysUri('p2', 'far') };
  return TEX;
};
const KEEP = new Map<string, HTMLImageElement>();
/** Ids whose crop failed to load: the card uses the keyed cutout for them (never throws). */
const MISSING = new Set<string>();
let fontsReady: Promise<unknown> | null = null;

async function decode(url: string, id?: string): Promise<void> {
  if (KEEP.has(url)) return;
  const im = new Image();
  im.src = url;
  KEEP.set(url, im);
  try {
    await im.decode();
  } catch {
    if (id) MISSING.add(id);
    KEEP.delete(url);
  }
}

/** Decode the strip crops + speed-line tiles and load the card fonts. Safe to call often. Never rejects. */
export function preloadVsCard(ids: readonly string[]): Promise<void> {
  if (typeof Image === 'undefined' || typeof document === 'undefined') return Promise.resolve();
  const tasks: Array<Promise<unknown>> = [...Object.values(texOf()).map((u) => decode(u)), ...ids.map((id) => decode(cropUrl(id), id))];
  if (!fontsReady) fontsReady = Promise.all(['700 1em Anton', '700 1em "Space Grotesk"'].map((f) => document.fonts.load(f).catch(() => [])));
  tasks.push(fontsReady);
  return Promise.all(tasks).then(() => undefined);
}

// ---- the card markup ---------------------------------------------------------------------------------
function Face({ pos, strip }: { pos: 'top' | 'bot'; strip: VsStrip }): JSX.Element {
  const p = facePlacement(pos, strip.id);
  const [failed, setFailed] = useState(false);
  const fb = failed || MISSING.has(strip.id);
  return (
    <div className="pface" style={{ left: `${p.left.toFixed(2)}%`, top: `${p.top.toFixed(2)}%`, width: `${p.width.toFixed(2)}%`, transformOrigin: `50% ${p.originY.toFixed(0)}%` }}>
      <img className={fb ? 'fb' : undefined} src={fb ? fallbackUrl(strip.id) : cropUrl(strip.id)} alt="" decoding="async" onError={() => setFailed(true)} />
    </div>
  );
}

function Strip({ pos, strip, lose }: { pos: 'top' | 'bot'; strip: VsStrip; lose: boolean }): JSX.Element {
  const tex = texOf();
  const dir = strip.side === 'p1' ? -1 : 1;
  return (
    <div className={`pstrip ${pos} ${strip.side}${lose ? ' lose' : ''}`} style={{ clipPath: pos === 'top' ? CLIP_TOP : CLIP_BOT }}>
      <div className="pbg" />
      <div className="prays far" data-dir={dir} data-ms="far" style={{ backgroundImage: `url('${tex[strip.side + 'far']}')`, opacity: 0.7 }} />
      <div className="prays near" data-dir={dir} data-ms="near" style={{ backgroundImage: `url('${tex[strip.side + 'near']}')`, opacity: 0.82 }} />
      <div className="pvig" />
      <div className="phalf" />
      <Face pos={pos} strip={strip} />
    </div>
  );
}

function CardMarkup({ spec, gid }: { spec: VsCardSpec; gid: string }): JSX.Element {
  const ko = spec.kind !== 'start'; // K.O., VICTORY and FINISH share the slammed headline and the slumped loser
  const vic = spec.kind === 'victory';
  const fin = spec.kind === 'finish';
  const fl = finishLines(spec.finishWord ?? 'HIM');
  const tone: MatchEndTone = vic ? spec.tone ?? 'victory' : 'victory';
  return (
    <div className="pcard" data-kind={spec.kind} data-tone={tone}>
      <div className="pshake">
        <svg className="pframe" viewBox="0 0 1000 600" aria-hidden="true">
          <defs>
            <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#fff1bf" />
              <stop offset=".45" stopColor="#ffc83d" />
              <stop offset="1" stopColor="#b8860b" />
            </linearGradient>
          </defs>
          <path d={OUTER} fill="rgba(0,0,0,.5)" transform="translate(9,12)" />
          <path d={OUTER} fill={`url(#${gid})`} stroke="#07080c" strokeWidth="2" />
          <path d={INNER} fill="#07080c" />
        </svg>
        <div className="ptab">{spec.title}</div>
        <div className="pwin">
          <Strip pos="top" strip={spec.top} lose={false} />
          <Strip pos="bot" strip={spec.bot} lose={ko} />
          <div className="pslashw" style={{ ['--sy' as string]: `${SLASH_Y.toFixed(2)}%`, ['--sa' as string]: `${SLASH_DEG.toFixed(2)}deg` } as CSSProperties}>
            <div className="pslash" />
          </div>
        </div>
        {fin ? (
          <div className="phead ko fin">
            <div className="t">
              <span className="l1">{fl.top}</span>
              <span className="l2">{fl.bottom}</span>
            </div>
            <div className="psub">{finishSub(spec.bot.name)}</div>
          </div>
        ) : ko ? (
          <div className={`phead ko${vic ? ' vic' : ''}${tone === 'defeat' ? ' def' : ''}`}>
            <div className="t">
              <span>{vic ? matchEndWord(tone) : 'K.O.'}</span>
            </div>
            <div className="psub">{vic ? victorySub(spec.top.name) : `${spec.bot.name} FALLS.`}</div>
          </div>
        ) : (
          <div className="phead" style={{ ['--k' as string]: headlineScale(spec.top.name, spec.bot.name).toFixed(4) } as CSSProperties}>
            <div className="t">
              <span className="n1">{spec.top.name}</span>
              <span className="vs">VS</span>
              <span className="n2">{spec.bot.name}</span>
            </div>
            <div className="psub">
              {spec.title} · FIRST TO {spec.toWin}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

const wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
const opacityOf = (e: Element | null): number => (e ? Number(getComputedStyle(e).opacity) || 0 : 0);

function fade(e: Element | null, a: number, b: number, ms: number): Promise<void> {
  if (!e) return Promise.resolve();
  return e.animate([{ opacity: a }, { opacity: b }], { duration: ms, fill: 'forwards' }).finished.then(() => undefined, () => undefined);
}

function slam(e: Element | null, kf: Keyframe[], ms: number, o: { delay?: number; ease?: string; fill?: FillMode } = {}): Promise<void> {
  if (!e) return Promise.resolve();
  return e.animate(kf, { duration: ms, delay: o.delay ?? 0, easing: o.ease ?? 'linear', fill: o.fill ?? 'both' }).finished.then(() => undefined, () => undefined);
}

/** One card, mounted fresh per spec.key. Runs its own timeline, then calls onDone. `leave` (K.O. and FINISH) = the round end has started (FINISH: the player has
 *  picked): the hold
 *  is cut (koExitDelay keeps the K.O. word readable for KO_READ_MS when that fits) and the exit runs, finished by KO_EXIT_BY_MS after the flip. */
function LiveCard({ spec, reduced, leave, onDone }: { spec: VsCardSpec; reduced: boolean; leave: boolean; onDone: (key: number) => void }): JSX.Element {
  const root = useRef<HTMLDivElement>(null);
  const gid = `pgold${spec.key}`;
  const [shown, setShown] = useState(false);
  // the leave request: when it came (performance.now()), and the wake-up of the hold it cuts short
  const leaveAt = useRef<number | null>(null);
  const wake = useRef<(() => void) | null>(null);
  useEffect(() => {
    if (!leave || leaveAt.current !== null) return;
    leaveAt.current = performance.now();
    wake.current?.();
  }, [leave]);
  useEffect(() => {
    const layer = root.current;
    if (!layer) return undefined;
    let alive = true;
    const fin = spec.kind === 'finish';
    const T = fin ? PANEL.FINISH : spec.kind === 'ko' ? PANEL.KO : spec.kind === 'victory' ? PANEL.VICTORY : PANEL.START;
    const HOLD = spec.holdMs ?? T.HOLD;
    const card = layer.querySelector<HTMLElement>('.pcard');
    const dim = layer.querySelector<HTMLElement>('.pdim');
    const shake = layer.querySelector<HTMLElement>('.pshake');
    const strips = Array.from(layer.querySelectorAll<HTMLElement>('.pstrip'));
    const faces = Array.from(layer.querySelectorAll<HTMLElement>('.pface'));
    const rays = Array.from(layer.querySelectorAll<HTMLElement>('.prays'));
    const slashEl = layer.querySelector<HTMLElement>('.pslash');
    const head = layer.querySelector<HTMLElement>('.phead');
    const t = head?.querySelector<HTMLElement>('.t') ?? null;
    const sub = head?.querySelector<HTMLElement>('.psub') ?? null;
    const ko = spec.kind !== 'start'; // the slammed K.O.-style headline (K.O., VICTORY and FINISH)
    const DIM = fin ? PANEL.FINISH.DIM : spec.kind === 'victory' ? PANEL.VICTORY_DIM : PANEL.DIM;
    const u = layer.getBoundingClientRect().width / 100 || 10;
    // A wait the leave request cuts short (it resolves at once if the request is already in).
    const hold = (ms: number): Promise<void> =>
      leaveAt.current !== null
        ? Promise.resolve()
        : new Promise((r) => {
            const id = setTimeout(r, ms);
            wake.current = () => {
              clearTimeout(id);
              r();
            };
          });
    let shownAt = 0;
    // After a cut-short hold: the rest of the K.O. read, never past the exit deadline (koExitDelay). 0 when no leave request came.
    const readRest = (): Promise<void> => {
      if (leaveAt.current === null) return Promise.resolve();
      const now = performance.now();
      // the finish panel leaves when the player picks: it keeps FINISH_READ_MS from its own start, then exits (no round-end deadline to meet)
      // (finishExitDelayFit: and its exit always ends by FINISH_EXIT_BY_MS after the pick, so it is gone before the exchange's first banner)
      return wait(spec.kind === 'finish' ? finishExitDelayFit(now - shownAt, now - leaveAt.current, reduced ? PANEL.RM_FADE_MS : PANEL.FINISH.OUT) : koExitDelay(now - shownAt, now - leaveAt.current));
    };
    void (async () => {
      await Promise.race([preloadVsCard([spec.top.id, spec.bot.id]), wait(PANEL.READY_MAX_MS)]);
      if (!alive) return;
      // nothing to show, or the round end came before the card could show: it never shows (and still reports done, so nothing waits on it)
      if (!card || leaveAt.current !== null) {
        onDone(spec.key);
        return;
      }
      setShown(true);
      shownAt = performance.now();
      if (reduced) {
        // reduced motion: the card only fades in and out. No slam, no stream, no shake, no push-in.
        void fade(card, 0, 1, PANEL.RM_FADE_MS);
        void fade(dim, 0, DIM, PANEL.RM_FADE_MS);
        // fade-in + wait + fade-out = IN + HOLD + OUT, so the reduced card ends exactly when the normal one would
        // (the finish card, which is on top of the pick bar, ends at its own total: fade-in + wait + fade-out = IN + HOLD + OUT, no more)
        await hold(fin ? T.IN + HOLD + T.OUT - 2 * PANEL.RM_FADE_MS : T.IN + HOLD + T.OUT - PANEL.RM_FADE_MS);
        if (!alive) return;
        await readRest();
        if (!alive) return;
        // the fade-out starts from wherever the card is (a leave request can come mid fade-in): never a jump, still <= 0.12 per frame
        await Promise.all([fade(card, opacityOf(card), 0, PANEL.RM_FADE_MS), fade(dim, opacityOf(dim), 0, PANEL.RM_FADE_MS)]);
      } else {
        void slam(dim, [{ opacity: 0 }, { opacity: DIM }], PANEL.DIM_MS);
        if (fin) {
          // FINISH: a hard three-frame slam that lands at IN (the first syllable of the voice), then a short settle. No card shake: the stage shakes (finishHim.tsx).
          const F = PANEL.FINISH;
          void slam(
            card,
            [
              { opacity: 0, transform: 'scale(1.5) rotate(-3deg)', easing: 'cubic-bezier(.5,0,1,.6)' },
              { opacity: 1, transform: 'scale(.965) rotate(.6deg)', offset: F.IN / (F.IN + F.SETTLE), easing: 'ease-out' },
              { opacity: 1, transform: 'scale(1) rotate(0deg)' },
            ],
            F.IN + F.SETTLE,
          );
        } else {
          void slam(
            card,
            [
              { opacity: 0, transform: 'scale(1.65) rotate(-4deg)', easing: 'cubic-bezier(.1,.8,.2,1)' },
              { opacity: 1, transform: 'scale(.94) rotate(.8deg)', offset: 0.55, easing: 'ease-out' },
              { opacity: 1, transform: 'scale(1.025) rotate(-.2deg)', offset: 0.8, easing: 'ease-in-out' },
              { opacity: 1, transform: 'scale(1) rotate(0deg)' },
            ],
            T.IN,
          );
          const px = SHAKE_PX * u;
          void slam(
            shake,
            [
              { transform: 'translate(0,0)' },
              { transform: `translate(${(-px * 1.4).toFixed(1)}px,${(px * 0.8).toFixed(1)}px)`, offset: 0.2 },
              { transform: `translate(${(px * 1.2).toFixed(1)}px,${(-px).toFixed(1)}px)`, offset: 0.45 },
              { transform: `translate(${(-px * 0.6).toFixed(1)}px,${(px * 0.4).toFixed(1)}px)`, offset: 0.7 },
              { transform: 'translate(0,0)' },
            ],
            PANEL.SHAKE_MS,
            { delay: Math.round(T.IN * 0.55) },
          );
        }
        const SI = fin ? PANEL.FINISH.STRIP_IN : PANEL.STRIP_IN;
        const SS = fin ? 0 : PANEL.STRIP_START;
        const SL = fin ? PANEL.FINISH.STRIP_B_LAG : PANEL.STRIP_B_LAG;
        strips.forEach((e, i) => void slam(e, [{ transform: `translateX(${i ? 48 : -48}%)` }, { transform: 'translateX(0)' }], SI, { delay: SS + i * SL, ease: 'cubic-bezier(.12,.9,.2,1)' }));
        void slam(slashEl, [{ opacity: 0, transform: 'translateX(-60%)' }, { opacity: 1, transform: 'translateX(0)', offset: 0.35 }, { opacity: 0, transform: 'translateX(60%)' }], fin ? PANEL.FINISH.SLASH_MS : PANEL.SLASH_MS, { delay: fin ? PANEL.FINISH.SLASH_AT : PANEL.SLASH_AT });
        for (const r of rays) {
          const dir = Number(r.getAttribute('data-dir'));
          const ms = r.getAttribute('data-ms') === 'near' ? PANEL.LINE_NEAR_MS : PANEL.LINE_FAR_MS;
          r.animate(dir < 0 ? [{ transform: 'translateX(0)' }, { transform: 'translateX(-50%)' }] : [{ transform: 'translateX(-50%)' }, { transform: 'translateX(0)' }], { duration: ms, iterations: Infinity, easing: 'linear' });
        }
        faces.forEach((f) => void slam(f, [{ transform: `scale(${PANEL.PUSH_FROM})` }, { transform: `scale(${PANEL.PUSH_TO})` }], T.IN + HOLD, { ease: 'cubic-bezier(.2,.6,.3,1)' }));
        if (fin) {
          // the headline slam lands at FINISH_HEAD_LAND of its animation = PANEL.FINISH.IN = the voice's first syllable
          void slam(
            t,
            [
              { opacity: 0, transform: 'rotate(-4deg) skewX(-9deg) scale(2.6)', easing: 'cubic-bezier(.5,0,1,.6)' },
              { opacity: 1, transform: 'rotate(-4deg) skewX(-9deg) scale(.93)', offset: FINISH_HEAD_LAND, easing: 'ease-out' },
              { opacity: 1, transform: 'rotate(-4deg) skewX(-9deg) scale(1)' },
            ],
            PANEL.FINISH.HEAD_IN,
            { delay: 0 },
          );
        } else if (ko) {
          void slam(
            t,
            [
              { opacity: 0, transform: 'rotate(-4deg) skewX(-9deg) scale(2.4)', easing: 'cubic-bezier(.1,.8,.2,1)' },
              { opacity: 1, transform: 'rotate(-4deg) skewX(-9deg) scale(.9)', offset: 0.6, easing: 'ease-out' },
              { opacity: 1, transform: 'rotate(-4deg) skewX(-9deg) scale(1)' },
            ],
            PANEL.HEAD_IN,
            { delay: PANEL.HEAD_AT },
          );
        } else {
          void slam(t, [{ clipPath: 'polygon(-8% -40%, -8% -40%, -18% 140%, -18% 140%)' }, { clipPath: 'polygon(-8% -40%, 130% -40%, 120% 140%, -18% 140%)' }], PANEL.HEAD_IN, { delay: PANEL.HEAD_AT, ease: 'cubic-bezier(.2,.8,.2,1)' });
        }
        void slam(sub, [{ opacity: 0 }, { opacity: 1 }], 120, { delay: fin ? PANEL.FINISH.SUB_LAG : PANEL.HEAD_AT + 90 });
        await hold(T.IN + HOLD);
        if (!alive) return;
        await readRest();
        if (!alive) return;
        // the exit starts from wherever the card is: at its natural time that is scale(1) at full opacity (the old fixed first keyframe);
        // after a leave request mid slam-in it is the slam's current frame, so the card never jumps
        const from = getComputedStyle(card);
        void slam(dim, [{ opacity: opacityOf(dim) }, { opacity: 0 }], T.OUT, { fill: 'forwards' });
        await slam(card, [{ opacity: from.opacity, transform: from.transform === 'none' ? 'scale(1)' : from.transform }, { opacity: 0, transform: 'scale(1.16) rotate(0deg)' }], T.OUT, { ease: 'cubic-bezier(.5,0,1,1)', fill: 'forwards' });
      }
      if (alive) onDone(spec.key);
    })();
    return () => {
      alive = false;
      layer.getAnimations({ subtree: true }).forEach((a) => a.cancel());
    };
    // one timeline per mounted card (the parent re-keys it)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div ref={root} className={`fr-vs-card${shown ? ' live' : ''}${spec.kind === 'finish' ? ' fin' : ''}`} aria-hidden="true">
      <div className="pdim" />
      <CardMarkup spec={spec} gid={gid} />
    </div>
  );
}

/** A hidden, near-invisible card painted once so the first real slam is not the first raster. */
function WarmCard({ spec, onDone }: { spec: VsCardSpec; onDone: () => void }): JSX.Element {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let alive = true;
    const layer = root.current;
    void (async () => {
      await preloadVsCard([spec.top.id, spec.bot.id]);
      if (!alive || !layer) return;
      layer.querySelectorAll<HTMLElement>('.pstrip, .prays, .pface').forEach((e) => e.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(1px)' }], { duration: WARM_NUDGE_MS }));
      await new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())));
      if (alive) onDone();
    })();
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div ref={root} className="fr-vs-card warm live" aria-hidden="true">
      <CardMarkup spec={spec} gid="pgoldwarm" />
    </div>
  );
}

/** The victory card's key for this matchEnd: a new key per entry to matchEnd (VICTORY_KEY_BASE + n), null while it is not to be shown (not at matchEnd,
 *  or it has already played). `done(key)` is the card's own exit report. The key is bumped in an effect on the phase edge, so the card mounts one
 *  frame after matchEnd; it has no timer here (LiveCard owns its timeline), so there is no stale timer to cancel. */
export function useVictoryKey(atMatchEnd: boolean): { key: number | null; done: (key: number) => void } {
  const [st, setSt] = useState<{ n: number; live: boolean }>({ n: 0, live: false });
  useEffect(() => {
    setSt((s) => (atMatchEnd ? { n: s.n + 1, live: true } : s.live ? { n: s.n, live: false } : s));
  }, [atMatchEnd]);
  const done = (key: number): void => setSt((s) => (key === VICTORY_KEY_BASE + s.n && s.live ? { n: s.n, live: false } : s));
  return { key: atMatchEnd && st.live ? VICTORY_KEY_BASE + st.n : null, done };
}

export interface VsCardLayerProps {
  /** The card to show now (null = none). */
  spec: VsCardSpec | null;
  /** A spec to paint once, hidden, ahead of time (stake screen). */
  warm: VsCardSpec | null;
  reduced: boolean;
  /** Called when the card has finished its exit. */
  onDone: (key: number) => void;
  /** True once the K.O.'s resolve is over (the round end has started): a K.O. card still up leaves now (the START card ignores it). For the FINISH panel:
   *  true once the player has picked (the phase is no longer picking). */
  leave: boolean;
  /** The stage aspect (the layer mirrors the stage box exactly). */
  stageAr: string;
}

/** The overlay layer: a sibling of the stage (never a child, so the K.O. stage zoom and shake do not carry it), the same box. */
export function VsCardLayer({ spec, warm, reduced, onDone, leave, stageAr }: VsCardLayerProps): JSX.Element {
  const [warmed, setWarmed] = useState<number | null>(null);
  return (
    <div className="fr-vs-layer" style={{ ['--stage-ar' as string]: stageAr } as CSSProperties} aria-hidden="true">
      {spec ? <LiveCard key={spec.key} spec={spec} reduced={reduced} leave={leave && (spec.kind === 'ko' || spec.kind === 'finish')} onDone={onDone} /> : warm && warmed !== warm.key ? <WarmCard key={`warm${warm.key}`} spec={warm} onDone={() => setWarmed(warm.key)} /> : null}
    </div>
  );
}
