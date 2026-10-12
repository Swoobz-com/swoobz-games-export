// Two small measurements used by the "tame the sharp sounds" build (Tim 2026-10-12: he still hears high, sharp sounds). Both shell out to ffmpeg.
//   hfDb(file)               energy above 4 kHz relative to the whole file, in dB: ffmpeg highpass=f=4000,volumedetect mean_volume minus the
//                            plain mean_volume. Near 0 = almost all of it is high (sharp); -20 or lower = dull.
//   kShortDb(file, windowMs) the loudest K-weighted (BS.1770 pre-filter) mean-square window of that length, in dB. The 400 ms LUFS-M meter
//                            cannot rate a hit of ~200 ms (it averages the hit with silence), so hits are compared on a 50 ms window instead.
import { spawnSync } from 'node:child_process';

const SR = 48000;

function meanVolumeDb(file, af) {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', file, '-af', `${af}volumedetect`, '-f', 'null', '-'], { encoding: 'utf8' });
  const m = /mean_volume: (-?[\d.]+) dB/.exec(r.stderr);
  if (!m) throw new Error(`no mean_volume for ${file}`);
  return Number(m[1]);
}

/** Energy above 4 kHz relative to the file's total, dB. `preAf` is an optional filter chain applied first, e.g. "highshelf=f=4000:g=-8,". */
export function hfDb(file, preAf = '') {
  return hfDbAt(file, 4000, preAf);
}

/** The same ratio with the split at `hz` (the warm-globals report also quotes the 2 kHz split: a sound can be dull above 4 kHz and still sit high). */
export function hfDbAt(file, hz, preAf = '') {
  return meanVolumeDb(file, `${preAf}highpass=f=${hz},`) - meanVolumeDb(file, preAf);
}

function decodeMono(file) {
  const r = spawnSync('ffmpeg', ['-v', 'error', '-i', file, '-ac', '1', '-ar', String(SR), '-f', 'f32le', '-'], { maxBuffer: 1 << 28 });
  if (r.status !== 0) throw new Error(`decode failed: ${file}`);
  const b = r.stdout;
  const copy = new Uint8Array(b.byteLength);
  copy.set(b);
  return new Float32Array(copy.buffer, 0, Math.floor(copy.byteLength / 4));
}

// BS.1770 K-weighting at 48 kHz: the shelf, then the high-pass (the standard's own coefficients).
const SHELF = { b: [1.53512485958697, -2.69169618940638, 1.19839281085285], a: [1, -1.69065929318241, 0.73248077421585] };
const HP = { b: [1, -2, 1], a: [1, -1.99004745483398, 0.99007225036621] };
function biquad(x, { b, a }) {
  const y = new Float64Array(x.length);
  let x1 = 0;
  let x2 = 0;
  let y1 = 0;
  let y2 = 0;
  for (let i = 0; i < x.length; i += 1) {
    const v = b[0] * x[i] + b[1] * x1 + b[2] * x2 - a[1] * y1 - a[2] * y2;
    x2 = x1;
    x1 = x[i];
    y2 = y1;
    y1 = v;
    y[i] = v;
  }
  return y;
}

/** Loudest K-weighted mean-square window of `windowMs`, dB (hop 5 ms; a file shorter than the window is zero-padded). */
export function kShortDb(file, windowMs = 50) {
  let x = biquad(biquad(decodeMono(file), SHELF), HP);
  const w = Math.round((SR * windowMs) / 1000);
  if (x.length < w) {
    const p = new Float64Array(w);
    p.set(x);
    x = p;
  }
  const sq = new Float64Array(x.length + 1);
  for (let i = 0; i < x.length; i += 1) sq[i + 1] = sq[i] + x[i] * x[i];
  let best = 1e-12;
  for (let i = 0; i + w <= x.length; i += 240) best = Math.max(best, (sq[i + w] - sq[i]) / w);
  return 10 * Math.log10(best);
}

export const median = (v) => {
  const s = [...v].sort((a, b) => a - b);
  const n = s.length;
  return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2;
};
