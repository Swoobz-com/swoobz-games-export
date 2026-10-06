// Audio helpers for the post chain: ffmpeg wrappers (the exact argv is returned so it can be ledgered), EBU R128
// measurement, an FFT/STFT spectral-flux engine, tempo estimation, and the onset / peak detectors.
//
// ONSET: src/audio/onset.ts does not exist yet (WI-2 module list), so this file holds the pure equivalent. It follows the
// RUNTIME tap rule of src/audio/debug/onsetTaps.ts (|x| over -30 dBFS after a quiet run below -50 dBFS, 4 ms peak hold)
// and is scaled down for quiet files (threshold = min(-30 dBFS, peak - 20 dB)). When WI-9 lands onset.ts the two must
// agree: onsetMs() has the same signature (Float32Array, sampleRate) -> ms | null.
import { spawnSync } from 'node:child_process';

export const SR = 48000;
export const FFMPEG = 'ffmpeg';

export function run(args, { input, bin = FFMPEG, maxBuffer = 1 << 30 } = {}) {
  const r = spawnSync(bin, args, { input, maxBuffer, encoding: input === undefined ? 'buffer' : 'buffer' });
  return { status: r.status, stdout: r.stdout ?? Buffer.alloc(0), stderr: (r.stderr ?? Buffer.alloc(0)).toString('utf8'), argv: [bin, ...args] };
}

export function ffmpegVersion() {
  const r = spawnSync(FFMPEG, ['-version'], { encoding: 'utf8' });
  return (r.stdout || '').split('\n')[0].replace(/ Copyright.*/, '').trim();
}

/** Decode a file to planar Float32 channels at `rate` (default 48 kHz). Optional ffmpeg -af chain before the pipe. */
export function decodeF32(file, { rate = SR, af = null, channels = null } = {}) {
  const probe = probeFile(file);
  const ch = channels ?? probe.channels;
  const args = ['-hide_banner', '-nostats', '-v', 'error', '-i', file];
  if (af) args.push('-af', af);
  args.push('-ar', String(rate), '-ac', String(ch), '-f', 'f32le', '-');
  const r = run(args);
  if (r.status !== 0) throw new Error(`ffmpeg decode failed (${file}): ${r.stderr.slice(0, 300)}`);
  const buf = r.stdout;
  const n = Math.floor(buf.length / 4 / ch);
  const f = new Float32Array(buf.buffer, buf.byteOffset, n * ch);
  const out = Array.from({ length: ch }, () => new Float32Array(n));
  for (let i = 0; i < n; i++) for (let c = 0; c < ch; c++) out[c][i] = f[i * ch + c];
  return { channels: out, sr: rate, n };
}

export function probeFile(file) {
  const r = spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'a:0', '-show_entries', 'stream=codec_name,sample_rate,channels,duration', '-show_entries', 'format=duration', '-of', 'json', file], { encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`ffprobe failed for ${file}: ${r.stderr}`);
  const j = JSON.parse(r.stdout);
  const s = j.streams?.[0] ?? {};
  return { codec: s.codec_name, sampleRate: Number(s.sample_rate), channels: Number(s.channels), durationS: Number(s.duration ?? j.format?.duration ?? 0) };
}

/** Write planar Float32 channels as a 32-bit float WAV via ffmpeg (stdin raw f32le). */
export function writeWavF32(file, channels, rate = SR) {
  const ch = channels.length;
  const n = channels[0].length;
  const inter = new Float32Array(n * ch);
  for (let i = 0; i < n; i++) for (let c = 0; c < ch; c++) inter[i * ch + c] = channels[c][i];
  const r = run(['-hide_banner', '-nostats', '-v', 'error', '-y', '-f', 'f32le', '-ar', String(rate), '-ac', String(ch), '-i', 'pipe:0', '-c:a', 'pcm_f32le', file], { input: Buffer.from(inter.buffer) });
  if (r.status !== 0) throw new Error(`ffmpeg wav write failed: ${r.stderr.slice(0, 300)}`);
}

const num = (s) => (s === undefined ? null : Number(s));

/** EBU R128 on a file: integrated I, true peak, max momentary M (400 ms), LRA. `padS` appends silence so clips shorter
 *  than one 400 ms window still yield a momentary value (the clip's energy over one window IS its momentary loudness). */
export function measureLoudness(file, { padS = 1.0, af = null } = {}) {
  const chain = [af, padS ? `apad=pad_dur=${padS}` : null, 'ebur128=peak=true:framelog=verbose'].filter(Boolean).join(',');
  const argv = ['-hide_banner', '-nostats', '-v', 'verbose', '-i', file, '-af', chain, '-f', 'null', '-'];
  const r = run(argv);
  if (r.status !== 0) throw new Error(`ebur128 failed (${file}): ${r.stderr.slice(-300)}`);
  const err = r.stderr;
  let mMax = -Infinity;
  for (const m of err.matchAll(/\sM:\s*(-?\d+(?:\.\d+)?)/g)) mMax = Math.max(mMax, Number(m[1]));
  const sum = err.slice(err.lastIndexOf('Summary:'));
  const I = num(/I:\s+(-?\d+(?:\.\d+)?)\s+LUFS/.exec(sum)?.[1]);
  const LRA = num(/LRA:\s+(-?\d+(?:\.\d+)?)\s+LU/.exec(sum)?.[1]);
  const tp = num(/Peak:\s+(-?\d+(?:\.\d+)?)\s+dBFS/.exec(sum)?.[1]);
  return { I, mMax: Number.isFinite(mMax) && mMax > -100 ? mMax : null, truePeak: tp, LRA, argv };
}

/** aphasemeter mean over the stereo file (1.0 = identical channels). Mono input returns 1. */
export function phaseMean(file) {
  const argv = ['-hide_banner', '-nostats', '-v', 'error', '-i', file, '-af', 'aphasemeter=video=0,ametadata=mode=print:key=lavfi.aphasemeter.phase:file=-', '-f', 'null', '-'];
  const r = run(argv);
  const txt = r.stdout.toString('utf8') + r.stderr;
  const vals = [...txt.matchAll(/lavfi\.aphasemeter\.phase=(-?\d+(?:\.\d+)?)/g)].map((m) => Number(m[1]));
  if (!vals.length) return { mean: null, frames: 0, argv };
  return { mean: vals.reduce((a, b) => a + b, 0) / vals.length, frames: vals.length, argv };
}

/** loudnorm pass 1 (JSON). */
export function loudnormMeasure(file, { I, TP, af = null }) {
  const chain = [af, `loudnorm=I=${I}:TP=${TP}:LRA=11:print_format=json`].filter(Boolean).join(',');
  const argv = ['-hide_banner', '-nostats', '-i', file, '-af', chain, '-f', 'null', '-'];
  const r = run(argv);
  const m = /\{[\s\S]*"target_offset"[\s\S]*?\}/.exec(r.stderr);
  if (!m) throw new Error(`loudnorm pass 1 produced no JSON (${file}): ${r.stderr.slice(-300)}`);
  return { json: JSON.parse(m[0]), argv };
}

export const dbfs = (x) => (x > 0 ? 20 * Math.log10(x) : -Infinity);

export function samplePeak(chs) {
  let p = 0;
  for (const c of chs) for (let i = 0; i < c.length; i++) p = Math.max(p, Math.abs(c[i]));
  return p;
}

/** Clipping = a flat top: runs of >= minRun consecutive samples at or above `thr`. Isolated full-scale samples are peaks, not clipping. */
export function clipRuns(chs, thr = 0.999, minRun = 3) {
  let runs = 0;
  for (const c of chs) {
    let run = 0;
    for (let i = 0; i < c.length; i++) {
      if (Math.abs(c[i]) >= thr) run++;
      else {
        if (run >= minRun) runs++;
        run = 0;
      }
    }
    if (run >= minRun) runs++;
  }
  return runs;
}

export function clipCount(chs, thr = 0.999) {
  let n = 0;
  for (const c of chs) for (let i = 0; i < c.length; i++) if (Math.abs(c[i]) >= thr) n++;
  return n;
}

// ------------------------------------------------------------------------------------------------------------
// onset / peak (pure)
// ------------------------------------------------------------------------------------------------------------
/** ms of the FIRST onset: the first sample whose magnitude passes `onDb` (-30 dBFS, scaled down to peak - 20 dB for quiet
 *  files). The runtime tap (src/audio/debug/onsetTaps.ts) also needs a >= 40 ms quiet run below -50 dBFS before it fires,
 *  but the start of a buffer counts as that quiet run, so for the FIRST onset the two rules are the same thing; the
 *  quiet-run / hold parameters only matter for later re-attacks, which the offline pipeline never needs. */
export function onsetMs(x, sr = SR, { onDb = -30 } = {}) {
  let peak = 0;
  for (let i = 0; i < x.length; i++) peak = Math.max(peak, Math.abs(x[i]));
  if (peak <= 0) return null;
  const on = Math.pow(10, Math.min(onDb, dbfs(peak) - 20) / 20);
  for (let i = 0; i < x.length; i++) if (Math.abs(x[i]) > on) return (i / sr) * 1000;
  return null;
}

/** ms of the envelope peak (whoosh / grab sync point): argmax of a 10 ms moving RMS, reported at the window centre. */
export function peakMs(x, sr = SR, { windowMs = 10 } = {}) {
  const w = Math.max(2, Math.round((windowMs * sr) / 1000));
  let acc = 0;
  let best = 0;
  let bestI = -1;
  for (let i = 0; i < x.length; i++) {
    acc += x[i] * x[i];
    if (i >= w) acc -= x[i - w] * x[i - w];
    if (i >= w - 1 && acc > best) {
      best = acc;
      bestI = i - Math.floor(w / 2);
    }
  }
  return bestI < 0 ? null : (bestI / sr) * 1000;
}

// ------------------------------------------------------------------------------------------------------------
// FFT / STFT / spectral flux
// ------------------------------------------------------------------------------------------------------------
function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j], re[i]];
      [im[i], im[j]] = [im[j], im[i]];
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len;
    const wr = Math.cos(ang);
    const wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cr = 1;
      let ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const a = i + k;
        const b = a + len / 2;
        const tr = re[b] * cr - im[b] * ci;
        const ti = re[b] * ci + im[b] * cr;
        re[b] = re[a] - tr;
        im[b] = im[a] - ti;
        re[a] += tr;
        im[a] += ti;
        const ncr = cr * wr - ci * wi;
        ci = cr * wi + ci * wr;
        cr = ncr;
      }
    }
  }
}

export const MONO = (chs) => {
  if (chs.length === 1) return chs[0];
  const n = chs[0].length;
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let s = 0;
    for (const c of chs) s += c[i];
    out[i] = s / chs.length;
  }
  return out;
};

/** Positive spectral flux per frame (L1 of the half-wave-rectified magnitude difference, bins up to maxHz).
 *  Returns { flux: Float64Array, hop, size, sr }. Frame k covers samples [k*hop, k*hop+size). */
export function spectralFlux(x, sr = SR, { size = 2048, hop = 512, maxHz = 10000 } = {}) {
  const win = new Float64Array(size);
  for (let i = 0; i < size; i++) win[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / size);
  const bins = Math.min(size / 2, Math.floor((maxHz * size) / sr));
  const frames = Math.max(0, Math.floor((x.length - size) / hop) + 1);
  const flux = new Float64Array(frames);
  const re = new Float64Array(size);
  const im = new Float64Array(size);
  let prev = new Float64Array(bins);
  let cur = new Float64Array(bins);
  for (let f = 0; f < frames; f++) {
    const o = f * hop;
    for (let i = 0; i < size; i++) {
      re[i] = x[o + i] * win[i];
      im[i] = 0;
    }
    fft(re, im);
    let s = 0;
    for (let b = 0; b < bins; b++) {
      cur[b] = Math.sqrt(re[b] * re[b] + im[b] * im[b]);
      if (f > 0) s += Math.max(0, cur[b] - prev[b]);
    }
    flux[f] = s;
    [prev, cur] = [cur, prev];
  }
  return { flux, hop, size, sr };
}

export const percentile = (arr, p) => {
  const a = Array.from(arr).sort((x, y) => x - y);
  if (!a.length) return NaN;
  const i = (a.length - 1) * p;
  const lo = Math.floor(i);
  const hi = Math.ceil(i);
  return a[lo] + (a[hi] - a[lo]) * (i - lo);
};

// ------------------------------------------------------------------------------------------------------------
// tempo (onset-autocorrelation, with a prior around the requested BPM)
// ------------------------------------------------------------------------------------------------------------
/** Onset envelope = low-passed spectral flux at hop 480 (10 ms). Returns { bpm, beatS, offsetS, score, curve } where the
 *  beat grid is offsetS + k*beatS. Searches [lo, hi] BPM in 0.05 steps by a 4-harmonic comb over the flux. */
export function estimateTempo(x, sr = SR, { lo = 80, hi = 125 } = {}) {
  const { flux, hop } = spectralFlux(x, sr, { size: 1024, hop: 480, maxHz: 6000 });
  const dt = hop / sr;
  const n = flux.length;
  const mean = flux.reduce((a, b) => a + b, 0) / n;
  const f = Float64Array.from(flux, (v) => Math.max(0, v - mean));
  const at = (t) => {
    const i = t / dt;
    const i0 = Math.floor(i);
    if (i0 < 0 || i0 + 1 >= n) return 0;
    const fr = i - i0;
    return f[i0] * (1 - fr) + f[i0 + 1] * fr;
  };
  let best = { score: -1, bpm: 0, offsetS: 0 };
  for (let bpm = lo; bpm <= hi; bpm += 0.05) {
    const beat = 60 / bpm;
    // grid phase: try 48 phases across one beat, score = sum of flux on the grid (more beats = more evidence)
    for (let ph = 0; ph < 48; ph++) {
      const off = (ph / 48) * beat;
      let s = 0;
      let cnt = 0;
      for (let t = off; t < n * dt - 0.05; t += beat) {
        s += Math.max(at(t - dt), at(t), at(t + dt));
        cnt++;
      }
      const sc = s / Math.max(1, cnt);
      if (sc > best.score) best = { score: sc, bpm, offsetS: off };
    }
  }
  return { bpm: best.bpm, beatS: 60 / best.bpm, offsetS: best.offsetS, score: best.score, dt };
}
