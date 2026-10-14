// The round-won SEAL FLIGHT (sealFlight.tsx / sealFlightConsts.ts, wired in bladeHud.tsx) and the FINISH comic panel (vsCard.tsx kind 'finish', merged with
// finishHim.tsx). JSX has no unit coverage here, so this pins the pure parts, the timing budgets against the provider windows (read, never changed) and the
// wiring facts a regression would break. The render proof is the driver run (scripts: drive + the contact sheet in the evidence folder).
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { FIGHTERS } from '../characters';
import { ROUND_END_MS } from '../provider/fightProvider';
import { BLADE_MS } from './bladeAssets';
import {
  FINISH_LAND_LAG_MAX_MS,
  FINISH_MS,
  FINISH_SLAM_ANIM_MS,
  FINISH_SLAM_LAND_RATIO,
  FINISH_TOTAL_MS,
  FINISH_VOICE_SYNC_MS,
  finishWordFor,
} from './finishHim';
import {
  SEAL_DONE_AT_MS,
  SEAL_FLIES_AT_MS,
  SEAL_LANDS_AT_MS,
  SEAL_RM_LANDS_AT_MS,
  SEAL_SHADE,
  SEAL_SLAMMED_AT_MS,
  centreDistance,
  sealFlightDelta,
  sealMayFly,
} from './sealFlightConsts';
import type { Box } from './sealFlightConsts';
import { FINISH_HEAD_LAND, FINISH_KEY_BASE, FINISH_READ_MS, KO_EXIT_BY_MS, PANEL, VICTORY_KEY_BASE, finishExitDelay, finishLines, finishSub } from './vsCardConsts';

const here = (p: string): string => fileURLToPath(new URL(p, import.meta.url));
const src = (f: string): string => readFileSync(here(f), 'utf8');
const strip = (code: string): string => code.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');

describe('the seal flight fits the round end, in order', () => {
  it('the seal starts after the K.O. card is gone and the banner has been readable for a while', () => {
    const bannerLandedBy = KO_EXIT_BY_MS + 150; // the banner mounts when the card has left, then slams in over 150 ms
    expect(BLADE_MS.SEAL_AFTER_BANNER).toBeGreaterThan(KO_EXIT_BY_MS);
    expect(BLADE_MS.SEAL_AFTER_BANNER - bannerLandedBy).toBeGreaterThanOrEqual(300);
  });
  it('slam, rest, flight and landing thump all finish inside ROUND_END_MS with a margin', () => {
    expect(SEAL_SLAMMED_AT_MS).toBe(BLADE_MS.SEAL_AFTER_BANNER + BLADE_MS.SEAL_SLAM);
    expect(SEAL_FLIES_AT_MS).toBe(SEAL_SLAMMED_AT_MS + BLADE_MS.SEAL_HOLD);
    expect(SEAL_LANDS_AT_MS).toBe(SEAL_FLIES_AT_MS + BLADE_MS.SEAL_FLY);
    expect(SEAL_DONE_AT_MS).toBe(SEAL_LANDS_AT_MS + BLADE_MS.SEAL_LAND);
    expect(SEAL_DONE_AT_MS).toBeLessThanOrEqual(ROUND_END_MS - 100);
    expect(SEAL_RM_LANDS_AT_MS).toBeLessThanOrEqual(ROUND_END_MS - 100);
  });
  it('the rest is long enough to read as a stamp and the flight is short enough to read as a throw', () => {
    expect(BLADE_MS.SEAL_HOLD).toBeGreaterThanOrEqual(120);
    expect(BLADE_MS.SEAL_FLY).toBeGreaterThanOrEqual(300);
    expect(BLADE_MS.SEAL_FLY).toBeLessThanOrEqual(600);
    expect(SEAL_SHADE).toBeGreaterThan(0);
    expect(SEAL_SHADE).toBeLessThan(0.5); // never a blackout over the banner
  });
  it('reduced motion fades at no more than 0.12 opacity per frame at 60 fps', () => {
    expect(1 / (BLADE_MS.RM_FADE / (1000 / 60))).toBeLessThanOrEqual(0.12);
  });
});

describe('sealFlightDelta: the flight ends on the centre of the real slot, p1 (left) and p2 (right)', () => {
  const rest: Box = { left: 800, top: 300, width: 320, height: 320 }; // the big seal at rest, centre (960, 460)
  const p1Slot: Box = { left: 790, top: 120, width: 36, height: 36 };
  const p2Slot: Box = { left: 1097, top: 120, width: 36, height: 36 };
  const land = (from: Box, to: Box, k = 1): Box => {
    const { dx, dy, scale } = sealFlightDelta(from, to, k);
    const cx = from.left + from.width / 2 + dx * k;
    const cy = from.top + from.height / 2 + dy * k;
    const w = from.width * scale;
    return { left: cx - w / 2, top: cy - w / 2, width: w, height: w };
  };
  it('lands within a pixel of the slot centre, at the slot size, for either side', () => {
    for (const slot of [p1Slot, p2Slot]) {
      const end = land(rest, slot);
      expect(centreDistance(end, slot)).toBeLessThan(0.5);
      expect(end.width).toBeCloseTo(slot.width, 5);
    }
  });
  it('p1 flies left and up, p2 right and up (the winner side decides, nothing else)', () => {
    expect(sealFlightDelta(rest, p1Slot).dx).toBeLessThan(0);
    expect(sealFlightDelta(rest, p2Slot).dx).toBeGreaterThan(0);
    expect(sealFlightDelta(rest, p1Slot).dy).toBeLessThan(0);
    expect(sealFlightDelta(rest, p2Slot).dy).toBeLessThan(0);
  });
  it('stays exact while the stage is scaled (a K.O. zoom): the translate is in the seal\'s own pixels', () => {
    const k = 1.08;
    const sc = (b: Box): Box => ({ left: b.left * k, top: b.top * k, width: b.width * k, height: b.height * k });
    const end = land(sc(rest), sc(p2Slot), k);
    expect(centreDistance(end, sc(p2Slot))).toBeLessThan(0.5);
    expect(sealFlightDelta(sc(rest), sc(p2Slot), k).scale).toBeCloseTo(36 / 320, 6);
  });
  it('a degenerate box or scale never yields NaN', () => {
    const d = sealFlightDelta({ left: 0, top: 0, width: 0, height: 0 }, p1Slot, 0);
    expect(Number.isFinite(d.dx) && Number.isFinite(d.dy) && Number.isFinite(d.scale)).toBe(true);
  });
  it('sealMayFly: only on a live HUD, in the round end, with a layer to draw in and a win waiting', () => {
    expect(sealMayFly(true, true, true, true)).toBe(true);
    expect(sealMayFly(false, true, true, true)).toBe(false); // the warm-up mount
    expect(sealMayFly(true, false, true, true)).toBe(false); // the match-end screen has no HUD; nothing flies outside the round end
    expect(sealMayFly(true, true, false, true)).toBe(false);
    expect(sealMayFly(true, true, true, false)).toBe(false); // no win waiting
  });
});

describe('the seal flight is wired as specified', () => {
  const hud = src('./bladeHud.tsx');
  const fx = src('./FightExperience.tsx');
  const css = src('./fight.css');
  it('the wins stay held until the seal lands, and the landing is the pop (a thump, not the stamp-in)', () => {
    expect(hud).toMatch(/onLand: \(\) => \{[\s\S]*?flown\.current = true;[\s\S]*?setSealHold\(false\)/);
    expect(hud).toMatch(/fr-seal-land/);
    expect(css).toMatch(/\.fr-blade \.seal\.fr-seal-land\s*\{[^}]*animation:\s*fr-b-seal-land/);
  });
  it('it targets the winner\'s next empty slot of the real tally', () => {
    expect(hud).toMatch(/const idx = live\.wins;[\s\S]*?sealsRef\.current\?\.children\[idx\]/);
  });
  it('the flight is an ordinary child of the HUD, never a portal (diff-guard rule 9: a portal paints over the sound control)', () => {
    expect(strip(hud)).not.toMatch(/createPortal|react-dom/);
    expect(strip(src('./sealFlight.tsx'))).not.toMatch(/createPortal|react-dom/);
  });
  it('it only flies in the round-end phase; the match-end screen carries no HUD, so the VICTORY card is never under a flying seal', () => {
    expect(fx).toMatch(/roundEnd=\{phase === 'roundEnd'\}/);
    const inFight = fx.match(/const inFight =([\s\S]*?);/)?.[1] ?? '';
    expect(inFight).not.toMatch(/matchEnd/);
    expect(fx).toMatch(/\(inFight \|\| phase === 'stake' \|\| phase === 'vsIntro'\) && \(\s*<>\s*<BladeHud/);
  });
  it('the fly layer sits above the banners (40) and below the comic cards (60), takes no pointer, and only transform / opacity animate', () => {
    const host = css.match(/\.fr-blade \.a-flyhost\s*\{([^}]*)\}/)?.[1] ?? '';
    expect(host).toMatch(/pointer-events:\s*none/);
    const z = Number(host.match(/z-index:\s*(\d+)/)?.[1]);
    expect(z).toBeGreaterThan(40);
    expect(z).toBeLessThan(60);
    const code = strip(src('./sealFlight.tsx'));
    expect(code).not.toMatch(/\b(left|top|width|height|margin)\s*:\s*`/); // no layout property in a keyframe
    expect(code).toMatch(/aria-hidden="true"/);
    expect(code).not.toMatch(/tabIndex|autoFocus|onClick|onKeyDown/);
  });
  it('reduced motion: no slam, no flight (fades only) and no splash', () => {
    const code = src('./sealFlight.tsx');
    expect(code).toMatch(/if \(reduced\) \{[\s\S]*?opacity: 0 \}, \{ opacity: 1 \}[\s\S]*?return;/);
    expect(css).toMatch(/\.fr-reduced \.fr-blade \.seal\.fr-seal-land\s*\{[^}]*fr-b-seal-fade/);
    expect(css).toMatch(/\.fr-reduced \.fr-blade \.a-flysplash\s*\{[^}]*display:\s*none/);
  });
});

describe('FINISH panel: the card replaces the text word; one headline', () => {
  it('its timeline is the old callout\'s: IN + HOLD + OUT = FINISH_TOTAL_MS, the pick bar and the 5 s clock are untouched', () => {
    expect(PANEL.FINISH.IN).toBe(FINISH_MS.SLAM);
    expect(PANEL.FINISH.HOLD).toBe(FINISH_MS.HOLD);
    expect(PANEL.FINISH.OUT).toBe(FINISH_MS.OUT);
    expect(PANEL.FINISH.IN + PANEL.FINISH.HOLD + PANEL.FINISH.OUT).toBe(FINISH_TOTAL_MS);
    expect(FINISH_TOTAL_MS).toBeLessThanOrEqual(1440);
    expect(PANEL.FINISH.IN + PANEL.FINISH.SETTLE).toBeLessThan(PANEL.FINISH.HOLD);
  });
  it('the headline lands on the voice\'s first syllable: never before it, at most 3 frames after', () => {
    expect(FINISH_HEAD_LAND).toBe(FINISH_SLAM_LAND_RATIO);
    expect(Math.abs(PANEL.FINISH.HEAD_IN - FINISH_SLAM_ANIM_MS)).toBeLessThanOrEqual(1);
    const lands = PANEL.FINISH.HEAD_IN * FINISH_HEAD_LAND;
    expect(Math.abs(lands - FINISH_MS.SLAM)).toBeLessThan(1);
    const lag = lands - FINISH_VOICE_SYNC_MS;
    expect(lag).toBeGreaterThanOrEqual(0);
    expect(lag).toBeLessThanOrEqual(FINISH_LAND_LAG_MAX_MS);
  });
  it('the card is a hard three-frame slam with no card shake (the stage shakes, finishHim.tsx B)', () => {
    expect(PANEL.FINISH.IN).toBeLessThanOrEqual(3 * (1000 / 60) + 1);
    const card = src('./vsCard.tsx');
    const finBranch = card.match(/if \(fin\) \{\s*\/\/ FINISH: a hard[\s\S]*?\} else \{/)?.[0] ?? '';
    expect(strip(finBranch)).not.toMatch(/SHAKE|shake/); // comments excluded: they say the stage shakes instead
  });
  it('its dim is light (the stage already carries the dark-red edge) and its keys never collide with another card', () => {
    expect(PANEL.FINISH.DIM).toBeLessThan(PANEL.DIM);
    expect(FINISH_KEY_BASE).toBeGreaterThan(VICTORY_KEY_BASE);
  });
  it('copy for every roster fighter: FINISH over HIM! / HER! from the voice\'s own map, the line names the fighter, no money, no digits', () => {
    for (const id of Object.keys(FIGHTERS)) {
      const w = finishWordFor(id);
      expect(finishLines(w)).toEqual({ top: 'FINISH', bottom: `${w}!` });
      const sub = finishSub(FIGHTERS[id].name.toUpperCase());
      expect(sub).toContain(FIGHTERS[id].name.toUpperCase());
      expect(sub.replace(FIGHTERS[id].name.toUpperCase(), '')).not.toMatch(/[$0-9]|WIN|PAY|STAKE|BET/i);
    }
    expect(finishLines('HER').bottom).toBe('HER!');
  });
  it('is wired: attacker on top, the 1 HP fighter below, over the same trigger; the layer priority is start, victory, K.O., finish', () => {
    const fx = src('./FightExperience.tsx');
    expect(fx).toMatch(/top: vsStrip\(finishCall\.side === 'p1' \? 'p2' : 'p1'\),\s*bot: vsStrip\(finishCall\.side\)/);
    expect(fx).toMatch(/finishWord: finishCall\.word/);
    expect(fx).toMatch(/const cardOn = phase === 'vsIntro' \|\| koCard !== null \|\| finishCardSpec !== null;/);
    expect(fx).toMatch(/if \(key >= FINISH_KEY_BASE\) return;/);
  });
  it('the panel leaves when the player picks, after a minimum read, never longer than its own total', () => {
    expect(finishExitDelay(0)).toBe(FINISH_READ_MS);
    expect(finishExitDelay(FINISH_READ_MS)).toBe(0);
    expect(finishExitDelay(FINISH_READ_MS + 400)).toBe(0); // never negative
    expect(finishExitDelay(250)).toBe(FINISH_READ_MS - 250);
    expect(FINISH_READ_MS).toBeGreaterThan(PANEL.FINISH.IN + PANEL.FINISH.HEAD_IN); // the headline has landed and been read
    expect(FINISH_READ_MS + PANEL.FINISH.OUT).toBeLessThanOrEqual(FINISH_TOTAL_MS);
    const fx = src('./FightExperience.tsx');
    expect(fx).toMatch(/leave=\{layerSpec\?\.kind === 'finish' \? phase !== 'picking' : phase !== 'vsIntro' && phase !== 'resolve'\}/);
    // fix1 MINOR-3: the wiring is the capped delay (the exit also ends by FINISH_EXIT_BY_MS after the pick; vsCard.test.ts pins the arithmetic)
    expect(src('./vsCard.tsx')).toMatch(/spec\.kind === 'finish' \? finishExitDelayFit\(now - shownAt, now - leaveAt\.current, reduced \? PANEL\.RM_FADE_MS : PANEL\.FINISH\.OUT\)/);
  });
  it('the panel sits clear of the pick bar on a desktop stage (the card box in stage heights vs the bar), and the CSS carries the same numbers', () => {
    const css = src('./fight.css');
    const cw = Number(css.match(/\.fr-vs-card\.fin\s*\{\s*--cw:\s*calc\(var\(--sh\) \* (\d+)\)/)?.[1]);
    const top = Number(css.match(/\.fr-vs-card\.fin \.pcard\s*\{\s*top:\s*([\d.]+)%/)?.[1]);
    expect(cw).toBeGreaterThan(0);
    // card box: centre `top` %, height = 0.6 * cw stage heights
    const bottom = top + 0.3 * cw;
    const topEdge = top - 0.3 * cw;
    expect(bottom).toBeLessThanOrEqual(74); // the pick bar's hint line starts at ~77 % of a desktop stage
    expect(topEdge).toBeGreaterThanOrEqual(20); // below the clock bowl and its label
    const pk = css.match(/@media \(max-height: 500px\) \{ \.fr-vs-card\.fin \{ --cw: calc\(var\(--sh\) \* (\d+)\); \} \.fr-vs-card\.fin \.pcard \{ top: ([\d.]+)%; \} \}/);
    expect(pk).not.toBeNull();
    const pbottom = Number(pk?.[2]) + 0.3 * Number(pk?.[1]);
    expect(pbottom).toBeLessThanOrEqual(68); // phone: the pick bar's hint line starts at ~68 %
  });
  it('the layer, the card and the live line are never focusable; the card is aria-hidden; the dark-red edge never takes the pointer', () => {
    const code = strip(src('./finishHim.tsx'));
    expect(code).toMatch(/role="status"/); // the one live line (visually hidden) a screen reader hears
    expect(src('./fight.css')).toMatch(/\.fr-finish-call \.fc-sr\s*\{[^}]*clip:/);
    const card = src('./vsCard.tsx');
    expect(card).not.toMatch(/tabIndex|autoFocus|onClick|onKeyDown|role=/);
  });
});
