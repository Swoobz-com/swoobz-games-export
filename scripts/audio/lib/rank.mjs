// Objective ranking shared by listen.mjs (the listening page) and select.mjs (selection.json): the SAME order in both, so the
// page's "best objective" is the candidate the integration agent receives. Ranking is measured only and never replaces the ear.
//   SFX / voice : on-target before crest-limited, then the smaller loudness shortfall, then less limiting, then true-peak margin
//   loops       : the smaller of (seam flux / threshold, grid delta / limit), then tempo error
import { latestPosts } from './reroll.mjs';

export const num = (v, d = 1) => (typeof v === 'number' && Number.isFinite(v) ? Number(v.toFixed(d)) : null);

export function score(c, p, isLoop) {
  const q = p.post;
  if (isLoop) {
    const seamR = q.seam ? q.seam.seamFlux / Math.max(1e-9, q.seam.threshold) : 1;
    const gridR = q.seam?.grid && !q.seam.grid.inconclusive ? q.seam.grid.deltaMs / Math.max(1e-9, q.seam.grid.limitMs) : 0;
    const bpmErr = q.bpm && q.requestedBpm ? Math.abs(q.bpm - q.requestedBpm) / q.requestedBpm : 0;
    return Math.max(seamR, gridR) + bpmErr * 10;
  }
  const metric = q.metric === 'M' ? q.lufsAfter?.mMax : q.lufsAfter?.I;
  const short = Math.max(0, (q.target ?? 0) - (metric ?? -99));
  return (q.crestLimited ? 100 : 0) + short * 3 + (q.estGainReductionDb ?? 0) * 0.5 - Math.min(6, Math.abs((q.target ?? 0) - (q.truePeakDb ?? 0))) * 0.1;
}

/** One candidate + its latest post, flattened for pages and manifests. */
export function describeCandidate(c, p) {
  const q = p.post;
  const isLoop = c.category === 'music' || c.category === 'ambience';
  const metric = q.metric === 'M' ? q.lufsAfter?.mMax : q.lufsAfter?.I;
  const tags = [];
  if (q.crestLimited) tags.push(`crest-limited: ${num(q.loudnessShortfallLu)} LU under the ${q.target} max, peaks limited ~${num(q.estGainReductionDb)} dB`);
  return {
    assetId: c.assetId,
    slotId: c.slotId,
    cand: c.cand,
    round: c.round,
    model: c.model,
    requestId: c.requestId,
    rawSha256: c.rawSha256,
    minimax: /minimax/.test(c.model ?? ''),
    pass: p.verdict === 'pass',
    reason: p.verdict === 'pass' ? null : String(p.rejectReason ?? '').replace(/\s+/g, ' ').slice(0, 260),
    failed: (q.checks ?? []).filter((x) => !x.ok).map((x) => x.name),
    metricKind: q.metric,
    lufs: num(metric),
    lufsI: num(q.lufsAfter?.I),
    lufsMMax: num(q.lufsAfter?.mMax),
    target: q.target,
    tp: num(q.truePeakDb),
    durMs: Math.round(q.durMs),
    samples: q.samples,
    syncMs: num(q.syncMs, 2),
    syncKind: q.syncKind ?? null,
    bpm: num(q.bpm, 2),
    bars: q.bars ?? null,
    loopEndS: q.loopEndS ?? null,
    phaseMean: num(q.phaseMean, 3),
    crestLimited: !!q.crestLimited,
    tags,
    loop: isLoop,
    files: q.outFiles,
    outSha256: q.outSha256,
    outBytes: q.outBytes,
    score: score(c, p, isLoop),
  };
}

/** Group every candidate of the ledger by slot (the minimax comparison stays in the same list, flagged). */
export function candidatesBySlot(records) {
  const posts = latestPosts(records);
  const by = new Map();
  for (const c of records) {
    if (c.kind !== 'candidate') continue;
    const p = posts.get(`${c.assetId}#${c.round}#${c.cand}#${c.rawSha256}`);
    if (!p) continue;
    if (!by.has(c.slotId)) by.set(c.slotId, []);
    by.get(c.slotId).push(describeCandidate(c, p));
  }
  return by;
}

/** Best first. Passers only when there are any; otherwise the single best reject (fewest failed checks, then the better score). */
export function rank(list, n = 3) {
  const passers = list.filter((x) => x.pass).sort((a, b) => a.score - b.score);
  if (passers.length) return passers.slice(0, n);
  return [...list].sort((a, b) => a.failed.length - b.failed.length || a.score - b.score).slice(0, 1);
}
