// Reroll planning (AUDIO-SPEC F "Bounded reroll rule"; orchestrator rulings 2026-10-06): pure functions, unit-tested in
// src/audio/tooling/postRules.test.ts. At most 2 reroll rounds per slot; NEVER music or ambience (ruling d); every reroll
// still goes through admitRequest (R1-R6) in gen.mjs.
import { composeSfx, SFX_MAX_CHARS } from './promptkit.mjs';

export const MAX_REROLL_ROUNDS = 2;
export const REROLL_CATEGORIES = ['fighter', 'global', 'announcer']; // SFX and voice only
export const REROLL_MAX_CANDIDATES = 8;

/** The latest post record per candidate (later ledger lines win). */
export function latestPosts(records) {
  const m = new Map();
  for (const r of records) if (r.kind === 'post') m.set(`${r.assetId}#${r.round}#${r.cand}#${r.rawSha256}`, r);
  return m;
}

/** Per slot: how many assets it needs, how many candidates currently pass, which rounds and cand numbers exist. */
export function slotStatus(plan, records) {
  const posts = latestPosts(records);
  const cands = records.filter((r) => r.kind === 'candidate' && !/minimax/.test(r.model ?? ''));
  const out = [];
  for (const s of plan.slots) {
    const mine = cands.filter((c) => c.slotId === s.slotId);
    if (!mine.length) continue;
    const pass = mine.filter((c) => posts.get(`${c.assetId}#${c.round}#${c.cand}#${c.rawSha256}`)?.verdict === 'pass').length;
    const need = s.kind === 'voice' ? 1 : s.variants;
    out.push({ slot: s, need, pass, total: mine.length, maxCand: Math.max(...mine.map((c) => c.cand)), maxRound: Math.max(...mine.map((c) => c.round)) });
  }
  return out;
}

/** How many candidates to request for a short slot in a reroll round: twice the deficit plus two, at most 8. */
export function rerollCount(deficit) {
  return Math.max(1, Math.min(REROLL_MAX_CANDIDATES, 2 * deficit + 2));
}

/** The slots a reroll round `round` may touch: short, in an allowed category, and exactly one round behind. Throws on a
 *  round over the cap or a forbidden category: a rule that cannot refuse is not a rule. */
export function planRerolls(plan, records, round, { only = null, categories = REROLL_CATEGORIES, count = null, retrySlots = null, allowLoops = false, onlyNone = false } = {}) {
  if (!Number.isInteger(round) || round < 1) throw new Error(`reroll round must be 1 or ${MAX_REROLL_ROUNDS}`);
  // ONE exception to the 2-round cap (orchestrator, 2026-10-06): a RETRY round (round 3) with an ADJUSTED prompt, only for slots that
  // carry a `retry` prompt in their kit and are still short after round 2. Without an explicit retrySlots set, round 3 is refused.
  const isRetry = round === MAX_REROLL_ROUNDS + 1;
  if (round > MAX_REROLL_ROUNDS && !(isRetry && retrySlots && retrySlots.size > 0)) throw new Error(`at most ${MAX_REROLL_ROUNDS} reroll rounds per slot (asked for round ${round}); a retry round needs slots with an adjusted retry prompt`);
  if (round > MAX_REROLL_ROUNDS + 1) throw new Error(`at most ${MAX_REROLL_ROUNDS} reroll rounds per slot (asked for round ${round})`);
  // music and ambience are rerolled ONLY on an explicit orchestrator instruction (allowLoops), never by default (pilot ruling d)
  const allowed = allowLoops ? [...REROLL_CATEGORIES, 'music', 'ambience'] : REROLL_CATEGORIES;
  for (const c of categories) if (!allowed.includes(c)) throw new Error(`no ${c} rerolls: only ${allowed.join(', ')} may be rerolled`);
  const jobs = [];
  for (const st of slotStatus(plan, records)) {
    const s = st.slot;
    if (!categories.includes(s.category)) continue;
    if (!allowLoops && (s.kind === 'music' || s.kind === 'ambience')) continue; // belt and braces
    if (onlyNone && st.pass > 0) continue;
    if (only && !s.slotId.startsWith(only)) continue;
    if (isRetry && !retrySlots.has(s.slotId)) continue;
    if (st.pass >= st.need) continue;
    if (st.maxRound !== round - 1) continue; // already rerolled in this round, or skipped the previous one
    const n = count ?? rerollCount(st.need - st.pass);
    for (let i = 1; i <= n; i++) jobs.push({ slot: s, cand: st.maxCand + i, round });
  }
  return jobs;
}

/** Hints for reroll candidates, per class: ask for a DENSE body and a soft click, which is what fixes the two main round-0
 *  defects (a spike taller than the body, so LUFS-M lands far under target; and hot raw peaks). Each is short enough that the
 *  base prompt plus ' · alt: <hint>' stays under the 450-character model limit. */
export const ROUND_HINTS = {
  impact: ['dense body, soft click', 'thick, rounded attack', 'heavy sustained crunch', 'full low body, clean'],
  specialContact: ['dense body, soft click', 'thick, rounded attack', 'heavy sustained crunch', 'full low body, clean'],
  parry: ['dense ring, soft click', 'thick metal body', 'sustained clang, clean', 'full tone, no spike'],
  whoosh: ['full air, smooth peak', 'dense rush, no click', 'wide steady swish', 'warm and thick'],
  exert: ['steady full voice', 'sustained, no spikes', 'dense throat tone', 'clean, moderate level'],
  koVocal: ['steady full voice', 'sustained, no spikes', 'dense throat tone', 'clean, moderate level'],
  select: ['soft attack, full body', 'dense, no sharp click', 'rounded and full', 'clean, moderate level'],
  uiTick: ['soft attack, full body', 'dense, no sharp click', 'rounded and full', 'clean, moderate level'],
  fanfare: ['soft attack, full body', 'dense, clean, no clip', 'rounded and full', 'moderate level, clean'],
};

/** The exact SFX prompt for a reroll candidate: duration capped at 1.0 s when the slot asks for <= 1.5 s (ElevenLabs bills whole
 *  seconds, so 1.2 s costs twice 1.0 s and the pilot ceiling is nearly spent), and a density hint. Falls back to the slot's own
 *  hint if the longer text would break the model limit. */
export function rerollSfxPrompt(entry, cls, cand) {
  const durationS = entry.durationS <= 1.5 ? Math.min(1.0, entry.durationS) : entry.durationS;
  const base = composeSfx({ ...entry, durationS });
  const hints = ROUND_HINTS[cls] ?? entry.hints;
  let hint = hints[cand % hints.length];
  let prompt = `${base} · alt: ${hint}`;
  if (prompt.length > SFX_MAX_CHARS) {
    hint = entry.hints[cand % entry.hints.length];
    prompt = `${base} · alt: ${hint}`;
  }
  if (prompt.length > SFX_MAX_CHARS) prompt = base;
  return { prompt, durationS, hint };
}

/** The adjusted RETRY prompt of a kit entry: its `retry` fields replace action / contact / weight / attack / decay (the identity,
 *  perspective, style and negative blocks stay), duration capped at 1.0 s. Returns null when the entry has no `retry`. */
export function retrySfxPrompt(entry, cand) {
  const r = entry.retry;
  if (!r) return null;
  const durationS = Math.min(1.0, entry.durationS);
  const f = { ...entry, action: r.action, contact: r.contact, weight: r.weight, attack: r.attack, decay: r.decay, durationS };
  const base = composeSfx(f);
  const hints = r.hints ?? entry.hints;
  let hint = hints[cand % hints.length];
  let prompt = `${base} · alt: ${hint}`;
  if (prompt.length > SFX_MAX_CHARS) prompt = base;
  return { prompt, durationS, hint };
}
