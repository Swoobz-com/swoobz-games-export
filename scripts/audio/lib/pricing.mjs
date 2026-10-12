// The pricing table (integer micro-dollars) CORRECTED BY THE WI-10 BILLING PROBES (2026-10-05, see
// scripts/audio/ledger/probes.md). Every fal response carries the header `x-fal-billable-units`; the API key in use
// cannot read the billing-events / usage endpoints (HTTP "not permitted": they need an ADMIN-scope key), so the header is
// the per-request billing evidence we have: cost = billable units x the catalogue unit price (get_pricing). That is
// DERIVED, not an invoice line, and every ledger record says so in `costBasis`.
//
// MEASURED BILLING BASIS (probes + round 0, 2026-10-05). The header gives billable units; what a unit IS differs per model:
//   fal-ai/elevenlabs/sound-effects/v2   unit = SECOND, ROUNDED UP per request: asked 1.0 s -> 1 unit; 1.2 s -> 2; 2.2 s -> 3.
//                                         $0.002/unit. (a 1.2 s clip costs $0.004, not the $0.0024 the seconds arithmetic gives)
//   mirelo-ai/sfx1.6/text-to-audio       unit = SECOND of OUTPUT, ROUNDED UP: 1 s request (1.022 s out) -> 2 units; 20 s
//                                         request (20.016 s out) -> 21 units. $0.01/unit: a 20 s ambience costs $0.21.
//   elevenlabs/music/v2.5                unit = MINUTE of OUTPUT, ROUNDED UP: a 75 s request -> 2 units = $1.20 (NOT the $0.75 the
//                                         seconds arithmetic gives). A 60 s request returns 60.0-60.07 s and was billed 2 units 10 times of 18
//                                         (1 unit only when the file was exactly 60.000 s): request 58 s for ONE unit, $0.60.
//   elevenlabs/tts/eleven-v4-turbo       unit = 1000 characters, fractional: 18 chars -> 0.018 units; cost = units x $0.04.
//   minimax/music-3                      unit = SECOND of OUTPUT, fractional: asked 75 s, got 43.2 s -> 43.2 units, $0.0864.
// The key in use cannot read billing events (needs an ADMIN scope), so cost = header units x catalogue unit price is
// DERIVED, not an invoice line; every ledger record says so. The fal dashboard remains the source of truth.
import { estimateByMillis, estimateByChars } from '../../../src/audio/tooling/genBudget.ts';

export const MUSIC_BOUNDARY_MARGIN_MS = 2500;

export const PRICING = {
  'fal-ai/elevenlabs/sound-effects/v2': {
    unit: 'second', microPerUnit: 2000, basis: 'requested-seconds', verified: 'round0', headerUnitMeaning: 'seconds, rounded up',
    reserve: 'ceil-seconds', source: 'get_pricing $0.002/s; units = ceil(seconds): 1.0 -> 1, 1.2 -> 2, 2.2 -> 3',
  },
  'mirelo-ai/sfx1.6/text-to-audio': {
    unit: 'second', microPerUnit: 10_000, basis: 'requested-seconds', verified: 'round0', headerUnitMeaning: 'seconds of output, rounded up',
    reserve: 'ceil-seconds-plus-one', source: 'get_pricing $0.01/s; units = ceil(output seconds): 1 s -> 2, 20 s -> 21',
  },
  'elevenlabs/music/v2.5': {
    unit: 'minute', microPerUnit: 600_000, basis: 'requested-minutes', verified: 'round0', headerUnitMeaning: 'minutes, rounded up',
    reserve: 'ceil-minutes', source: 'get_pricing $0.60/min; round 0: 75 s -> 2 billable units',
  },
  'elevenlabs/tts/eleven-v4-turbo': {
    unit: '1000chars', microPerUnit: 40_000, basis: 'chars', verified: 'round0', headerUnitMeaning: 'characters / 1000',
    reserve: 'chars', source: 'get_pricing $0.04 per 1000 chars; round 0: 18 chars -> 0.018 units',
  },
  // Tim ruling 2026-10-12 (quality bar): the transcription gate. The unit meaning comes from the fal pricing API ("compute seconds", $0.000625);
  // the reserve is a worst case of 10 compute seconds per request (gen.mjs STT_RESERVE_MS) and the settle is the header units x the unit price.
  'fal-ai/wizper': {
    unit: 'compute-second', microPerUnit: 625, basis: 'compute-seconds', verified: 'fal pricing API 2026-10-12', headerUnitMeaning: 'compute seconds',
    reserve: 'seconds', source: 'fal pricing API: fal-ai/wizper $0.000625 per compute second',
  },
  // ROUND d, the SFX bake-off (Tim 2026-10-12): two non-ElevenLabs SFX models, unit prices from the fal pricing API (2026-10-12, saved in the run's
  // pv12/trackB/pricing.json). Unit meanings NOT probed yet, so both are unverified: settleFrom keeps max(header x price, reserve estimate).
  'fal-ai/stable-audio-3/small/sfx/text-to-audio': {
    unit: 'audio', microPerUnit: 20_600, basis: 'per-request', verified: null, headerUnitMeaning: 'audios (one per request), unprobed',
    reserve: 'per-request', source: 'fal pricing API 2026-10-12: $0.0206 per audio',
  },
  'fal-ai/mmaudio-v2/text-to-audio': {
    unit: 'second', microPerUnit: 1000, basis: 'requested-seconds', verified: null, headerUnitMeaning: 'seconds, unprobed',
    reserve: 'ceil-seconds-plus-one', source: 'fal pricing API 2026-10-12: $0.001 per second; reserve one second extra (unprobed rounding)',
  },
  'minimax/music-3': {
    unit: 'second', microPerUnit: 2000, basis: 'requested-seconds', verified: 'round0', headerUnitMeaning: 'seconds of output',
    reserve: 'seconds', source: 'get_pricing $0.002/s; worst case 300 s reserved by admitRequest (E-L6)',
  },
};

/** Integer micro-dollar RESERVE for one request. `quantity` = requested milliseconds, or characters for 'chars'. */
export function estimateMicro(model, quantity) {
  const p = PRICING[model];
  if (!p) throw new Error(`no price for model ${model}`);
  const q = Math.round(quantity);
  switch (p.reserve) {
    case 'chars':
      return estimateByChars(p.microPerUnit, q);
    case 'ceil-minutes':
      // WORST CASE: fal bills the OUTPUT in whole minutes and a 60 s request came back 60.0-60.07 s (billed 2 units 10 times of 18). So the
      // reserve takes one more unit whenever the request is within MUSIC_BOUNDARY_MARGIN_MS of a minute boundary (a 58 s request reserves
      // 2 units, and settles at 1 when the file lands under 60 s). Without it 13 music settles came in at double their reserve and the
      // sub-cap was passed before any admission could see it.
      return p.microPerUnit * Math.ceil((q + MUSIC_BOUNDARY_MARGIN_MS) / 60_000);
    case 'ceil-seconds':
      return p.microPerUnit * Math.ceil(q / 1000);
    case 'per-request':
      return p.microPerUnit;
    case 'ceil-seconds-plus-one':
      return p.microPerUnit * (Math.ceil(q / 1000) + 1);
    default:
      return estimateByMillis(p.microPerUnit, q);
  }
}

/** Decimal string x integer, rounded up, exact (no float): "1.5" x 2000 -> 3000. */
export function unitsToMicro(unitsText, microPerUnit) {
  const m = /^(\d+)(?:\.(\d{1,6}))?$/.exec(String(unitsText).trim());
  if (!m) return null;
  const frac = (m[2] ?? '').padEnd(6, '0');
  const scaled = BigInt(m[1] + frac); // units x 1e6
  const micro = (scaled * BigInt(microPerUnit) + 999_999n) / 1_000_000n;
  return Number(micro);
}

/** What to settle at. Verified models settle at header units x unit price; unverified ones never settle below the estimate. */
export function settleFrom(model, headers, estimate) {
  const p = PRICING[model];
  const units = headers?.['x-fal-billable-units'];
  if (units === undefined) return { actualMicro: estimate, billableUnits: null, costBasis: `no x-fal-billable-units header: kept at the reserve estimate (${p.source})` };
  const cost = unitsToMicro(units, p.microPerUnit);
  if (cost === null) return { actualMicro: estimate, billableUnits: units, costBasis: `unreadable billable-units header "${units}": kept at the reserve estimate` };
  if (p.verified) return { actualMicro: cost, billableUnits: units, costBasis: `x-fal-billable-units=${units} x ${p.microPerUnit} uUSD/${p.unit} (derived from the response header; the key cannot read billing events)` };
  return { actualMicro: Math.max(cost, estimate), billableUnits: units, costBasis: `unverified unit meaning: max(header ${units} x ${p.microPerUnit}, reserve estimate); header recorded for reconciliation` };
}
