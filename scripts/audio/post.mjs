// WI-10 post chain for SFX and voice candidates (AUDIO-SPEC r3.1 F "ffmpeg post chain" + C "Loudness targets", "Mono
// safety", "Trimming and transient"):
//
//   decode -> highpass 30 Hz -> trim leading silence to a 5 ms pre-roll -> cut the tail at -60 dB with a 30 ms fade
//   -> aphasemeter mono rule -> two-pass loudnorm to the class target with the class true-peak -> (corrective gain if the
//   class metric is LUFS-M) -> onset / peak detection (syncMs) -> libopus 48 kbps mono + AAC 48 kbps m4a
//
// Music and ambience go to post-loop.mjs. Every candidate is judged on the OBJECTIVE suite only (loudness target, true
// peak, duration, onset found, no clipping, phase rule, codec peak, not silent); "wordless" and "material read" are by
// ear and are NOT decided here. The verdict, the reject reason, and the exact ffmpeg argv of every step go to the ledger
// as a `post` record.
//
//   node scripts/audio/post.mjs [--only <slotId prefix>] [--redo] [--concurrency N]
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { AUDIO_SRC, PLAN, ROOT, ensureDir, nowIso, safeName } from './lib/common.mjs';
import { appendUnderLock, readLedgerText } from './lib/ledger.mjs';
import { CLASSES } from './lib/slots.mjs';
import { SR, clipCount, clipRuns, dbfs, decodeF32, ffmpegVersion, loudnormMeasure, measureLoudness, onsetMs, peakMs, phaseMean, probeFile, run, samplePeak, writeWavF32 } from './lib/audio.mjs';
import { postLoopCandidate } from './post-loop.mjs';

const sha256 = (file) => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const rel = (p) => path.relative(ROOT, p).split(path.sep).join('/');

function must(r, what) {
  if (r.status !== 0) throw new Error(`${what} failed: ${r.stderr.slice(-400)}`);
  return r;
}

/** Post one SFX / voice candidate. Returns { verdict, rejectReason, post } (never throws for a bad asset: a bad asset is a reject). */
export function postSfxCandidate(cand, slot, { outRoot = path.join(AUDIO_SRC, 'post') } = {}) {
  const cls = CLASSES[slot.cls];
  const chain = [];
  const checks = [];
  const reject = [];
  const dir = path.join(outRoot, safeName(cand.assetId), `c${cand.cand}.r${cand.round}`);
  ensureDir(dir);
  let raw = path.join(ROOT, cand.rawFile);
  const stage = (n) => path.join(dir, n);
  // ElevenLabs TTS "pcm_48000" arrives as headerless 16-bit little-endian mono PCM (no WAV header): wrap it losslessly.
  if (/\.pcm$/i.test(raw)) {
    const w = stage('s0-raw.wav');
    const r0 = must(run(['-hide_banner', '-nostats', '-v', 'error', '-y', '-f', 's16le', '-ar', '48000', '-ac', '1', '-i', raw, '-c:a', 'pcm_s16le', w]), 'wrap raw pcm');
    chain.push({ step: 'wrap headerless s16le 48 kHz mono PCM as WAV (lossless)', argv: r0.argv });
    raw = w;
  }

  // 0. raw facts (clipping is judged on the RAW file)
  const rawProbe = probeFile(raw);
  const rawDec = decodeF32(raw);
  const rawPeak = samplePeak(rawDec.channels);
  const rawClips = clipCount(rawDec.channels);
  const rawClipRuns = clipRuns(rawDec.channels); // flat tops: >= 3 consecutive full-scale samples

  // 1. highpass, then find the trim points on the highpassed signal
  const hp = decodeF32(raw, { af: 'highpass=f=30' });
  const n = hp.n;
  // Trim thresholds are RELATIVE to the file's own peak: the spec's -50 dB (leading silence) and -60 dB (tail) are levels on a
  // normalised master whose peak sits about -3.5 dBFS, i.e. 46.5 and 56.5 dB below the peak. Applied as absolute levels they
  // were wrong for the generators' very quiet raw files (raw I = -64 LUFS), whose hiss floor then survived the trim and was
  // boosted +40 dB by the normalisation into the pre-roll.
  let hpPeak = 0;
  for (const c of hp.channels) for (let i = 0; i < c.length; i++) hpPeak = Math.max(hpPeak, Math.abs(c[i]));
  const hpPeakDb = dbfs(hpPeak);
  const thrStart = Math.pow(10, (hpPeakDb - 46.5) / 20);
  const thrEnd = Math.pow(10, (hpPeakDb - 56.5) / 20);
  let lead = -1;
  let tail = -1;
  for (let i = 0; i < n; i++) {
    let m = 0;
    for (const c of hp.channels) m = Math.max(m, Math.abs(c[i]));
    if (lead < 0 && m > thrStart) lead = i;
    if (m > thrEnd) tail = i;
  }
  if (lead < 0 || tail < 0) {
    return { verdict: 'reject', rejectReason: 'silent: nothing above the lead-in threshold after the 30 Hz highpass', post: { chain, rawPeakDb: dbfs(rawPeak), rawClips } };
  }
  const PRE = Math.round(0.005 * SR);
  const startS = Math.max(0, lead - PRE);
  const padMs = Math.max(0, ((PRE - (lead - startS)) / SR) * 1000); // silence to ADD when the sound starts inside the first 5 ms
  const endS = Math.min(n, tail + 1);
  const lenS = endS - startS;
  const fadeD = Math.min(0.03, lenS / SR / 2);
  const trimLeadMs = (startS / SR) * 1000;
  const trimTailMs = ((n - endS) / SR) * 1000;
  // pre-roll = exactly 5 ms: cut the leading silence down to 5 ms, or ADD silence (with a 0.5 ms fade-in so a sound that
  // starts hot at sample 0 does not click) when the generator gave less than 5 ms
  const fadeIn = padMs > 0 ? 'afade=t=in:d=0.0005,' : '';
  const delay = padMs > 0 ? `,adelay=delays=${padMs.toFixed(4)}:all=1` : '';
  const afTrim = `highpass=f=30,atrim=start_sample=${startS}:end_sample=${endS},asetpts=N/SR/TB,${fadeIn}afade=t=out:st=${((lenS / SR) - fadeD).toFixed(6)}:d=${fadeD.toFixed(6)}${delay}`;
  const s1 = stage('s1-trim.wav');
  const r1 = must(run(['-hide_banner', '-nostats', '-v', 'error', '-y', '-i', raw, '-af', afTrim, '-ar', String(SR), '-c:a', 'pcm_f32le', s1]), 'trim');
  chain.push({ step: 'highpass+trim+tailfade', argv: r1.argv });

  // 2. aphasemeter mono rule (§C): mean >= 0.3 -> (L+R)/2, else the louder single channel; the mono result must lose <= 3 LU
  const s1Probe = probeFile(s1);
  let phase = { mean: 1, frames: 0 };
  let monoMethod = 'source-is-mono';
  let foldLossLu = 0;
  const s2 = stage('s2-mono.wav');
  if (s1Probe.channels >= 2) {
    phase = phaseMean(s1);
    const st = decodeF32(s1);
    const rms = (c) => Math.sqrt(c.reduce((a, v) => a + v * v, 0) / c.length);
    const loud = rms(st.channels[0]) >= rms(st.channels[1]) ? 0 : 1;
    const useSum = (phase.mean ?? 0) >= 0.3;
    monoMethod = useSum ? 'downmix (L+R)/2' : `louder channel (c${loud})`;
    const pan = useSum ? 'pan=mono|c0=0.5*c0+0.5*c1' : `pan=mono|c0=c${loud}`;
    const r2 = must(run(['-hide_banner', '-nostats', '-v', 'error', '-y', '-i', s1, '-af', pan, '-c:a', 'pcm_f32le', s2]), 'mono');
    chain.push({ step: `mono (${monoMethod})`, argv: r2.argv });
    const lStereo = measureLoudness(s1);
    const lMono = measureLoudness(s2);
    // ebur128 sums channel POWER: a dual-mono stereo file reads +3.01 LU above its own mono, so the literal "mono must lose <= 3 LU"
    // would fail every dual-mono file. The loss is therefore measured power-compensated: (I_stereo - 3.01) - I_mono.
    foldLossLu = lStereo.I !== null && lMono.I !== null ? lStereo.I - 3.0103 - lMono.I : 99;
  } else {
    fs.copyFileSync(s1, s2);
  }

  // 3. loudness: two-pass loudnorm (linear) to the class target with the class true-peak. For LUFS-M classes the integrated
  //    target is shifted by the measured M-max minus I offset so that M-max (not I) lands on the target.
  const before = measureLoudness(s2);
  if (before.I === null || before.mMax === null) {
    return { verdict: 'reject', rejectReason: 'unmeasurable loudness (silent or too short)', post: { chain, phaseMean: phase.mean, trimLeadMs, trimTailMs } };
  }
  const isM = cls.metric === 'M';
  const iTarget = Math.max(-70, Math.min(-5, isM ? cls.target - (before.mMax - before.I) : cls.target));
  const tpLim = Math.max(-9, Math.min(0, cls.tp));
  const padLen = lenS + Math.round((padMs / 1000) * SR); // s2's real length (incl. any added pre-roll); the 1 s loudnorm pad is trimmed off
  const padAf = `apad=pad_dur=1`;
  const p1 = loudnormMeasure(s2, { I: iTarget.toFixed(2), TP: tpLim, af: padAf });
  chain.push({ step: 'loudnorm pass 1', argv: p1.argv });
  const j = p1.json;
  const s3 = stage('s3-norm.wav');
  const af2 = `${padAf},loudnorm=I=${iTarget.toFixed(2)}:TP=${tpLim}:LRA=11:measured_I=${j.input_i}:measured_TP=${j.input_tp}:measured_LRA=${j.input_lra}:measured_thresh=${j.input_thresh}:offset=${j.target_offset}:linear=true,aresample=${SR},atrim=end_sample=${padLen}`;
  const r3 = must(run(['-hide_banner', '-nostats', '-v', 'error', '-y', '-i', s2, '-af', af2, '-ar', String(SR), '-c:a', 'pcm_f32le', s3]), 'loudnorm pass 2');
  chain.push({ step: 'loudnorm pass 2 (linear)', argv: r3.argv });
  let master = s3;
  let after = measureLoudness(master);
  const metricOf = (m) => (isM ? m.mMax : m.I);
  // Class completion. loudnorm (linear) cannot exceed the true-peak ceiling, and a natural impact has a crest (peak minus
  // LUFS-M max) of 12-20 dB, above the ~9 dB the class table implies (-12 LUFS-M at -3 dBTP). So when the class metric is
  // short of the target, raise the gain and hold the peaks with a lookahead limiter (alimiter, latency compensated),
  // re-measuring until the metric lands on the target. THE LIMITER IS CAPPED at MAX_PEAK_GR_DB of peak gain reduction: past
  // that a sound is crushed, not mastered. The class target is a MAXIMUM ("-12 LUFS-M max", spec C): a peaky candidate stops
  // at the capped level, is flagged `crest-limited`, and its shortfall is reported for the mix (WI-7) to make up with a
  // per-asset gain. The ceiling sits 0.6 dB under the class true peak (inter-sample overs); true peak is re-measured.
  const MAX_PEAK_GR_DB = 6;
  let limiterNote = null;
  let grDb = 0;
  let crestLimited = false;
  if (Math.abs(cls.target - metricOf(after)) > 0.3 || after.truePeak > cls.tp + 0.05) {
    // The limiter ceiling starts 1.2 dB under the class true peak (inter-sample overs measured at up to +1.0 dB over the sample
    // peak on the pilot SFX); if the re-measured true peak is still over, the ceiling drops by the overshoot and the pass repeats.
    let ceilDb = cls.tp - 1.2;
    const peak3Db = dbfs(samplePeak(decodeF32(s3).channels));
    let gain = Math.min(cls.target - metricOf(after), ceilDb + MAX_PEAK_GR_DB - peak3Db);
    let best = null;
    for (let it = 0; it < 8; it++) {
      const limit = Math.pow(10, ceilDb / 20);
      const gMax = ceilDb + MAX_PEAK_GR_DB - peak3Db; // the most gain that keeps the peak reduction within the cap
      gain = Math.min(gain, gMax);
      const sx = stage(`s4-limit${it}.wav`);
      const afL = `volume=${gain.toFixed(3)}dB,alimiter=limit=${limit.toFixed(5)}:attack=1.5:release=30:level=0:latency=1`;
      const rL = must(run(['-hide_banner', '-nostats', '-v', 'error', '-y', '-i', s3, '-af', afL, '-c:a', 'pcm_f32le', sx]), 'limiter');
      const m = measureLoudness(sx);
      best = { sx, m, argv: rL.argv, gain, ceilDb };
      const err = cls.target - metricOf(m);
      if (m.truePeak > cls.tp + 0.05) {
        ceilDb -= m.truePeak - cls.tp + 0.1; // inter-sample overshoot: lower the ceiling, keep the gain
        continue;
      }
      if (Math.abs(err) <= 0.3) break;
      const next = Math.min(gain + err, gMax);
      if (Math.abs(next - gain) < 0.05) break; // at the cap (or converged)
      gain = next;
    }
    chain.push({ step: `class completion: gain ${best.gain.toFixed(2)} dB + alimiter ceiling ${best.ceilDb.toFixed(1)} dBFS, peak reduction capped at ${MAX_PEAK_GR_DB} dB (+ any ceiling drop for inter-sample overs)`, argv: best.argv });
    master = best.sx;
    after = best.m;
    grDb = Math.max(0, peak3Db + best.gain - best.ceilDb);
    crestLimited = cls.target - metricOf(after) > 1.0;
    limiterNote = `limiter active, peak gain reduction ~${grDb.toFixed(1)} dB (cap ${MAX_PEAK_GR_DB})${crestLimited ? `, CREST-LIMITED: ${(cls.target - metricOf(after)).toFixed(1)} LU short of the ${cls.target} target` : ''}`;
  }
  const final = decodeF32(master);
  const mono = final.channels[0];
  const finalPeak = samplePeak(final.channels);
  const durMs = (final.n / SR) * 1000;

  // 4. sync point
  const onset = onsetMs(mono, SR);
  const peak = peakMs(mono, SR);
  const syncMs = slot.sync === 'peak' ? peak : onset;

  // 5. encode (mono Ogg Opus 48 kbps VBR + AAC-LC m4a 48 kbps)
  const opus = stage('asset.opus');
  const m4a = stage('asset.m4a');
  const re = must(run(['-hide_banner', '-nostats', '-v', 'error', '-y', '-i', master, '-c:a', 'libopus', '-b:a', '48k', '-vbr', 'on', '-application', 'audio', '-ar', String(SR), '-ac', '1', '-f', 'ogg', opus]), 'opus encode');
  chain.push({ step: 'libopus 48k vbr mono', argv: re.argv });
  const ra = must(run(['-hide_banner', '-nostats', '-v', 'error', '-y', '-i', master, '-c:a', 'aac', '-b:a', '48k', '-ar', String(SR), '-ac', '1', '-movflags', '+faststart', m4a]), 'aac encode');
  chain.push({ step: 'aac-lc 48k mono m4a', argv: ra.argv });
  const codec = measureLoudness(opus, { padS: 0 });

  // 6. the objective suite
  const check = (name, ok, detail) => {
    checks.push({ name, ok, detail });
    if (!ok) reject.push(`${name}: ${detail}`);
  };
  const metric = metricOf(after);
  const shortfall = cls.target - metric;
  check('loudness', metric <= cls.target + 1.0 && (Math.abs(shortfall) <= 1.0 || (crestLimited && shortfall <= 6)), `${cls.metric === 'M' ? 'LUFS-M max' : 'LUFS-I'} ${metric?.toFixed(2)} vs target ${cls.target}${crestLimited ? ` (crest-limited: capped at ${MAX_PEAK_GR_DB} dB of peak limiting, ${shortfall.toFixed(1)} LU short; accepted down to 6 LU short)` : ' (tolerance 1.0 LU)'}`);
  check('truePeak', after.truePeak <= cls.tp + 0.05, `${after.truePeak?.toFixed(2)} dBTP vs ceiling ${cls.tp}`);
  check('duration', durMs >= 80 && durMs <= slot.maxMs, `${durMs.toFixed(0)} ms vs 80..${slot.maxMs}`);
  check('onset', syncMs !== null && Number.isFinite(syncMs) && syncMs < slot.maxMs, `syncMs ${syncMs?.toFixed?.(1)} (${slot.sync})`);
  check('clipping', finalPeak < 0.989 && rawClipRuns === 0, `final sample peak ${dbfs(finalPeak).toFixed(2)} dBFS, raw flat-top runs (>= 3 consecutive full-scale samples) ${rawClipRuns}, isolated full-scale raw samples ${rawClips}`);
  check('phase', phase.mean !== null && foldLossLu <= 3, `aphasemeter mean ${phase.mean?.toFixed(3)}, ${monoMethod}, fold-down loss ${foldLossLu.toFixed(2)} LU (limit 3)`);
  check('codecPeak', codec.truePeak !== null && codec.truePeak <= cls.tp + 1.0, `decoded Opus true peak ${codec.truePeak?.toFixed(2)} dBTP vs ceiling ${cls.tp} + 1.0`);

  const post = {
    chain,
    ffmpegVersion: ffmpegVersion(),
    rawFormat: { codec: rawProbe.codec, sampleRate: rawProbe.sampleRate, channels: rawProbe.channels, durationS: rawProbe.durationS },
    rawPeakDb: dbfs(rawPeak),
    rawClips,
    rawClipRuns,
    trimLeadMs,
    trimTailMs,
    lufsBefore: { I: before.I, mMax: before.mMax, truePeak: before.truePeak },
    lufsAfter: { I: after.I, mMax: after.mMax },
    limiterNote,
    estGainReductionDb: grDb,
    crestLimited,
    loudnessShortfallLu: cls.target - metric,
    metric: cls.metric,
    target: cls.target,
    truePeakDb: after.truePeak,
    phaseMean: phase.mean,
    monoMethod,
    foldLossLu,
    onsetMs: onset,
    peakMs: peak,
    syncMs,
    syncKind: slot.sync,
    durMs,
    samples: final.n,
    codecTruePeakDb: codec.truePeak,
    checks,
    outFiles: { opus: rel(opus), m4a: rel(m4a) },
    outSha256: { opus: sha256(opus), m4a: sha256(m4a) },
    outBytes: { opus: fs.statSync(opus).size, m4a: fs.statSync(m4a).size },
  };
  return { verdict: reject.length ? 'reject' : 'pass', rejectReason: reject.length ? reject.join(' | ') : null, post };
}

// ------------------------------------------------------------------------------------------------------------
// CLI
// ------------------------------------------------------------------------------------------------------------
function readCandidates() {
  const cands = [];
  const posted = new Set();
  for (const l of readLedgerText().split('\n')) {
    if (!l) continue;
    const r = JSON.parse(l);
    if (r.kind === 'candidate') cands.push(r);
    if (r.kind === 'post') posted.add(`${r.assetId}#${r.round}#${r.cand}#${r.rawSha256}`);
  }
  return { cands, posted };
}

async function main() {
  const argv = process.argv.slice(2);
  const flag = (n, d) => {
    const i = argv.indexOf(`--${n}`);
    return i < 0 ? d : argv[i + 1] === undefined || argv[i + 1].startsWith('--') ? true : argv[i + 1];
  };
  const only = flag('only', null);
  const redo = flag('redo', false) === true;
  const skipLoops = flag('skip-loops', false) === true;
  const redoReason = flag('redo-reason', null); // re-post candidates whose LATEST post was rejected with a reason containing this text
  const conc = Number(flag('concurrency', 6));
  if (!fs.existsSync(PLAN)) {
    console.error('audio-src/plan.json is missing: run `npx vite-node scripts/audio/plan.mjs` first');
    process.exit(2);
  }
  const plan = JSON.parse(fs.readFileSync(PLAN, 'utf8'));
  const slots = new Map(plan.slots.map((s) => [s.slotId, s]));
  const { cands, posted } = readCandidates();
  const latest = new Map();
  for (const l of readLedgerText().split('\n')) {
    if (!l) continue;
    const r = JSON.parse(l);
    if (r.kind === 'post') latest.set(`${r.assetId}#${r.round}#${r.cand}#${r.rawSha256}`, r);
  }
  const keyOf = (c) => `${c.assetId}#${c.round}#${c.cand}#${c.rawSha256}`;
  const todo = cands.filter((c) => !(skipLoops && (c.category === 'music' || c.category === 'ambience')) && (!only || c.assetId.startsWith(only)) && (redo || (redoReason ? latest.get(keyOf(c))?.verdict === 'reject' && String(latest.get(keyOf(c))?.rejectReason).includes(redoReason) : !posted.has(keyOf(c)))));
  console.log(`${todo.length} candidate(s) to post (${cands.length} in the ledger)`);
  let ok = 0;
  let rej = 0;
  let err = 0;
  const queue = [...todo];
  const worker = async () => {
    for (;;) {
      const c = queue.shift();
      if (!c) return;
      const slot = slots.get(c.slotId);
      if (!slot) {
        console.error(`[error] ${c.assetId}: slot not in plan.json`);
        err++;
        continue;
      }
      let res;
      try {
        res = c.category === 'music' || c.category === 'ambience' ? await postLoopCandidate(c, slot) : postSfxCandidate(c, slot);
      } catch (e) {
        console.error(`[error] ${c.assetId} c${c.cand}: ${e.message}`);
        err++;
        continue;
      }
      await appendUnderLock([{ kind: 'post', ts: nowIso(), assetId: c.assetId, slotId: c.slotId, cand: c.cand, round: c.round, rawSha256: c.rawSha256, verdict: res.verdict, rejectReason: res.rejectReason, judgedBy: 'objective-suite (scripts/audio/post.mjs)', post: res.post }]);
      if (res.verdict === 'pass') ok++;
      else rej++;
    }
  };
  await Promise.all(Array.from({ length: Math.max(1, conc) }, worker));
  console.log(`post done: ${ok} pass, ${rej} reject, ${err} error`);
  if (err) process.exit(1);
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) main();
void writeWavF32;
