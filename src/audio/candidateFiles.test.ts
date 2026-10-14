// fix1 2026-10-14 (M1): the dev listening pages (audio-list.html, audio-preview.html) built their urls from candidate tables that still named 454 files the audio cleanup
// had deleted; a deleted file on the dev server answers 200 text/html, so those rows decoded to nothing, silently. The generators (scripts/audio/emit-manifest.mjs,
// scripts/audio/hype.mjs) now emit only rows whose file they wrote. This test is the guard: no table, and nothing the game preloads, may name a file that is not on disk.
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { FIGHTERS } from '../characters';
import { HYPE_CANDIDATES } from './hypeManifest';
import { GLOBAL_CANDIDATES, UNIVERSAL_HIT_CANDIDATES, VOICE_CANDIDATES } from './manifest';
import { fighterUrls, globalUrls, hypeUrls, m4aOf, sampleUrl, universalHitUrls, voiceUrls } from './sampleBank';

const onDisk = (url: string): boolean => existsSync(resolve(process.cwd(), 'public', url.replace(/^\.?\//, '')));
/** The opus url and its m4a sibling (the two encodes of every sound) of a url that names the opus. */
const both = (opus: string): string[] => [opus, m4aOf(opus)];
const missing = (urls: readonly string[]): string[] => urls.flatMap(both).filter((u) => !onDisk(u));

describe('no candidate table names a file that is not on disk', () => {
  it('HYPE_CANDIDATES (the hype pass): every row is a file the generator wrote', () => {
    expect(HYPE_CANDIDATES.length).toBeGreaterThan(0);
    expect(missing(HYPE_CANDIDATES.map((c) => sampleUrl('hype', c.slot, c.n)))).toEqual([]);
  });
  it('GLOBAL_CANDIDATES and VOICE_CANDIDATES: every row (none by default: the unchosen candidates are not shipped) is a file the generator wrote', () => {
    expect(missing(GLOBAL_CANDIDATES.map((c) => sampleUrl('globalcand', c.slot, c.k)))).toEqual([]);
    expect(missing(VOICE_CANDIDATES.map((c) => sampleUrl('voicecand', c.line, c.k)))).toEqual([]);
  });
  it('UNIVERSAL_HIT_CANDIDATES: every candidate file is shipped', () => {
    expect(UNIVERSAL_HIT_CANDIDATES.length).toBeGreaterThan(0);
    expect(missing(UNIVERSAL_HIT_CANDIDATES.map((c) => sampleUrl('universal', 'hit', c.n)))).toEqual([]);
  });
});

describe('everything the game preloads is on disk', () => {
  it('the UI layers, the announcer lines, the hype takes, the hit and every fighter set', () => {
    const urls = [...globalUrls(), ...voiceUrls(), ...hypeUrls(), ...universalHitUrls(), ...Object.keys(FIGHTERS).flatMap((id) => fighterUrls(id))];
    expect(urls.length).toBeGreaterThan(0);
    expect(missing(urls)).toEqual([]);
  });
});
