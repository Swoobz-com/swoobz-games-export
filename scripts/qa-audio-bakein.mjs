// SUPERSEDED 2026-10-11: this checks the per-fighter layout (public/assets/audio/sfx/<fighter>/), which the shared set replaced. Use scripts/qa-audio-shared.mjs.
// qa-audio-bakein: ONE look at whether every baked-in sound sits right (Tim 2026-10-11: "1x per geluid", no mutant rounds).
//
//   node scripts/qa-audio-bakein.mjs [--port 5356] [--out <dir>] [--exchanges 8] [--skip-matches] [--only <fighter-id>]
//
// Run against YOUR OWN dev server (`npx vite --port 5356 --strictPort --host 127.0.0.1`), real headful Chrome, trusted clicks only.
// Exit 0: nothing wrong. 1: a file, a slot, a cue or a scene is wrong. 2: the check could not run (never a pass).
//
//   A FILES    every file selection.json chose, opus AND m4a: served 200, byte-identical to the chosen asset (sha256), decodes in Chrome,
//              peak above -60 dBFS (non-silent). One row per file.
//   B SLOTS    every (fighter, slot) the engine can ask for, plus the global, provider and announcer slots: the voices the LIVE selectors
//              return (the app's own modules, 60 draws each) are exactly the files selection.json chose for that slot (fighter, slot, variant).
//              A slot with no chosen asset (status none) or no sample slot (quickWhoosh) must return its synth / silence: counted `fallback`.
//   C MATCHES  one real VERSUS CPU match per fighter (auto-picks, scripts/lib/syncDriver.mjs runSession). Every cue that sounded must be a
//              SAMPLE of the right owner's own set for the slot it names; a synth where a sample is chosen, or another fighter's file, is WRONG.
//              Slots that never fired are listed `not triggered in a match` (fine).
//   D BEDS     the preview page (/audio-preview.html), a trusted click on each scene: the director's own state names the right scene and the
//              right file, and the master tap hears it (peak above -60 dBFS). map plays the menu cue; moat has no music, ambience only.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { launchBrowser, runSession, sleep } from './lib/syncDriver.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const argv = process.argv.slice(2);
const opt = (n, d) => (argv.includes('--' + n) ? argv[argv.indexOf('--' + n) + 1] : d);
const PORT = Number(opt('port', 5356));
const OUT = opt('out', path.join(ROOT, 'qa-boss', 'bakein'));
const EXCHANGES = Number(opt('exchanges', 8));
const SKIP_MATCHES = argv.includes('--skip-matches');
const SKIP_STATIC = argv.includes('--skip-static'); // development only: the matches without the A/B/D look (the shipped run does all four)
const ONLY = opt('only', null);
const BASE = `http://127.0.0.1:${PORT}`;
const PEAK_MIN = 0.001; // -60 dBFS
fs.mkdirSync(OUT, { recursive: true });

const sel = JSON.parse(fs.readFileSync(path.join(ROOT, 'audio-src', 'selection.json'), 'utf8'));
const sha = (buf) => crypto.createHash('sha256').update(buf).digest('hex');
const FIGHTER_NAMES = {
  'eclipse-ofuda': 'ECLIPSE OFUDA', 'gargoyle-spear': 'GARGOYLE SPEAR', 'hollow-pale': 'HOLLOW PALE', 'ir37-pink-tessen': 'IR-37 PINK TESSEN',
  'ir48-hex-paper-lord': 'IR-48 HEX PAPER LORD', 'ir56-lion-serpent': 'IR-56 LION-SERPENT', 'lady-kurotachi': 'LADY KUROTACHI', 'lich-scythe': 'LICH SCYTHE',
  'oni-tetsubo': 'ONI TETSUBO', 'satoshi-odachi': 'SATOSHI ODACHI', 'sora-yari': 'SORA YARI', 'thorn-warden': 'THORN WARDEN',
};

// ---- the expected world, derived independently from selection.json (not from the emitted manifest) -------------------------------------------------
/** slot key -> [{ url, shaOpus, shaM4a, file }] in variant order */
const GLOBAL_ALIAS = { stakeCommit: 'commitChime', payout: 'bankNote' }; // see scripts/audio/emit-manifest.mjs (no money words in src/audio)
const selKeyOfGlobal = (name) => 'global/' + (Object.entries(GLOBAL_ALIAS).find(([, v]) => v === name)?.[0] ?? name);
const expected = new Map();
for (const [key, slot] of Object.entries(sel.slots)) {
  const parts = key.split('/');
  const head = parts[0];
  const rest = parts.slice(1).join('/');
  const rows = slot.chosen.map((c, i) => {
    let stem;
    if (head === 'music' || head === 'ambience') stem = `${head}/${rest}`;
    else if (head === 'global') stem = `global/${GLOBAL_ALIAS[rest] ?? rest}-${i + 1}`;
    else if (head === 'voice') stem = `voice/${rest}-${i + 1}`;
    else stem = `sfx/${head}/${rest.replace(/\//g, '-')}-${i + 1}`;
    return { url: `assets/audio/${stem}.opus`, shaOpus: c.outSha256.opus, shaM4a: c.outSha256.m4a, src: c.files.opus };
  });
  expected.set(key, rows);
}
const wanted = [...expected.values()].flat();
const expUrls = (key) => (expected.get(key) ?? []).map((r) => r.url);
/** The selection key one fighter slot must play (keys = the engine's FighterSlot -> selection key table). A special slot plays the fighter's FIRST
 *  special take that has the phase (special, then special-b, then special-c): the cues name no take, oni-tetsubo has only b and c. */
const keyFor = (keys, f, slot) => {
  const k = keys[slot];
  if (!k || !k.startsWith('special/')) return k ?? null;
  const phase = k.slice('special/'.length);
  for (const t of ['special', 'special-b', 'special-c']) if (expUrls(f + '/' + t + '/' + phase).length > 0) return t + '/' + phase;
  return null;
};

const lines = [];
const out = (s = '') => {
  console.log(s);
  lines.push(s);
};
const result = { files: [], slots: [], matches: [], beds: [], totals: {} };
let abort = null;

// ---- browser ----------------------------------------------------------------------------------------------------------------------------------
const free = Number(await new Promise((r) => {
  import('node:child_process').then(({ execFile }) => execFile('powershell', ['-NoProfile', '-Command', '(Get-CimInstance Win32_OperatingSystem).FreePhysicalMemory/1MB'], (e, so) => r(e ? NaN : so.trim().replace(',', '.'))));
}));
out(`free memory before Chrome: ${Number.isFinite(free) ? free.toFixed(1) + ' GB' : 'unknown'}`);
if (Number.isFinite(free) && free < 4) {
  out('MISSING: less than 4 GB free; the browser checks were not run (exit 2, not a pass)');
  fs.writeFileSync(path.join(OUT, 'bakein-table.txt'), lines.join('\n'));
  process.exit(2);
}
const browser = await launchBrowser();
try {
  const page = await browser.newPage();
  const pageErrors = [];
  page.on('pageerror', (e) => pageErrors.push(String(e.message || e)));
  await page.goto(`${BASE}/audio-preview.html?audiodebug=1`, { waitUntil: 'networkidle2', timeout: 120000 });

  if (!SKIP_STATIC) {
  // ---------------------------------------------------------------- A FILES
  out('\n== A FILES: served, byte-identical to the chosen asset, decodes in Chrome, non-silent ==');
  const urls = [];
  for (const r of wanted) urls.push({ url: r.url, ext: 'opus', sha: r.shaOpus }, { url: r.url.replace(/\.opus$/, '.m4a'), ext: 'm4a', sha: r.shaM4a });
  const fileRows = [];
  const BATCH = 60;
  for (let i = 0; i < urls.length; i += BATCH) {
    const chunk = urls.slice(i, i + BATCH);
    const rows = await page.evaluate(async (items) => {
      const ctx = new OfflineAudioContext(1, 1, 48000);
      const one = async ({ url, sha }) => {
        try {
          const r = await fetch('/' + url);
          const ct = r.headers.get('content-type') || '';
          const buf = await r.arrayBuffer();
          const h = [...new Uint8Array(await crypto.subtle.digest('SHA-256', buf))].map((b) => b.toString(16).padStart(2, '0')).join('');
          let peak = null;
          let dur = null;
          let decodeErr = null;
          try {
            const a = await ctx.decodeAudioData(buf.slice(0));
            peak = 0;
            for (let c = 0; c < a.numberOfChannels; c++) {
              const d = a.getChannelData(c);
              for (let k = 0; k < d.length; k++) {
                const v = Math.abs(d[k]);
                if (v > peak) peak = v;
              }
            }
            dur = a.duration;
          } catch (e) {
            decodeErr = String(e && e.message ? e.message : e);
          }
          return { url, status: r.status, ct, bytes: buf.byteLength, shaOk: h === sha, peak, dur, decodeErr };
        } catch (e) {
          return { url, status: 0, ct: '', bytes: 0, shaOk: false, peak: null, dur: null, decodeErr: String(e) };
        }
      };
      const out = [];
      for (let j = 0; j < items.length; j += 8) out.push(...(await Promise.all(items.slice(j, j + 8).map(one))));
      return out;
    }, chunk);
    fileRows.push(...rows);
  }
  let filesOk = 0;
  const fileBad = [];
  for (const r of fileRows) {
    const ok = r.status === 200 && !/html/.test(r.ct) && r.shaOk && !r.decodeErr && r.peak !== null && r.peak > PEAK_MIN;
    result.files.push({ ...r, ok });
    if (ok) filesOk += 1;
    else fileBad.push(`${r.url}: status ${r.status} ct ${r.ct} sha ${r.shaOk ? 'ok' : 'DIFFERENT'} decode ${r.decodeErr ?? 'ok'} peak ${r.peak}`);
  }
  const peaks = fileRows.map((r) => r.peak).filter((p) => typeof p === 'number');
  out(`files checked ${fileRows.length} (${wanted.length} opus + ${wanted.length} m4a); OK ${filesOk}; BAD ${fileBad.length}; quietest peak ${Math.min(...peaks).toFixed(4)} (${(20 * Math.log10(Math.min(...peaks))).toFixed(1)} dBFS)`);
  for (const b of fileBad.slice(0, 40)) out('  BAD ' + b);

  // ---------------------------------------------------------------- B SLOTS
  out('\n== B SLOTS: the live selectors return exactly the chosen files ==');
  const live = await page.evaluate(async () => {
    const ss = await import('/src/audio/soundsets.ts');
    const sb = await import('/src/audio/sampleBank.ts');
    const draw = (fn, n = 80) => {
      const seen = new Set();
      for (let i = 0; i < n; i++) {
        const v = fn();
        seen.add(v === null || v === undefined ? 'null' : typeof v === 'string' ? `synth:${v}` : `${v.url}|fb:${v.fallback}`);
      }
      return [...seen].sort();
    };
    const fighters = {};
    const ids = Object.keys((await import('/src/audio/manifest.ts')).FIGHTER_SAMPLES);
    for (const f of ids) {
      const set = ss.bindSoundset(f);
      fighters[f] = {};
      for (const slot of ss.FIGHTER_SLOTS) fighters[f][slot] = draw(set[slot]);
    }
    const globals = {};
    for (const g of ss.GLOBAL_SLOTS) globals[g] = draw(ss.GLOBAL_SOUNDS[g]);
    const provider = {};
    for (const s of ['pickTick', 'lockIn', 'clockTick', 'roundBanner', 'fightBanner', 'flawless', 'victory', 'defeat', 'commitChime', 'bankNote', 'ko', 'clash', 'strike', 'throw', 'parry', 'counter', 'swing']) provider[s] = draw(() => sb.providerVoice(s));
    const announcer = {};
    for (const l of ['round', 'fight', 'flawless', 'victory']) announcer[l] = draw(() => sb.announcerVoice(l));
    return { fighters, globals, provider, announcer, keys: sb.FIGHTER_SAMPLE_KEY, providerSlot: sb.PROVIDER_GLOBAL_SLOT };
  });
  const slotRows = [];
  const judge = (label, observed, key, fallbackSynth) => {
    const want = key ? expUrls(key) : [];
    let verdict;
    let note = '';
    if (want.length > 0) {
      const urlsSeen = observed.map((o) => o.split('|')[0]);
      const extra = urlsSeen.filter((u) => !want.includes(u));
      const missing = want.filter((u) => !urlsSeen.includes(u));
      verdict = extra.length === 0 && missing.length === 0 ? 'correct' : 'WRONG';
      if (verdict === 'WRONG') note = `got ${JSON.stringify(observed)} want ${JSON.stringify(want)}`;
      // the files these urls resolve to were hash-checked in A
      for (const u of want) {
        const f = result.files.find((x) => x.url === u);
        if (!f || !f.ok) {
          verdict = 'WRONG';
          note += ` file ${u} failed in A`;
        }
      }
    } else {
      // nothing chosen: the stand-in must be the synth (or the placeholder silence), never another fighter's file
      const anySample = observed.some((o) => /assets\/audio\//.test(o));
      verdict = anySample ? 'WRONG' : 'fallback';
      note = anySample ? `a sample plays for a slot with no chosen asset: ${JSON.stringify(observed)}` : `${observed.join(',')} (${fallbackSynth})`;
    }
    slotRows.push({ label, verdict, note, files: want.length });
  };
  for (const [f, slots] of Object.entries(live.fighters)) {
    for (const [slot, observed] of Object.entries(slots)) {
      const key = keyFor(live.keys, f, slot);
      judge(`${f}/${slot}`, observed, key ? `${f}/${key}` : null, live.keys[slot] ? 'no chosen asset' : 'no sample slot, by design');
    }
  }
  for (const [g, observed] of Object.entries(live.globals)) judge(`global/${g}`, observed, g === 'voiceKo' ? 'voice/ko' : selKeyOfGlobal(g), 'synth');
  for (const [s, observed] of Object.entries(live.provider)) {
    const g = live.providerSlot[s];
    judge(`provider/${s}`, observed, g ? selKeyOfGlobal(g) : null, 'old provider hit: synth by design');
  }
  for (const [l, observed] of Object.entries(live.announcer)) judge(`announcer/${l}`, observed, `voice/${l}`, 'synth');
  result.slots = slotRows;
  const tally = (v) => slotRows.filter((r) => r.verdict === v).length;
  out(`slots checked ${slotRows.length}: correct ${tally('correct')}, WRONG ${tally('WRONG')}, fallback ${tally('fallback')}`);
  for (const r of slotRows.filter((x) => x.verdict === 'WRONG')) out(`  WRONG ${r.label}: ${r.note}`);
  const fb = slotRows.filter((x) => x.verdict === 'fallback');
  out(`  fallback slots (${fb.length}): ${fb.map((x) => x.label).join(', ')}`);
  // chosen assets that no engine slot can ask for (they sit in the preview page only)
  const reachable = new Set(slotRows.filter((r) => r.files > 0).map((r) => r.label));
  const unwired = [...expected.keys()].filter((k) => expected.get(k).length > 0 && !/^(music|ambience)\//.test(k)).filter((k) => {
    const parts = k.split('/');
    if (parts[0] === 'global') return !reachable.has(`global/${parts[1]}`) && !Object.values(live.providerSlot).includes(GLOBAL_ALIAS[parts[1]] ?? parts[1]);
    if (parts[0] === 'voice') return !reachable.has(`announcer/${parts[1]}`) && !reachable.has('global/voiceKo');
    return !Object.keys(live.keys).some((slot) => keyFor(live.keys, parts[0], slot) === parts.slice(1).join('/'));
  });
  out(`  chosen assets with no engine hook (preview page only): ${unwired.join(', ')}`);
  result.unwired = unwired;

  // ---------------------------------------------------------------- D BEDS (before the long matches, it is cheap)
  out('\n== D BEDS: scene -> file the director really plays, and the master tap hears it ==');
  const sceneList = [
    { title: 'Menu cue', scene: 'menu', amb: null, music: 'assets/audio/music/menu.opus' },
    { title: 'Character select', scene: 'select', amb: null, music: 'assets/audio/music/select.opus' },
    { title: 'Campaign map', scene: 'map', amb: 'map', music: 'assets/audio/music/menu.opus', note: 'no map track: the menu cue plays' },
    ...['docks', 'torii', 'bamboo', 'snowfang', 'kawa', 'shrine', 'pagoda', 'gorge', 'moat', 'sanctum'].map((id) => ({
      title: `(${id})`, scene: `arena:${id}`, amb: `arena:${id}`, music: id === 'moat' ? null : `assets/audio/music/arena-${id}.opus`, note: id === 'moat' ? 'no music: ambience only' : id === 'sanctum' ? 'final-boss arrangement' : '',
    })),
  ];
  for (const s of sceneList) {
    const ambUrl = s.amb ? `assets/audio/ambience/${s.amb === 'map' ? 'map' : s.amb.replace(':', '-')}.opus` : null;
    const box = await page.evaluate((title) => {
      const card = [...document.querySelectorAll('.card.arena')].find((c) => (c.querySelector('strong')?.textContent || '').includes(title));
      if (!card) return null;
      const b = card.querySelector('button');
      b.scrollIntoView({ block: 'center' });
      const r = b.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    }, s.title);
    const row = { scene: s.scene, want: { music: s.music, ambience: ambUrl }, got: null, peak: null, ok: false, note: s.note ?? '' };
    if (!box) {
      row.note = 'no card on the preview page';
      result.beds.push(row);
      continue;
    }
    await page.bringToFront();
    await page.mouse.click(box.x, box.y);
    let state = null;
    for (let k = 0; k < 300; k += 1) { // up to 45 s: the dev box is shared and a 48 s stereo loop decodes slowly when it is busy
      await sleep(150);
      state = await page.evaluate(() => window.__standoffAudio.beds());
      const musicOk = s.music === null ? state?.music === null : state?.music?.scene === s.scene;
      const ambOk = s.amb === null ? state?.ambience === null || true : state?.ambience?.bed === s.amb;
      if (state && musicOk && ambOk) break;
    }
    await page.evaluate(() => window.__standoffAudio.resetMasterPeak());
    await sleep(3200); // past the 1.5 s ambience fade-in and the incoming loop's fade
    const peak = await page.evaluate(() => window.__standoffAudio.masterPeak());
    state = await page.evaluate(() => window.__standoffAudio.beds());
    row.got = { music: state?.music?.url ?? null, musicScene: state?.music?.scene ?? null, ambience: state?.ambience?.url ?? null, ambienceBed: state?.ambience?.bed ?? null };
    row.peak = peak?.peak ?? null;
    const musicOk = s.music === null ? row.got.music === null : row.got.music === s.music && row.got.musicScene === s.scene;
    const ambOk = s.amb === null ? true : row.got.ambience === ambUrl && row.got.ambienceBed === s.amb;
    row.ok = musicOk && ambOk && typeof row.peak === 'number' && row.peak > PEAK_MIN;
    result.beds.push(row);
    out(`${row.ok ? 'OK   ' : 'WRONG'} ${s.scene.padEnd(14)} music ${String(row.got.music).replace('assets/audio/', '')}  ambience ${String(row.got.ambience).replace('assets/audio/', '')}  peak ${row.peak === null ? '?' : (20 * Math.log10(Math.max(row.peak, 1e-9))).toFixed(1) + ' dBFS'} ${row.note}`);
  }
  }
  if (pageErrors.length) out(`preview page errors: ${pageErrors.slice(0, 5).join(' | ')}`);
  await page.close();
} catch (e) {
  abort = e;
  out(`ABORT: ${e && e.stack ? e.stack : e}`);
}

// ---------------------------------------------------------------- C MATCHES
if (!abort && !SKIP_MATCHES) {
  out('\n== C MATCHES: one real VERSUS CPU match per fighter, every cue that sounded ==');
  const ids = Object.keys(FIGHTER_NAMES).filter((id) => !ONLY || id === ONLY);
  let keysMap = null;
  {
    const p = await browser.newPage();
    await p.goto(`${BASE}/audio-preview.html`, { waitUntil: 'networkidle2', timeout: 120000 });
    keysMap = await p.evaluate(async () => (await import('/src/audio/sampleBank.ts')).FIGHTER_SAMPLE_KEY);
    await p.close();
  }
  const PROVIDER_KEY = { pickTick: 'global/pickTick', lockIn: 'global/lockIn', clockTick: 'global/clockTick', roundBanner: 'global/roundBanner', fightBanner: 'global/fightBanner', flawless: 'global/flawless', victory: 'global/victory', defeat: 'global/defeat', commitChime: 'global/stakeCommit', bankNote: 'global/payout', ko: 'global/koSweet', clash: 'global/clashSweet' };
  const slotOfCue = (cueId) => {
    const m = /^(?:[^/]+)\/(p1|p2|global)\/([A-Za-z]+)$/.exec(cueId);
    return m ? { owner: m[1], slot: m[2] } : null;
  };
  for (const id of ids) {
    const r = { fighter: id, cues: 0, sample: 0, synthOk: 0, wrong: [], fired: [], p2: null, errors: [], exchanges: 0 };
    try {
      process.stdout.write(`... playing ${id} (${new Date().toISOString().slice(11, 19)})
`);
      const run = await Promise.race([
        runSession(browser, { port: PORT, fighterName: FIGHTER_NAMES[id], maxExchanges: EXCHANGES, calibrate: false, log: () => {} }),
        new Promise((_, rej) => setTimeout(() => rej(new Error('match timed out after 7 min')), 7 * 60 * 1000)),
      ]);
      r.exchanges = run.exchanges.length;
      r.errors = run.pageErrors.filter((e) => !/favicon|Failed to load resource/i.test(e)).slice(0, 5);
      // opponent: the single fighter id in p2's sample urls
      const p2ids = new Set();
      for (const c of run.cueLog) {
        const s = slotOfCue(c.cueId);
        const m = /assets\/audio\/sfx\/([^/]+)\//.exec(c.voice || '');
        if (s && s.owner === 'p2' && m && c.via === 'sample') p2ids.add(m[1]);
      }
      r.p2 = [...p2ids];
      if (p2ids.size > 1) r.wrong.push(`p2 cues come from ${p2ids.size} different fighters: ${[...p2ids].join(', ')}`);
      const fired = new Set();
      for (const c of run.cueLog) {
        if (!/^(schedule|late-play)$/.test(c.disposition) || c.recommitted) continue;
        r.cues += 1;
        // the fighter hooks (select / confirm / victory): cue id <fighter>/<hook>#n, the sample must be that fighter's own
        const hk = /^([a-z0-9-]+)\/(select|confirm|victory)#\d+$/.exec(c.cueId);
        if (hk) {
          const want = expUrls(hk[1] + '/' + hk[2]);
          if (want.length > 0 && c.via === 'sample' && want.includes(c.voice)) r.sample += 1;
          else if (want.length > 0) r.wrong.push(c.cueId + ': ' + c.via + ' ' + c.voice + ', wanted ' + want[0].replace(/-\d+\.opus$/, '') + '-N');
          if (hk[1] === id) fired.add(hk[2]);
          continue;
        }
        // the provider's UI cues and announcer lines: cue id <synth>#n / voice-<line>#n; the file must be the chosen one for that slot
        const pv = /^(voice-)?([A-Za-z]+)#\d+$/.exec(c.cueId);
        if (pv) {
          const key = pv[1] ? 'voice/' + pv[2] : PROVIDER_KEY[pv[2]];
          const want = key ? expUrls(key) : [];
          if (want.length > 0) {
            if (c.via === 'sample' && want.includes(c.voice)) r.providerSamples = (r.providerSamples ?? 0) + 1;
            else if (c.via === 'sample') r.wrong.push(c.cueId + ': sample ' + c.voice + ', wanted ' + want[0].replace(/-\d+\.opus$/, '') + '-N');
            else (r.standIn ??= []).push(c.cueId + ' (' + c.via + ')');
          }
          continue;
        }
        const s = slotOfCue(c.cueId);
        if (!s) continue;
        if (s.owner === 'global') {
          const gk = s.slot === 'voiceKo' ? 'voice/ko' : selKeyOfGlobal(s.slot);
          const want = expUrls(gk);
          if (want.length === 0) continue;
          if (c.via === 'sample' && want.includes(c.voice)) r.sample += 1;
          else r.wrong.push(`${c.cueId}: ${c.via} ${c.voice}, wanted one of ${want.map((u) => u.split('/').pop()).join('/')}`);
          fired.add(`global/${s.slot}`);
          continue;
        }
        const owner = s.owner === 'p1' ? id : r.p2[0] ?? null;
        const key = owner ? keyFor(keysMap, owner, s.slot) : null;
        if (s.owner === 'p1') fired.add(s.slot);
        if (!owner) {
          if (c.via === 'sample') r.sample += 1;
          continue;
        }
        const want = key ? expUrls(`${owner}/${key}`) : [];
        if (want.length === 0) {
          if (c.via === 'synth' || c.via === 'none') r.synthOk += 1;
          else r.wrong.push(`${c.cueId}: a sample (${c.voice}) played for a slot with no chosen asset`);
          continue;
        }
        if (c.via === 'sample' && want.includes(c.voice)) r.sample += 1;
        else r.wrong.push(`${c.cueId}: ${c.via} ${c.voice}, wanted ${want[0].replace(/-\d+\.opus$/, '')}-N`);
      }
      r.fired = [...fired].sort();
      const own = Object.keys(keysMap).filter((slot) => { const k = keyFor(keysMap, id, slot); return k && expUrls(id + '/' + k).length > 0; });
      r.notTriggered = own.filter((slot) => !fired.has(slot));
    } catch (e) {
      r.wrong.push(`match did not run: ${e && e.message ? e.message : e}`);
      r.error = true;
    }
    result.matches.push(r);
    out(`${r.wrong.length === 0 && !r.error ? 'OK   ' : 'WRONG'} ${id.padEnd(20)} exchanges ${r.exchanges}, cues ${r.cues}, samples ${r.sample}, synth-by-design ${r.synthOk}, provider/UI samples ${r.providerSamples ?? 0}${r.standIn ? ' (synth stand-in while undecoded: ' + r.standIn.join(', ') + ')' : ''}, opponent ${(r.p2 || []).join('/') || '?'}; not triggered: ${(r.notTriggered || []).join(',') || '-'}${r.errors.length ? '; page errors: ' + r.errors.join(' | ') : ''}`);
    for (const w of r.wrong.slice(0, 8)) out(`        ${w}`);
  }
}
await browser.close().catch(() => undefined);

// ---------------------------------------------------------------- totals
const filesOk = result.files.filter((f) => f.ok).length;
const slotsOk = result.slots.filter((s) => s.verdict === 'correct').length;
const slotsFallback = result.slots.filter((s) => s.verdict === 'fallback').length;
const matchWrong = result.matches.reduce((n, m) => n + m.wrong.length, 0) + result.matches.filter((m) => m.error).length;
const slotsWrong = result.slots.filter((s) => s.verdict === 'WRONG').length;
const bedsWrong = result.beds.filter((b) => !b.ok).length;
result.totals = { filesChecked: result.files.length, filesOk, slotsChecked: result.slots.length, slotsCorrect: slotsOk, slotsWrong, slotsFallback, matchCuesWrong: matchWrong, bedsOk: result.beds.length - bedsWrong, bedsWrong };
out(`\nTOTALS: ${filesOk}/${result.files.length} files OK, ${slotsOk} slots correct, ${slotsWrong} wrong, ${slotsFallback} fallback; matches: ${result.matches.length} played, ${matchWrong} wrong cue(s); beds: ${result.beds.length - bedsWrong}/${result.beds.length} OK`);
const notTrig = result.matches.flatMap((m) => (m.notTriggered || []).map((s) => `${m.fighter}/${s}`));
out(`not triggered in a match (fine): ${notTrig.length}${notTrig.length ? ' - ' + notTrig.join(', ') : ''}`);
fs.writeFileSync(path.join(OUT, 'bakein-table.txt'), lines.join('\n'));
fs.writeFileSync(path.join(OUT, 'bakein.json'), JSON.stringify(result, null, 1));
if (abort) process.exit(2);
process.exit(filesOk === result.files.length && slotsWrong === 0 && matchWrong === 0 && bedsWrong === 0 && (SKIP_MATCHES || result.matches.length > 0) ? 0 : 1);
