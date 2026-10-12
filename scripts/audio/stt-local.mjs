// THE LOCAL SPEECH CHECK (round pv13, 2026-10-12): fal is locked ("Exhausted balance"), so `gen.mjs transcribe --local` runs Whisper on THIS
// machine (scripts/audio/stt_local.py: faster-whisper, CPU, int8). This changes the INSTRUMENT only: the rules that read the transcript are the
// gate's own (hype.mjs hasWords / transcriptMatches), untouched.
//
//   node scripts/audio/gen.mjs transcribe --local --controls     calibrate: the positive and negative controls below, written to
//                                                                /audio-src/stt-local-calibration.json; exit 4 when the instrument fails them
//   node scripts/audio/gen.mjs transcribe --local [--only <slotId prefix>[,<prefix>...]]
//                                                                every candidate of /audio-src/cc0/index.json (the SFX bake-off) and
//                                                                /audio-src/cc0r/index.json (the pv13 replacements), into /audio-src/transcripts.json
//
// A transcription run REFUSES (exit 4) unless a calibration file exists for the same model and it passed: an uncalibrated instrument is a
// missing check, not a pass.
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { AUDIO_SRC, ROOT } from './lib/common.mjs';
import { readLedgerText } from './lib/ledger.mjs';

export const STT_LOCAL_MODEL = 'small';
export const STT_LOCAL_ENGINE = `faster-whisper-${STT_LOCAL_MODEL}-int8-cpu`;
/** Free memory needed before the model is loaded (the small int8 model resides in ~0.6 GB; the host often has < 4 GB free). */
export const STT_MIN_FREE_MB = 1200;
const CALIBRATION = path.join(AUDIO_SRC, 'stt-local-calibration.json');
const TRANSCRIPTS = path.join(AUDIO_SRC, 'transcripts.json');
const PY = path.join(ROOT, 'scripts', 'audio', 'stt_local.py');

/** POSITIVE controls: shipped announcer lines (src/audio/hypeManifest.ts HYPE_SAMPLES), each with its intended words. At least
 *  POSITIVE_EXACT_MIN must come back EXACTLY (normalised), and every one must match within the gate's own spelling tolerance. */
export const POSITIVE_CONTROLS = [
  ['public/assets/audio/hype/round1-2.opus', 'Round one'],
  ['public/assets/audio/hype/fight-1.opus', 'Fight'],
  ['public/assets/audio/hype/finish-3.opus', 'Finish it'],
  ['public/assets/audio/hype/final-2.opus', 'Final round'],
  ['public/assets/audio/hype/flawless-1.opus', 'Flawless victory'],
];
export const POSITIVE_EXACT_MIN = 3;
/** NEGATIVE controls: shipped pure SFX (a knock, a taiko hit, a slam, a body hit, a K.O. layer, a synthetic clash). Every one must come back
 *  with NO words (hype.mjs hasWords: empty, a sound tag, or Whisper's empty-audio artefact). */
export const NEGATIVE_CONTROLS = [
  'public/assets/audio/hype/rimKnock-3.opus',
  'public/assets/audio/hype/taikoFight-1.opus',
  'public/assets/audio/hype/pickSlam-2.opus',
  'public/assets/audio/universal/hit-1.opus',
  'public/assets/audio/global/koSweet-1.opus',
  'public/assets/audio/shared/clash-1.opus',
];

function freeMb() {
  return Math.round(os.freemem() / (1024 * 1024));
}

/** Transcribe absolute paths with the local model. Returns { [absPath]: { text, segments, model } }. Throws when the instrument cannot run. */
export function transcribeLocal(absFiles, tag = 'run') {
  if (absFiles.length === 0) return {};
  const mb = freeMb();
  if (mb < STT_MIN_FREE_MB) throw new Error(`only ${mb} MB free (need ${STT_MIN_FREE_MB} MB to load the model): the speech check could not run`);
  const tmp = path.join(AUDIO_SRC, 'stt-local');
  fs.mkdirSync(tmp, { recursive: true });
  const list = path.join(tmp, `${tag}.list.txt`);
  const out = path.join(tmp, `${tag}.out.json`);
  fs.writeFileSync(list, absFiles.join('\n'));
  fs.rmSync(out, { force: true });
  const r = spawnSync('python', [PY, '--model', STT_LOCAL_MODEL, '--in', list, '--out', out], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  if (r.status !== 0 || !fs.existsSync(out)) throw new Error(`stt_local.py failed (exit ${r.status}): ${String(r.stderr).slice(-600)}`);
  return JSON.parse(fs.readFileSync(out, 'utf8'));
}

async function gateText() {
  process.env.HYPE_IMPORT = '1'; // import the gate's text rules without running its pass
  const { hasWords, normalise, transcriptMatches } = await import('./hype.mjs');
  return { hasWords, normalise, transcriptMatches };
}

export async function calibrate() {
  const { hasWords, normalise, transcriptMatches } = await gateText();
  const pos = POSITIVE_CONTROLS.map(([f, want]) => [path.join(ROOT, f), want]);
  const neg = NEGATIVE_CONTROLS.map((f) => path.join(ROOT, f));
  for (const f of [...pos.map((p) => p[0]), ...neg]) if (!fs.existsSync(f)) throw new Error(`control missing: ${f}`);
  const res = transcribeLocal([...pos.map((p) => p[0]), ...neg], 'controls');
  const positives = pos.map(([f, want]) => {
    const text = res[f]?.text ?? '';
    const m = transcriptMatches(want, text);
    return { file: path.relative(ROOT, f).split(path.sep).join('/'), want, text, exact: normalise(text) === normalise(want), withinTolerance: m.ok, dist: m.dist };
  });
  const negatives = neg.map((f) => {
    const text = res[f]?.text ?? '';
    return { file: path.relative(ROOT, f).split(path.sep).join('/'), text, words: hasWords(text) };
  });
  const exact = positives.filter((p) => p.exact).length;
  const pass = exact >= POSITIVE_EXACT_MIN && positives.every((p) => p.withinTolerance) && negatives.every((n) => !n.words);
  const doc = { engine: STT_LOCAL_ENGINE, at: new Date().toISOString(), rule: `>= ${POSITIVE_EXACT_MIN} positives exact, every positive within the gate tolerance, every negative without words`, pass, exact, positives, negatives };
  fs.writeFileSync(CALIBRATION, JSON.stringify(doc, null, 1));
  for (const p of positives) console.log(`  POS ${p.exact ? 'EXACT' : p.withinTolerance ? 'near ' : 'FAIL '} want "${p.want}" got "${p.text}"  ${p.file}`);
  for (const n of negatives) console.log(`  NEG ${n.words ? 'FAIL ' : 'ok   '} got "${n.text}"  ${n.file}`);
  console.log(`calibration ${pass ? 'PASS' : 'FAIL'} (${exact}/${positives.length} exact) -> ${path.relative(ROOT, CALIBRATION)}`);
  return pass;
}

function calibrated() {
  if (!fs.existsSync(CALIBRATION)) return false;
  const c = JSON.parse(fs.readFileSync(CALIBRATION, 'utf8'));
  return c.pass === true && c.engine === STT_LOCAL_ENGINE;
}

/** The { c, p } candidates of an index file (sfx-cc0.mjs / replace-cc0.mjs shape). */
function indexCands(file) {
  return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : [];
}

/** The ledger's posted candidates under a slotId prefix (the generated ones, e.g. the fal Track B of the SFX bake-off), in the { c, p } shape. */
function ledgerCands(only) {
  const cands = new Map();
  const posts = new Map();
  for (const l of readLedgerText().split(String.fromCharCode(10))) {
    if (!l) continue;
    const r = JSON.parse(l);
    const id = String(r.slotId ?? r.assetId ?? '');
    if (!only.split(',').some((o) => id.startsWith(o))) continue;
    if (r.kind === 'candidate') cands.set(`${r.slotId}#${r.round}#${r.cand}`, r);
    if (r.kind === 'post') posts.set(`${r.slotId ?? r.assetId}#${r.round}#${r.cand}#${r.rawSha256}`, r);
  }
  const out = [];
  for (const c of cands.values()) {
    const p = posts.get(`${c.slotId}#${c.round}#${c.cand}#${c.rawSha256}`);
    if (p) out.push({ c, p });
  }
  return out;
}

export async function cmdLocal({ controls, only = null }) {
  if (controls) return (await calibrate()) ? 0 : 4;
  if (!calibrated()) {
    console.error(`REFUSED: no passing calibration for ${STT_LOCAL_ENGINE} (run gen.mjs transcribe --local --controls first). The speech check is MISSING.`);
    return 4;
  }
  const done = fs.existsSync(TRANSCRIPTS) ? JSON.parse(fs.readFileSync(TRANSCRIPTS, 'utf8')) : {};
  const queue = [];
  const sets = [indexCands(path.join(AUDIO_SRC, 'cc0', 'index.json')), indexCands(path.join(AUDIO_SRC, 'cc0r', 'index.json'))];
  if (typeof only === 'string') sets.push(ledgerCands(only));
  for (const set of sets) {
    for (const { c, p } of set) {
      const key = `${c.slotId}#${c.round}#${c.cand}`;
      const file = p?.post?.outFiles?.m4a ?? p?.post?.outFiles?.opus;
      if (!file) continue;
      const abs = path.join(ROOT, file);
      if (!fs.existsSync(abs)) continue;
      const sha = crypto.createHash('sha256').update(fs.readFileSync(abs)).digest('hex');
      // re-transcribe only when the file itself changed (a rebuilt candidate keeps its key and path but not its bytes)
      if (done[key]?.engine === STT_LOCAL_ENGINE && done[key]?.sha256 === sha) continue;
      queue.push({ key, file, abs, sha });
    }
  }
  console.log(`${queue.length} candidate(s) to transcribe with ${STT_LOCAL_ENGINE} (local, no spend)`);
  const res = transcribeLocal(queue.map((q) => q.abs), 'candidates');
  for (const q of queue) {
    const r = res[q.abs];
    if (!r || r.error) {
      console.error(`  ${q.key}: ${r?.error ?? 'no result'}`);
      continue;
    }
    done[q.key] = { text: String(r.text ?? '').trim(), file: q.file, sha256: q.sha, engine: STT_LOCAL_ENGINE, segments: r.segments, at: new Date().toISOString() };
    console.log(`  ${q.key}: "${done[q.key].text}"`);
  }
  fs.writeFileSync(TRANSCRIPTS, JSON.stringify(done, null, 1));
  return 0;
}
