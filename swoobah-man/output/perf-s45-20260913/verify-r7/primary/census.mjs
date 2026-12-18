/* S45 round 6 - the frame census: every compared frame of every rep, from the live.json each rep
 * wrote (not from the log text), with every non-zero frame listed in full. */
import { readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
const O = 'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/perf-s45-20260913/verify-r7/primary';
const dirs = readdirSync(O).filter((d) => /^(111-\d+|010|touchoff)$/.test(d)).sort((a, b) => {
  const na = /^111-(\d+)/.exec(a), nb = /^111-(\d+)/.exec(b);
  if (na && nb) return +na[1] - +nb[1]; return a < b ? -1 : 1; });
const census = { runs: [], nonZeroFrames: [], totals: { runs: 0, frames: 0, zero: 0, nonZero: 0 } };
for (const d of dirs) {
  const f = O + '/' + d + '/live.json';
  if (!existsSync(f)) { census.runs.push({ run: d, error: 'no live.json' }); continue; }
  const j = JSON.parse(readFileSync(f, 'utf8'));
  const rows = Object.keys(j.frames).map((k) => ({ key: k, differing: j.frames[k].differing, maxAny: j.frames[k].maxAny,
    maxDelta: j.frames[k].maxDelta, worstWindow: j.frames[k].worstWindow || null }));
  const nz = rows.filter((r) => r.differing > 0);
  for (const r of nz) census.nonZeroFrames.push({ run: d, ...r });
  census.runs.push({ run: d, frames: rows.length, zero: rows.length - nz.length, nonZero: nz.length, pick: j.pick ? j.pick.frames : null });
  census.totals.runs += 1; census.totals.frames += rows.length;
  census.totals.zero += rows.length - nz.length; census.totals.nonZero += nz.length;
}
writeFileSync(O + '/frame-census.json', JSON.stringify(census, null, 1));
console.log(JSON.stringify({ totals: census.totals, runs: census.runs.map((r) => r.run + ':' + r.zero + '/' + r.frames), nonZero: census.nonZeroFrames }, null, 1));
