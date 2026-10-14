// FINISH HIM! / FINISH HER! (src/ui/finishHim.tsx) and the round-end seal order (bladeHud.tsx): the parts that can be unit-tested. JSX has no unit
// coverage here, so the render proof is scripts/ui/capture-hud-vs.mjs + the contact sheet.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { VOICE_MAP } from '../audio/voiceMap';
import * as audioTrigger from '../audio/gameAudio';
import { FIGHTERS } from '../characters';
import { ROUND_END_MS } from '../provider/fightProvider';
import { BLADE_MS } from './bladeAssets';
import {
  FINISH_FX,
  FINISH_FX_TOTAL_MS,
  FINISH_HOLD_ANIM_MS,
  FINISH_HP,
  FINISH_LAND_LAG_MAX_MS,
  FINISH_MS,
  FINISH_ROUND_PHASES,
  FINISH_SLAM_ANIM_MS,
  FINISH_SLAM_LAND_RATIO,
  FINISH_TOTAL_MS,
  FINISH_VOICE_SYNC_MS,
  FINISH_WORD,
  callsFinishIt,
  finishFxVars,
  finishPossessive,
  finishTargetSide,
  finishWordFor,
  heartbeatNext,
  oneHpOf,
} from './finishHim';

const here = (p: string): string => fileURLToPath(new URL(p, import.meta.url));

describe('FINISH HIM / FINISH HER word map', () => {
  it('names every roster fighter, and only roster fighters', () => {
    expect(Object.keys(FINISH_WORD).sort()).toEqual(Object.keys(FIGHTERS).sort());
  });
  it('HER is exactly the female set of the voice map (one rule for the voice and the word)', () => {
    const her = Object.keys(FINISH_WORD)
      .filter((id) => FINISH_WORD[id] === 'HER')
      .sort();
    const female = Object.keys(VOICE_MAP)
      .filter((id) => VOICE_MAP[id].voice === 'female')
      .sort();
    expect(her).toEqual(female);
    expect(her).toEqual(['eclipse-ofuda', 'ir37-pink-tessen', 'lady-kurotachi']);
  });
  it('an unknown id never throws and reads HIM', () => {
    expect(finishWordFor('nobody')).toBe('HIM');
    expect(finishWordFor('lady-kurotachi')).toBe('HER');
    expect(finishWordFor('oni-tetsubo')).toBe('HIM');
  });
  it('names the fighter standing at 1 HP (the opponent when both are)', () => {
    expect(finishTargetSide(3, 1)).toBe('p2');
    expect(finishTargetSide(1, 3)).toBe('p1');
    expect(finishTargetSide(1, 1)).toBe('p2');
  });
});

describe('the callout shares the voice trigger', () => {
  it('mirrors gameAudio.ts exactly (the UI may not import src/audio, so this test is the weld)', () => {
    expect(FINISH_HP).toBe(audioTrigger.FINISH_HP);
    expect([...FINISH_ROUND_PHASES]).toEqual([...audioTrigger.ROUND_PLAY_PHASES]);
    const phases = ['title', 'vsIntro', 'roundIntro', 'fightBanner', 'picking', 'reveal', 'resolve', 'roundEnd', 'matchEnd'] as const;
    for (const from of [null, ...phases]) {
      for (const to of phases) {
        for (const hp of [[3, 3], [3, 1], [1, 3], [1, 1], [3, 0], [0, 1], [2, 2]] as const) {
          for (const called of [false, true]) {
            expect(callsFinishIt(from, to, oneHpOf(hp[0], hp[1]), called)).toBe(audioTrigger.callsFinishIt(from, to, audioTrigger.oneHpOf(hp[0], hp[1]), called));
          }
        }
      }
    }
  });
  it('fires on resolve -> picking at 1 HP, once per round, never at 0 HP', () => {
    expect(callsFinishIt('resolve', 'picking', oneHpOf(3, 1), false)).toBe(true);
    expect(callsFinishIt('resolve', 'picking', oneHpOf(3, 1), true)).toBe(false);
    expect(callsFinishIt('resolve', 'picking', oneHpOf(3, 0), false)).toBe(false);
    expect(callsFinishIt('reveal', 'picking', oneHpOf(3, 1), false)).toBe(false);
  });
  it('its timeline is module-const, finite, and well inside the 5 s shot clock', () => {
    for (const v of Object.values(FINISH_MS)) expect(Number.isFinite(v) && v > 0).toBe(true);
    expect(FINISH_TOTAL_MS).toBe(FINISH_MS.SLAM + FINISH_MS.HOLD + FINISH_MS.OUT);
    expect(FINISH_TOTAL_MS).toBeLessThan(2000);
  });
  it('the callout is never focusable and never takes the pointer, and reduced motion is a fade only', () => {
    const tsx = readFileSync(here('./finishHim.tsx'), 'utf8');
    expect(tsx).not.toMatch(/tabIndex|autoFocus|onClick|onKeyDown/);
    const css = readFileSync(here('./fight.css'), 'utf8');
    expect(css).toMatch(/\.fr-finish-call\s*\{[^}]*pointer-events:\s*none/);
    // the text word moved into the comic panel: what is left of the layer (the dark-red edge) still fades under reduced motion, with no scale
    const reduced = css.match(/\.fr-reduced \.fr-finish-call \.fc-vignette\s*\{[^}]*\}/);
    expect(reduced?.[0]).toMatch(/animation:\s*fc-fade/);
    expect(reduced?.[0]).not.toMatch(/scale\(/);
    // ...and the panel takes the same fade-only path as every card (vsCard.tsx), with no push-in or slam
    const card = readFileSync(here('./vsCard.tsx'), 'utf8');
    expect(card).toMatch(/if \(reduced\) \{[\s\S]*?No slam, no stream, no shake, no push-in/);
  });
});

describe('round-end order: K.O. card, banner, then the seal', () => {
  it('the seal stamps after the banner has landed and finishes inside ROUND_END_MS', () => {
    expect(BLADE_MS.SEAL_AFTER_BANNER).toBeGreaterThan(150); // the banner slams in over 150 ms
    expect(BLADE_MS.SEAL_AFTER_BANNER + BLADE_MS.SEAL_SLAM + 240).toBeLessThan(ROUND_END_MS);
  });
});

describe('HIS / HER copy follows the same map as FINISH HIM / FINISH HER', () => {
  it('finishPossessive is HER exactly for the HER fighters and HIS for everyone else (and for an unknown id)', () => {
    for (const id of Object.keys(FINISH_WORD)) expect(finishPossessive(id)).toBe(FINISH_WORD[id] === 'HER' ? 'HER' : 'HIS');
    expect(finishPossessive('lady-kurotachi')).toBe('HER');
    expect(finishPossessive('nobody')).toBe('HIS');
  });
  it('the campaign hint no longer hard-codes HIS for the enemy', () => {
    const fx = readFileSync(here('./FightExperience.tsx'), 'utf8');
    expect(fx).not.toMatch(/`TOUGHER FOE: HIS /);
    expect(fx).not.toMatch(/`HIS SHIELD /);
    expect(fx).toMatch(/finishPossessive\(node\.enemy\.id\)/);
  });
});

describe('the slam timeline is re-timeable from one const', () => {
  it('the slam animation lands at SLAM, and slam + hold + out add up to the callout total', () => {
    expect(Math.abs(FINISH_SLAM_ANIM_MS * FINISH_SLAM_LAND_RATIO - FINISH_MS.SLAM)).toBeLessThan(1);
    expect(FINISH_SLAM_ANIM_MS + FINISH_HOLD_ANIM_MS + FINISH_MS.OUT).toBe(FINISH_TOTAL_MS);
    expect(FINISH_HOLD_ANIM_MS).toBeGreaterThan(0);
  });
  it('the letters land on the voice\'s first syllable: never before it, at most 3 frames after (the manifest value is repeated by hand: src/ui may not import src/audio)', () => {
    const lag = FINISH_MS.SLAM - FINISH_VOICE_SYNC_MS;
    expect(lag).toBeGreaterThanOrEqual(0);
    expect(lag).toBeLessThanOrEqual(FINISH_LAND_LAG_MAX_MS);
  });
  it('the UI mirror of the manifest value matches the hype manifest text (read as source, never imported)', () => {
    const manifest = readFileSync(here('../audio/hypeManifest.ts'), 'utf8');
    const m = manifest.match(/"finish":\s*\[[\s\S]*?"syncMs":\s*([0-9.]+)/);
    expect(m).not.toBeNull();
    expect(Math.round(Number(m?.[1]))).toBe(FINISH_VOICE_SYNC_MS);
  });
  it('the retired text word is gone, not stacked under the comic panel (one headline, the panel)', () => {
    const css = readFileSync(here('./fight.css'), 'utf8');
    const tsx = readFileSync(here('./finishHim.tsx'), 'utf8');
    expect(css).not.toMatch(/fc-word|fc-line|@keyframes fc-slam|@keyframes fc-hold|@keyframes fc-out/);
    expect(tsx).not.toMatch(/fc-word|fc-line/);
    const fx = readFileSync(here('./FightExperience.tsx'), 'utf8');
    expect(fx).not.toMatch(/>\s*FINISH THEM!\s*</); // the old match-point text is retired too
  });
});

/** The text of `@keyframes name { ... }`, brace-matched (the keyframes here are a mix of one-liners and blocks). */
function keyframesBody(css: string, name: string): string {
  const at = css.indexOf(`@keyframes ${name}`);
  if (at < 0) return '';
  const open = css.indexOf('{', at);
  let depth = 0;
  for (let i = open; i < css.length; i++) {
    if (css[i] === '{') depth++;
    else if (css[i] === '}' && --depth === 0) return css.slice(at, i + 1);
  }
  return '';
}

describe('B shake, D push-in, E heartbeat: state-only, module-const, calm', () => {
  it('every constant is finite and positive; the beat is far under 3 Hz and the shake is short', () => {
    for (const v of Object.values(FINISH_FX)) expect(Number.isFinite(v) && v > 0).toBe(true);
    expect(1000 / FINISH_FX.HEART_MS).toBeLessThanOrEqual(3);
    expect(1000 / FINISH_FX.HEART_MS).toBeLessThan(1.5);
    expect(FINISH_FX.SHAKE_MS).toBeLessThanOrEqual(400);
    expect(FINISH_FX.SHAKE_MS + FINISH_MS.SLAM).toBeLessThan(FINISH_TOTAL_MS);
    expect(FINISH_FX.PUSH_SCALE).toBeGreaterThan(1);
    expect(FINISH_FX.PUSH_SCALE).toBeLessThanOrEqual(1.1);
    expect(FINISH_FX.HEART_LOW).toBeGreaterThanOrEqual(0.5); // the swing is at most half the vignette's own opacity
    expect(FINISH_FX_TOTAL_MS).toBe(FINISH_TOTAL_MS + FINISH_FX.PUSH_BACK_MS);
  });
  it('the push-in aims at the fighter at 1 HP and writes only module consts', () => {
    const a = finishFxVars(24);
    const b = finishFxVars(76);
    expect(a['--fx-x']).toBe('24%');
    expect(b['--fx-x']).toBe('76%');
    const { ['--fx-x']: _ax, ...restA } = a;
    const { ['--fx-x']: _bx, ...restB } = b;
    expect(restA).toEqual(restB); // identical every time but for the side it aims at
    expect(a['--fx-shake-delay']).toBe(`${FINISH_MS.SLAM}ms`); // the shake starts as the letters land
  });
  it('the heartbeat is on iff a fighter stands at exactly 1 HP while choosing; it ends when the HP goes (the killing blow) or the phase moves on', () => {
    for (const [p1, p2, want] of [[3, 3, false], [3, 1, true], [1, 3, true], [1, 1, true], [3, 0, false], [0, 1, false], [2, 2, false]] as const) {
      for (const phase of ['picking', 'reveal']) expect(heartbeatNext(false, phase, oneHpOf(p1, p2))).toBe(want);
    }
    // it can START only while choosing; the resolve keeps an already-running beat while 1 HP stands, and never starts one
    expect(heartbeatNext(false, 'resolve', true)).toBe(false);
    expect(heartbeatNext(true, 'resolve', true)).toBe(true);
    expect(heartbeatNext(true, 'resolve', false)).toBe(false); // the killing blow: HP 0
    for (const phase of ['title', 'vsIntro', 'roundIntro', 'fightBanner', 'roundEnd', 'matchEnd', 'campaignMap'] as const) {
      expect(heartbeatNext(true, phase, true)).toBe(false);
    }
  });
  it('the CSS: the scene transform uses translate / scale only, reduced motion has none of it, the vignette is pointer-events: none and pulses opacity only', () => {
    const css = readFileSync(here('./fight.css'), 'utf8');
    for (const kf of ['fx-shake', 'fx-push-in', 'fx-push-out']) {
      const body = keyframesBody(css, kf);
      expect(body.length).toBeGreaterThan(0);
      expect(body).not.toMatch(/\btransform\s*:/);
      expect(body).not.toMatch(/\b(top|left|width|height|margin)\s*:/);
    }
    expect(css).toMatch(/\.fr-reduced \.fr-scene-fx\s*\{[^}]*animation:\s*none/);
    expect(css).toMatch(/\.fr-hp1-vig\s*\{[^}]*pointer-events:\s*none/);
    expect(css).toMatch(/\.fr-reduced \.fr-hp1-vig \.hv-beat\s*\{[^}]*animation:\s*none/);
    const beat = css.match(/@keyframes hv-beat\s*\{[\s\S]*?\n\}/)?.[0] ?? '';
    expect(beat).toMatch(/opacity/);
    expect(beat).not.toMatch(/transform|scale|translate|filter/);
  });
  it('the markup: the vignette is aria-hidden and sits before the HUD; the scene class is never on the pick bar or the HUD', () => {
    const tsx = readFileSync(here('./finishHim.tsx'), 'utf8');
    expect(tsx).toMatch(/fr-hp1-vig[^`]*`[^>]*aria-hidden="true"/);
    expect(tsx).not.toMatch(/tabIndex|autoFocus|onClick|onKeyDown/);
    const fx = readFileSync(here('./FightExperience.tsx'), 'utf8');
    expect(fx.indexOf('<HeartbeatVignette')).toBeGreaterThan(0);
    expect(fx.indexOf('<HeartbeatVignette')).toBeLessThan(fx.indexOf('<BladeHud'));
    expect((fx.match(/className="[^"]*fr-scene-fx/g) ?? []).length).toBe(3); // the wrapper, the contact-fx layer, the impact layer
    expect(fx).not.toMatch(/fr-pickbar[^\n]*fr-scene-fx|fr-scene-fx[^\n]*fr-pickbar|fr-blade[^\n]*fr-scene-fx/);
    expect(fx).toMatch(/finishFx && !reduced \? 'fr-finish-fx'/); // never under reduced motion
  });
  it('the shake and push-in never fight the facing mirror: no transform is written on a fighter by this effect', () => {
    const css = readFileSync(here('./fight.css'), 'utf8');
    const rule = css.match(/\.fr-stage\.fr-finish-fx \.fr-scene-fx\s*\{[^}]*\}/)?.[0] ?? '';
    expect(rule).not.toMatch(/\btransform\s*:/);
    expect(rule).not.toMatch(/\.fr-fighter/);
  });
});
