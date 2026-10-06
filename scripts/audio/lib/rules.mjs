// Pure rule helpers shared by the post chain and unit-tested in src/audio/tooling/postRules.test.ts.

/** Orchestrator ruling (b), 2026-10-06: mono safety for MUSIC and AMBIENCE loops passes when the mono fold-down loss is
 *  <= 3 LU AND the aphasemeter mean is >= 0.2 (it was >= 0.3 in spec C). Real generated stereo music reads 0.22-0.29 with a
 *  fold-down loss of only 1-2 LU: the mean measures width, the loss measures actual mono damage. A mono source has nothing to fold. */
export const LOOP_PHASE_MEAN_MIN = 0.2;
export const LOOP_FOLD_LOSS_MAX_LU = 3;

export function loopMonoSafe({ phaseMean, foldLossLu, channels }) {
  if (channels < 2) return { ok: true, detail: 'mono source: nothing to fold down' };
  if (typeof phaseMean !== 'number' || Number.isNaN(phaseMean)) return { ok: false, detail: 'aphasemeter produced no mean' };
  if (typeof foldLossLu !== 'number' || Number.isNaN(foldLossLu)) return { ok: false, detail: 'fold-down loss was not measured' };
  const okMean = phaseMean >= LOOP_PHASE_MEAN_MIN;
  const okLoss = foldLossLu <= LOOP_FOLD_LOSS_MAX_LU;
  return { ok: okMean && okLoss, detail: `aphasemeter mean ${phaseMean.toFixed(3)} (need >= ${LOOP_PHASE_MEAN_MIN}), fold-down loss ${foldLossLu.toFixed(2)} LU (limit ${LOOP_FOLD_LOSS_MAX_LU})` };
}
