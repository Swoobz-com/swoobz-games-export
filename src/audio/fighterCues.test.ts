// WI-6b: the per-fighter select / confirm / victory hooks. Each fighter binds its OWN hooks; every hook is zero-parameter; which sound
// plays depends on the highlighted fighter and the slot only; the three are derived from the highlight transition, the phase transition
// and the provider's existing victory point, never from a value.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FIGHTERS } from '../characters';
import { setAudioBackendForTests, audioCueLogForTests } from './engine';
import { EVENT_PROFILE } from './cues';
import * as fightAudio from './fightAudio';
import { FIGHTER_HOOKS, FIGHTER_ID_ATTR, fighterIdFromTileAttr, localFighterId, noteLocalFighter, playFighterConfirm, playFighterSelect, playFighterVictory } from './fighterCues';
import { confirmsSelection, cuesForSelection, selectedFighterIn, selectionChangesFrom, SELECT_BACK_PHASES, SFX_CUES, type AudioPhase, type SelectionChange } from './gameAudio';
import type { AudioBackend, SourceHandle } from './scheduler';
import { bindSoundset, FIGHTER_SLOTS, soundsetOwner } from './soundsets';
import { SYNTH_IDS } from './synthVoices';
import { hypeActive } from './sampleBank';

// The hype pass (Tim 2026-10-12): while the cursor ships and is switched on, the select hook is silent (the cursor plays as the pick tick); while
// the pick slam ships and is on, the confirm hook plays the slam (a fanfare, on the confirm synth until decoded) plus the shouted name (a voice
// line: no synth, logged no-asset here). Each expectation below follows the switch, so the old behaviour stays pinned when a switch is off.
const CURSOR = hypeActive('cursor');
const SLAM = hypeActive('pickSlam');

// WI-7 fix round (verifier MAJOR, mutant M8): the placeholders are identical for every fighter, so the SOUND cannot tell which fighter's
// record was played. The binder is therefore observed directly: a pass-through spy records every bindSoundset call and the record it
// returned, so a hook that plays another fighter's record (or binds the wrong id) is seen by WHOSE record it used (soundsetOwner).
vi.mock('./soundsets', async (importOriginal) => {
  const real = await importOriginal<typeof import('./soundsets')>();
  return { ...real, bindSoundset: vi.fn(real.bindSoundset) };
});
const bindSpy = vi.mocked(bindSoundset);

const IDS = Object.keys(FIGHTERS);
const HOOKS = ['select', 'confirm', 'victory'] as const;
const PHASES: readonly AudioPhase[] = ['title', 'mode', 'campaignMap', 'charSelect', 'stake', 'vsIntro', 'roundIntro', 'fightBanner', 'picking', 'reveal', 'resolve', 'roundEnd', 'matchEnd'];

/** A running fake backend that records every synth it is asked to start. */
function fake(): { started: string[] } {
  const started: string[] = [];
  const b: AudioBackend = {
    nowPerf: () => 1000,
    isVisible: () => true,
    isRunning: () => true,
    currentCtxTime: () => 1,
    ctxAt: (perf) => perf / 1000,
    outputLatencyS: () => 0,
    hasSample: () => false,
    startSample: (): SourceHandle => ({ startCtx: 1, endCtx: 2, stop: () => undefined }),
    startSynth: (id): SourceHandle => {
      started.push(id);
      return { startCtx: 1, endCtx: 1.3, stop: () => undefined };
    },
  };
  setAudioBackendForTests(b);
  return { started };
}

afterEach(() => {
  setAudioBackendForTests(null);
  noteLocalFighter(null);
});

describe('each fighter binds its OWN select / confirm / victory hooks (soundsets.ts)', () => {
  it('the three slots are in the fighter slot set, and the roster is not empty (liveness)', () => {
    expect(IDS.length).toBeGreaterThanOrEqual(12);
    for (const h of HOOKS) expect(FIGHTER_SLOTS).toContain(h);
  });

  it('every fighter gets a distinct frozen record owned by that fighter, bound once, with a ZERO-parameter selector per hook returning a placeholder synth', () => {
    const seen = new Set<unknown>();
    for (const id of IDS) {
      const set = bindSoundset(id);
      expect(Object.isFrozen(set), id).toBe(true);
      expect(soundsetOwner(set), id).toBe(id);
      expect(bindSoundset(id), id).toBe(set);
      expect(seen.has(set), `${id} shares a record`).toBe(false);
      seen.add(set);
      for (const h of HOOKS) {
        expect(set[h].length, `${id}.${h}`).toBe(0);
        // shared set: the chosen shared sample (its synth is the stand-in until decoded); the identity is the record's owner, not the file
        // (the file is the same for every fighter: Tim's ruling 2026-10-11); the bare synth where none is chosen
        const v = set[h]();
        if (typeof v === 'string') expect(SYNTH_IDS).toContain(v);
        else {
          expect(v.url, `${id}.${h}`).toContain(`/shared/${h}-`);
          expect(SYNTH_IDS).toContain(v.fallback);
        }
      }
    }
    const standIn = (v: unknown): unknown => (typeof v === 'string' ? v : (v as { fallback: unknown }).fallback);
    expect(standIn(bindSoundset(IDS[0]).select())).toBe('fighterSelect');
    expect(standIn(bindSoundset(IDS[0]).confirm())).toBe('fighterConfirm');
    expect(standIn(bindSoundset(IDS[0]).victory())).toBe('fighterVictory');
  });

  it('an unknown id binds its own placeholder record and never throws; the cache is bounded', () => {
    expect(() => bindSoundset('no-such-fighter')).not.toThrow();
    expect(soundsetOwner(bindSoundset('no-such-fighter'))).toBe('no-such-fighter');
    for (let i = 0; i < 200; i += 1) expect(() => bindSoundset(`x-${i}`)).not.toThrow();
    expect(soundsetOwner(bindSoundset('x-199'))).toBe('x-199'); // beyond the cache, still its own
  });
});

describe('the hooks sound the HIGHLIGHTED fighter\'s selectors, once, with a fixed kind (zero-parameter)', () => {
  it('all three entry points are zero-parameter, and their kinds are the fixed module table', () => {
    for (const f of [playFighterSelect, playFighterConfirm, playFighterVictory]) expect(f.length).toBe(0);
    expect(FIGHTER_HOOKS).toEqual({ select: 'ui', confirm: 'ui', victory: 'fanfare' });
    expect(Object.isFrozen(FIGHTER_HOOKS)).toBe(true);
    expect(EVENT_PROFILE.ui.bus).toBe('ui');
    expect(EVENT_PROFILE.fanfare.duck).toBe('sting');
  });

  it('for EVERY fighter: select, confirm and victory each schedule one cue of that fighter, on that hook\'s synth', () => {
    const { started } = fake();
    for (const id of IDS) {
      noteLocalFighter(id);
      expect(localFighterId()).toBe(id);
      const before = audioCueLogForTests().length;
      playFighterSelect();
      playFighterConfirm();
      playFighterVictory();
      const fresh = audioCueLogForTests().slice(before);
      const name = hypeActive(`name-${id}`);
      const want = [...(CURSOR ? [] : [[`${id}/select`, 'ui']]), [`${id}/confirm`, SLAM ? 'fanfare' : 'ui'], ...(name ? [[`${id}/name`, 'voice']] : []), [`${id}/victory`, 'fanfare']];
      expect(fresh.map((e) => [e.cueId.replace(/#\d+$/, ''), e.kind]), id).toEqual(want);
      expect(fresh.filter((e) => e.kind !== 'voice').every((e) => e.disposition === 'schedule' && e.via === 'synth'), id).toBe(true);
      // the shouted name is a voice line: no synth stands in, so with nothing decoded it is logged no-asset and silent
      expect(fresh.filter((e) => e.kind === 'voice').every((e) => e.disposition === 'no-asset'), id).toBe(true);
    }
    expect(started.filter((s) => s === 'fighterSelect')).toHaveLength(CURSOR ? 0 : IDS.length);
    expect(started.filter((s) => s === 'fighterConfirm')).toHaveLength(IDS.length);
    expect(started.filter((s) => s === 'fighterVictory')).toHaveLength(IDS.length);
  });

  it('for EVERY fighter, every hook plays from THAT fighter\'s own record: each bind names the highlighted id and the record used is owned by it (kills M8)', () => {
    fake();
    for (const id of IDS) {
      noteLocalFighter(id);
      // a hype hook that does not play the fighter's record (the cursor, the slam) has nothing to bind; the victory always plays it
      for (const play of [...(CURSOR ? [] : [playFighterSelect]), ...(SLAM ? [] : [playFighterConfirm]), playFighterVictory]) {
        bindSpy.mockClear();
        play();
        expect(bindSpy.mock.calls.length, `${id}: the hook did not bind a soundset`).toBeGreaterThanOrEqual(1);
        expect(bindSpy.mock.calls.map((c) => c[0]), id).toEqual(bindSpy.mock.calls.map(() => id));
        for (const r of bindSpy.mock.results) {
          expect(r.type, id).toBe('return');
          expect(soundsetOwner(r.value as ReturnType<typeof bindSoundset>), `${id}: played another fighter's record`).toBe(id);
        }
      }
    }
  });

  it('positive control: the owner test distinguishes fighters, while every fighter plays the one shared file set', () => {
    const a = bindSoundset(IDS[0]);
    const b = bindSoundset(IDS[1]);
    const urlOf = (v: unknown): string => (typeof v === 'string' ? v : (v as { url: string }).url);
    expect(urlOf(a.select())).toContain('/shared/select-');
    expect(urlOf(b.select())).toContain('/shared/select-');
    expect(soundsetOwner(a)).not.toBe(soundsetOwner(b));
  });

  it('with no fighter named, every hook is silent (there is no identity to play); naming one then clearing it silences them again', () => {
    const { started } = fake();
    playFighterSelect();
    playFighterConfirm();
    playFighterVictory();
    expect(started).toEqual([]);
    noteLocalFighter('sora-yari');
    playFighterConfirm();
    expect(started).toEqual(['fighterConfirm']);
    noteLocalFighter(null);
    playFighterConfirm();
    expect(started).toEqual(['fighterConfirm']);
  });

  it('only a plain id is accepted as an identity (anything else clears it)', () => {
    for (const bad of ['', 'UPPER', 'a b', '../x', 'x'.repeat(80), '-lead']) {
      noteLocalFighter('sora-yari');
      noteLocalFighter(bad);
      expect(localFighterId(), JSON.stringify(bad)).toBeNull();
    }
    noteLocalFighter('ir37-pink-tessen');
    expect(localFighterId()).toBe('ir37-pink-tessen');
  });

  it('a backend that throws never throws out of a hook', () => {
    const boom = (): never => {
      throw new Error('backend exploded');
    };
    setAudioBackendForTests({ nowPerf: boom, isVisible: boom, isRunning: boom, currentCtxTime: boom, ctxAt: boom, outputLatencyS: boom, hasSample: boom, startSample: boom, startSynth: boom });
    noteLocalFighter('sora-yari');
    expect(() => playFighterSelect()).not.toThrow();
    expect(() => playFighterConfirm()).not.toThrow();
    expect(() => playFighterVictory()).not.toThrow();
  });

  it('RG-C5: the same fighter and the same hook sound identically every time (a fixed synth, a fixed kind), whatever came before', () => {
    const { started } = fake();
    noteLocalFighter('thorn-warden');
    for (let i = 0; i < 5; i += 1) playFighterVictory();
    expect(new Set(started)).toEqual(new Set(['fighterVictory']));
    const kinds = new Set(audioCueLogForTests().map((e) => e.kind));
    expect([...kinds]).toEqual(['fanfare']);
  });
});

describe('the victory foley rides the provider\'s existing victory point (playVictory), nothing else', () => {
  it('playVictory() sounds the sting and, when a fighter is named, that fighter\'s foley; with none it is the sting alone (unchanged)', () => {
    const { started } = fake();
    fightAudio.playVictory();
    expect(started).toEqual(['victory']);
    noteLocalFighter('satoshi-odachi');
    fightAudio.playVictory();
    expect(started).toEqual(['victory', 'victory', 'fighterVictory']);
  });

  it('playDefeat() never sounds a victory foley, whoever is highlighted', () => {
    const { started } = fake();
    noteLocalFighter('satoshi-odachi');
    fightAudio.playDefeat();
    expect(started).toEqual(['defeat']);
  });

  it('the facade is still the 15 zero-parameter play*() functions', () => {
    const names = Object.keys(fightAudio).sort();
    expect(names).toHaveLength(15);
    for (const n of names) expect((fightAudio as Record<string, () => void>)[n].length, n).toBe(0);
  });
});

describe('select: the SAME highlight transition that draws the selection (gameAudio.ts), once per selection', () => {
  const T = 'fr-select-tile';
  const SEL = 'fr-select-tile fr-select-selected';
  const ch = (extra: Partial<SelectionChange> = {}): SelectionChange => ({ region: 'pickTick', oldClass: T, newClass: SEL, visible: true, tile: true, fighter: 'sora-yari', ...extra });

  it('a fighter tile gaining the highlight plays the tick AND names the fighter and sounds its select hook; the pick tick is first and unchanged', () => {
    const plays = cuesForSelection([ch()]);
    expect(plays).toHaveLength(2);
    expect(plays[0]).toBe(SFX_CUES.pickTick);
    const { started } = fake();
    plays[1]();
    expect(localFighterId()).toBe('sora-yari');
    expect(started).toEqual(CURSOR ? [] : ['fighterSelect']);
  });

  it('every silent case of the tick is silent for the hook too: losing the highlight, a re-render, a hidden tile, a non-tile, no region, an unknown region', () => {
    expect(cuesForSelection([ch({ oldClass: SEL, newClass: T })])).toEqual([]);
    expect(cuesForSelection([ch({ oldClass: SEL, newClass: SEL })])).toEqual([]);
    expect(cuesForSelection([ch({ visible: false })])).toEqual([]);
    expect(cuesForSelection([ch({ tile: false })])).toEqual([]);
    expect(cuesForSelection([ch({ region: null })])).toEqual([]);
    expect(cuesForSelection([ch({ region: 'toString' })])).toEqual([]);
  });

  it('a tile that shows no fighter (an arena tile, a mystery tile, no fighter field) plays the tick only', () => {
    expect(cuesForSelection([ch({ fighter: null })])).toEqual([SFX_CUES.pickTick]);
    expect(cuesForSelection([ch({ fighter: '' })])).toEqual([SFX_CUES.pickTick]);
    const { fighter: _drop, ...noField } = ch();
    void _drop;
    expect(cuesForSelection([noField])).toEqual([SFX_CUES.pickTick]);
  });

  it('one selection change (the old tile loses, the new one gains) sounds ONE select', () => {
    const plays = cuesForSelection([ch({ oldClass: SEL, newClass: T, fighter: 'thorn-warden' }), ch({ fighter: 'sora-yari' })]);
    expect(plays).toHaveLength(2);
  });

  it('the observer records carry the fighter from the tile\'s frozen data-fighter-id (WI-7-R1 #3); no attribute = no fighter', () => {
    const regionEl = { getAttribute: () => 'pickTick' };
    const tile = (fid: string | null, src = '/assets/enemies/thorn-warden-pfp.webp') => ({
      getAttribute: (n: string) => (n === 'class' ? SEL : n === FIGHTER_ID_ATTR ? fid : null),
      closest: (sel: string) => (sel === '[hidden]' ? null : regionEl),
      getClientRects: () => ({ length: 1 }),
      tagName: 'BUTTON',
      parentElement: regionEl as never,
      querySelector: (sel: string) => (sel === 'img' ? { getAttribute: (n: string) => (n === 'src' ? src : null) } : null),
    });
    const rec = (t: ReturnType<typeof tile>) => ({ type: 'attributes', attributeName: 'class', oldValue: T, target: t });
    expect(FIGHTER_ID_ATTR).toBe('data-fighter-id');
    expect(selectionChangesFrom([rec(tile('ir48-hex-paper-lord'))])[0].fighter).toBe('ir48-hex-paper-lord');
    expect(selectionChangesFrom([rec(tile(null))])[0].fighter).toBeNull();
    // the portrait no longer carries identity: a renamed / moved src neither mutes nor re-routes the cue (verifier P1)
    expect(selectionChangesFrom([rec(tile('sora-yari', '/assets/portraits/whatever.webp'))])[0].fighter).toBe('sora-yari');
    expect(selectionChangesFrom([rec(tile('sora-yari', ''))])[0].fighter).toBe('sora-yari');
  });

  it('fighterIdFromTileAttr accepts a plain id only', () => {
    expect(fighterIdFromTileAttr('sora-yari')).toBe('sora-yari');
    expect(fighterIdFromTileAttr('ir37-pink-tessen')).toBe('ir37-pink-tessen');
    for (const bad of [null, undefined, '', 'UPPER', 'a b', '/assets/enemies/sora-yari-pfp.webp', '../x', '-lead', 'x'.repeat(80)]) expect(fighterIdFromTileAttr(bad), String(bad)).toBeNull();
  });

  it('the highlight already on screen when the screen opens names the fighter (selectedFighterIn reads the tile attribute)', () => {
    const root = (fid: string | null) => ({
      querySelector: (sel: string) => (sel === '.fr-select-tile.fr-select-selected' ? { getAttribute: (n: string) => (n === FIGHTER_ID_ATTR ? fid : null) } : null),
    });
    expect(selectedFighterIn(root('gargoyle'))).toBe('gargoyle');
    expect(selectedFighterIn(root(null))).toBeNull();
    expect(selectedFighterIn({ querySelector: () => null })).toBeNull();
  });

  it('every fighter in the registry has an id the tile attribute accepts (no fighter is silently unnamed)', () => {
    for (const id of IDS) expect(fighterIdFromTileAttr(id), id).toBe(id);
  });
});

describe('confirm: the select screen left FORWARD, once (a state transition of the closed view)', () => {
  it('true only from charSelect to a phase that is not charSelect itself and not its Back targets', () => {
    expect(SELECT_BACK_PHASES).toEqual(['mode', 'campaignMap']);
    const yes: Array<[AudioPhase | null, AudioPhase]> = [];
    for (const from of [null, ...PHASES]) for (const to of PHASES) if (confirmsSelection(from, to)) yes.push([from, to]);
    expect(yes.every(([f]) => f === 'charSelect')).toBe(true);
    const targets = yes.map(([, to]) => to);
    expect(targets).toContain('stake');
    expect(targets).not.toContain('charSelect');
    expect(targets).not.toContain('mode');
    expect(targets).not.toContain('campaignMap');
    expect(confirmsSelection('stake', 'charSelect')).toBe(false); // coming BACK onto the screen is not a confirm
    expect(confirmsSelection(null, 'stake')).toBe(false);
    expect(confirmsSelection('title', 'mode')).toBe(false);
  });
});
