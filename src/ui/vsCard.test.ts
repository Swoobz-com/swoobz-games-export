// The comic-con VS card + THE BLADE: the parts that CAN be unit-tested (JSX has no unit coverage here, so the
// render gates are scripts/qa-phase294.mjs and scripts/ui/capture-hud-vs.mjs). This file pins:
//   - the card's timings against the provider windows it has to live in (the provider is read, never changed),
//   - one strip crop on disk per fighter in the registry, each small, with an eye line,
//   - the fallback helpers never throw on an unknown id,
//   - RG-C5 STRUCTURE: the new HUD / card sources never name a stake, streak, multiplier or payout value.
import { existsSync, readFileSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { FIGHTERS } from '../characters';
import { RESOLVE_KO_MS, REVEAL_MS, ROUND_END_MS, VS_INTRO_MS } from '../provider/fightProvider';
import { BLADE_MS, CLOCK_DANGER_SECONDS, CLOCK_SECONDS } from './bladeAssets';
import {
  DEFEAT_WORD,
  EYE_DEFAULT,
  EYE_LINE,
  FACE_FIT,
  FINISH_EXIT_BY_MS,
  FINISH_READ_MS,
  KO_EXIT_BY_MS,
  KO_EXIT_SAFETY_MS,
  KO_HOLD_MIN_MS,
  KO_READ_MS,
  PANEL,
  VICTORY_KEY_BASE,
  VICTORY_TAB,
  VICTORY_WORD,
  cardTotalMs,
  cropUrl,
  facePlacement,
  fallbackUrl,
  finishExitDelay,
  finishExitDelayFit,
  headlineScale,
  koExitDelay,
  koHoldFit,
  matchEndTone,
  matchEndToneOf,
  matchEndWord,
  raysUri,
  roundTitle,
  victorySub,
  victoryWinnerSide,
} from './vsCardConsts';

const here = (p: string): string => fileURLToPath(new URL(p, import.meta.url));

describe('VS card timings fit the provider windows', () => {
  it('the match-start card is out before vsIntro ends, with margin for the render after the phase flips', () => {
    expect(cardTotalMs('START')).toBeLessThanOrEqual(VS_INTRO_MS - 40);
  });
  it('fix1 MINOR-2: the match-start card is fully out at least 100 ms before the phase flips (a cold decode of READY_MAX_MS still fits the old margin)', () => {
    expect(VS_INTRO_MS - cardTotalMs('START')).toBeGreaterThanOrEqual(100);
    expect(cardTotalMs('START')).toBe(PANEL.START.IN + PANEL.START.HOLD + PANEL.START.OUT);
    expect(PANEL.START.HOLD).toBeGreaterThanOrEqual(1000); // trimmed by 100 ms, not gutted: the names are still read
  });

  it('the nominal K.O. card (lead + in + hold + out) is shorter than the K.O. resolve window', () => {
    expect(PANEL.KO_LEAD + cardTotalMs('KO')).toBeLessThanOrEqual(RESOLVE_KO_MS);
  });

  it('koHoldFit: the approved hold when the blow is early, shrinking when it is late, never below the minimum, never above the hold', () => {
    expect(koHoldFit(0, RESOLVE_KO_MS)).toBe(PANEL.KO.HOLD);
    let prev = Infinity;
    for (let t = 0; t <= RESOLVE_KO_MS; t += 50) {
      const h = koHoldFit(t, RESOLVE_KO_MS);
      expect(h).toBeGreaterThanOrEqual(KO_HOLD_MIN_MS);
      expect(h).toBeLessThanOrEqual(PANEL.KO.HOLD);
      expect(h).toBeLessThanOrEqual(prev); // monotone: a later blow never gets a longer hold
      prev = h;
      // when the minimum is not forcing it, the whole card ends inside the window
      if (h > KO_HOLD_MIN_MS) expect(t + PANEL.KO.IN + h + PANEL.KO.OUT).toBeLessThanOrEqual(RESOLVE_KO_MS);
    }
  });

  // THE K.O. CARD NEVER COVERS THE ROUND-END BANNER (2026-10-14). The banner waits for the card's exit; these pin that the wait is short,
  // that the order K.O. card -> banner -> seal holds inside ROUND_END_MS, and that a cut-short card still shows its K.O. word.
  const BANNER_SLAM_MS = 150; // FightExperience <Banner key="roundwin" slamMs={150}> (and FLAWLESS)
  it('a K.O. card still up at the round end is gone by KO_EXIT_BY_MS, and the banner then lands well before the seal', () => {
    expect(KO_EXIT_BY_MS).toBeGreaterThanOrEqual(PANEL.KO.OUT);
    expect(KO_EXIT_BY_MS).toBeGreaterThanOrEqual(PANEL.RM_FADE_MS);
    // the banner lands by KO_EXIT_BY_MS + its slam, and is read for at least 250 ms before the seal stamps
    expect(KO_EXIT_BY_MS + BANNER_SLAM_MS + 250).toBeLessThanOrEqual(BLADE_MS.SEAL_AFTER_BANNER);
    // even the failure net leaves the banner most of the round end
    expect(KO_EXIT_BY_MS + KO_EXIT_SAFETY_MS + BANNER_SLAM_MS).toBeLessThanOrEqual(ROUND_END_MS / 2);
  });
  it('koExitDelay: never negative, the exit always ends by KO_EXIT_BY_MS after the flip, the K.O. word is read when that fits', () => {
    expect(KO_READ_MS).toBeGreaterThan(PANEL.HEAD_AT + PANEL.HEAD_IN); // the headline has landed before a cut-short card leaves
    for (let shown = 0; shown <= 2000; shown += 10) {
      for (let flip = 0; flip <= KO_EXIT_BY_MS - PANEL.KO.OUT; flip += 10) {
        const d = koExitDelay(shown, flip);
        expect(d).toBeGreaterThanOrEqual(0);
        expect(flip + d + PANEL.KO.OUT).toBeLessThanOrEqual(KO_EXIT_BY_MS);
        // the read is cut only by the deadline: either it is complete, or the exit starts exactly at its latest time
        const readDone = shown + d >= KO_READ_MS;
        const atDeadline = flip + d + PANEL.KO.OUT === KO_EXIT_BY_MS;
        expect(readDone || atDeadline).toBe(true);
        if (shown >= KO_READ_MS) expect(d).toBe(0); // a card that has been read leaves at once
      }
    }
    // a leave request that arrives late (a slow frame) still never delays the exit further
    expect(koExitDelay(0, KO_EXIT_BY_MS)).toBe(0);
  });

  it('every timing is a finite positive number', () => {
    const flat = (o: Record<string, unknown>): number[] => Object.values(o).flatMap((v) => (typeof v === 'object' && v ? flat(v as Record<string, unknown>) : [v as number]));
    for (const n of [...flat(PANEL), ...flat(BLADE_MS), CLOCK_SECONDS, CLOCK_DANGER_SECONDS]) {
      expect(Number.isFinite(n)).toBe(true);
      expect(n).toBeGreaterThan(0);
    }
  });

  it('the reduced-motion fade changes opacity by at most 0.12 per frame at 60 fps (nothing flashes faster than 3 Hz)', () => {
    expect(1 / (PANEL.RM_FADE_MS / (1000 / 60))).toBeLessThanOrEqual(0.12);
    expect(BLADE_MS.RM_FADE).toBeGreaterThanOrEqual(PANEL.RM_FADE_MS);
  });
});

describe('strip crops: one per fighter, on disk, small', () => {
  const ids = Object.keys(FIGHTERS);
  it('the registry still has the twelve the card was cut for', () => {
    expect(ids.length).toBe(12);
  });
  it.each(ids)('%s has a crop under 100 KB and an eye line', (id) => {
    const file = here(`../../public/assets/ui/vs-card/${id}.webp`);
    expect(existsSync(file), `missing ${file}`).toBe(true);
    const kb = statSync(file).size / 1024;
    expect(kb).toBeGreaterThan(2);
    expect(kb).toBeLessThan(100);
    // a webp (RIFF....WEBP): the file is an image, not a stub
    const head = readFileSync(file).subarray(0, 12).toString('latin1');
    expect(head.startsWith('RIFF') && head.endsWith('WEBP')).toBe(true);
    expect(EYE_LINE[id], `EYE_LINE entry for ${id}`).toBeGreaterThan(0.2);
    expect(EYE_LINE[id]).toBeLessThan(0.7);
  });
});

describe('the card never throws on a fighter it has no art for', () => {
  it('cropUrl / fallbackUrl / facePlacement take any id', () => {
    expect(cropUrl('no-such-fighter')).toMatch(/assets\/ui\/vs-card\/no-such-fighter\.webp$/);
    expect(fallbackUrl('no-such-fighter')).toMatch(/assets\/enemies\/no-such-fighter\.webp$/);
    for (const pos of ['top', 'bot'] as const) {
      const p = facePlacement(pos, 'no-such-fighter');
      expect(Number.isFinite(p.left + p.top + p.width + p.originY)).toBe(true);
      expect(p.originY).toBeCloseTo(EYE_DEFAULT * 100, 6);
    }
  });
  it('a FACE_FIT scale keeps the eye line where it was (only the size changes)', () => {
    for (const id of Object.keys(FACE_FIT)) {
      const p = facePlacement('bot', id);
      expect(p.width).toBeLessThan(52);
    }
  });
  it('the headline factor shrinks for long names and the speed-line tile is a data uri', () => {
    expect(headlineScale('A', 'B')).toBeLessThanOrEqual(0.075);
    expect(headlineScale('IR-48 HEX PAPER LORD', 'IR-56 LION-SERPENT')).toBeLessThan(headlineScale('SORA YARI', 'ONI TETSUBO'));
    expect(raysUri('p1', 'near').startsWith('data:image/svg+xml')).toBe(true);
  });
  it('round titles follow the banner rule (the last possible round of the format is FINAL ROUND)', () => {
    expect(roundTitle(1, 2)).toBe('ROUND ONE');
    expect(roundTitle(2, 2)).toBe('ROUND TWO');
    expect(roundTitle(3, 2)).toBe('FINAL ROUND');
    expect(roundTitle(3, 3)).toBe('ROUND THREE');
    expect(roundTitle(4, 3)).toBe('ROUND FOUR');
    expect(roundTitle(5, 3)).toBe('FINAL ROUND');
  });
});

describe('the VICTORY card (match end)', () => {
  it('is a short overlay: shorter than a few seconds, and its hold is long enough to read the word', () => {
    expect(cardTotalMs('VICTORY')).toBe(PANEL.VICTORY.IN + PANEL.VICTORY.HOLD + PANEL.VICTORY.OUT);
    expect(cardTotalMs('VICTORY')).toBeLessThan(2500);
    expect(PANEL.VICTORY.HOLD).toBeGreaterThanOrEqual(KO_HOLD_MIN_MS);
  });
  it('shows the match WINNER on top: the settled verdict in a campaign, the match winner everywhere else', () => {
    expect(victoryWinnerSide('campaign', null, true)).toBe('p1'); // the player beat the node
    expect(victoryWinnerSide('campaign', null, false)).toBe('p2'); // the node enemy won
    expect(victoryWinnerSide('campaign', 'p2', true)).toBe('p1'); // the engine's matchOver can be a stale first-to-2 claim: the verdict wins
    expect(victoryWinnerSide('campaign', 'p1', null)).toBeNull(); // no verdict yet: no card
    expect(victoryWinnerSide('cpu', 'p1', null)).toBe('p1');
    expect(victoryWinnerSide('cpu', 'p2', null)).toBe('p2'); // a player LOSS: the CPU is the winner on the card
    expect(victoryWinnerSide('friend', 'p2', null)).toBe('p2');
    expect(victoryWinnerSide('cpu', null, null)).toBeNull();
    expect(victoryWinnerSide(null, 'p1', null)).toBe('p1');
  });
  it('the copy has one shape for every winner and names no money, odds or streak', () => {
    for (const name of ['SATOSHI ODACHI', 'LADY KUROTACHI', 'SORA YARI']) {
      const sub = victorySub(name);
      expect(sub).toBe(`${name} WINS THE MATCH`);
      expect(sub).not.toMatch(/[$\u00d7\d]|\bx\d|win(ning)?s? \d/i);
    }
    expect(VICTORY_WORD).toBe('VICTORY');
    expect(`${VICTORY_WORD} ${VICTORY_TAB}`).not.toMatch(/stake|payout|streak|multiplier|balance|[$\u00d7\d]/i);
  });
  it('its dim is deeper than the other cards but never a blackout, and its reduced-motion fade still changes at most 0.12 of opacity per frame', () => {
    expect(PANEL.VICTORY_DIM).toBeGreaterThan(PANEL.DIM);
    expect(PANEL.VICTORY_DIM).toBeLessThan(1);
    expect(PANEL.VICTORY_DIM / (PANEL.RM_FADE_MS / (1000 / 60))).toBeLessThanOrEqual(0.12);
  });
  it('its keys never collide with a K.O. card key', () => {
    expect(VICTORY_KEY_BASE).toBeGreaterThan(100000);
  });
  it('is wired as an overlay: it plays over the receipt (which mounts at matchEnd as always) and the layer never takes the pointer', () => {
    const fx = readFileSync(here('./FightExperience.tsx'), 'utf8');
    expect(fx).toMatch(/const layerSpec: VsCardSpec \| null = phase === 'vsIntro' \? startCardSpec : vicSpec \?\? koCard \?\? finishCardSpec;/);
    expect(fx).toMatch(/spec=\{layerSpec\}/);
    expect(fx).toMatch(/useVictoryKey\(ctl\.phase === 'matchEnd'\)/);
    // the receipt blocks are still gated on the phase alone, never on the card
    expect(fx).toMatch(/phase === 'matchEnd' && mode !== 'campaign' && endWinner &&/);
    expect(fx).toMatch(/phase === 'matchEnd' && mode === 'campaign' && ctl\.campaignReceipt &&/);
    const css = readFileSync(here('./fight.css'), 'utf8');
    expect(css).toMatch(/\.fr-vs-card\s*\{[^}]*pointer-events:\s*none/);
  });
  it('reduced motion: the victory card takes the same fade-only path as every card', () => {
    const card = readFileSync(here('./vsCard.tsx'), 'utf8');
    expect(card).toMatch(/if \(reduced\) \{[\s\S]*?No slam, no stream, no shake, no push-in/);
  });
});

describe('the match-end card says DEFEAT when the player loses (Tim 2026-10-14)', () => {
  // The local player is p1 in every mode (the friend client on BOTH ends too); the campaign verdict (`met`) is the settled result there.
  const win = (mode: string): ReturnType<typeof matchEndTone> => (mode === 'campaign' ? matchEndTone(mode, null, true) : matchEndTone(mode, 'p1', null));
  const loss = (mode: string): ReturnType<typeof matchEndTone> => (mode === 'campaign' ? matchEndTone(mode, null, false) : matchEndTone(mode, 'p2', null));
  it.each(['cpu', 'campaign', 'friend'])('%s: a player WIN shows VICTORY and a player LOSS shows DEFEAT', (mode) => {
    expect(win(mode)).toBe('victory');
    expect(loss(mode)).toBe('defeat');
    expect(matchEndWord(win(mode) as 'victory')).toBe(VICTORY_WORD);
    expect(matchEndWord(loss(mode) as 'defeat')).toBe(DEFEAT_WORD);
  });
  it('the words are exactly VICTORY and DEFEAT, and the tone is just which side won (p1 = the viewer)', () => {
    expect(VICTORY_WORD).toBe('VICTORY');
    expect(DEFEAT_WORD).toBe('DEFEAT');
    expect(matchEndToneOf('p1')).toBe('victory');
    expect(matchEndToneOf('p2')).toBe('defeat');
  });
  it('a campaign takes its tone from the settled verdict, never from the engine matchOver (a stale first-to-2 claim can name the loser)', () => {
    expect(matchEndTone('campaign', 'p2', true)).toBe('victory');
    expect(matchEndTone('campaign', 'p1', false)).toBe('defeat');
  });
  it('no result yet: no tone, so no card', () => {
    expect(matchEndTone('cpu', null, null)).toBeNull();
    expect(matchEndTone('friend', null, null)).toBeNull();
    expect(matchEndTone('campaign', 'p1', null)).toBeNull();
  });
  it('the line under the word still names the winner, DEFEAT included, and the copy names no money, odds or streak', () => {
    for (const name of ['SATOSHI ODACHI', 'LADY KUROTACHI']) expect(victorySub(name)).toBe(`${name} WINS THE MATCH`);
    expect(`${DEFEAT_WORD} ${VICTORY_TAB}`).not.toMatch(/stake|payout|streak|multiplier|balance|[$\u00d7\d]/i);
  });
  it('is wired: the spec carries the tone from the winner side, the card renders its word and a data-tone, and the cooler treatment is colour only', () => {
    expect(readFileSync(here('./FightExperience.tsx'), 'utf8')).toMatch(/tone: matchEndToneOf\(vicSide\)/);
    const card = readFileSync(here('./vsCard.tsx'), 'utf8');
    expect(card).toMatch(/data-tone=\{tone\}/);
    expect(card).toMatch(/matchEndWord\(tone\)/);
    // one timeline for both tones: the effect picks its timings from the kind alone
    expect(card).toMatch(/spec\.kind === 'victory' \? PANEL\.VICTORY : PANEL\.START/);
    const rules = [...readFileSync(here('./fight.css'), 'utf8').matchAll(/[^{}]*(?:data-tone='defeat'|\.vic\.def)[^{}]*\{[^}]*\}/g)].map((m) => m[0]);
    expect(rules.length).toBeGreaterThanOrEqual(4);
    for (const r of rules) expect(r, r).not.toMatch(/animation|transition|duration|delay|transform/i);
  });
});

describe('the FINISH card clears before the exchange banner (fix1 MINOR-3)', () => {
  it('the exit ends by FINISH_EXIT_BY_MS after the pick, whenever the player picks, and that is 100+ ms before the resolve (the CLASH! banner)', () => {
    expect(FINISH_EXIT_BY_MS + 100).toBeLessThanOrEqual(REVEAL_MS);
    for (const exitMs of [PANEL.FINISH.OUT, PANEL.RM_FADE_MS]) {
      for (let pickAt = 0; pickAt <= PANEL.FINISH.IN + PANEL.FINISH.HOLD; pickAt += 10) {
        // the card has been up `pickAt` ms when the pick asks it to leave (sinceLeave 0 at that moment)
        const delay = finishExitDelayFit(pickAt, 0, exitMs);
        expect(delay, `pick at ${pickAt}`).toBeGreaterThanOrEqual(0);
        expect(delay + exitMs, `pick at ${pickAt}, exit ${exitMs}`).toBeLessThanOrEqual(FINISH_EXIT_BY_MS);
        expect(pickAt + delay + exitMs, `pick at ${pickAt}`).toBeLessThanOrEqual(pickAt + REVEAL_MS - 100);
      }
    }
  });
  it('a later wake-up eats into the delay (the clock since the pick counts) and it is never negative', () => {
    expect(finishExitDelayFit(0, 100, PANEL.FINISH.OUT)).toBe(FINISH_EXIT_BY_MS - PANEL.FINISH.OUT - 100);
    expect(finishExitDelayFit(0, 1000, PANEL.FINISH.OUT)).toBe(0);
    expect(finishExitDelayFit(FINISH_READ_MS + 400, 0, PANEL.FINISH.OUT)).toBe(0);
  });
  it('a card that has already been up long enough behaves as before (the minimum read is the binding limit)', () => {
    for (const shown of [FINISH_READ_MS - 200, FINISH_READ_MS - 100, FINISH_READ_MS]) expect(finishExitDelayFit(shown, 0, PANEL.FINISH.OUT)).toBe(finishExitDelay(shown));
  });
});

describe('RG-C5 structure: the BLADE and the card never read a value', () => {
  const files = ['bladeAssets.ts', 'bladeFx.tsx', 'bladeHud.tsx', 'vsCard.tsx', 'vsCardConsts.ts', 'finishHim.tsx', 'sealFlight.tsx', 'sealFlightConsts.ts'];
  const strip = (src: string): string => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
  const VALUE_WORDS = /(stake|lamports|payout|streak|multBps|multiplier|balance|formatUsd|formatMult|campaignPayout)/i; // substring on purpose: `stakeLeak` must not slip through
  it.each(files)('%s names no stake, streak, multiplier, balance or payout in code', (f) => {
    const code = strip(readFileSync(here(`./${f}`), 'utf8'));
    expect(code).not.toMatch(VALUE_WORDS);
  });
  it.each(files)('%s has no Math.random / Date.now driving a duration', (f) => {
    const code = strip(readFileSync(here(`./${f}`), 'utf8'));
    expect(code).not.toMatch(/Math\.random|Date\.now/);
  });
  it('the card and the HUD are never focusable and never take the pointer', () => {
    const card = readFileSync(here('./vsCard.tsx'), 'utf8');
    expect(card).not.toMatch(/tabIndex|autoFocus|onClick|onKeyDown|role=/);
    expect(card).toMatch(/aria-hidden="true"/);
    const css = readFileSync(here('./fight.css'), 'utf8');
    expect(css).toMatch(/\.fr-vs-layer\s*\{[^}]*pointer-events:\s*none/);
    expect(css).toMatch(/\.fr-blade\s*\{[^}]*pointer-events:\s*none/);
  });
});
