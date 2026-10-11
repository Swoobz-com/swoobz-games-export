// The preview STAGE: the arena picture (still + its muted ambient loop), two fighters standing on it, and the clip player.
//
// It mirrors how the game draws a fight (FightExperience.tsx FighterStack): one stacked <video> per take of every shipped state, opacity-toggled and
// never src-swapped; each clip placed by its own `cal` inside a square fighter box; one scaleX(-1) on the whole box content when the art's facing
// disagrees with the slot (THE FACING RULE); non-idle clips play at CLIP_RATE and fall back to the looping idle. No game value is read here.
import { FIGHTERS } from '../../characters';
import { clipVariants, type FighterDef, type FighterState } from '../../characters/types';
import { getArena } from '../../arenas/arenas';
import { CLIP_RATE } from '../../fight/choreoConsts';
import { BASE, el } from './dom';

export type Side = 'p1' | 'p2';

/** Where the fighters stand: the game's own stage calibration (FightExperience.tsx CAL.fighterP1 / P2). */
const STAND = {
  p1: { cx: 24, feetY: 96, h: 58 },
  p2: { cx: 76, feetY: 96, h: 58 },
} as const;

type FrameCallbackVideo = HTMLVideoElement & { requestVideoFrameCallback?: (cb: (now: number, meta: { expectedDisplayTime?: number }) => void) => number };

export class FighterView {
  readonly box: HTMLElement;
  private readonly inner: HTMLElement;
  private still: HTMLImageElement | null = null;
  private readonly videos = new Map<string, HTMLVideoElement>();
  private token = 0;
  def: FighterDef | null = null;

  constructor(readonly side: Side, parent: HTMLElement) {
    this.box = el('div', 'pv-fighter');
    const s = STAND[side];
    this.box.style.cssText = `left:${s.cx}%;top:${s.feetY}%;height:${s.h}%`;
    this.inner = el('div', 'pv-fighter-inner');
    this.box.append(this.inner);
    parent.append(this.box);
  }

  /** Rebuild the stack for a fighter. Everything is preloaded, as in the game. */
  load(id: string): void {
    const def = FIGHTERS[id];
    if (!def) return;
    this.def = def;
    this.token += 1;
    this.videos.clear();
    this.inner.replaceChildren();
    // THE FACING RULE: one mirror on the whole stack, decided by the art's facing against the slot.
    const mirrored = def.faces !== (this.side === 'p1' ? 'right' : 'left');
    this.inner.style.transform = mirrored ? 'scaleX(-1)' : '';
    const still = el('img', 'pv-still');
    still.src = `${BASE}${def.still}`;
    still.alt = '';
    still.draggable = false;
    this.still = still;
    this.inner.append(still);
    for (const state of Object.keys(def.clips) as FighterState[]) {
      clipVariants(def, state).forEach((clip, i) => {
        const v = el('video', 'pv-clip');
        v.muted = true;
        v.playsInline = true;
        v.preload = 'auto';
        v.loop = state === 'idle';
        v.src = `${BASE}${clip.url}`;
        v.style.cssText = `height:${clip.cal.h}%;bottom:${clip.cal.bottom}%;left:${clip.cal.left}%;opacity:${state === 'idle' ? 1 : 0}`;
        if (state === 'idle') {
          v.autoplay = true;
          v.addEventListener('playing', () => {
            if (this.still && this.videos.get('idle-0') === v) this.still.style.opacity = '0';
          });
        }
        this.videos.set(`${state}-${i}`, v);
        this.inner.append(v);
      });
    }
    const idle = this.videos.get('idle-0');
    if (idle) void idle.play().catch(() => undefined);
  }

  has(state: FighterState): boolean {
    return this.videos.has(`${state}-0`);
  }

  takes(state: FighterState): number {
    return this.def ? clipVariants(this.def, state).length : 0;
  }

  /** Back to the looping idle. */
  toIdle(): void {
    this.token += 1;
    for (const [k, v] of this.videos) {
      const isIdle = k === 'idle-0';
      v.style.opacity = isIdle ? '1' : '0';
      if (!isIdle) v.pause();
    }
    const idle = this.videos.get('idle-0');
    if (idle && idle.paused) void idle.play().catch(() => undefined);
  }

  /**
   * Play one take of a state from its first frame at the game's clip rate. Resolves with the perf time its first frame was shown (the anchor the
   * game's cues are timed from). `hold` keeps the last frame on screen (a KO) instead of falling back to idle. A state the fighter does not ship
   * resolves at once with `now` and shows nothing.
   */
  play(state: FighterState, take: number, hold = false): Promise<number> {
    const key = `${state}-${take}`;
    const v = this.videos.get(key);
    if (!v) return Promise.resolve(performance.now());
    this.token += 1;
    const mine = this.token;
    for (const [k, o] of this.videos) {
      if (k === key) continue;
      if (k !== 'idle-0') o.pause();
      o.style.opacity = '0';
    }
    v.style.opacity = '1';
    v.currentTime = 0;
    v.playbackRate = CLIP_RATE;
    v.onended = () => {
      if (!hold && this.token === mine) this.toIdle();
    };
    return new Promise<number>((resolve) => {
      let done = false;
      const fin = (t: number): void => {
        if (done) return;
        done = true;
        resolve(t);
      };
      const fv = v as FrameCallbackVideo;
      if (typeof fv.requestVideoFrameCallback === 'function') fv.requestVideoFrameCallback((now, meta) => fin(Math.max(now, meta.expectedDisplayTime ?? now)));
      setTimeout(() => fin(performance.now()), 700);
      void v.play().catch(() => fin(performance.now()));
    });
  }

  /** What is on screen: the key of the visible video (for the page's checks). */
  visibleKey(): string | null {
    for (const [k, v] of this.videos) if (v.style.opacity === '1') return k;
    return null;
  }

  idleRunning(): boolean {
    const v = this.videos.get('idle-0');
    return !!v && !v.paused && v.readyState >= 2 && v.currentTime > 0;
  }
}

export class Stage {
  readonly root: HTMLElement;
  readonly p1: FighterView;
  readonly p2: FighterView;
  private readonly bgImg: HTMLImageElement;
  private bgVid: HTMLVideoElement | null = null;
  private readonly world: HTMLElement;
  private readonly caption: HTMLElement;
  private arenaId = '';

  constructor(parent: HTMLElement) {
    this.root = el('div', 'pv-stage');
    this.world = el('div', 'pv-world');
    this.bgImg = el('img', 'pv-bg');
    this.bgImg.alt = '';
    this.world.append(this.bgImg);
    this.p1 = new FighterView('p1', this.world);
    this.p2 = new FighterView('p2', this.world);
    this.caption = el('div', 'pv-caption');
    this.root.append(this.world, this.caption);
    parent.append(this.root);
  }

  setArena(id: string): void {
    if (id === this.arenaId) return;
    this.arenaId = id;
    const a = getArena(id);
    this.bgImg.src = `${BASE}${a.file}`;
    this.bgVid?.remove();
    this.bgVid = null;
    if (a.loop) {
      const v = el('video', 'pv-bg pv-bg-loop');
      v.muted = true;
      v.loop = true;
      v.autoplay = true;
      v.playsInline = true;
      v.style.opacity = '0';
      v.addEventListener('playing', () => {
        v.style.opacity = '1';
      });
      v.src = `${BASE}${a.loop}`;
      this.bgImg.after(v);
      this.bgVid = v;
      void v.play().catch(() => undefined);
    }
  }

  /** The big caption on the stage (a demo step, a move name). Empty text hides it. */
  say(text: string): void {
    this.caption.textContent = text;
    this.caption.style.opacity = text ? '1' : '0';
  }

  /** A short light burst at a fighter's chest: where the blow lands, so the eye can check it against the ear. */
  flash(side: Side): void {
    const s = STAND[side];
    const f = el('div', 'pv-flash');
    f.style.left = `${s.cx}%`;
    f.style.top = `${s.feetY - s.h * 0.62}%`;
    this.world.append(f);
    setTimeout(() => f.remove(), 320);
  }

  fighter(side: Side): FighterView {
    return side === 'p1' ? this.p1 : this.p2;
  }
}
