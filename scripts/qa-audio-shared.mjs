// qa-audio-shared: ONE look at the shared sound set (Tim 2026-10-11: one set for every fighter + a male and a female voice set).
//
//   npx vite-node scripts/qa-audio-shared.mjs -- [--port 5359] [--out <dir>] [--only <fighter-id>[,<fighter-id>]] [--exchanges 8] [--skip-matches]
//
// Run against YOUR OWN dev server (`npx vite --port 5359 --strictPort --host 127.0.0.1`), real headful Chrome, trusted clicks only.
// Exit 0: nothing wrong. 1: a file or a cue is wrong. 2: the check could not run (never a pass).
//
//   A FILES    every file the manifest names (opus AND m4a), plus the loops: served 200 and non-empty; the shared and voice-set files byte-identical
//              to the chosen asset (sha256 from audio-src/shared-selection.json); and NOTHING else under public/assets/audio (no stale per-fighter sfx).
//   C MATCHES  one real VERSUS CPU match per fighter given in --only. Every cue that sounded must be a SAMPLE: a non-vocal fighter slot from the SHARED
//              set (any fighter, either side), a vocal slot from the voice set of the fighter that owns it (p1: the fighter played, per the voice map in
//              shared-selection.json; p2: one of the two voice sets), the globals and the announcer from their own sets. A synth where a sample is
//              chosen, a file from the old per-fighter folder, or the wrong voice set is WRONG.
//              UNIVERSAL HIT (Tim 2026-10-11, all six rotate 2026-10-12): strikeImpact, counterImpact, throwSlam and specialContact must play one of the ACTIVE universal hits
//              (src/audio/universalHit.ts, written out below from that file's number, not from sampleBank.ts); hurtMaterial must sound NOTHING.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { launchBrowser, runSession } from './lib/syncDriver.mjs';
import { GLOBAL_CANDIDATES, GLOBAL_SAMPLES, SHARED_SAMPLES, UNIVERSAL_HIT_CANDIDATES, VOICE_SAMPLES, VOICE_SET_SAMPLES } from '../src/audio/manifest.ts';
import { UNIVERSAL_HIT_ACTIVE } from '../src/audio/universalHit.ts';
import { AMBIENCE_LOOPS, MUSIC_LOOPS } from '../src/audio/loops.ts';
import { sampleUrl } from '../src/audio/sampleBank.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const argv = process.argv.slice(2);
const opt = (n, d) => (argv.includes('--' + n) ? argv[argv.indexOf('--' + n) + 1] : d);
const PORT = Number(opt('port', 5359));
const OUT = opt('out', path.join(ROOT, 'qa-boss', 'shared'));
const EXCHANGES = Number(opt('exchanges', 8));
const ONLY = opt('only', null)?.split(',') ?? [];
const SKIP_MATCHES = argv.includes('--skip-matches');
const BASE = `http://127.0.0.1:${PORT}`;
fs.mkdirSync(OUT, { recursive: true });

const shared = JSON.parse(fs.readFileSync(path.join(ROOT, 'audio-src', 'shared-selection.json'), 'utf8'));
const sel = JSON.parse(fs.readFileSync(path.join(ROOT, 'audio-src', 'selection.json'), 'utf8'));
// Tim 2026-10-12: the global slots come from the warm set (select-warm.mjs); every candidate is served under globalcand/ for the list page
const warmFile = path.join(ROOT, 'audio-src', 'warm-selection.json');
const warm = fs.existsSync(warmFile) ? JSON.parse(fs.readFileSync(warmFile, 'utf8')) : null;
const sha = (buf) => crypto.createHash('sha256').update(buf).digest('hex');
const NAMES = {
  'eclipse-ofuda': 'ECLIPSE OFUDA', 'gargoyle-spear': 'GARGOYLE SPEAR', 'hollow-pale': 'HOLLOW PALE', 'ir37-pink-tessen': 'IR-37 PINK TESSEN',
  'ir48-hex-paper-lord': 'IR-48 HEX PAPER LORD', 'ir56-lion-serpent': 'IR-56 LION-SERPENT', 'lady-kurotachi': 'LADY KUROTACHI', 'lich-scythe': 'LICH SCYTHE',
  'oni-tetsubo': 'ONI TETSUBO', 'satoshi-odachi': 'SATOSHI ODACHI', 'sora-yari': 'SORA YARI', 'thorn-warden': 'THORN WARDEN',
};
// FighterSlot -> its key in the shared / voice set (written out here, not read from sampleBank.ts, so the check does not share the code under test)
const SLOT_KEY = {
  exert: 'exert', hurtVocal: 'hurtVocal', koVocal: 'koVocal', strikeWhoosh: 'strikeWhoosh', throwGrab: 'throwGrab',
  parry: 'parry', clash: 'clash', specialCharge: 'special/charge', specialRelease: 'special/release',
  select: 'select', confirm: 'confirm', victory: 'victory',
};
const HIT_SLOTS = new Set(['strikeImpact', 'counterImpact', 'throwSlam', 'specialContact']);
const REMOVED = new Set(['hurtMaterial']);
const HIT_URLS = new Set(UNIVERSAL_HIT_ACTIVE.map((n) => `assets/audio/universal/hit-${n}.opus`)); // all of them rotate (Tim 2026-10-12)
const VOCAL = new Set(['exert', 'hurtVocal', 'koVocal']);
const GLOBAL_ALIAS = { stakeCommit: 'commitChime', payout: 'bankNote' };

const lines = [];
const out = (s = '') => {
  console.log(s);
  lines.push(s);
};
const result = { files: { checked: 0, bad: [] }, matches: [] };

// ---- the files the world must contain (derived from the SELECTION files) ----------------------------------------------------------------------------
const expectUrl = new Map(); // url (opus) -> expected sha256 {opus, m4a} or null (global / announcer / loops: served-only)
for (const [key, picks] of Object.entries(shared.shared)) picks.forEach((c, i) => expectUrl.set(sampleUrl('shared', key, i + 1), c.outSha256));
const universal = JSON.parse(fs.readFileSync(path.join(ROOT, 'audio-src', 'universal-hit.json'), 'utf8'));
for (const c of universal.candidates) expectUrl.set(`assets/audio/universal/hit-${c.number}.opus`, c.outSha256);
for (const n of UNIVERSAL_HIT_ACTIVE) if (!universal.candidates.some((c) => c.number === n)) result.files.bad.push(`universalHit.ts names #${n}, which is not a candidate`);
for (const kind of ['male', 'female']) for (const [slot, picks] of Object.entries(shared.vox[kind])) picks.forEach((c, i) => expectUrl.set(sampleUrl(kind, slot, i + 1), c.outSha256));
for (const [key, slot] of Object.entries(sel.slots)) {
  const [head, ...r] = key.split('/');
  const rest = r.join('/');
  if (head === 'global' && warm) continue;
  if (head === 'global') slot.chosen.forEach((c, i) => expectUrl.set(`assets/audio/global/${GLOBAL_ALIAS[rest] ?? rest}-${i + 1}.opus`, c.outSha256));
  else if (head === 'voice') slot.chosen.forEach((c, i) => expectUrl.set(`assets/audio/voice/${rest}-${i + 1}.opus`, c.outSha256));
  else if ((head === 'music' || head === 'ambience') && slot.chosen.length) expectUrl.set(`assets/audio/${head}/${rest}.opus`, slot.chosen[0].outSha256);
}
if (warm) {
  for (const [slot, w] of Object.entries(warm.slots)) {
    const name = GLOBAL_ALIAS[slot] ?? slot;
    w.chosen.forEach((c, i) => expectUrl.set(`assets/audio/global/${name}-${i + 1}.opus`, c.outSha256));
    for (const c of w.candidates) expectUrl.set(`assets/audio/globalcand/${name}-${c.cand + 1}.opus`, c.outSha256);
  }
}

// ---------------------------------------------------------------- A FILES
out('== A FILES: manifest == disk == served, byte-identical to the chosen asset ==');
const manifestUrls = new Set();
for (const k of Object.keys(SHARED_SAMPLES)) SHARED_SAMPLES[k].forEach((_, i) => manifestUrls.add(sampleUrl('shared', k, i + 1)));
for (const kind of ['male', 'female']) for (const k of Object.keys(VOICE_SET_SAMPLES[kind])) VOICE_SET_SAMPLES[kind][k].forEach((_, i) => manifestUrls.add(sampleUrl(kind, k, i + 1)));
for (const k of Object.keys(GLOBAL_SAMPLES)) GLOBAL_SAMPLES[k].forEach((_, i) => manifestUrls.add(sampleUrl('global', k, i + 1)));
for (const k of Object.keys(VOICE_SAMPLES)) VOICE_SAMPLES[k].forEach((_, i) => manifestUrls.add(sampleUrl('voice', k, i + 1)));
for (const c of GLOBAL_CANDIDATES) manifestUrls.add(sampleUrl('globalcand', c.slot, c.k));
for (const c of UNIVERSAL_HIT_CANDIDATES) manifestUrls.add(`assets/audio/universal/hit-${c.n}.opus`);
for (const r of [...Object.values(MUSIC_LOOPS), ...Object.values(AMBIENCE_LOOPS)]) manifestUrls.add(r.url);
const sameSet = (a, b) => a.size === b.size && [...a].every((x) => b.has(x));
if (!sameSet(manifestUrls, new Set(expectUrl.keys()))) result.files.bad.push(`manifest url set differs from the selection files (${manifestUrls.size} vs ${expectUrl.size})`);

const walk = (d, o = []) => {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) (e.isDirectory() ? walk(path.join(d, e.name), o) : o.push(path.join(d, e.name)));
  return o;
};
const disk = new Set(walk(path.join(ROOT, 'public', 'assets', 'audio')).map((f) => 'assets/audio/' + path.relative(path.join(ROOT, 'public', 'assets', 'audio'), f).split(path.sep).join('/')));
const want = new Set([...manifestUrls].flatMap((u) => [u, u.replace(/\.opus$/, '.m4a')]));
const stray = [...disk].filter((u) => !want.has(u));
const missing = [...want].filter((u) => !disk.has(u));
if (stray.length) result.files.bad.push(`${stray.length} stray file(s) on disk, e.g. ${stray.slice(0, 3).join(', ')}`);
if (missing.length) result.files.bad.push(`${missing.length} file(s) the manifest names are missing on disk, e.g. ${missing.slice(0, 3).join(', ')}`);

async function checkFile(u) {
  result.files.checked += 1;
  const ext = u.endsWith('.m4a') ? 'm4a' : 'opus';
  try {
    let r;
    let buf;
    for (let attempt = 0; ; attempt += 1) {
      try {
        r = await fetch(`${BASE}/${u}`, { headers: { connection: 'close' } });
        buf = Buffer.from(await r.arrayBuffer());
        break;
      } catch (e) {
        if (attempt >= 2) throw e; // a reset connection is retried twice; a real failure still fails
      }
    }
    if (r.status !== 200) result.files.bad.push(`${u}: HTTP ${r.status}`);
    else if (buf.length === 0) result.files.bad.push(`${u}: empty`);
    else {
      const exp = expectUrl.get(u.replace(/\.m4a$/, '.opus'))?.[ext];
      if (exp && sha(buf) !== exp) result.files.bad.push(`${u}: bytes differ from the chosen asset`);
    }
  } catch (e) {
    result.files.bad.push(`${u}: ${e && e.message ? e.message : e}`);
  }
}
const queue = [...want];
await Promise.all(Array.from({ length: 4 }, async () => {
  while (queue.length) await checkFile(queue.shift());
})); // the dev server answers each file in ~0.4 s on this box: 4 at a time

out(`${result.files.bad.length === 0 ? 'OK   ' : 'WRONG'} ${result.files.checked} files (${manifestUrls.size} sounds x opus + m4a): HTTP 200, non-empty, sha256 matches; disk holds exactly the manifest (stray ${stray.length}, missing ${missing.length})`);
for (const b of result.files.bad.slice(0, 10)) out('        ' + b);

// ---------------------------------------------------------------- C MATCHES
let abort = null;
if (!SKIP_MATCHES && ONLY.length) {
  out('\n== C MATCHES: one real VERSUS CPU match per fighter, every cue that sounded ==');
  const free = Number(await new Promise((r) => {
    import('node:child_process').then(({ execFile }) => execFile('powershell', ['-NoProfile', '-Command', '(Get-CimInstance Win32_OperatingSystem).FreePhysicalMemory/1MB'], (e, so) => r(e ? NaN : so.trim().replace(',', '.'))));
  }));
  out(`free memory before Chrome: ${Number.isFinite(free) ? free.toFixed(1) + ' GB' : 'unknown'}`);
  if (Number.isFinite(free) && free < 4) {
    out('MISSING: less than 4 GB free; the browser checks were not run (exit 2, not a pass)');
    fs.writeFileSync(path.join(OUT, 'shared-table.txt'), lines.join('\n'));
    process.exit(2);
  }
  const urlsOf = (group, key) => (group === 'shared' ? SHARED_SAMPLES[key] : group === 'global' ? GLOBAL_SAMPLES[key] : group === 'voice' ? VOICE_SAMPLES[key] : VOICE_SET_SAMPLES[group][key])?.map((_, i) => sampleUrl(group, key, i + 1)) ?? [];
  const PROVIDER_GLOBAL = { pickTick: 'pickTick', lockIn: 'lockIn', clockTick: 'clockTick', roundBanner: 'roundBanner', fightBanner: 'fightBanner', flawless: 'flawless', victory: 'victory', defeat: 'defeat', commitChime: 'commitChime', bankNote: 'bankNote' };
  const browser = await launchBrowser();
  try {
    for (const id of ONLY) {
      const kind = shared.voiceMap[id];
      const r = { fighter: id, voice: kind, exchanges: 0, cues: 0, hits: 0, hitSlots: new Set(), removedSilent: 0, shared: 0, ownVoice: 0, otherVoice: 0, global: 0, announcer: 0, synth: [], wrong: [], vocalFired: new Set(), sharedFired: new Set(), errors: [] };
      try {
        process.stdout.write(`... playing ${id} (${new Date().toISOString().slice(11, 19)})\n`);
        const run = await Promise.race([
          runSession(browser, { port: PORT, fighterName: NAMES[id], maxExchanges: EXCHANGES, calibrate: false, log: () => {} }),
          new Promise((_, rej) => setTimeout(() => rej(new Error('match timed out after 7 min')), 7 * 60 * 1000)),
        ]);
        r.exchanges = run.exchanges.length;
        r.errors = run.pageErrors.filter((e) => !/favicon|Failed to load resource/i.test(e)).slice(0, 5);
        for (const c of run.cueLog) {
          if (c.disposition === 'no-asset' && /\/(p1|p2)\/hurtMaterial$/.test(c.cueId) && /^removed:/.test(c.voice || '')) r.removedSilent += 1;
          if (!/^(schedule|late-play)$/.test(c.disposition) || c.recommitted) continue;
          r.cues += 1;
          if (/assets\/audio\/sfx\//.test(c.voice || '')) {
            r.wrong.push(`${c.cueId}: ${c.voice} comes from the old per-fighter folder`);
            continue;
          }
          const hk = /^([a-z0-9-]+)\/(select|confirm|victory)#\d+$/.exec(c.cueId); // the fighter hooks: the shared select / confirm / victory
          if (hk) {
            if (c.via === 'sample' && urlsOf('shared', hk[2]).includes(c.voice)) {
              r.shared += 1;
              r.sharedFired.add(hk[2]);
            } else r.wrong.push(`${c.cueId}: ${c.via} ${c.voice}, wanted shared/${hk[2]}-N`);
            continue;
          }
          const pv = /^(voice-)?([A-Za-z]+)#\d+$/.exec(c.cueId); // provider UI cues + announcer lines
          if (pv) {
            if (pv[1]) {
              if (c.via === 'sample' && urlsOf('voice', pv[2]).includes(c.voice)) r.announcer += 1;
              else r.wrong.push(`${c.cueId}: ${c.via} ${c.voice}, wanted voice/${pv[2]}-N`);
            } else if (PROVIDER_GLOBAL[pv[2]]) {
              if (c.via === 'sample' && urlsOf('global', PROVIDER_GLOBAL[pv[2]]).includes(c.voice)) r.global += 1;
              else if (c.via === 'sample') r.wrong.push(`${c.cueId}: sample ${c.voice}, wanted global/${PROVIDER_GLOBAL[pv[2]]}-N`);
              else r.synth.push(`${c.cueId} (${c.via})`);
            }
            continue;
          }
          const m = /^(?:[^/]+)\/(p1|p2|global)\/([A-Za-z]+)$/.exec(c.cueId);
          if (!m) continue;
          const [, owner, slot] = m;
          if (owner === 'global') {
            const key = slot === 'voiceKo' ? 'voice/ko' : null;
            const g = key ? urlsOf('voice', 'ko') : urlsOf('global', slot === 'koSweet' || slot === 'clashSweet' || slot === 'shieldAbsorb' ? slot : '');
            if (g.length === 0) continue;
            if (c.via === 'sample' && g.includes(c.voice)) r.global += 1;
            else r.wrong.push(`${c.cueId}: ${c.via} ${c.voice}, wanted one of ${g.map((u) => u.split('/').pop()).join('/')}`);
            continue;
          }
          if (HIT_SLOTS.has(slot)) {
            if (c.via === 'sample' && HIT_URLS.has(c.voice)) {
              r.hits += 1;
              r.hitSlots.add(slot);
            } else r.wrong.push(`${c.cueId}: ${c.via} ${c.voice}, wanted one of the universal hits ${[...HIT_URLS].join(' | ')}`);
            continue;
          }
          if (REMOVED.has(slot)) {
            r.wrong.push(`${c.cueId}: ${c.via} ${c.voice} SOUNDED, but ${slot} is removed (it must play nothing)`);
            continue;
          }
          const key = SLOT_KEY[slot];
          if (!key) {
            if (c.via === 'sample') r.wrong.push(`${c.cueId}: a sample (${c.voice}) played for a slot with no sample`);
            continue;
          }
          if (VOCAL.has(slot)) {
            const own = owner === 'p1' ? [kind] : ['male', 'female'];
            const okOwn = own.some((k) => urlsOf(k, key).includes(c.voice));
            if (c.via === 'sample' && okOwn) {
              if (owner === 'p1') {
                r.ownVoice += 1;
                r.vocalFired.add(slot);
              } else r.otherVoice += 1;
            } else r.wrong.push(`${c.cueId}: ${c.via} ${c.voice}, wanted ${own.join('|')}/${key}-N`);
          } else if (c.via === 'sample' && urlsOf('shared', key).includes(c.voice)) {
            r.shared += 1;
            r.sharedFired.add(slot);
          } else r.wrong.push(`${c.cueId}: ${c.via} ${c.voice}, wanted shared/${key}-N`);
        }
      } catch (e) {
        r.wrong.push(`match did not run: ${e && e.message ? e.message : e}`);
        r.error = true;
      }
      result.matches.push(r);
      out(`${r.wrong.length === 0 && !r.error ? 'OK   ' : 'WRONG'} ${id.padEnd(18)} (${kind}) exchanges ${r.exchanges}, cues ${r.cues}: shared samples ${r.shared}, own ${kind} voice ${r.ownVoice}, opponent voice ${r.otherVoice}, global ${r.global}, announcer ${r.announcer}${r.synth.length ? `, synth stand-in ${r.synth.length}` : ''}`);
      out(`        shared slots heard: ${[...r.sharedFired].sort().join(', ') || 'none'}; own vocal slots heard: ${[...r.vocalFired].sort().join(', ') || 'none'}`);
      out(`        universal hits #${UNIVERSAL_HIT_ACTIVE.join(',#')}: ${r.hits} hit cue(s) played one of them (slots ${[...r.hitSlots].sort().join(', ') || 'none'}); hurtMaterial cues kept silent (removed:): ${r.removedSilent}`);
      if (r.hits === 0 && !r.error) r.wrong.push('no hit cue played the universal hit (liveness)');
      for (const w of r.wrong.slice(0, 8)) out(`        ${w}`);
      for (const e of r.errors) out(`        page error: ${e}`);
    }
  } catch (e) {
    abort = e;
    out(`ABORT: ${e && e.stack ? e.stack : e}`);
  }
  await browser.close().catch(() => undefined);
}

const matchWrong = result.matches.reduce((n, m) => n + m.wrong.length, 0) + result.matches.filter((m) => m.error).length;
out(`\nTOTALS: files ${result.files.checked - result.files.bad.length}/${result.files.checked} OK; matches ${result.matches.length} played, ${matchWrong} wrong cue(s)`);
fs.writeFileSync(path.join(OUT, 'shared-table.txt'), lines.join('\n'));
fs.writeFileSync(path.join(OUT, 'shared.json'), JSON.stringify({ files: result.files, matches: result.matches.map((m) => ({ ...m, vocalFired: [...m.vocalFired], sharedFired: [...m.sharedFired], hitSlots: [...m.hitSlots] })) }, null, 1));
if (abort) process.exit(2);
process.exit(result.files.bad.length === 0 && matchWrong === 0 && (SKIP_MATCHES || result.matches.length > 0) ? 0 : 1);
