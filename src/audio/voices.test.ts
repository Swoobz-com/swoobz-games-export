import { describe, expect, it } from 'vitest';
import { admitVoice, VOICE_LIMITS, type ActiveVoice } from './voices';

const v = (id: string, priority: number, slot: string, bus: ActiveVoice['bus'], seq: number): ActiveVoice => ({ id, priority, slot, bus, seq });

describe('admitVoice', () => {
  it('limits are 16 sfx voices, 2 per slot, 1 voice-bus line', () => {
    expect(VOICE_LIMITS).toEqual({ sfxMax: 16, perSlot: 2, voiceLines: 1 });
    expect(Object.isFrozen(VOICE_LIMITS)).toBe(true);
  });

  it('admits freely under every limit', () => {
    expect(admitVoice([], { priority: 10, slot: 'a', bus: 'sfx' })).toEqual({ admit: true, steal: [] });
    expect(admitVoice([v('x', 99, 'a', 'sfx', 1)], { priority: 10, slot: 'a', bus: 'sfx' })).toEqual({ admit: true, steal: [] });
  });

  it('per slot: the third voice in a slot steals the oldest of that slot', () => {
    const active = [v('old', 50, 'p1:hit', 'sfx', 1), v('new', 50, 'p1:hit', 'sfx', 2), v('other', 10, 'p2:hit', 'sfx', 0)];
    expect(admitVoice(active, { priority: 50, slot: 'p1:hit', bus: 'sfx' })).toEqual({ admit: true, steal: ['old'] });
  });

  it('per slot applies to the ui bus too', () => {
    const active = [v('a', 30, 'tick', 'ui', 1), v('b', 30, 'tick', 'ui', 2)];
    expect(admitVoice(active, { priority: 30, slot: 'tick', bus: 'ui' })).toEqual({ admit: true, steal: ['a'] });
  });

  it('16 sfx voices: steals the LOWEST priority, OLDEST among equals', () => {
    const active: ActiveVoice[] = [];
    for (let i = 0; i < 16; i += 1) active.push(v(`s${i}`, i === 7 || i === 3 ? 20 : 80, `slot${i}`, 'sfx', 100 + i));
    // s3 and s7 are the lowest (20); s3 is older.
    expect(admitVoice(active, { priority: 50, slot: 'fresh', bus: 'sfx' })).toEqual({ admit: true, steal: ['s3'] });
  });

  it('never steals a HIGHER priority: refused, nothing stolen', () => {
    const active: ActiveVoice[] = [];
    for (let i = 0; i < 16; i += 1) active.push(v(`s${i}`, 80, `slot${i}`, 'sfx', i));
    expect(admitVoice(active, { priority: 79, slot: 'fresh', bus: 'sfx' })).toEqual({ admit: false, steal: [] });
    // equal priority may steal the oldest
    expect(admitVoice(active, { priority: 80, slot: 'fresh', bus: 'sfx' })).toEqual({ admit: true, steal: ['s0'] });
  });

  it('non-sfx voices do not count toward the 16', () => {
    const active: ActiveVoice[] = [];
    for (let i = 0; i < 16; i += 1) active.push(v(`u${i}`, 99, `u${i}`, 'ui', i));
    expect(admitVoice(active, { priority: 1, slot: 'x', bus: 'sfx' })).toEqual({ admit: true, steal: [] });
  });

  it('one voice-bus line at a time: a new line replaces an equal-or-lower one, never a higher one', () => {
    const line = [v('round', 75, 'line:round', 'voice', 1)];
    expect(admitVoice(line, { priority: 75, slot: 'line:fight', bus: 'voice' })).toEqual({ admit: true, steal: ['round'] });
    expect(admitVoice(line, { priority: 74, slot: 'line:fight', bus: 'voice' })).toEqual({ admit: false, steal: [] });
    // sfx candidates are not limited by the voice line
    expect(admitVoice(line, { priority: 1, slot: 'x', bus: 'sfx' })).toEqual({ admit: true, steal: [] });
  });

  it('a slot steal also frees the sfx total (no double steal)', () => {
    const active: ActiveVoice[] = [];
    for (let i = 0; i < 15; i += 1) active.push(v(`s${i}`, 80, `slot${i}`, 'sfx', 10 + i));
    active.push(v('mine', 80, 'mine', 'sfx', 1));
    // 16 sfx voices, 1 already in the candidate's slot … add a second voice to that slot first:
    const full = [...active.slice(1), v('mine2', 80, 'mine', 'sfx', 2)];
    // slot 'mine' has 2 (mine, mine2) → steal 'mine'; that also brings sfx to 15 → nothing else.
    expect(admitVoice(full, { priority: 80, slot: 'mine', bus: 'sfx' })).toEqual({ admit: true, steal: ['mine'] });
  });
});
