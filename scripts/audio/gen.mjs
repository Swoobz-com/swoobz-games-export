// WI-10 generation driver. Plain fetch to the fal queue REST API; FAL_KEY from the environment only (never written to
// a file or a log). EVERY request first passes admitRequest (src/audio/tooling/genBudget.ts: spend rules R1-R6) under the
// exclusive ledger lock, as reserve-then-settle (E-M4).
//
//   node scripts/audio/gen.mjs probe                                  the 2 billing probes (one 1 s ElevenLabs SFX, one 1 s Mirelo)
//   node scripts/audio/gen.mjs run --batch pilot --round 0 [--only <slotId prefix>] [--category c] [--concurrency N] [--dry-run]
//   node scripts/audio/gen.mjs reroll --round 3 --retry-adjusted   one retry round with the ADJUSTED prompt of kit entries that carry `retry`
//   node scripts/audio/gen.mjs reroll --round 1|2 [--only p] [--categories c,..] [--count N]   SFX/voice rerolls of short slots (never music)
//   node scripts/audio/gen.mjs reallocate --from <cat> --to <cat> --cents N --authorized-by <x> --reason <t>   move cents between sub-caps, total unchanged
//   node scripts/audio/gen.mjs session-stop --cents N --authorized-by <x> --reason <t>   the R7 session stop as a ledger control record
//   node scripts/audio/gen.mjs reconcile --category <cat> --authorized-by <x> --reason <t>   clear R8 (settles above their reserve) for a category
//   node scripts/audio/gen.mjs note --text <t> [--about <reserveId>]   a free-text ledger note
//   node scripts/audio/gen.mjs check-admit --category <cat> --estimate-micro N [...]   OFFLINE: would this request be admitted? (exit = the refusal's code)
//   node scripts/audio/gen.mjs recover --reserve <id> --request <fal id>   fetch + settle an open reserve whose request was already submitted
//   (run / reroll accept --from-buffer (charge the buffer, R2 exception) and --stop-at-cents N, an R7 session stop; run accepts --limit N; reroll accepts --allow-loops and --only-none)
//   node scripts/audio/gen.mjs settle --reserve <id> --micro <N>      hand-settle an open reserve (value from the fal dashboard)
//   node scripts/audio/gen.mjs adjust --reserve <id> --delta-micro <N> --reason <text>   book an under-reported settle
//   node scripts/audio/gen.mjs unlock                                 remove a STALE lock (refuses while its PID is alive)
//   node scripts/audio/gen.mjs pilot-go --verdict go --attest-run-log [--run-log f]   the same, attested by the run-log line (no TTY)
//   node scripts/audio/gen.mjs pilot-go --verdict go|no-go            write the pilotGo record (TTY + exact phrase)
//   node scripts/audio/gen.mjs status                                 spend per category from the ledger
//
// EXIT CODES: 0 ok | 1 usage/other error | 2 could not run | 3 refused by a spend rule (or a second settle) | 4 rest asset
// before a valid GO (R3) | 5 pilot-go without a TTY | 6 ledger lock busy. A tool that refuses exits NON-ZERO.
//
// pilot-go GUARDS AGAINST ACCIDENTAL WRITES. IT IS NOT A SECURITY BOUNDARY (FREEZE N3): a correctly hashed record
// appended by hand is accepted. Spending beyond the pilot also needs Tim's explicit go in the conversation, recorded in
// qa-boss/AUDIO-RUN-LOG.md.
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import {
  ExitError,
  appendUnderLock,
  loadState,
  pidAlive,
  readLedgerText,
  reserve,
  settle,
  unlock,
  withLock,
  appendRecords,
  runtime,
} from './lib/ledger.mjs';
import { AUDIO_SRC, PLAN, ROOT, ensureDir, nowIso, redact, safeName } from './lib/common.mjs';
import { estimateMicro, settleFrom } from './lib/pricing.mjs';
import { audioUrlsOf, download, falResult, falRun, falUpload } from './lib/fal.mjs';
import { candidateSfxPrompt, loadKit } from './lib/promptkit.mjs';
import { MAX_REROLL_ROUNDS, REROLL_CATEGORIES, planRerolls, rerollSfxPrompt, retrySfxPrompt } from './lib/reroll.mjs';
import { DEFAULT_POLICY, admitRequest, buildReallocateRecord, buildReconcileRecord, buildSessionStopRecord, decideReallocate, buildPilotGoRecord, decideAttestedPilotGo, ledgerSha8, pilotGoPhrase, pilotGoPreflight, MINIMAX_ASSET_ID, MINIMAX_MODEL } from '../../src/audio/tooling/genBudget.ts';

const SFX_ENDPOINT = 'fal-ai/elevenlabs/sound-effects/v2';
const AMBIENCE_ENDPOINT = 'mirelo-ai/sfx1.6/text-to-audio';
const MUSIC_ENDPOINT = 'elevenlabs/music/v2.5';
const TTS_ENDPOINT = 'elevenlabs/tts/eleven-v4-turbo';
// Output formats are fixed by the WI-10 probe (see scripts/audio/ledger/probes.md).
const FORMATS = { sfx: 'pcm_48000', tts: 'pcm_48000', music: 'mp3_48000_192', ambience: 'wav' };

const argv = process.argv.slice(2);
const cmd = argv[0];
const flag = (name, def) => {
  const i = argv.indexOf(`--${name}`);
  if (i < 0) return def;
  const v = argv[i + 1];
  return v === undefined || v.startsWith('--') ? true : v;
};

// R7, a session stop: --stop-at-cents N refuses (exit 3) any request that would take the cumulative ledger past N cents
if (typeof flag('stop-at-cents', null) === 'string') {
  const n = Number(flag('stop-at-cents'));
  if (!Number.isSafeInteger(n) || n <= 0) {
    console.error('--stop-at-cents needs a positive integer');
    process.exit(1);
  }
  runtime.policy = { ...DEFAULT_POLICY, stopAtCents: n };
}

const fail = (code, msg) => {
  console.error(redact(msg));
  process.exit(code);
};

// ------------------------------------------------------------------------------------------------------------
// request construction
// ------------------------------------------------------------------------------------------------------------
const kitCache = new Map();
const kit = (name) => {
  if (!kitCache.has(name)) kitCache.set(name, loadKit(name));
  return kitCache.get(name);
};

function kitEntryFor(slot) {
  const [head, ...rest] = slot.slotId.split('/');
  if (head === 'universal') {
    // Tim's ruling 2026-10-11: the one universal hit (scripts/audio/prompts/universal.json), charged to the global sub-cap
    const e = kit('universal').slots?.[rest[0]];
    if (!e) throw new Error(`no prompt-kit entry for ${slot.slotId}`);
    return e;
  }
  if (head === 'warm') {
    // Tim's ruling 2026-10-12: the 15 globals again in a warm, low register (scripts/audio/prompts/warm-globals.json), charged to the global sub-cap
    const e = kit('warm-globals').slots?.[rest[0]];
    if (!e) throw new Error(`no prompt-kit entry for ${slot.slotId}`);
    return e;
  }
  if (head === 'hype') {
    // Tim feedback 2026-10-12 (hype): the hype SFX (scripts/audio/prompts/hype.json), charged to the global sub-cap
    // round d (the SFX bake-off, Tim 2026-10-12): the Track B slots live in prompts/hype-d.json (two other fal SFX models, see buildRequest)
    const e = kit('hype').slots?.[rest[0]] ?? trackBEntry(rest[0]);
    if (!e) throw new Error(`no prompt-kit entry for ${slot.slotId}`);
    return e;
  }
  if (head === 'hypevox') {
    // Tim feedback 2026-10-12 (hype): the shouted announcer (scripts/audio/prompts/hype-voice.json), charged to the announcer sub-cap
    const e = kit('hype-voice').lines?.[rest[0]];
    if (!e) throw new Error(`no prompt-kit entry for ${slot.slotId}`);
    return e;
  }
  if (head === 'announcer') {
    // Tim's ruling 2026-10-12 (finish line): "Finish it." (scripts/audio/prompts/finish-line.json), the same voice as voice.json, charged to the announcer sub-cap
    const e = kit('finish-line').lines?.[rest[0]];
    if (!e) throw new Error(`no prompt-kit entry for ${slot.slotId}`);
    return e;
  }
  if (slot.category === 'fighter') {
    const k = kit(slot.fighterId);
    const e = rest.length === 1 ? k.slots?.[rest[0]] : k.specials?.[rest.join('/')];
    if (!e) throw new Error(`no prompt-kit entry for ${slot.slotId}`);
    return e;
  }
  if (slot.category === 'global') {
    const e = kit('globals').slots?.[rest[0]];
    if (!e) throw new Error(`no prompt-kit entry for ${slot.slotId}`);
    return e;
  }
  if (head === 'voice') {
    const e = kit('voice').lines?.[rest[0]];
    if (!e) throw new Error(`no prompt-kit entry for ${slot.slotId}`);
    return e;
  }
  if (head === 'music') {
    const e = kit('music').cues?.[rest[0]];
    if (!e) throw new Error(`no prompt-kit entry for ${slot.slotId}`);
    return e;
  }
  if (head === 'ambience') {
    const e = kit('music').ambience?.[rest[0]];
    if (!e) throw new Error(`no prompt-kit entry for ${slot.slotId}`);
    return e;
  }
  throw new Error(`unroutable slot ${slot.slotId}`);
}

/** A round-d Track B entry (prompts/hype-d.json) with its kit-level models / perModel / negative, or undefined. */
function trackBEntry(name) {
  const k = kit('hype-d');
  const e = k.slots?.[name];
  return e ? { ...e, trackB: { models: k.models, perModel: k.perModel }, negative: k.negative } : undefined;
}

/** Track B request (round d): candidate `cand` -> models[floor(cand / perModel)], prompt prompts[cand % perModel]. Each model's own input schema
 *  (fal get-schema 2026-10-12); the price is lib/pricing.mjs, admitted like every other request. */
function buildTrackBRequest(e, cand) {
  const model = e.trackB.models[Math.floor(cand / e.trackB.perModel)];
  if (!model) throw new Error(`track B: no model for candidate ${cand}`);
  const prompt = e.prompts[cand % e.trackB.perModel];
  const durationS = Math.max(1, e.durationS); // both models take at least 1 s
  let input;
  if (model === 'fal-ai/stable-audio-3/small/sfx/text-to-audio') input = { prompt, negative_prompt: e.negative, duration: durationS, output_format: 'wav', enable_prompt_expansion: false };
  else if (model === 'fal-ai/mmaudio-v2/text-to-audio') input = { prompt, negative_prompt: e.negative, duration: durationS };
  else throw new Error(`track B: unknown model ${model}`);
  const { prompt: _p, negative_prompt: _n, ...settings } = input;
  return { endpoint: model, model, input, prompt: `${prompt} · alt: ${model}`, negative: e.negative, settings, estimate: estimateMicro(model, durationS * 1000) };
}

/** One concrete request for (slot, cand). Returns { endpoint, model, input, prompt, negative, settings, estimate, quantity }. */
function buildRequest(slot, cand, variant = 'default', round = 0) {
  const e = kitEntryFor(slot);
  if (slot.kind === 'sfx' && e.trackB) return buildTrackBRequest(e, cand);
  if (slot.kind === 'sfx') {
    // round >= 1 (a reroll): duration capped at 1.0 s where the slot asks for <= 1.5 s (whole-second billing) + a density hint
    const rr = round > MAX_REROLL_ROUNDS ? retrySfxPrompt(e, cand) : round >= 1 ? rerollSfxPrompt(e, slot.cls, cand) : null;
    const prompt = rr ? rr.prompt : candidateSfxPrompt(e, cand);
    const durationS = rr ? rr.durationS : e.durationS;
    const input = { text: prompt, duration_seconds: durationS, prompt_influence: 0.5, loop: false, output_format: FORMATS.sfx };
    return { endpoint: SFX_ENDPOINT, model: SFX_ENDPOINT, input, prompt, negative: e.negative, settings: { duration_seconds: durationS, prompt_influence: 0.5, loop: false, output_format: FORMATS.sfx, ...(rr ? { rerollHint: rr.hint } : {}) }, estimate: estimateMicro(SFX_ENDPOINT, durationS * 1000) };
  }
  if (slot.kind === 'voice') {
    const t = e.takes[cand % e.takes.length];
    const seed = t.seed + 1000 * round; // a reroll round gets fresh seeds
    const input = { text: e.text, voice: e.voice, stability: t.stability, similarity_boost: t.similarity_boost, seed, output_format: FORMATS.tts };
    return { endpoint: TTS_ENDPOINT, model: TTS_ENDPOINT, input, prompt: e.text, negative: 'n/a (voice)', settings: { voice: e.voice, stability: t.stability, similarity_boost: t.similarity_boost, seed, output_format: FORMATS.tts }, estimate: estimateMicro(TTS_ENDPOINT, e.text.length) };
  }
  if (slot.kind === 'music') {
    if (variant === 'minimax') {
      const mm = kit('music').minimax?.[slot.slot];
      if (!mm) throw new Error(`no minimax entry for ${slot.slotId}`);
      const input = { prompt: e.prompt, lyrics: mm.lyrics, duration: mm.durationS };
      return { endpoint: 'minimax/music-3', model: MINIMAX_MODEL, input, prompt: e.prompt, negative: e.negative, settings: { duration: mm.durationS, lyrics: mm.lyrics }, estimate: estimateMicro('minimax/music-3', mm.durationS * 1000) };
    }
    const input = { prompt: e.prompt, force_instrumental: true, music_length_ms: e.lengthMs, output_format: FORMATS.music };
    return { endpoint: MUSIC_ENDPOINT, model: MUSIC_ENDPOINT, input, prompt: e.prompt, negative: e.negative, settings: { force_instrumental: true, music_length_ms: e.lengthMs, output_format: FORMATS.music }, estimate: estimateMicro(MUSIC_ENDPOINT, e.lengthMs) };
  }
  if (slot.kind === 'ambience') {
    const input = { text_prompt: e.prompt, duration: e.durationS, ambience: true, num_samples: 1, upload_audio_format: FORMATS.ambience };
    return { endpoint: AMBIENCE_ENDPOINT, model: AMBIENCE_ENDPOINT, input, prompt: e.prompt, negative: e.negative, settings: { duration: e.durationS, ambience: true, num_samples: 1, upload_audio_format: FORMATS.ambience }, estimate: estimateMicro(AMBIENCE_ENDPOINT, e.durationS * 1000) };
  }
  throw new Error(`unknown kind ${slot.kind}`);
}

const EXT = { 'audio/wav': 'wav', 'audio/x-wav': 'wav', 'audio/wave': 'wav', 'audio/mpeg': 'mp3', 'audio/mp3': 'mp3', 'audio/ogg': 'ogg', 'audio/opus': 'opus', 'audio/aac': 'aac', 'audio/mp4': 'm4a', 'audio/flac': 'flac', 'application/octet-stream': 'bin' };
function extOf(url, contentType) {
  const m = /\.([A-Za-z0-9]{2,5})(?:\?|$)/.exec(url);
  if (m) return m[1].toLowerCase();
  return EXT[(contentType ?? '').split(';')[0].trim().toLowerCase()] ?? 'bin';
}

// ------------------------------------------------------------------------------------------------------------
// one generation: reserve -> submit -> settle -> download -> candidate record
// ------------------------------------------------------------------------------------------------------------
async function generateOne({ slot, cand, round, req, assetId, fromBuffer = false, rawSubdir = 'raw' }) {
  const request = { assetId, batch: slot.batch, category: slot.category === 'fighter' || slot.category === 'global' || slot.category === 'music' || slot.category === 'ambience' || slot.category === 'announcer' ? slot.category : 'buffer', model: req.model, estimateMicro: req.estimate, fromBuffer };
  const rsv = await reserve(request, { round, cand, endpoint: req.endpoint });
  if (!rsv.ok) return { refused: rsv };
  const reserveId = rsv.reserveId;
  let run;
  try {
    run = await falRun(req.endpoint, req.input, {
      onSubmitted: (requestId) => appendUnderLock([{ kind: 'submitted', ts: nowIso(), reserveId, requestId, assetId, cand, round }]),
    });
  } catch (e) {
    const notBilled = e && e.phase === 'submit' && e.status >= 400 && e.status < 500;
    if (notBilled) {
      await settle(reserveId, 0, { requestId: null, costBasis: `not-billed: submit rejected (HTTP ${e.status}), no request was created` });
    }
    return { error: redact(e && e.message), reserveId, notBilled };
  }
  const urls = audioUrlsOf(run.result);
  // cost: the response carries no price, only `x-fal-billable-units`; settleFrom() turns that into integer micro-dollars
  // (verified models) or keeps the reserve estimate (unverified unit meaning). The basis is recorded on every record.
  const { actualMicro, billableUnits, costBasis } = settleFrom(req.model, run.responseHeaders, req.estimate);
  const settled = await settle(reserveId, actualMicro, { requestId: run.requestId, costBasis, billableUnits });
  if (!settled.ok) return { error: `settle refused: ${settled.reason}`, reserveId };
  if (urls.length === 0) return { error: `no audio url in result keys ${Object.keys(run.result ?? {}).join(',')}`, reserveId, requestId: run.requestId };
  const dl = await download(urls[0]);
  const ext = extOf(urls[0], dl.contentType);
  const dir = path.join(AUDIO_SRC, rawSubdir, safeName(assetId));
  ensureDir(dir);
  const rawFile = path.join(dir, `c${cand}.r${round}.${ext}`);
  fs.writeFileSync(rawFile, dl.buf);
  const rec = {
    kind: 'candidate',
    assetId,
    slotId: slot.slotId,
    batch: slot.batch,
    category: slot.category,
    slot: slot.slot,
    fighterId: slot.fighterId,
    arenaId: slot.arenaId,
    specialUrl: slot.specialUrl,
    cand,
    round,
    endpoint: req.endpoint,
    model: req.model,
    requestId: run.requestId,
    reserveId,
    prompt: req.prompt,
    negative: req.negative,
    settings: req.settings,
    submittedAt: run.submittedAt,
    completedAt: run.completedAt,
    estimateMicro: req.estimate,
    actualMicro,
    billableUnits,
    costBasis,
    chargedTo: rsv.chargedTo,
    rawFile: path.relative(ROOT, rawFile).split(path.sep).join('/'),
    rawBytes: dl.buf.length,
    rawSha256: dl.sha256,
    rawContentType: dl.contentType,
    resultMeta: Object.fromEntries(Object.entries(run.result ?? {}).filter(([k]) => k !== 'audio' && k !== 'timestamps')),
    verdict: 'pending',
    rejectReason: null,
    judgedBy: null,
  };
  await appendUnderLock([rec]);
  return { ok: true, rec };
}

// ------------------------------------------------------------------------------------------------------------
// commands
// ------------------------------------------------------------------------------------------------------------
function loadPlan() {
  if (!fs.existsSync(PLAN)) fail(2, 'audio-src/plan.json is missing: run `npx vite-node scripts/audio/plan.mjs` first');
  return JSON.parse(fs.readFileSync(PLAN, 'utf8'));
}

function existingKeys() {
  const text = readLedgerText();
  const have = new Set();
  const open = new Set();
  const notBilled = new Set(); // reserves that were settled at 0 because the submit was rejected: nothing was created, so they may be retried
  const recs = [];
  for (const l of text.split(String.fromCharCode(10))) {
    if (!l) continue;
    try {
      recs.push(JSON.parse(l));
    } catch {
      /* parseLedger in reserve() refuses a corrupt ledger */
    }
  }
  for (const r of recs) if (r.kind === 'settle' && r.actualMicro === 0 && String(r.costBasis ?? '').startsWith('not-billed')) notBilled.add(r.reserveId);
  for (const r of recs) {
    if (r.kind === 'candidate') have.add(`${r.assetId}#${r.round}#${r.cand}#${r.model === MINIMAX_MODEL ? 'mm' : 'x'}`);
    if (r.kind === 'reserve' && r.cand !== undefined && !notBilled.has(r.reserveId)) open.add(`${r.assetId}#${r.round}#${r.cand}#${String(r.model).startsWith(MINIMAX_MODEL) ? 'mm' : 'x'}`);
  }
  return { have, open };
}

async function cmdRun() {
  const batch = flag('batch', 'pilot');
  const round = Number(flag('round', 0));
  const only = flag('only', null);
  const catFilter = flag('category', null);
  const conc = Number(flag('concurrency', 8));
  const dry = flag('dry-run', false) === true;
  const limit = typeof flag('limit', null) === 'string' ? Number(flag('limit')) : Infinity;
  const plan = loadPlan();
  if (round !== 0) fail(1, 'only round 0 is implemented here: rerolls are a separate, explicitly approved step');
  const { have, open } = existingKeys();
  const jobs = [];
  for (const slot of plan.slots) {
    if (slot.batch !== batch) continue;
    if (only && !slot.slotId.startsWith(only)) continue;
    if (catFilter && slot.category !== catFilter) continue;
    for (let cand = 0; cand < slot.candidatesRound0; cand++) {
      const key = `${slot.slotId}#${round}#${cand}#x`;
      if (have.has(key)) continue;
      if (open.has(key)) {
        console.log(`[skip] ${slot.slotId} c${cand}: an open reserve exists (settle it by hand: gen.mjs settle --reserve <id> --micro N)`);
        continue;
      }
      jobs.push({ slot, cand, round, assetId: slot.slotId, variant: 'default' });
    }
    // the ONE minimax comparison cue (R4): docks, pilot, charged to buffer
    if (slot.slotId === MINIMAX_ASSET_ID && !have.has(`${slot.slotId}#${round}#0#mm`) && !open.has(`${slot.slotId}#${round}#0#mm`) && (!only || only === 'minimax' || slot.slotId.startsWith(only))) {
      jobs.push({ slot, cand: 0, round, assetId: slot.slotId, variant: 'minimax' });
    }
  }
  if (Number.isFinite(limit) && jobs.length > limit) jobs.length = limit; // --limit N: at most N requests this run
  // build requests up front: a missing kit entry must fail BEFORE any money moves
  for (const j of jobs) j.req = buildRequest(j.slot, j.cand, j.variant);
  const totalEst = jobs.reduce((a, j) => a + (j.variant === 'minimax' ? 600_000 : j.req.estimate), 0);
  console.log(`${jobs.length} request(s) queued, estimate ${totalEst} uUSD ($${(totalEst / 1e6).toFixed(4)}) incl. the minimax worst-case reserve`);
  if (dry) {
    for (const j of jobs.slice(0, 5)) console.log(`  e.g. ${j.assetId} c${j.cand} ${j.req.endpoint} ${j.req.estimate} uUSD :: ${j.req.prompt.slice(0, 100)}`);
    return;
  }
  await runJobs(jobs, conc);
}

async function runJobs(jobs, conc) {
  if (!process.env.FAL_KEY) fail(2, 'FAL_KEY is not set in the environment');
  let stop = null;
  let done = 0;
  const results = { ok: 0, errors: [], refused: [] };
  const queue = [...jobs];
  const worker = async () => {
    for (;;) {
      if (stop) return;
      const j = queue.shift();
      if (!j) return;
      const cat = j.variant === 'minimax' ? 'buffer' : j.slot.category;
      try {
        const r = await generateOne({ slot: { ...j.slot, category: j.variant === 'minimax' ? 'music' : j.slot.category }, cand: j.cand, round: j.round, req: j.req, assetId: j.assetId, fromBuffer: flag('from-buffer', false) === true });
        if (r.refused) {
          stop = r.refused;
          results.refused.push({ asset: j.assetId, cand: j.cand, rule: r.refused.rule, exit: r.refused.exit, reason: r.refused.reason });
          console.error(`[REFUSED ${r.refused.rule} exit ${r.refused.exit}] ${j.assetId} c${j.cand}: ${r.refused.reason}`);
          return;
        }
        if (r.error) {
          results.errors.push({ asset: j.assetId, cand: j.cand, error: r.error });
          console.error(`[error] ${j.assetId} c${j.cand}: ${r.error}`);
          // a billing lock on the fal account (exhausted balance / top-up) blocks every further request: stop, do not hammer the API
          if (/User is locked|Exhausted balance|TOP_UP|balance_exhausted/i.test(r.error)) {
            stop = { exit: 2, rule: 'fal-account', reason: 'the fal account is billing-locked (balance exhausted): top up, then recheck the account status before resuming' };
            console.error(`[STOP exit 2] ${stop.reason}`);
            return;
          }
        } else {
          results.ok++;
        }
      } catch (e) {
        if (e instanceof ExitError) {
          stop = { exit: e.exit, reason: e.message, rule: 'lock' };
          console.error(`[STOP exit ${e.exit}] ${e.message}`);
          return;
        }
        results.errors.push({ asset: j.assetId, cand: j.cand, error: redact(e && e.message) });
        console.error(`[error] ${j.assetId} c${j.cand}: ${redact(e && e.message)}`);
      }
      done++;
      void cat;
      if (done % 10 === 0) console.log(`  ... ${done}/${jobs.length}`);
    }
  };
  await Promise.all(Array.from({ length: Math.max(1, conc) }, worker));
  console.log(`\nrun finished: ${results.ok} generated, ${results.errors.length} errors, ${results.refused.length} refused, ${queue.length} not attempted`);
  if (stop) process.exit(stop.exit ?? 3);
  if (results.errors.length) process.exit(1);
}

async function cmdReroll() {
  const round = Number(flag('round', NaN));
  const only = flag('only', null);
  const conc = Number(flag('concurrency', 8));
  const dry = flag('dry-run', false) === true;
  const countFlag = flag('count', null);
  const cats = typeof flag('categories', null) === 'string' ? String(flag('categories')).split(',') : REROLL_CATEGORIES;
  const retry = flag('retry-adjusted', false) === true;
  const allowLoops = flag('allow-loops', false) === true; // explicit orchestrator instruction only
  const onlyNone = flag('only-none', false) === true;
  if (!Number.isInteger(round) || round < 1) fail(1, `usage: gen.mjs reroll --round 1|${MAX_REROLL_ROUNDS} [--only <slotId prefix>] [--categories fighter,global,announcer] [--count N] [--dry-run]`);
  const plan = loadPlan();
  let planned;
  try {
    let retrySlots = null;
    if (retry) {
      // slots whose kit entry carries an adjusted `retry` prompt
      retrySlots = new Set(plan.slots.filter((sl) => sl.kind === 'sfx' && (() => { try { return !!kitEntryFor(sl).retry; } catch { return false; } })()).map((sl) => sl.slotId));
    }
    planned = planRerolls(plan, loadState().records, round, { only: typeof only === 'string' ? only : null, categories: cats, count: countFlag ? Number(countFlag) : (retry ? 8 : null), retrySlots, allowLoops, onlyNone });
  } catch (e) {
    fail(1, `reroll refused: ${e.message}`);
  }
  const jobs = [];
  for (const j of planned) {
    jobs.push({ slot: j.slot, cand: j.cand, round, assetId: j.slot.slotId, variant: 'default', req: buildRequest(j.slot, j.cand, 'default', round) });
  }
  const totalEst = jobs.reduce((a, j) => a + j.req.estimate, 0);
  const slotsN = new Set(jobs.map((j) => j.assetId)).size;
  console.log(`reroll round ${round}: ${jobs.length} request(s) for ${slotsN} short slot(s), reserve estimate ${totalEst} uUSD ($${(totalEst / 1e6).toFixed(4)})`);
  if (dry) {
    for (const j of jobs.slice(0, 6)) console.log(`  e.g. ${j.assetId} c${j.cand} ${j.req.estimate} uUSD :: ${j.req.prompt.slice(0, 120)}`);
    return;
  }
  await runJobs(jobs, conc);
}

async function cmdProbe() {
  if (!process.env.FAL_KEY) fail(2, 'FAL_KEY is not set in the environment');
  const sfxFormat = flag('sfx-format', FORMATS.sfx);
  const probes = [
    {
      assetId: 'probe/elevenlabs-sfx',
      endpoint: SFX_ENDPOINT,
      model: SFX_ENDPOINT,
      input: { text: '[ONE-SHOT] · action: a single clean iron ring tap · contact: iron on steel · weight: light · duration ≈ 1 s · NEGATIVE: no music, speech, words', duration_seconds: 1, prompt_influence: 0.5, loop: false, output_format: sfxFormat },
      quantityMs: 1000,
    },
    {
      assetId: 'probe/mirelo',
      endpoint: AMBIENCE_ENDPOINT,
      model: AMBIENCE_ENDPOINT,
      input: { text_prompt: 'quiet room tone, soft steady air, no music, no speech', duration: 1, ambience: true, num_samples: 1, upload_audio_format: 'wav' },
      quantityMs: 1000,
    },
  ];
  for (const pr of probes) {
    const estimate = estimateMicro(pr.model, pr.quantityMs);
    const rsv = await reserve({ assetId: pr.assetId, batch: 'pilot', category: 'buffer', model: pr.model, estimateMicro: estimate }, { probe: true });
    if (!rsv.ok) fail(rsv.exit, `probe refused (${rsv.rule}): ${rsv.reason}`);
    let run;
    try {
      run = await falRun(pr.endpoint, pr.input, { onSubmitted: (requestId) => appendUnderLock([{ kind: 'submitted', ts: nowIso(), reserveId: rsv.reserveId, requestId, assetId: pr.assetId }]) });
    } catch (e) {
      console.error(`probe ${pr.assetId} failed: ${redact(e.message)} (reserve ${rsv.reserveId} stays open at the estimate)`);
      process.exit(1);
    }
    const urls = audioUrlsOf(run.result);
    const dl = urls[0] ? await download(urls[0]) : null;
    let file = null;
    if (dl) {
      const dir = path.join(AUDIO_SRC, 'probe');
      ensureDir(dir);
      file = path.join(dir, `${safeName(pr.assetId)}.${extOf(urls[0], dl.contentType)}`);
      fs.writeFileSync(file, dl.buf);
    }
    const sf = settleFrom(pr.model, run.responseHeaders, estimate);
    const s = await settle(rsv.reserveId, sf.actualMicro, { requestId: run.requestId, costBasis: sf.costBasis, billableUnits: sf.billableUnits });
    if (!s.ok) fail(s.exit, s.reason);
    await appendUnderLock([
      {
        kind: 'probe',
        ts: nowIso(),
        assetId: pr.assetId,
        reserveId: rsv.reserveId,
        endpoint: pr.endpoint,
        requestId: run.requestId,
        input: pr.input,
        resultKeys: Object.keys(run.result ?? {}),
        resultMeta: Object.fromEntries(Object.entries(run.result ?? {}).map(([k, v]) => [k, typeof v === 'object' && v !== null ? Object.keys(v) : v])),
        audioUrlCount: urls.length,
        responseHeaders: run.responseHeaders,
        rawFile: file ? path.relative(ROOT, file).split(path.sep).join('/') : null,
        rawBytes: dl ? dl.buf.length : 0,
        rawSha256: dl ? dl.sha256 : null,
        rawContentType: dl ? dl.contentType : null,
        estimateMicro: estimate,
        chargedTo: 'buffer',
      },
    ]);
    console.log(`probe ${pr.assetId}: request ${run.requestId}, ${urls.length} audio url(s), ${dl ? dl.buf.length : 0} bytes (${dl ? dl.contentType : '-'}) -> ${file ?? '-'}`);
  }
}

async function cmdSettle() {
  const id = flag('reserve', null);
  const micro = Number(flag('micro', NaN));
  if (typeof id !== 'string' || !Number.isSafeInteger(micro) || micro < 0) fail(1, 'usage: gen.mjs settle --reserve <id> --micro <non-negative integer micro-dollars>');
  const basis = typeof flag('basis', null) === 'string' ? String(flag('basis')) : 'manual settle from the fal dashboard';
  const r = await settle(id, micro, { requestId: typeof flag('request', null) === 'string' ? String(flag('request')) : null, costBasis: basis });
  if (!r.ok) fail(r.exit, `settle refused: ${r.reason}`);
  console.log(`settled ${id} at ${micro} uUSD`);
}

async function cmdReallocate() {
  // Moves cents between sub-caps, total unchanged (orchestrator ruling). Written as a `reallocate` control record under the lock.
  const from = flag('from', null);
  const to = flag('to', null);
  const moved = Number(flag('cents', NaN));
  const reason = flag('reason', null);
  const by = flag('authorized-by', null);
  if (typeof from !== 'string' || typeof to !== 'string' || !Number.isSafeInteger(moved) || typeof reason !== 'string' || typeof by !== 'string') fail(1, 'usage: gen.mjs reallocate --from <cat> --to <cat> --cents <N> --authorized-by <who/what> --reason <text>');
  await withLock(() => {
    const text = readLedgerText();
    const d = decideReallocate(text, from, to, moved);
    if (!d.ok) throw new ExitError(d.exit, `reallocate refused: ${d.reason}`);
    appendRecords([buildReallocateRecord(from, to, moved, by, reason, new Date().toISOString().slice(0, 10))]);
    console.log(`reallocated ${moved} cents ${from} -> ${to} (total unchanged, authorized by ${by})`);
  });
}

async function cmdRecover() {
  // Fetch the result of an OPEN reserve whose request was already submitted (e.g. the result fetch hit a billing lock), then settle it
  // from the response header and record the candidate. It never submits a new request.
  const reserveId = flag('reserve', null);
  const requestId = flag('request', null);
  if (typeof reserveId !== 'string' || typeof requestId !== 'string') fail(1, 'usage: gen.mjs recover --reserve <id> --request <fal request id>');
  const st = loadState();
  const rs = st.reserves.get(reserveId);
  if (!rs) fail(3, `unknown reserve ${reserveId}`);
  if (st.settles.has(reserveId)) fail(3, `reserve ${reserveId} is already settled`);
  const rec = st.records.find((r) => r.kind === 'reserve' && r.reserveId === reserveId);
  const plan = loadPlan();
  const slot = plan.slots.find((x) => x.slotId === rs.assetId);
  if (!slot) fail(1, `no plan slot for ${rs.assetId}`);
  const cand = rec.cand;
  const round = rec.round ?? 0;
  const req = buildRequest(slot, cand, 'default', round);
  if (!process.env.FAL_KEY) fail(2, 'FAL_KEY is not set in the environment');
  let got;
  try {
    got = await falResult(req.endpoint, requestId);
  } catch (e) {
    fail(e && e.status === 403 ? 2 : 1, `recover failed: ${redact(e && e.message)} (the reserve stays open at its estimate)`);
  }
  if (got.status !== 'COMPLETED' || !got.result) fail(1, `request ${requestId} is not COMPLETED (status ${got.status}): the reserve stays open`);
  const urls = audioUrlsOf(got.result);
  if (!urls.length) fail(1, 'the result carries no audio url: the reserve stays open');
  const { actualMicro, billableUnits, costBasis } = settleFrom(req.model, got.responseHeaders, req.estimate);
  const settled = await settle(reserveId, actualMicro, { requestId, costBasis: `${costBasis} [recovered after the original fetch failed]`, billableUnits });
  if (!settled.ok) fail(settled.exit, `settle refused: ${settled.reason}`);
  const dl = await download(urls[0]);
  const ext = extOf(urls[0], dl.contentType);
  const dir = path.join(AUDIO_SRC, 'raw', safeName(rs.assetId));
  ensureDir(dir);
  const rawFile = path.join(dir, `c${cand}.r${round}.${ext}`);
  fs.writeFileSync(rawFile, dl.buf);
  await appendUnderLock([
    {
      kind: 'candidate', assetId: rs.assetId, slotId: slot.slotId, batch: slot.batch, category: slot.category, slot: slot.slot, fighterId: slot.fighterId, arenaId: slot.arenaId, specialUrl: slot.specialUrl,
      cand, round, endpoint: req.endpoint, model: req.model, requestId, reserveId, prompt: req.prompt, negative: req.negative, settings: req.settings,
      submittedAt: null, completedAt: nowIso(), estimateMicro: req.estimate, actualMicro, billableUnits, costBasis: `${costBasis} [recovered]`, chargedTo: rs.chargedTo,
      rawFile: path.relative(ROOT, rawFile).split(path.sep).join('/'), rawBytes: dl.buf.length, rawSha256: dl.sha256, rawContentType: dl.contentType,
      resultMeta: Object.fromEntries(Object.entries(got.result ?? {}).filter(([k]) => k !== 'audio' && k !== 'timestamps')), verdict: 'pending', rejectReason: null, judgedBy: null,
    },
  ]);
  console.log(`recovered ${rs.assetId} c${cand}: billable units ${billableUnits}, settled at ${actualMicro} uUSD, raw ${dl.buf.length} bytes`);
}

async function cmdSessionStop() {
  // The R7 session stop as a LEDGER CONTROL RECORD (it used to live only in a flag). The effective stop is the lower of this record and --stop-at-cents.
  const stopCents = Number(flag('cents', NaN));
  const by = flag('authorized-by', null);
  const reason = flag('reason', null);
  if (!Number.isSafeInteger(stopCents) || stopCents <= 0 || typeof by !== 'string' || typeof reason !== 'string') fail(1, 'usage: gen.mjs session-stop --cents <N> --authorized-by <x> --reason <t>');
  await withLock(() => {
    appendRecords([buildSessionStopRecord(stopCents, by, reason, new Date().toISOString().slice(0, 10))]);
    console.log(`sessionStop ${stopCents} cents recorded (authorized by ${by})`);
  });
}

async function cmdReconcile() {
  // Clears R8 for one category: settles that came in above their reserves have been looked at (a reallocation, a dashboard check).
  const category = flag('category', null);
  const by = flag('authorized-by', null);
  const reason = flag('reason', null);
  if (typeof category !== 'string' || typeof by !== 'string' || typeof reason !== 'string') fail(1, 'usage: gen.mjs reconcile --category <cat> --authorized-by <x> --reason <t>');
  await withLock(() => {
    const text = readLedgerText();
    const st = loadState();
    if (!(category in st.overrunUnreconciled)) throw new ExitError(3, `unknown category ${category}`);
    void text;
    appendRecords([buildReconcileRecord(category, by, reason, new Date().toISOString().slice(0, 10))]);
    console.log(`reconciled ${category} (authorized by ${by}); it had ${st.overrunUnreconciled[category]} unreconciled overrun(s)`);
  });
}

async function cmdNote() {
  const textArg = flag('text', null);
  if (typeof textArg !== 'string' || textArg.trim() === '') fail(1, 'usage: gen.mjs note --text <free text> [--about <reserveId>]');
  await withLock(() => {
    appendRecords([{ kind: 'note', ts: nowIso(), about: typeof flag('about', null) === 'string' ? flag('about') : null, text: textArg }]);
    console.log('note recorded');
  });
}

// TRANSCRIBE (Tim ruling 2026-10-12, "budget, quality bar"): every posted candidate of the slots under --only is run through the cheapest
// Whisper-class speech-to-text model on fal (STT_ENDPOINT, $0.000625 per compute second per the fal pricing API) so scripts/audio/hype.mjs can
// reject a voice take whose words are not EXACTLY the intended line, and an SFX candidate in which any words are detected. Every request
// goes through reserve() -> admitRequest -> settle() like a generation, charged to the slot's own category. The transcripts land in
// /audio-src/transcripts.json (key `<slotId>#<round>#<cand>`); a candidate already transcribed is skipped.
//   node scripts/audio/gen.mjs transcribe --only <slotId prefix> [--concurrency N]
const STT_ENDPOINT = 'fal-ai/wizper';
const STT_RESERVE_MS = 5_000; // 5 compute seconds reserved per request (the probe ran ~4 s submit-to-result, wall clock); fal sends no billable-units header for this model, so the settle stays at this reserve (conservative)
const TRANSCRIPTS = path.join(AUDIO_SRC, 'transcripts.json');
async function cmdTranscribe() {
  const local = flag('local', false) === true;
  // --local (pv13, 2026-10-12): the speech check runs on THIS machine (scripts/audio/stt-local.mjs, faster-whisper), never on fal. Calibrate
  // with --controls first; an uncalibrated run refuses (exit 4). No ledger record: nothing is spent.
  if (local) {
    const { cmdLocal } = await import('./stt-local.mjs');
    const only = flag('only', null);
    const code = await cmdLocal({ controls: flag('controls', false) === true, only: typeof only === 'string' ? only : null });
    if (code !== 0) process.exit(code);
    return;
  }
  const only = flag('only', null);
  if (typeof only !== 'string') fail(1, 'usage: gen.mjs transcribe --only <slotId prefix> | --local [--concurrency N]');
  const conc = Number(flag('concurrency', 6));
  const plan = JSON.parse(fs.readFileSync(PLAN, 'utf8'));
  const slotOf = new Map(plan.slots.map((s) => [s.slotId, s]));
  const done = fs.existsSync(TRANSCRIPTS) ? JSON.parse(fs.readFileSync(TRANSCRIPTS, 'utf8')) : {};
  // --local (round d, Track A): the recorded CC0 candidates of /audio-src/cc0/index.json (sfx-cc0.mjs; not in the ledger: they cost nothing to make).
  // Their transcription is a fal request like any other: reserved, admitted and settled in the ledger.
  const cc0 = local ? JSON.parse(fs.readFileSync(path.join(AUDIO_SRC, 'cc0', 'index.json'), 'utf8')) : [];
  const recs = local ? cc0.flatMap((x) => [x.c, { ...x.p, assetId: x.c.assetId, round: x.c.round, cand: x.c.cand, rawSha256: x.c.rawSha256 }]) : readLedgerText().split(String.fromCharCode(10)).filter(Boolean).map((l) => JSON.parse(l));
  const posts = new Map();
  for (const r of recs) if (r.kind === 'post') posts.set(`${r.assetId}#${r.round}#${r.cand}#${r.rawSha256}`, r);
  const queue = [];
  for (const c of recs) {
    if (c.kind !== 'candidate' || !String(c.slotId).startsWith(only)) continue;
    const p = posts.get(`${c.assetId}#${c.round}#${c.cand}#${c.rawSha256}`);
    const file = p?.post?.outFiles?.m4a ?? p?.post?.outFiles?.opus;
    const key = `${c.slotId}#${c.round}#${c.cand}`;
    if (!file || done[key]) continue;
    queue.push({ c, key, file, slot: slotOf.get(c.slotId) });
  }
  console.log(`${queue.length} candidate(s) to transcribe with ${STT_ENDPOINT}`);
  let i = 0;
  const worker = async () => {
    while (i < queue.length) {
      const q = queue[i++];
      const category = q.slot?.category ?? q.c.category;
      const est = estimateMicro(STT_ENDPOINT, STT_RESERVE_MS);
      const rsv = await reserve({ assetId: `stt/${q.key}`, batch: 'rest', category, model: STT_ENDPOINT, estimateMicro: est, fromBuffer: false }, { endpoint: STT_ENDPOINT });
      if (!rsv.ok) fail(3, `transcribe refused for ${q.key}: ${rsv.reason ?? rsv.rule}`);
      const abs = path.join(ROOT, q.file);
      const mime = abs.endsWith('.m4a') ? 'audio/mp4' : 'audio/ogg';
      let run;
      try {
        const url = await falUpload(fs.readFileSync(abs), mime, path.basename(abs));
        run = await falRun(STT_ENDPOINT, { audio_url: url, task: 'transcribe', language: 'en', chunk_level: 'segment', version: '3' });
      } catch (e) {
        const notBilled = e && e.phase === 'submit' && e.status >= 400 && e.status < 500;
        if (notBilled) await settle(rsv.reserveId, 0, { requestId: null, costBasis: `not-billed: submit rejected (HTTP ${e.status})` });
        else await settle(rsv.reserveId, est, { requestId: null, costBasis: 'failed after submit (or before it, at the upload): kept at the reserve, conservative' });
        console.error(redact(`  ${q.key}: ${e && e.message}`));
        continue;
      }
      const { actualMicro, billableUnits, costBasis } = settleFrom(STT_ENDPOINT, run.responseHeaders, est);
      await settle(rsv.reserveId, actualMicro, { requestId: run.requestId, costBasis, billableUnits });
      done[q.key] = { text: String(run.result?.text ?? '').trim(), file: q.file, requestId: run.requestId, actualMicro, at: nowIso() };
      fs.writeFileSync(TRANSCRIPTS, JSON.stringify(done, null, 1));
      console.log(`  ${q.key}: "${done[q.key].text}" (${actualMicro} uUSD)`);
    }
  };
  await Promise.all(Array.from({ length: Math.max(1, conc) }, worker));
}

function cmdCheckAdmit() {
  // OFFLINE, writes nothing, spends nothing: would this request be admitted by the ledger as it stands, under the flags given
  // (--stop-at-cents reaches the same runtime policy that reserve() uses)? Exit 0 = admitted, otherwise the refusal's exit code.
  const category = flag('category', null);
  const batch = flag('batch', 'pilot');
  const est = Number(flag('estimate-micro', NaN));
  const model = flag('model', 'fal-ai/elevenlabs/sound-effects/v2');
  const assetId = flag('asset', 'check/admit');
  if (typeof category !== 'string' || !Number.isFinite(est)) fail(1, 'usage: gen.mjs check-admit --category <cat> --estimate-micro <N> [--batch pilot|rest] [--model m] [--asset id] [--from-buffer] [--stop-at-cents N]');
  const d = admitRequest(readLedgerText(), { assetId, batch, category, model, estimateMicro: est, fromBuffer: flag('from-buffer', false) === true }, runtime.policy);
  if (!d.ok) {
    console.log(`REFUSED ${d.rule} (exit ${d.exit}): ${d.reason}`);
    process.exit(d.exit);
  }
  console.log(`ADMITTED, charged to ${d.chargedTo}, reserve ${d.reserveMicro} uUSD`);
}

async function cmdAdjust() {
  // An after-the-fact charge for a settle that under-reported (first settle wins, so it cannot be re-settled). It is
  // booked as its own reserve + settle pair, charged to the same sub-cap as the original, and is never refused: the money
  // is already spent. Only upward adjustments exist.
  const id = flag('reserve', null);
  const delta = Number(flag('delta-micro', NaN));
  const reason = flag('reason', null);
  if (typeof id !== 'string' || !Number.isSafeInteger(delta) || delta <= 0 || typeof reason !== 'string') fail(1, 'usage: gen.mjs adjust --reserve <id> --delta-micro <positive integer> --reason <text>');
  await withLock(() => {
    const st = loadState();
    const orig = st.reserves.get(id);
    if (!orig) throw new ExitError(3, `unknown reserve ${id}`);
    const adjId = `adj-${id}-${st.records.filter((r) => r.kind === 'reserve' && r.adjustmentOf === id).length + 1}`;
    appendRecords([
      { kind: 'reserve', ts: nowIso(), reserveId: adjId, adjustmentOf: id, assetId: `${orig.assetId}#adjustment`, batch: orig.batch, category: orig.category, chargedTo: orig.chargedTo, model: orig.model, estimateMicro: delta },
      { kind: 'settle', ts: nowIso(), reserveId: adjId, actualMicro: delta, requestId: null, costBasis: `adjustment: ${reason}` },
    ]);
    console.log(`adjustment ${adjId}: +${delta} uUSD charged to ${orig.chargedTo} (${reason})`);
  });
}

function cmdUnlock() {
  const r = unlock(pidAlive);
  if (!r.ok) fail(r.exit, `unlock refused: ${r.reason}`);
  console.log(`unlock: ${r.reason}`);
}

async function cmdPilotGoAttested() {
  // The attested path (no TTY): needs a `## PILOT GO (Tim, <date>): "<quote>"` line in the run log. Guards against accidents; it is
  // NOT a security boundary (anyone who can edit the run log or the ledger can forge it).
  if (flag('verdict', null) !== 'go') fail(1, 'usage: gen.mjs pilot-go --verdict go --attest-run-log [--run-log <file>]  (the attested path writes GO only)');
  const runLogPath = typeof flag('run-log', null) === 'string' ? path.resolve(String(flag('run-log'))) : path.join(ROOT, 'qa-boss', 'AUDIO-RUN-LOG.md');
  const runLog = fs.existsSync(runLogPath) ? fs.readFileSync(runLogPath, 'utf8') : null;
  await withLock(() => {
    const text = readLedgerText();
    const d = decideAttestedPilotGo(runLog, text);
    if (!d.ok) throw new ExitError(d.exit, `pilot-go (attested) refused: ${d.reason}`);
    appendRecords([d.record]);
    console.log(`pilotGo go written (attested by ${path.relative(ROOT, runLogPath).split(path.sep).join('/')}, line sha256 ${d.line.sha256.slice(0, 12)}..., ledger sha256 before ${ledgerSha8(text)}...)`);
    console.log(`  quote: "${d.line.quote.slice(0, 120)}"`);
    console.log('NOTE: this guards against accidental writes; it is NOT a security boundary.');
  });
}

async function cmdPilotGo() {
  if (flag('attest-run-log', false) === true) return cmdPilotGoAttested();
  // 1. TTY first, before anything else is read or written (E-L3, exit 5).
  const pre = pilotGoPreflight(process.stdin.isTTY);
  if (!pre.ok) fail(pre.exit, `pilot-go refused: ${pre.reason}. This guard stops accidental writes; it is not a security boundary.`);
  const verdict = flag('verdict', null);
  if (verdict !== 'go' && verdict !== 'no-go') fail(1, 'usage: gen.mjs pilot-go --verdict go|no-go');
  await withLock(async () => {
    const text = readLedgerText();
    const st = loadState();
    const byCat = Object.fromEntries(Object.entries(st.byCategoryMicro).map(([k, v]) => [k, v.toString()]));
    console.log(`pilot spend so far: ${st.totalMicro} uUSD, per category ${JSON.stringify(byCat)}`);
    const cands = st.records.filter((r) => r.kind === 'candidate');
    console.log(`candidates generated: ${cands.length} (${new Set(cands.map((c) => c.assetId)).size} slots)`);
    console.log('NOTE: this phrase guards against accidental writes; it is NOT a security boundary.');
    const phrase = pilotGoPhrase(verdict, text);
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    const answer = await new Promise((res) => rl.question(`Type exactly "${phrase}" to record the verdict: `, res));
    rl.close();
    if (answer.trim() !== phrase) throw new ExitError(1, 'phrase did not match: nothing written');
    appendRecords([buildPilotGoRecord(verdict, text, new Date().toISOString().slice(0, 10), flag('notes', ''))]);
    console.log(`pilotGo ${verdict} written (ledger sha256 before: ${ledgerSha8(text)}...)`);
  });
}

function cmdStatus() {
  const st = loadState();
  const fmt = (v) => `${v} uUSD ($${(Number(v) / 1e6).toFixed(4)})`;
  console.log(`cumulative ${fmt(st.totalMicro)} | open reserves ${fmt(st.openReserveMicro)} | valid GO: ${st.validGo}`);
  for (const [k, v] of Object.entries(st.byCategoryMicro)) console.log(`  ${k.padEnd(10)} ${fmt(v)}`);
}

(async () => {
  try {
    if (cmd === 'pilot-go') return await cmdPilotGo();
    if (cmd === 'probe') return await cmdProbe();
    if (cmd === 'run') return await cmdRun();
    if (cmd === 'reroll') return await cmdReroll();
    if (cmd === 'settle') return await cmdSettle();
    if (cmd === 'unlock') return cmdUnlock();
    if (cmd === 'adjust') return await cmdAdjust();
    if (cmd === 'reallocate') return await cmdReallocate();
    if (cmd === 'session-stop') return await cmdSessionStop();
    if (cmd === 'reconcile') return await cmdReconcile();
    if (cmd === 'note') return await cmdNote();
    if (cmd === 'transcribe') return await cmdTranscribe();
    if (cmd === 'check-admit') return cmdCheckAdmit();
    if (cmd === 'recover') return await cmdRecover();
    if (cmd === 'status') return cmdStatus();
    fail(1, 'usage: gen.mjs probe | run | settle | unlock | pilot-go | status');
  } catch (e) {
    if (e instanceof ExitError) fail(e.exit, e.message);
    fail(1, `gen.mjs failed: ${redact(e && e.stack ? e.stack : e)}`);
  }
})();
