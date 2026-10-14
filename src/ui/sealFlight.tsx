// THE ROUND-WON SEAL FLIGHT (see sealFlightConsts.ts for the order, the budget and the RG-C5 note).
//
// Rendered by the HUD root as an ordinary child of its fly layer (above the banners, below the comic cards; BladeSide only asks for it). It slams a big 勝 seal in at the stage
// centre, rests a beat, flies it onto the centre of the winner's next empty tally slot and calls `onLand` and `onDone`; the parent shows the small seal and
// unmounts this in the same React commit, so the landing IS the pop (reduced motion: onLand when the fade-out starts, onDone when it has finished). Only transform and opacity animate. Decorative: aria-hidden, pointer-events none. Reduced motion:
// the big seal fades in, rests and fades out in place (no slam, no flight, no splash).
import { useEffect, useRef } from 'react';
import { BLADE_MS, BLADE_URL } from './bladeAssets';
import { SEAL_REST_ROTATE, SEAL_SHADE, SEAL_SLAM_FROM, sealFlightDelta } from './sealFlightConsts';

const wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

export function SealFlight({ host, getSlot, reduced, onLand, onDone }: { host: HTMLElement; getSlot: () => Element | null; reduced: boolean; onLand: () => void; onDone: () => void }): JSX.Element {
  const shade = useRef<HTMLDivElement>(null);
  const splash = useRef<HTMLDivElement>(null);
  const seal = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const s = seal.current;
    if (!s) return undefined;
    let alive = true;
    const run = (el: Element | null, kf: Keyframe[], ms: number, ease = 'linear'): Promise<void> => {
      if (!el) return Promise.resolve();
      return el.animate(kf, { duration: ms, easing: ease, fill: 'both' }).finished.then(() => undefined, () => undefined);
    };
    void (async () => {
      if (reduced) {
        await run(s, [{ opacity: 0 }, { opacity: 1 }], BLADE_MS.RM_FADE);
        await wait(BLADE_MS.SEAL_RM_HOLD);
        if (!alive) return;
        // the small seal fades in (CSS) the moment this is handed back, while this one fades out
        const out = run(s, [{ opacity: 1 }, { opacity: 0 }], BLADE_MS.RM_FADE);
        if (alive) onLand();
        await out;
        if (alive) onDone();
        return;
      }
      // the seal's rest box, measured before any transform is applied to it
      const base = s.getBoundingClientRect();
      const slam = [
        { opacity: 0, transform: `scale(${SEAL_SLAM_FROM.scale}) rotate(${SEAL_SLAM_FROM.rotate}deg)` },
        { opacity: 1, transform: `scale(1) rotate(${SEAL_REST_ROTATE}deg)` },
      ];
      void run(shade.current, [{ opacity: 0 }, { opacity: SEAL_SHADE }], BLADE_MS.SEAL_SLAM + BLADE_MS.SEAL_HOLD);
      await run(s, slam, BLADE_MS.SEAL_SLAM, 'cubic-bezier(.55,0,1,1)');
      if (!alive) return;
      void run(splash.current, [{ opacity: 0, transform: 'scale(.55)' }, { opacity: 0.85, transform: 'scale(1)', offset: 0.25 }, { opacity: 0, transform: 'scale(1.12)' }], BLADE_MS.SEAL_SPLASH, 'ease-out');
      await wait(BLADE_MS.SEAL_HOLD);
      if (!alive) return;
      const slot = getSlot();
      if (slot) {
        const hr = host.getBoundingClientRect();
        const k = hr.width / (host.offsetWidth || hr.width || 1);
        const { dx, dy, scale } = sealFlightDelta(base, slot.getBoundingClientRect(), k);
        void run(shade.current, [{ opacity: SEAL_SHADE }, { opacity: 0 }], BLADE_MS.SEAL_FLY);
        await run(s, [{ transform: `scale(1) rotate(${SEAL_REST_ROTATE}deg)` }, { transform: `translate(${dx}px, ${dy}px) scale(${scale}) rotate(0deg)` }], BLADE_MS.SEAL_FLY, 'cubic-bezier(.6,0,.25,1)');
      }
      if (alive) {
        onLand();
        onDone();
      }
    })();
    return () => {
      alive = false;
      [shade.current, splash.current, s].forEach((e) => e?.getAnimations().forEach((a) => a.cancel()));
    };
    // one flight per mount (the parent mounts it once per won round)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div className="a-flight" aria-hidden="true">
      <div ref={shade} className="a-flyshade" />
      <div ref={splash} className="a-flysplash" style={{ backgroundImage: `url(${BLADE_URL.splash})` }} />
      <div ref={seal} className="a-bigseal" data-flight="seal">
        勝
      </div>
    </div>
  );
}
