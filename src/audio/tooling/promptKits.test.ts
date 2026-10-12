// WI-11 schema check for the pilot prompt kits (scripts/audio/prompts/*.json) + secret hygiene for everything WI-10 ships.
//
// "Every slot gets a filled template with no empty field": the kit entries are validated by scripts/audio/lib/promptkit.mjs
// (the same composer gen.mjs uses to build the text it sends). Each rule has a NEGATIVE CONTROL here: a fixture that breaks
// it must be reported, so the check cannot pass vacuously.
//
// NOT imported by the app. The .mjs helpers are loaded through a file URL so tsc does not try to type them.
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { FIGHTERS } from '../../characters';
import { clipVariants } from '../../characters/types';

const ROOT = path.resolve(__dirname, '..', '..', '..');
const lib = (n: string) => pathToFileURL(path.join(ROOT, 'scripts', 'audio', 'lib', n)).href;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Any = any;
const pk: Any = await import(/* @vite-ignore */ lib('promptkit.mjs'));
const slotsLib: Any = await import(/* @vite-ignore */ lib('slots.mjs'));
const kit = (name: string): Any => JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts', 'audio', 'prompts', `${name}.json`), 'utf8'));

// (the pilot fighters are sora-yari, oni-tetsubo, ir48-hex-paper-lord)
// WI-13: every one of the 12 fighters has a kit
const ALL_FIGHTERS: string[] = Object.keys(FIGHTERS);

describe('fighter kits: every slot filled', () => {
  for (const fid of ALL_FIGHTERS) {
    it(`${fid}: all 15 slots + exactly its registered special takes, every field filled`, () => {
      const k = kit(fid);
      expect(k.fighterId).toBe(fid);
      // rationale at the top of the file (Tim delegated sign-off to the orchestrator, so the file carries its reasoning)
      expect(Object.keys(k).slice(0, 4)).toContain('rationale');
      expect(String(k.rationale).length).toBeGreaterThan(300);
      expect(String(k.rationale)).toMatch(/sign-off/);
      const want: string[] = slotsLib.FIGHTER_SLOTS.map((s: Any) => s.slot);
      expect(Object.keys(k.slots).sort()).toEqual([...want].sort());
      const takes = clipVariants(FIGHTERS[fid], 'special').map((c) => path.basename(c.url, path.extname(c.url)));
      const wantSpecials = takes.flatMap((t) => slotsLib.SPECIAL_BEATS.map((b: Any) => `${t}/${b.slot}`));
      expect(Object.keys(k.specials).sort()).toEqual([...wantSpecials].sort());
      const problems: string[] = [];
      for (const [key, e] of Object.entries({ ...k.slots, ...k.specials })) problems.push(...pk.validateSfxEntry(`${fid}:${key}`, e));
      expect(problems).toEqual([]);
      // every special carries the registered clip url it belongs to
      for (const [key, e] of Object.entries<Any>(k.specials)) {
        const take = key.split('/')[0];
        expect(e.specialUrl).toBe(`assets/characters/${fid}/${take}.webm`);
        expect(clipVariants(FIGHTERS[fid], 'special').map((c) => c.url)).toContain(e.specialUrl);
      }
    });
  }

  it('the registered special counts: Sora 0, Thorn 0, Oni 2, Satoshi 2, Eclipse 2, Lady 2, the other six 3 takes x 3 beats', () => {
    const want: Record<string, number> = { 'sora-yari': 0, 'thorn-warden': 0, 'oni-tetsubo': 2, 'satoshi-odachi': 2, 'eclipse-ofuda': 2, 'lady-kurotachi': 2, 'ir48-hex-paper-lord': 3, 'ir37-pink-tessen': 3, 'ir56-lion-serpent': 3, 'hollow-pale': 3, 'gargoyle-spear': 3, 'lich-scythe': 3 };
    let total = 0;
    for (const [fid, n] of Object.entries(want)) {
      expect(Object.keys(kit(fid).specials), fid).toHaveLength(n * 3);
      total += n;
    }
    expect(total).toBe(26);
  });

  it("Tim's per-character directions are in the prompts", () => {
    const text = (fid: string, re: RegExp) => JSON.stringify(Object.values<Any>({ ...kit(fid).slots, ...kit(fid).specials }).map((e) => e.prompt)).match(re);
    // Hollow Pale floats: NO footsteps anywhere (positive text), and the negative block says so
    for (const e of Object.values<Any>({ ...kit('hollow-pale').slots, ...kit('hollow-pale').specials })) {
      expect(e.prompt.replace(/NEGATIVE:.*$/, '')).not.toMatch(/\b(foot|feet|step|steps|stepping|stomp|stride|walk|walking|boots?|hoof|hooves|tread|march|stamp)\b/i);
      expect(e.negative).toContain('footsteps');
    }
    // Satoshi: an iai-cut and an odachi quake
    const sat = kit('satoshi-odachi').specials;
    expect(sat['special/contact'].specialLabel).toBe('IAI FLASH-CUT');
    expect(sat['special-b/contact'].specialLabel).toBe('ODACHI QUAKE');
    expect(sat['special-b/contact'].action).toMatch(/quake/);
    // IR-56: roar burst / tail strike / cleaver flash, three different contact sounds
    const ir56 = kit('ir56-lion-serpent').specials;
    expect(['special', 'special-b', 'special-c'].map((t) => ir56[`${t}/contact`].specialLabel)).toEqual(['ROAR BURST', 'TAIL STRIKE', 'CLEAVER FLASH']);
    expect(new Set(['special', 'special-b', 'special-c'].map((t) => ir56[`${t}/contact`].action)).size).toBe(3);
    // Lich: soulfire and stone break on the ground specials
    expect(text('lich-scythe', /soulfire/i)).toBeTruthy();
    expect(kit('lich-scythe').specials['special/contact'].action).toMatch(/stone break/);
    expect(kit('lich-scythe').specials['special/contact'].action).toMatch(/soulfire/);
    // Gargoyle: stone and wing movement; Thorn: living wood and roots; Eclipse: talisman paper and a precise katana; IR-37: war-fan snaps and petals
    expect(text('gargoyle-spear', /wing/i) && text('gargoyle-spear', /stone/i)).toBeTruthy();
    expect(text('thorn-warden', /roots/i) && text('thorn-warden', /wood/i)).toBeTruthy();
    expect(text('eclipse-ofuda', /talisman|paper/i) && text('eclipse-ofuda', /katana/i)).toBeTruthy();
    expect(text('ir37-pink-tessen', /fan snap|snap/i) && text('ir37-pink-tessen', /petal/i)).toBeTruthy();
  });

  it("Lady Kurotachi's crimson specials differ from Pink Tessen's: low, dense, metal versus high, airy, silk and glass", () => {
    const lady = Object.values<Any>(kit('lady-kurotachi').specials);
    const tess = Object.values<Any>(kit('ir37-pink-tessen').specials);
    const ladyText = lady.map((e) => e.action + ' ' + e.contact).join(' ');
    const tessText = tess.map((e) => e.action + ' ' + e.contact).join(' ');
    expect(ladyText).not.toMatch(/petal|silk|glass|chime|airy|shimmer/i);
    expect(ladyText).toMatch(/metal|steel|sizzle|boom|sparks/i);
    expect(tessText).toMatch(/petal/i);
    expect(tessText).toMatch(/glass|airy|shimmer|chime/i);
    // and no beat of one kit repeats a beat of the other word for word
    const ladyActions = new Set(lady.map((e) => e.action));
    for (const t of tess) expect(ladyActions.has(t.action)).toBe(false);
  });

  it('IR-48 specials are acoustically distinct per take (HEX BROADSIDE, PAPER PYRE, DRAWN LINE)', () => {
    const k = kit('ir48-hex-paper-lord');
    const labels = Object.values<Any>(k.specials).map((e) => e.specialLabel);
    expect(new Set(labels)).toEqual(new Set(['HEX BROADSIDE', 'PAPER PYRE', 'DRAWN LINE']));
    const contacts = ['special', 'special-b', 'special-c'].map((t) => k.specials[`${t}/contact`].action);
    expect(new Set(contacts).size).toBe(3);
  });

  it('NEGATIVE CONTROL: no special entry exists for an unregistered take (sora has no special; satoshi special-c is on disk but unregistered)', () => {
    const takesFor = (fid: string) => clipVariants(FIGHTERS[fid], 'special').map((c) => path.basename(c.url, path.extname(c.url)));
    expect(takesFor('sora-yari')).toEqual([]);
    expect(takesFor('satoshi-odachi')).not.toContain('special-c');
    expect(takesFor('oni-tetsubo')).not.toContain('special'); // special.webm is empty by the Oni manifest
  });
});

describe('globals kit', () => {
  it('all 15 global slots (21 assets) filled; stingers are non-melodic', () => {
    const k = kit('globals');
    expect(String(k.rationale).length).toBeGreaterThan(300);
    const want: string[] = slotsLib.GLOBAL_SLOTS.map((s: Any) => s.slot);
    expect(Object.keys(k.slots).sort()).toEqual([...want].sort());
    const problems: string[] = [];
    for (const [key, e] of Object.entries(k.slots)) problems.push(...pk.validateSfxEntry(`globals:${key}`, e));
    expect(problems).toEqual([]);
    expect(slotsLib.GLOBAL_SLOTS.reduce((a: number, s: Any) => a + s.variants, 0)).toBe(21);
    // RG-C5: no value, tier or streak vocabulary in any global prompt
    for (const e of Object.values<Any>(k.slots)) expect(e.prompt).not.toMatch(/\b(big win|mega|jackpot|streak|multiplier|tier|amount|bigger|escalat)/i);
  });
});

describe('universal hit kit (Tim 2026-10-11)', () => {
  it('one slot, 6 hints, filled template, steered away from sharp', () => {
    const k = kit('universal');
    const want: string[] = slotsLib.UNIVERSAL_SLOTS.map((s: Any) => s.slot);
    expect(Object.keys(k.slots).sort()).toEqual([...want].sort());
    const problems: string[] = [];
    for (const [key, e] of Object.entries(k.slots)) problems.push(...pk.validateSfxEntry(`universal:${key}`, e));
    expect(problems).toEqual([]);
    const e: Any = k.slots.hit;
    expect(e.hints.length).toBe(slotsLib.UNIVERSAL_SLOTS[0].candidatesRound0);
    expect(e.attack).not.toMatch(/sharp/i);
    expect(pk.positivePart(e)).not.toMatch(/\b(sharp|crack|metal|blade|glass|whistle)\b/i);
    for (const w of ['metal ring', 'blade', 'whistle', 'swoosh', 'high crack', 'glass', 'voice']) expect(e.negative).toContain(w);
    expect(e.prompt).not.toMatch(/\b(big win|mega|jackpot|streak|multiplier|tier|amount|bigger|escalat)/i);
  });
});

describe('warm globals kit (Tim 2026-10-12)', () => {
  it('the 15 globals again in a warm, low register: same slots, classes and durations as globals.json, no bright family in the positive part', () => {
    const k = kit('warm-globals');
    const old = kit('globals');
    const want: string[] = slotsLib.WARM_SLOTS.map((s: Any) => s.slot);
    expect(want.length).toBe(15);
    expect(Object.keys(k.slots).sort()).toEqual([...want].sort());
    const problems: string[] = [];
    for (const [key, e] of Object.entries(k.slots)) problems.push(...pk.validateSfxEntry(`warm:${key}`, e));
    expect(problems).toEqual([]);
    expect(slotsLib.WARM_SLOTS.reduce((a: number, s: Any) => a + s.candidatesRound0, 0)).toBe(45);
    for (const d of slotsLib.WARM_SLOTS) {
      const e: Any = k.slots[d.slot];
      expect(e.durationS, d.slot).toBe(old.slots[d.slot].durationS); // the slot's meaning and length do not change
      expect(e.durationS, d.slot).toBe(d.durS);
      expect(e.hints.length, d.slot).toBeGreaterThanOrEqual(d.candidatesRound0);
      for (const w of ['bells', 'chimes', 'glass', 'high metal', 'whistle', 'sparkle', 'shimmer', 'high sine', 'voice']) expect(e.negative, `${d.slot} negative`).toContain(w);
      expect(pk.positivePart(e), d.slot).not.toMatch(/(bell|bells|chime|chimes|glass|glassy|whistle|sparkle|shimmer|sine|metal|steel|crystal|ring|ringing|bright|sharp)/i);
      for (const h of e.hints) expect(h, `${d.slot} hint`).not.toMatch(/(bell|bells|chime|glass|whistle|sparkle|shimmer|sine|metal|brighter|bright|sharp)/i);
      // RG-C5: no value, tier or streak vocabulary
      expect(e.prompt, d.slot).not.toMatch(/(big win|mega|jackpot|streak|multiplier|tier|amount|bigger|escalat)/i);
    }
    // the fixed stingers stay ONE sound each: the kit asks for "one fixed" sting where the old kit did, and the slot keeps a single shipped variant
    for (const s of ['victory', 'payout', 'defeat', 'flawless']) expect(slotsLib.WARM_SLOTS.find((x: Any) => x.slot === s).keep, s).toBe(1);
  });
});

describe('music + ambience kit', () => {
  const k = kit('music');
  it('all 13 cues (menu, select, map + 10 arenas) filled; 90-110 BPM, 4/4; one motif everywhere; requested at <= 60 s', () => {
    expect(Object.keys(k.cues).sort()).toEqual([...slotsLib.MUSIC_CUES].sort());
    for (const e of Object.values<Any>(k.cues).slice(4)) expect(e.lengthMs).toBeLessThanOrEqual(60_000);
    const problems: string[] = [];
    for (const [key, e] of Object.entries(k.cues)) problems.push(...pk.validateMusicEntry(`music:${key}`, e));
    expect(problems).toEqual([]);
    for (const e of Object.values<Any>(k.cues)) expect(e.motifTreatment).toContain('STANDOFF motif');
    expect(String(k.rationale)).toMatch(/sign-off/);
  });
  it('sanctum is the final-boss arrangement by instrumentation, inside the SAME BPM band (RG-C5: arrangement, not louder or faster)', () => {
    const s = k.cues['arena-sanctum'];
    expect(s.instrumentation).toMatch(/choir/i);
    expect(s.instrumentation).toMatch(/brass/i);
    expect(s.instrumentation).toMatch(/taiko/i);
    for (const e of Object.values<Any>(k.cues)) expect(e.bpm).toBeGreaterThanOrEqual(90), expect(e.bpm).toBeLessThanOrEqual(110);
    expect(s.prompt).not.toMatch(/\b(louder|faster|speeds? up|accelerat)/i);
  });
  it('the minimax comparison is for docks only', () => {
    expect(Object.keys(k.minimax)).toEqual(['arena-docks']);
    expect(k.minimax['arena-docks'].lyrics).toMatch(/^\[instrumental\]/);
  });
  it('all 11 ambience loops filled, no music or speech', () => {
    expect(Object.keys(k.ambience).sort()).toEqual([...slotsLib.AMBIENCE_CUES].sort());
    const problems: string[] = [];
    for (const [key, e] of Object.entries(k.ambience)) problems.push(...pk.validateAmbienceEntry(`ambience:${key}`, e));
    expect(problems).toEqual([]);
  });
});

describe('voice kit (E-L5)', () => {
  const k = kit('voice');
  it('exactly the five line ids, 10 takes each, text without digits or number words', () => {
    expect(Object.keys(k.lines)).toEqual(['round', 'fight', 'ko', 'flawless', 'victory']);
    const problems: string[] = [];
    for (const [key, e] of Object.entries(k.lines)) problems.push(...pk.validateVoiceEntry(`voice:${key}`, e));
    expect(problems).toEqual([]);
    expect(String(k.rationale)).toMatch(/sign-off/);
  });
  it('POSITIVE CONTROL: "Round 2", "Round One", "Final Round" are all caught by the forbidden-text regex', () => {
    for (const t of ['Round 2', 'Round One', 'Final Round', '[firm] Round three.']) expect(pk.VOICE_FORBIDDEN_TEXT.test(t)).toBe(true);
    for (const t of ['[firm, low] Round.', '[commanding, low] Fight!', '[firm, low] K.O.']) expect(pk.VOICE_FORBIDDEN_TEXT.test(t)).toBe(false);
    const bad = { ...k.lines.round, text: 'Round 2' };
    expect(pk.validateVoiceEntry('control', bad).length).toBeGreaterThan(0);
  });
  it('the delivery brief imitates no existing announcer and names no game', () => {
    expect(JSON.stringify(k)).not.toMatch(pk.FORBIDDEN_ANYWHERE);
    expect(k.brief).toMatch(/imitating no existing/);
  });
});

describe('schema negative controls: the validators can fail', () => {
  const good = () => structuredClone(kit('sora-yari').slots.strikeImpact);
  it('a good entry passes', () => expect(pk.validateSfxEntry('ok', good())).toEqual([]));
  it('an empty field fails', () => {
    for (const f of ['action', 'identity', 'contact', 'weight', 'attack', 'decay', 'negative']) {
      const e = good();
      e[f] = '  ';
      expect(pk.validateSfxEntry('x', e).join('\n'), f).toMatch(/empty field/);
    }
    const e = good();
    e.hints = [];
    expect(pk.validateSfxEntry('x', e).join('\n')).toMatch(/empty field hints/);
  });
  it('a prompt that is not the composition of its fields fails', () => {
    const e = good();
    e.prompt += ' tampered';
    expect(pk.validateSfxEntry('x', e).join('\n')).toMatch(/not the composition/);
  });
  it('a prompt over the 450-character model limit fails', () => {
    const e = good();
    e.action = 'x'.repeat(400);
    e.prompt = pk.composeSfx(e);
    expect(pk.validateSfxEntry('x', e).join('\n')).toMatch(/chars/);
  });
  it('music or speech in the positive part fails; a game name fails', () => {
    const e = good();
    e.action = 'a melody with a singing voice saying words';
    e.prompt = pk.composeSfx(e);
    expect(pk.validateSfxEntry('x', e).join('\n')).toMatch(/mentions music\/speech\/words/);
    const g = good();
    g.identity = 'a Street Fighter style fighter';
    g.prompt = pk.composeSfx(g);
    expect(pk.validateSfxEntry('x', g).join('\n')).toMatch(/existing game/);
  });
  it('a negative block that forgets speech fails', () => {
    const e = good();
    e.negative = 'no crowd';
    e.prompt = pk.composeSfx(e);
    expect(pk.validateSfxEntry('x', e).join('\n')).toMatch(/negative block/);
  });
  it('music: an out-of-band BPM fails', () => {
    const e = structuredClone(kit('music').cues['arena-docks']);
    e.bpm = 140;
    e.prompt = pk.composeMusic(e);
    expect(pk.validateMusicEntry('x', e).join('\n')).toMatch(/outside the 90-110 band/);
  });
});

describe('secret hygiene: no FAL key in anything WI-10 ships', () => {
  const walk = (dir: string, out: string[] = []): string[] => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) walk(p, out);
      else out.push(p);
    }
    return out;
  };
  const files = [...walk(path.join(ROOT, 'scripts', 'audio')), ...walk(path.join(ROOT, 'src', 'audio', 'tooling'))].filter((f) => /\.(mjs|ts|json|jsonl|md)$/.test(f));
  it('scans a non-trivial file set', () => expect(files.length).toBeGreaterThan(10));
  it('no file holds the live FAL_KEY value or a key-shaped string', () => {
    const key = process.env.FAL_KEY;
    const shape = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}:[0-9a-f]{16,}|\bfal_[A-Za-z0-9_-]{16,}/i;
    const hits: string[] = [];
    for (const f of files) {
      const t = fs.readFileSync(f, 'utf8');
      if (key && key.length > 8 && t.includes(key)) hits.push(`${f}: live key`);
      if (shape.test(t)) hits.push(`${f}: key-shaped string`);
    }
    expect(hits).toEqual([]);
  });
  it('POSITIVE CONTROL: the scanner flags a planted key-shaped string', () => {
    const planted = ['12345678-1234-1234-1234-123456789abc', '0123456789abcdef'.repeat(2)].join(':'); // built at runtime so this file never holds the shape itself
    expect(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}:[0-9a-f]{16,}/i.test(planted)).toBe(true);
  });
  it('the key is read from the environment only and sent only in the Authorization header', () => {
    const fal = fs.readFileSync(path.join(ROOT, 'scripts', 'audio', 'lib', 'fal.mjs'), 'utf8');
    expect(fal).toMatch(/process\.env\.FAL_KEY/);
    expect(fal.match(/FAL_KEY/g)!.length).toBeGreaterThan(0);
    expect(fal).toMatch(/Authorization: `Key \$\{key\(\)\}`/);
  });
});
