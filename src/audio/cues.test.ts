// cues.test (AUDIO-SPEC r3 A5, traceability rows "every combo contact gets audio", "KO impact on the final decisive
// contact", "block / parry, counter, shield distinct; shield != hit", "BULK keeps normal-hit presentation").
// cuesForPlan is pure: every case builds a REAL plan with the real planner from real manifests (or a synthetic
// clip-less fighter for the CSS paths) and asserts the A5 cue table on it.
import { describe, expect, it } from 'vitest';
import { FIGHTERS } from '../characters';
import { clipVariants } from '../characters/types';
import type { FighterDef, FighterState } from '../characters/types';
import { createMatch } from '../engine/fightEngine';
import type { ExchangeOutcome, MatchState, Move } from '../engine/fightEngine';
import { exchangeFactsFrom } from '../fight/exchangeFacts';
import type { CampaignAudioFacts, ExchangeFacts } from '../fight/exchangeFacts';
import { planExchange } from '../fight/exchangePlan';
import type { ExchangePlan, Side, TakePicks } from '../fight/exchangePlan';
import { contact0BeatId, CUE_KINDS, cuesForPlan, QUICK_WHOOSH_BELOW_MS, type Cue } from './cues';
import { bindSoundset, FIGHTER_SLOTS, GLOBAL_SLOTS, GLOBAL_SOUNDS } from './soundsets';
import { SYNTH_IDS } from './synthVoices';

const NONE: CampaignAudioFacts = { absorbed: false, defenseKind: null, guarded: false };
const SHIELD: CampaignAudioFacts = { absorbed: true, defenseKind: 'shield', guarded: false };
const BULK: CampaignAudioFacts = { absorbed: true, defenseKind: 'bulk', guarded: false };
const GUARD: CampaignAudioFacts = { absorbed: false, defenseKind: null, guarded: true };
const LOSE: Record<Move, Move> = { strike: 'throw', throw: 'block', block: 'strike' };
const MOVES: readonly Move[] = ['strike', 'throw', 'block'];
const ON = { accumulateHitstop: true } as const;
const fighter = (id: string): FighterDef => {
  const d = FIGHTERS[id];
  if (!d) throw new Error(`no fighter ${id}`);
  return d;
};
const NOCLIP: FighterDef = { id: 'noclip', name: 'NOCLIP', still: '', faces: 'right', clips: {}, quotes: [] };

function hitFacts(p1: FighterDef, p2: FighterDef, winner: Side, move: Move, roundEnding: boolean, camp = NONE, reduced = false): ExchangeFacts {
  const outcome: ExchangeOutcome = { kind: 'hit', winner, move, loserMove: LOSE[move] };
  const rec = winner === 'p1' ? { p1: move, p2: LOSE[move] } : { p1: LOSE[move], p2: move };
  const state: MatchState = { ...createMatch(), roundOver: roundEnding ? winner : undefined, history: [{ ...rec, outcome }] };
  return exchangeFactsFrom(state, outcome, camp, reduced, p1, p2);
}
function clashFacts(p1: FighterDef, p2: FighterDef, move: Move, reduced = false): ExchangeFacts {
  const outcome: ExchangeOutcome = { kind: 'clash' };
  const state: MatchState = { ...createMatch(), history: [{ p1: move, p2: move, outcome }] };
  return exchangeFactsFrom(state, outcome, NONE, reduced, p1, p2);
}
const plan = (facts: ExchangeFacts, picks: TakePicks = { p1: 0, p2: 0 }): ExchangePlan => planExchange(facts, picks, ON);
/** A compact, order-preserving view: `beatId owner slot kind`. */
const view = (cues: readonly Cue[]): string[] => cues.map((c) => `${c.beatId} ${c.owner ?? 'global'} ${c.slot} ${c.kind}`);
const onBeat = (cues: readonly Cue[], beatId: string): string[] => view(cues.filter((c) => c.beatId === beatId));

const gargoyle = fighter('gargoyle-spear');
const thorn = fighter('thorn-warden');
const ir37 = fighter('ir37-pink-tessen');
const eclipse = fighter('eclipse-ofuda');
const sora = fighter('sora-yari');

describe('cuesForPlan: the A5 rows on real plans', () => {
  it('clipHit strike (gargoyle take 0, p1 wins, not round-ending): exert, whoosh, impact + hurt material + hurt vocal', () => {
    const p = plan(hitFacts(gargoyle, thorn, 'p1', 'strike', false));
    expect(p.path).toBe('clipHit');
    expect(view(cuesForPlan(p))).toEqual([
      'exert p1 exert exert',
      'swing p1 strikeWhoosh swing',
      'contact-0 p1 strikeImpact contact',
      'contact-0 p2 hurtMaterial contact',
      'contact-0 p2 hurtVocal exert',
    ]);
  });

  it('clipHit throw string (thorn [1917, 2208]): a grab at the swing, a slam AND hurt material at EVERY contact, the vocal at i = 0 only', () => {
    const p = plan(hitFacts(gargoyle, thorn, 'p2', 'throw', false));
    expect(p.beats.filter((b) => b.kind === 'contact')).toHaveLength(2);
    const cues = cuesForPlan(p);
    expect(onBeat(cues, 'swing')).toEqual(['swing p2 throwGrab swing']);
    expect(onBeat(cues, 'contact-0')).toEqual(['contact-0 p2 throwSlam contact', 'contact-0 p1 hurtMaterial contact', 'contact-0 p1 hurtVocal exert']);
    expect(onBeat(cues, 'contact-1')).toEqual(['contact-1 p2 throwSlam contact', 'contact-1 p1 hurtMaterial contact']);
  });

  it('clipHit special (ir37, round-ending): charge at start, exert, the release is a swing-family cue, a special contact at each blow, KO layers + koCall', () => {
    const p = plan(hitFacts(ir37, gargoyle, 'p1', 'strike', true));
    expect(p.attackerState).toBe('special');
    const cues = cuesForPlan(p);
    expect(view(cues)).toEqual([
      'start p1 specialCharge charge',
      'exert p1 exert exert',
      'swing p1 quickWhoosh swing', // the ir37 take-0 release is 65 ms after its anchor: the quick flick (QUICK_WHOOSH_BELOW_MS)
      'contact-0 p1 specialContact contact',
      'contact-0 p2 hurtMaterial contact',
      'contact-1 p1 specialContact contact',
      'contact-1 p2 hurtMaterial contact',
      'contact-1 global koSweet koSweet',
      'contact-1 p2 koVocal exert',
      'koCall global voiceKo voice',
    ]);
    // D8: every special slot carries the REGISTERED clip url of the take the plan chose; nothing else carries one
    const url = clipVariants(ir37, 'special')[0].url;
    expect(p.specialUrl).toBe(url);
    for (const c of cues) expect(c.specialUrl, c.id).toBe(c.slot.startsWith('special') ? url : null);
  });

  it('clipHit block-counter (eclipse block): exert + parry (the winner), counter impact, loser hurt; no swing', () => {
    const p = plan(hitFacts(eclipse, gargoyle, 'p1', 'block', false));
    expect(p.path).toBe('clipHit');
    expect(view(cuesForPlan(p))).toEqual([
      'exert p1 exert exert',
      'parry p1 parry parry',
      'contact-0 p1 counterImpact counter',
      'contact-0 p2 hurtMaterial contact',
      'contact-0 p2 hurtVocal exert',
    ]);
  });

  it('any KO, final contact: koSweet is ADDED and koVocal REPLACES hurtVocal; one koCall on the voice bus', () => {
    let checked = 0;
    for (const move of MOVES) {
      const p = plan(hitFacts(thorn, gargoyle, 'p1', move, true)); // thorn ships no special: the plain KO row
      expect(p.attackerState, move).not.toBe('special');
      checked += 1;
      const cues = cuesForPlan(p);
      const final = p.beats.filter((b) => b.kind === 'contact').pop()!;
      const atFinal = onBeat(cues, final.id);
      expect(atFinal, move).toContain(`${final.id} global koSweet koSweet`);
      expect(atFinal, move).toContain(`${final.id} p2 koVocal exert`);
      expect(atFinal.some((x) => x.includes('hurtVocal')), move).toBe(false);
      expect(cues.filter((c) => c.kind === 'voice').map((c) => c.slot), move).toEqual(['voiceKo']);
    }
    expect(checked).toBe(3);
  });

  it('shield absorb: the attacker keeps its pre-contact layers; every contact is a shieldAbsorb, with NO hurt, vocal, KO layer or koCall', () => {
    for (const move of MOVES) {
      const p = plan(hitFacts(thorn, gargoyle, 'p1', move, false, SHIELD));
      expect(p.absorb).toBe('shield');
      const cues = cuesForPlan(p);
      const contacts = p.beats.filter((b) => b.kind === 'contact');
      for (const b of contacts) expect(onBeat(cues, b.id), `${move} ${b.id}`).toEqual([`${b.id} global shieldAbsorb shieldAbsorb`]);
      expect(cues.some((c) => /hurt|Vocal|koSweet|voiceKo|Impact|Slam/.test(c.slot)), move).toBe(false);
      expect(cues.some((c) => c.slot === 'exert'), move).toBe(true);
      // the pre-contact layer is the move's own: whoosh / grab, or the block's parry
      const pre = cues.filter((c) => c.beforeContact0 && c.slot !== 'exert').map((c) => c.slot);
      expect(pre, move).toEqual([move === 'throw' ? 'throwGrab' : move === 'block' ? 'parry' : 'strikeWhoosh']);
    }
  });

  it('BULK and GUARD give exactly the cue list of an unabsorbed hit (deep-equal), on every move and on a KO', () => {
    for (const move of MOVES) {
      for (const ko of [false, true]) {
        const none = cuesForPlan(plan(hitFacts(thorn, gargoyle, 'p1', move, ko, NONE)));
        expect(cuesForPlan(plan(hitFacts(thorn, gargoyle, 'p1', move, ko, BULK))), `${move} ko=${ko} bulk`).toEqual(none);
        expect(cuesForPlan(plan(hitFacts(thorn, gargoyle, 'p1', move, ko, GUARD))), `${move} ko=${ko} guard`).toEqual(none);
      }
    }
    // control: the shield list really differs, so the deep-equal above is not vacuous
    expect(cuesForPlan(plan(hitFacts(thorn, gargoyle, 'p1', 'strike', false, SHIELD)))).not.toEqual(cuesForPlan(plan(hitFacts(thorn, gargoyle, 'p1', 'strike', false, NONE))));
  });

  it('clipClash: one whoosh per side (a grab on a throw clash); at the clash p1 clash + p2 clash + global clashSweet', () => {
    const s = plan(clashFacts(sora, gargoyle, 'strike'));
    expect(s.path).toBe('clipClash');
    expect(view(cuesForPlan(s))).toEqual([
      'swing-p1 p1 strikeWhoosh swing',
      'swing-p2 p2 strikeWhoosh swing',
      'clash p1 clash clash',
      'clash p2 clash clash',
      'clash global clashSweet clash',
    ]);
    const t = plan(clashFacts(thorn, gargoyle, 'throw'));
    expect(t.path).toBe('clipClash');
    expect(cuesForPlan(t).filter((c) => c.kind === 'swing').map((c) => c.slot)).toEqual(['throwGrab', 'throwGrab']);
  });

  it('CSS paths (no clip): the same slots, no exert; cssBlock\'s swing is the striker\'s, i.e. the loser\'s', () => {
    expect(view(cuesForPlan(plan(hitFacts(NOCLIP, NOCLIP, 'p1', 'strike', false))))).toEqual([
      'swing p1 quickWhoosh swing', // a CSS lunge swings at +0: the quick flick
      'contact-0 p1 strikeImpact contact',
      'contact-0 p2 hurtMaterial contact',
      'contact-0 p2 hurtVocal exert',
    ]);
    expect(view(cuesForPlan(plan(hitFacts(NOCLIP, NOCLIP, 'p2', 'throw', true))))).toEqual([
      'swing p2 throwGrab swing',
      'contact-0 p2 throwSlam contact',
      'contact-0 p1 hurtMaterial contact',
      'contact-0 global koSweet koSweet',
      'contact-0 p1 koVocal exert',
      'koCall global voiceKo voice',
    ]);
    const block = plan(hitFacts(NOCLIP, NOCLIP, 'p1', 'block', false));
    expect(block.path).toBe('cssBlock');
    expect(view(cuesForPlan(block))).toEqual([
      'swing p2 quickWhoosh swing',
      'parry p1 parry parry',
      'contact-0 p1 counterImpact counter',
      'contact-0 p2 hurtMaterial contact',
      'contact-0 p2 hurtVocal exert',
    ]);
    expect(view(cuesForPlan(plan(clashFacts(NOCLIP, NOCLIP, 'block'))))).toEqual([
      'swing-p1 p1 quickWhoosh swing',
      'swing-p2 p2 quickWhoosh swing',
      'clash p1 clash clash',
      'clash p2 clash clash',
      'clash global clashSweet clash',
    ]);
  });

  it('reduced motion keeps meaningful audio: contact, parry, clash, the KO layers and koCall, with no swing or exert', () => {
    for (const move of MOVES) {
      for (const ko of [false, true]) {
        const p = plan(hitFacts(thorn, gargoyle, 'p1', move, ko, NONE, true));
        expect(p.path).toBe('reduced');
        const cues = cuesForPlan(p);
        expect(cues.some((c) => c.kind === 'swing' || c.slot === 'exert'), `${move} ${ko}`).toBe(false);
        expect(cues.filter((c) => c.kind === 'contact' || c.kind === 'counter').length, `${move} ${ko}`).toBeGreaterThanOrEqual(2);
        expect(cues.some((c) => c.kind === 'parry'), `${move} ${ko}`).toBe(move === 'block');
        expect(cues.some((c) => c.kind === 'koSweet'), `${move} ${ko}`).toBe(ko);
        expect(cues.some((c) => c.kind === 'voice'), `${move} ${ko}`).toBe(ko);
      }
    }
    const clash = plan(clashFacts(thorn, gargoyle, 'strike', true));
    expect(clash.path).toBe('reduced');
    expect(view(cuesForPlan(clash))).toEqual(['clash p1 clash clash', 'clash p2 clash clash', 'clash global clashSweet clash']);
  });
});

// ------------------------------------------------------------------------------------------------
// SWEEP: every registered take of every fighter, both sides, every move, KO / non-KO, shield / none.
// ------------------------------------------------------------------------------------------------
const IMPACT_FOR_CONTACT = new Set(['contact', 'counter', 'shieldAbsorb']);

describe('cuesForPlan: the sweep over every registered take', () => {
  it('every contact beat gets exactly ONE attacker-side impact cue (34/34 i >= 1 contacts were silent before WI-5); ids are unique; pure and frozen', () => {
    let plans = 0;
    let contactsI1 = 0;
    const ids = Object.keys(FIGHTERS);
    for (const wid of ids) {
      const w = fighter(wid);
      for (const lid of [ids[0], wid]) {
        const l = fighter(lid);
        for (const move of MOVES) {
          for (const ko of [false, true]) {
            for (const camp of ko ? [NONE] : [NONE, SHIELD]) {
              const shapeFacts = hitFacts(w, l, 'p1', move, ko, camp);
              const shape = planExchange(shapeFacts, { p1: 0, p2: 0 });
              const atkTakes = shape.attackerState ? Math.max(1, clipVariants(w, shape.attackerState as FighterState).length) : 1;
              for (let t = 0; t < atkTakes; t += 1) {
                const p = plan(shapeFacts, { p1: t, p2: 0 });
                plans += 1;
                const cues = cuesForPlan(p);
                // purity: the same plan gives the same list, every cue frozen, ids unique, every beat known
                expect(cuesForPlan(p)).toEqual(cues);
                expect(Object.isFrozen(cues)).toBe(true);
                expect(cues.every((c) => Object.isFrozen(c))).toBe(true);
                expect(new Set(cues.map((c) => c.id)).size).toBe(cues.length);
                const beatIds = new Set(p.beats.map((b) => b.id));
                expect(cues.every((c) => beatIds.has(c.beatId))).toBe(true);
                expect(cues.every((c) => CUE_KINDS.includes(c.kind))).toBe(true);
                for (const b of p.beats.filter((x) => x.kind === 'contact')) {
                  const impact = cues.filter((c) => c.beatId === b.id && IMPACT_FOR_CONTACT.has(c.kind) && (c.owner === p.attacker || c.slot === 'shieldAbsorb'));
                  expect(impact, `${wid} ${move} ko=${ko} take ${t} ${b.id}`).toHaveLength(1);
                  if (b.index >= 1) contactsI1 += 1;
                }
                // beforeContact0 is exactly the pre-contact beats
                for (const c of cues) {
                  const kind = p.beats.find((b) => b.id === c.beatId)!.kind;
                  expect(c.beforeContact0, c.id).toBe(['start', 'exert', 'swing', 'parry'].includes(kind));
                }
              }
            }
          }
        }
      }
    }
    expect(plans).toBeGreaterThan(300);
    expect(contactsI1).toBeGreaterThan(0); // liveness: the multi-contact strings were really swept
  });

  it('a cue list names sides, never a fighter: no fighter id appears anywhere in it', () => {
    const p = plan(hitFacts(thorn, gargoyle, 'p1', 'throw', true));
    const text = JSON.stringify(cuesForPlan(p));
    for (const id of Object.keys(FIGHTERS)) expect(text).not.toContain(id);
    // control: the plan itself does carry an id-bearing url when a special plays, and that url reaches ONLY specialUrl
    const sp = plan(hitFacts(ir37, gargoyle, 'p1', 'strike', true));
    const withUrl = cuesForPlan(sp).filter((c) => c.specialUrl !== null);
    expect(withUrl.length).toBeGreaterThan(0);
    expect(withUrl.every((c) => c.slot.startsWith('special'))).toBe(true);
  });

  it('QUICK_WHOOSH_BELOW_MS: on the clip paths ONLY ir37 `special` take 0 has a swing beat this close to its anchor (the frozen set)', () => {
    const quick = new Set<string>();
    let swings = 0;
    for (const id of Object.keys(FIGHTERS)) {
      const w = fighter(id);
      for (const move of MOVES) {
        for (const ko of [false, true]) {
          const shape = planExchange(hitFacts(w, gargoyle, 'p1', move, ko), { p1: 0, p2: 0 });
          if (shape.path !== 'clipHit' || !shape.attackerState) continue;
          clipVariants(w, shape.attackerState as FighterState).forEach((_, t) => {
            const p = plan(hitFacts(w, gargoyle, 'p1', move, ko), { p1: t, p2: 0 });
            for (const c of cuesForPlan(p).filter((x) => x.kind === 'swing')) {
              swings += 1;
              if (c.slot === 'quickWhoosh') quick.add(`${id} ${p.attackerState}#${t}`);
            }
          });
        }
      }
    }
    expect(swings).toBeGreaterThan(50);
    expect([...quick]).toEqual(['ir37-pink-tessen special#0']);
    expect(QUICK_WHOOSH_BELOW_MS).toBe(120);
  });

  it('contact0BeatId: contact 0 on a hit path, the clash beat on a clash path', () => {
    expect(contact0BeatId(plan(hitFacts(thorn, gargoyle, 'p1', 'throw', false)))).toBe('contact-0');
    expect(contact0BeatId(plan(clashFacts(sora, gargoyle, 'strike')))).toBe('clash');
    expect(contact0BeatId(plan(clashFacts(NOCLIP, NOCLIP, 'strike')))).toBe('clash');
  });
});

describe('soundsets (WI-5 synth placeholders)', () => {
  it('bindSoundset gives one frozen ZERO-parameter selector per fighter slot; the globals likewise', () => {
    for (const id of Object.keys(FIGHTERS)) {
      const set = bindSoundset(id);
      expect(Object.isFrozen(set)).toBe(true);
      expect(Object.keys(set).sort()).toEqual([...FIGHTER_SLOTS].sort());
      for (const slot of FIGHTER_SLOTS) expect(set[slot].length, `${id} ${slot}`).toBe(0);
      expect(bindSoundset(id)).toBe(set); // bound once
    }
    expect(Object.keys(GLOBAL_SOUNDS).sort()).toEqual([...GLOBAL_SLOTS].sort());
    for (const slot of GLOBAL_SLOTS) expect(GLOBAL_SOUNDS[slot].length).toBe(0);
    expect(() => bindSoundset('no-such-fighter')).not.toThrow(); // audio never throws
  });

  it('impact-family slots play a synth; slots with no synth in §C are silent placeholders (no-asset), never a doubled synth', () => {
    // a fighter with no manifest binds the placeholder set (a fighter WITH chosen samples binds SampleVoices, see sampleBank.test.ts)
    const set = bindSoundset('no-such-fighter');
    const synthOf = (v: unknown): string | null => (typeof v === 'string' ? v : null);
    expect(synthOf(set.strikeImpact())).toBe('strike');
    expect(synthOf(set.throwSlam())).toBe('throw');
    expect(synthOf(set.parry())).toBe('parry');
    expect(synthOf(set.counterImpact())).toBe('counter');
    expect(synthOf(set.strikeWhoosh())).toBe('swing');
    expect(synthOf(set.throwGrab())).toBe('swing');
    expect(synthOf(set.specialRelease())).toBe('swing');
    expect(synthOf(set.quickWhoosh())).toBe('swingQuick');
    expect(synthOf(set.specialContact())).toBe('strike');
    // the global layers are the chosen samples now, each standing in as its synth until decoded
    expect(GLOBAL_SOUNDS.koSweet()).toMatchObject({ fallback: 'ko' });
    expect(GLOBAL_SOUNDS.clashSweet()).toMatchObject({ fallback: 'clash' });
    expect(GLOBAL_SOUNDS.shieldAbsorb()).toMatchObject({ fallback: 'shieldAbsorb' });
    for (const v of [set.exert(), set.hurtMaterial(), set.hurtVocal(), set.koVocal(), set.clash(), set.specialCharge(), GLOBAL_SOUNDS.voiceKo()]) {
      expect(typeof v).toBe('object');
      expect(v).toMatchObject({ fallback: null });
    }
    for (const slot of FIGHTER_SLOTS) {
      const v = set[slot]();
      if (typeof v === 'string') expect(SYNTH_IDS).toContain(v);
    }
  });
});
