// WI-6 (AUDIO-SPEC A7; orchestrator ruling WI-5c 3): the match-end sting is the LOCAL player's result. The loser hears playDefeat, the
// winner hears playVictory, in every mode: CPU, campaign (a 'failed' node is a loss) and BOTH clients of a friend match (each client is
// p1 locally, so `next.matchOver === 'p1'` is "I won" on both sides).
//
// The provider is a React hook and this repo has no DOM, so the REAL useFightController runs here on a minimal hook runtime (useState /
// useRef / useMemo / useCallback / useEffect / useLayoutEffect with React's deps semantics; state updates batched to a microtask) behind
// vi.mock('react'). Nothing in the provider is stubbed: only its edges are. The audio facade records the calls; secureRandom is pinned so
// the CPU / campaign opponent always picks STRIKE (randomMove(() => 0)); the friend transport is an in-memory pair; localStorage is a Map.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { FightController } from './fightProvider';
import type { MatchTransport } from '../transport/matchTransport';
import type { Move } from '../engine/fightEngine';

const H = vi.hoisted(() => {
  type Hook = { v?: unknown; deps?: readonly unknown[]; cleanup?: unknown; set?: (u: unknown) => void };
  type Q = Array<() => void>;
  const same = (a?: readonly unknown[], b?: readonly unknown[]): boolean => !!a && !!b && a.length === b.length && a.every((x, k) => Object.is(x, b[k]));
  class Root<T> {
    hooks: Hook[] = [];
    i = 0;
    dirty = false;
    rendering = false;
    scheduled = false;
    layout: Q = [];
    effects: Q = [];
    out!: T;
    constructor(private readonly fn: () => T) {}
    render(): T {
      let guard = 0;
      do {
        this.dirty = false;
        current = this as Root<unknown>;
        this.i = 0;
        this.rendering = true;
        try {
          this.out = this.fn();
        } finally {
          this.rendering = false;
          current = null;
        }
        for (const f of this.layout.splice(0)) f();
        for (const f of this.effects.splice(0)) f();
        guard += 1;
        if (guard > 100) throw new Error('render loop');
      } while (this.dirty);
      return this.out;
    }
    unmount(): void {
      for (const h of this.hooks) if (typeof h.cleanup === 'function') (h.cleanup as () => void)();
    }
  }
  let current: Root<unknown> | null = null;
  const hook = (): Hook => {
    const r = current as Root<unknown>;
    const h = r.hooks[r.i] ?? (r.hooks[r.i] = {});
    r.i += 1;
    return h;
  };
  const schedule = (r: Root<unknown>): void => {
    if (r.scheduled) return;
    r.scheduled = true;
    queueMicrotask(() => {
      r.scheduled = false;
      if (r.dirty) r.render();
    });
  };
  const eff = (f: () => unknown, deps: readonly unknown[] | undefined, q: 'layout' | 'effects'): void => {
    const r = current as Root<unknown>;
    const h = hook();
    if (deps && same(h.deps, deps)) return;
    h.deps = deps;
    r[q].push(() => {
      if (typeof h.cleanup === 'function') (h.cleanup as () => void)();
      h.cleanup = f();
    });
  };
  const api = {
    useState(init: unknown) {
      const r = current as Root<unknown>;
      const h = hook();
      if (!('v' in h)) {
        h.v = typeof init === 'function' ? (init as () => unknown)() : init;
        h.set = (u: unknown) => {
          const nv = typeof u === 'function' ? (u as (p: unknown) => unknown)(h.v) : u;
          if (Object.is(nv, h.v)) return;
          h.v = nv;
          r.dirty = true;
          if (!r.rendering) schedule(r);
        };
      }
      return [h.v, h.set];
    },
    useRef(init: unknown) {
      const h = hook();
      if (!('v' in h)) h.v = { current: init };
      return h.v;
    },
    useMemo(f: () => unknown, deps: readonly unknown[]) {
      const h = hook();
      if (!same(h.deps, deps)) {
        h.v = f();
        h.deps = deps;
      }
      return h.v;
    },
    useCallback(f: unknown, deps: readonly unknown[]) {
      const h = hook();
      if (!same(h.deps, deps)) {
        h.v = f;
        h.deps = deps;
      }
      return h.v;
    },
    useEffect: (f: () => unknown, deps?: readonly unknown[]) => eff(f, deps, 'effects'),
    useLayoutEffect: (f: () => unknown, deps?: readonly unknown[]) => eff(f, deps, 'layout'),
  };
  return { api, Root, calls: [] as string[], rng: { value: 0 } };
});

vi.mock('react', () => ({ ...H.api, default: H.api }));
vi.mock('../engine/secureRng', async (orig) => ({ ...(await orig<typeof import('../engine/secureRng')>()), secureRandom: () => H.rng.value }));
vi.mock('../audio/fightAudio', () => {
  const rec = (n: string) => (): void => void H.calls.push(n);
  return {
    playClockTick: rec('clockTick'),
    playDefeat: rec('defeat'),
    playFightBanner: rec('fightBanner'),
    playFlawless: rec('flawless'),
    playLockIn: rec('lockIn'),
    playPayout: rec('payout'),
    playRoundBanner: rec('roundBanner'),
    playStakeCommit: rec('stakeCommit'),
    playVictory: rec('victory'),
  };
});

const { useFightController } = await import('./fightProvider');

const store = new Map<string, string>();
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date'] });
  store.clear();
  (globalThis as { localStorage?: unknown }).localStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, String(v)),
    removeItem: (k: string) => void store.delete(k),
  };
  H.calls.length = 0;
  H.rng.value = 0; // randomMove(() => 0) = 'strike': every CPU / campaign opponent pick is STRIKE
});
afterEach(() => {
  vi.useRealTimers();
  delete (globalThis as { localStorage?: unknown }).localStorage;
});

const flush = async (): Promise<void> => {
  for (let k = 0; k < 6; k += 1) await Promise.resolve();
};
const stings = (): string[] => H.calls.filter((c) => c === 'victory' || c === 'defeat');

/** An in-memory relay: createRoom on one side, join on the other; picks and profiles are delivered to the PEER one tick later. */
function relayPair(): () => MatchTransport {
  type End = { pick: Array<(m: Move, ex: number) => void>; prof: Array<(id: string) => void>; pres: Array<(c: boolean) => void>; ev: Array<() => void> };
  const ends: End[] = [];
  let code: string | null = null;
  const later = (f: () => void): void => void setTimeout(f, 0);
  return () => {
    const me: End = { pick: [], prof: [], pres: [], ev: [] };
    ends.push(me);
    const peer = (): End | undefined => ends.find((e) => e !== me);
    const sub = <T,>(list: T[], cb: T): (() => void) => {
      list.push(cb);
      return () => void list.splice(list.indexOf(cb), 1);
    };
    return {
      createRoom: async () => (code = 'FRZTST'),
      join: async (c: string) => {
        if (c !== code) return false;
        later(() => ends.forEach((e) => e.pres.forEach((cb) => cb(true))));
        return true;
      },
      sendPick: (m: Move, ex: number) => later(() => peer()?.pick.forEach((cb) => cb(m, ex))),
      onOpponentPick: (cb) => sub(me.pick, cb),
      sendProfile: (id: string) => later(() => peer()?.prof.forEach((cb) => cb(id))),
      onOpponentProfile: (cb) => sub(me.prof, cb),
      onPresence: (cb) => sub(me.pres, cb),
      onMatchEvent: (cb) => sub(me.ev as unknown as Array<typeof cb>, cb),
      dispose: () => undefined,
    } satisfies MatchTransport;
  };
}

type Client = { root: InstanceType<typeof H.Root<FightController>>; ctl: () => FightController; move: Move };
function client(move: Move, factory?: () => MatchTransport): Client {
  const root = new H.Root<FightController>(() => (factory ? useFightController(factory) : useFightController()));
  root.render();
  return { root, ctl: () => root.out, move };
}

/** Drive every client through the phases a player clicks through (the FE's three actions: confirm fighter, commit stake, pick), until
 *  each one reaches matchEnd. */
async function playToEnd(clients: Client[], maxMs = 120_000): Promise<void> {
  for (let t = 0; t < maxMs; t += 20) {
    for (const c of clients) {
      const k = c.ctl();
      if (k.phase === 'charSelect') k.confirmFighter();
      else if (k.phase === 'stake') k.commitStake();
      else if (k.phase === 'picking' && !k.playerPick.locked) k.pick(c.move); // (roundEnd advances by itself: the UI never calls continueNext)
    }
    await flush();
    if (clients.every((c) => c.ctl().phase === 'matchEnd')) return;
    vi.advanceTimersByTime(20);
    await flush();
  }
  throw new Error(`no matchEnd after ${maxMs} ms: ${clients.map((c) => c.ctl().phase).join(', ')}`);
}

describe('WI-6 (A7): the LOSER hears playDefeat, the WINNER hears playVictory, in every mode', () => {
  for (const [label, move, want] of [['wins (block beats strike)', 'block', 'victory'], ['loses (strike beats throw)', 'throw', 'defeat']] as const) {
    it(`VERSUS CPU: the player ${label} -> exactly one ${want}, matching the receipt`, async () => {
      const c = client(move);
      c.ctl().enterModeSelect();
      await flush();
      c.ctl().startCpu('brute');
      await flush();
      await playToEnd([c]);
      expect(stings()).toEqual([want]);
      expect(c.ctl().receipt).not.toBeNull();
      expect(c.ctl().matchState.matchOver).toBe(want === 'victory' ? 'p1' : 'p2');
      c.root.unmount();
    });

    it(`CAMPAIGN node 1: the player ${label} -> exactly one ${want}, matching the campaign receipt (met / failed)`, async () => {
      const c = client(move);
      c.ctl().enterModeSelect();
      await flush();
      c.ctl().enterCampaign();
      await flush();
      c.ctl().startCampaignNode(1);
      await flush();
      await playToEnd([c]);
      expect(stings()).toEqual([want]);
      expect(c.ctl().campaignReceipt?.met).toBe(want === 'victory'); // met = the node conquered; failed (met false) = a loss
      c.root.unmount();
    });
  }

  it('VS FRIEND: BOTH clients hear their OWN result - the creator (block) wins and hears victory, the joiner (strike) loses and hears defeat', async () => {
    const factory = relayPair();
    const creator = client('block', factory);
    const joiner = client('strike', factory);
    creator.ctl().enterModeSelect();
    joiner.ctl().enterModeSelect();
    await flush();
    creator.ctl().startFriendCreate();
    await flush();
    await playToEndUntilRoom(creator);
    joiner.ctl().startFriendJoin(creator.ctl().friend.roomCode as string);
    await flush();
    const before = H.calls.length;
    await playToEnd([creator, joiner]);
    const tally = (): Record<string, number> => H.calls.slice(before).reduce<Record<string, number>>((a, n) => ((a[n] = (a[n] ?? 0) + 1), a), {});
    expect(tally().victory).toBe(1);
    expect(tally().defeat).toBe(1);
    expect(creator.ctl().matchState.matchOver).toBe('p1'); // the creator won: it is p1 locally
    expect(joiner.ctl().matchState.matchOver).toBe('p2'); // the joiner lost: ITS p1 (itself) lost
    creator.root.unmount();
    joiner.root.unmount();
  });

  it('VS FRIEND: the JOINER is p1 locally - its own pick is recorded as p1 and the creator`s as p2 (so matchOver === "p1" means "I won" on both sides)', async () => {
    const factory = relayPair();
    const creator = client('block', factory);
    const joiner = client('strike', factory);
    creator.ctl().enterModeSelect();
    joiner.ctl().enterModeSelect();
    await flush();
    creator.ctl().startFriendCreate();
    await flush();
    await playToEndUntilRoom(creator);
    joiner.ctl().startFriendJoin(creator.ctl().friend.roomCode as string);
    await flush();
    await playToEnd([creator, joiner]);
    const jh = joiner.ctl().matchState.history;
    const ch = creator.ctl().matchState.history;
    expect(jh.length).toBeGreaterThan(0);
    expect(jh.every((r) => r.p1 === 'strike' && r.p2 === 'block')).toBe(true);
    expect(ch.every((r) => r.p1 === 'block' && r.p2 === 'strike')).toBe(true);
    creator.root.unmount();
    joiner.root.unmount();
  });

  it('control: a CPU win plays NO defeat and a CPU loss plays NO victory (the sting is exactly the result, never both)', async () => {
    for (const move of ['block', 'throw'] as const) {
      H.calls.length = 0;
      const c = client(move);
      c.ctl().enterModeSelect();
      await flush();
      c.ctl().startCpu('brute');
      await flush();
      await playToEnd([c]);
      expect(stings()).toHaveLength(1);
      c.root.unmount();
    }
  });
});

/** Creator only: through charSelect and stake until its room code exists. */
async function playToEndUntilRoom(c: Client): Promise<void> {
  for (let t = 0; t < 10_000; t += 20) {
    const k = c.ctl();
    if (k.friend.roomCode) return;
    if (k.phase === 'charSelect') k.confirmFighter();
    else if (k.phase === 'stake') k.commitStake();
    await flush();
    vi.advanceTimersByTime(20);
    await flush();
  }
  throw new Error('the creator never got a room code');
}
