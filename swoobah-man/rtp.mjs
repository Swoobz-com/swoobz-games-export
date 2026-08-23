/* Swoobah Man — RTP VERIFICATION.
 *
 *   node rtp.mjs              default: 2M rounds per strategy
 *   node rtp.mjs 10000000     10M rounds per strategy
 *
 * Two independent bodies of evidence, in the order the cert pack needs them:
 *
 *  A. ANALYTIC (primary). Exact integer arithmetic over the whole ladder. This
 *     is the evidence — a ratio of two integers, not a simulation.
 *  B. MONTE CARLO (corroboration only). Adversarial strategies, each played
 *     millions of times, must all land inside sampling noise of 0.96. If any
 *     strategy drifts, the design is wrong.
 */
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const here = dirname(fileURLToPath(import.meta.url))
new Function(readFileSync(join(here, 'js', 'math.js'), 'utf8')).call(globalThis)
const S = globalThis.SwoobahMath

const ROUNDS = Number(process.argv[2] || 2_000_000)
const PROFILE = process.env.PROFILE || S.DEFAULT_PROFILE

let fails = 0
const line = (a, b) => console.log('  ' + a.padEnd(46) + b)
const check = (name, fn) => {
  try { line(name, 'PASS  ' + (fn() || '')) }
  catch (e) { fails++; line(name, 'FAIL  ' + e.message) }
}

// ─────────────────────────────────────────────────────────────────────────────
console.log('\n════ A. ANALYTIC — exact integer arithmetic (the primary evidence) ════\n')

for (const id of S.PROFILE_ORDER) {
  const M = S.LADDERS[id]
  const N = S.capRung(id)
  const p = S.PROFILES[id]
  const stepPct = ((Number(p.kn) / Number(p.kd) - 1) * 100).toFixed(0)
  console.log(`  ${p.label.padEnd(9)} +${stepPct}%/dot · ${N} rungs to 5000.00x` +
              (id === S.DEFAULT_PROFILE ? '   ← SHIPS' : ''))
}
console.log('')

check('RTP identity P_n · M[n] == 9600 bps, EVERY rung, every profile', () => {
  let rungs = 0
  for (const id of S.PROFILE_ORDER) {
    const N = S.capRung(id)
    for (let n = 0; n <= N; n++) {
      const { num, den } = S.survivalRational(n, id)
      // exact: (num/den) * M[n] == 9600  ⟺  num * M[n] == 9600 * den
      if (num * S.multiplierBps(n, id) !== S.TARGET_RTP_BPS * den) {
        throw new Error(`${id} rung ${n}`)
      }
      rungs++
    }
  }
  return `${rungs} rungs, all exactly 96.000000%`
})

check('martingale p_{n+1} · M[n+1] == M[n], every rung', () => {
  let rungs = 0
  for (const id of S.PROFILE_ORDER) {
    for (let n = 1; n <= S.capRung(id); n++) {
      const { num, den } = S.stepRational(n, id)
      if (num * S.multiplierBps(n, id) !== S.multiplierBps(n - 1, id) * den) throw new Error(`${id} rung ${n}`)
      rungs++
    }
  }
  return `${rungs} steps — continuing is a perfectly fair bet at every rung`
})

check('cap: P_N == R / C exactly, and the last step is EASIER not clipped', () => {
  for (const id of S.PROFILE_ORDER) {
    const N = S.capRung(id)
    if (S.multiplierBps(N, id) !== S.MAX_WIN_BPS) throw new Error(`${id} does not end at 5000x`)
    const { num, den } = S.survivalRational(N, id)
    if (num * S.MAX_WIN_BPS !== S.TARGET_RTP_BPS * den) throw new Error(`${id} cap identity`)
    const last = Number(S.multiplierBps(N - 1, id)) / Number(S.multiplierBps(N, id))
    const usual = Number(S.multiplierBps(N - 2, id)) / Number(S.multiplierBps(N - 1, id))
    if (!(last > usual)) throw new Error(`${id} final step is not easier`)
  }
  return 'P_N = 9600/50000000 = 1.92e-4 = 0.96/5000'
})

check('no min(M, cap) clipping anywhere in the money path', () => {
  const src = readFileSync(join(here, 'js', 'math.js'), 'utf8')
  const bad = /Math\.min\s*\([^)]*(MAX_WIN|cap)/i.test(src) ||
              /(mulBps|multiplierBps)[^\n]*[<>]=?\s*MAX_WIN_BPS\s*\?/.test(src)
  if (bad) throw new Error('a clip was found — realized RTP would become strategy-dependent')
  return 'cap is handled by the ladder, never by clipping a payout'
})

check('no IEEE-754 float in the resolution or payout path', () => {
  const src = readFileSync(join(here, 'js', 'math.js'), 'utf8')
  const moneyPath = src.slice(src.indexOf('function resolveSurvived'), src.indexOf('// ── Display'))
  if (/Math\.(random|pow|exp|log)|parseFloat|Number\(/.test(moneyPath)) {
    throw new Error('float arithmetic reached the money path')
  }
  return 'BigInt only (meterFrac is display, and lives outside this path)'
})

check('ladder strictly increasing ⇒ every dot carries real risk', () => {
  for (const id of S.PROFILE_ORDER) {
    for (let n = 1; n <= S.capRung(id); n++) {
      if (S.multiplierBps(n, id) <= S.multiplierBps(n - 1, id)) throw new Error(`${id} at ${n}`)
    }
  }
  return 'p_n < 1 at every rung, no free rungs'
})

// The published paytable, ship profile.
console.log(`\n  ── ${S.PROFILES[PROFILE].label} paytable (the ${PROFILE} profile) ──`)
console.log('   dots        pays     survive to here     bust on this dot')
const N = S.capRung(PROFILE)
for (const n of [1, 3, 5, 10, 25, 50, 100, 150, 200, 300, N]) {
  if (n > N) continue
  const m = S.multiplierBps(n, PROFILE)
  const surv = Number(S.TARGET_RTP_BPS) / Number(m)
  const st = S.stepRational(n, PROFILE)
  const bust = 1 - Number(st.num) / Number(st.den)
  console.log(
    '   ' + String(n).padStart(4) + '   ' + S.formatMultiplier(m).padStart(12) +
    '   ' + (surv * 100).toFixed(4).padStart(10) + '%' +
    '        ' + (bust * 100).toFixed(3).padStart(6) + '%' +
    (n === N ? '   ← cap, auto-cash' : ''),
  )
}

// ─────────────────────────────────────────────────────────────────────────────
console.log('\n\n════ B. MONTE CARLO — corroboration only, never the evidence ════\n')
console.log(`  ${ROUNDS.toLocaleString()} rounds per strategy · profile "${PROFILE}"\n`)

// Fast corroboration path. Documented as float-based ON PURPOSE: it is not the
// certified path, it is an independent re-derivation that must agree with it.
const Mnum = S.LADDERS[PROFILE].map(Number)
const R0 = Number(S.TARGET_RTP_BPS)
const CAP = Mnum.length - 1

/** survived = max{ n : u < 9600 / M[n] }  ⟺  M[n] < 9600/u. Binary search. */
function survivedFor(u) {
  if (u <= 0) return CAP
  const limit = R0 / u
  let lo = 0, hi = CAP, best = 0
  while (lo <= hi) {
    const mid = (lo + hi) >> 1
    if (Mnum[mid] < limit) { best = mid; lo = mid + 1 } else { hi = mid - 1 }
  }
  return best
}

let seed = 0x9e3779b9
function rnd() {                       // xorshift32 — fast, deterministic run
  seed ^= seed << 13; seed >>>= 0
  seed ^= seed >>> 17
  seed ^= seed << 5;  seed >>>= 0
  return seed / 4294967296
}

/** Analytic EV and per-round variance for a FIXED-target strategy at rung t.
 *  Return is M_t with probability P_t, else 0.  E = P_t·M_t = 0.96 exactly. */
function analyticVar(t) {
  const m = Mnum[t] / 10000
  const P = R0 / Mnum[t]
  return P * m * m - 0.96 * 0.96
}

const STRATEGIES = [
  ['cash at 1 dot (the bot floor)',   () => 1],
  ['cash at 10 dots',                 () => 10],
  ['cash at 50 dots',                 () => 50],
  ['cash at 100 dots',                () => 100],
  ['ride to the 5000x cap',           () => CAP],
  ['random target U{1..200}',         () => 1 + ((rnd() * 200) | 0)],
  ['coin-flip continue each dot',     () => { let n = 1; while (rnd() < 0.5) n++; return n }],
  ['"skilled": 30 then 50/50 per 10', () => { let n = 30; while (rnd() < 0.5) n += 10; return n }],
  ['cash at the first 2x crossing',   () => { let n = 1; while (Mnum[n] < 20000 && n < CAP) n++; return n }],
  ['autoplay, auto-cash at 5x',       () => { let n = 1; while (Mnum[n] < 50000 && n < CAP) n++; return n }],
  ['martingale-chaser (doubles tgt)', () => { let t = 5; while (rnd() < 0.3) t *= 2; return Math.min(t, CAP) }],
]

/* Each strategy accumulates sum and sum-of-squares of its PER-ROUND return, so
 * the 95% CI is measured from the sample, not assumed. This matters: a strategy
 * that rides to the 5000x cap wins ~1 round in 5,208 and is paid 5000x when it
 * does, so its per-round variance is ~4,800 and its standard error at 2M rounds
 * is ±4.9 pp. A flat tolerance would "fail" a mathematically exact ladder purely
 * on sampling noise. The correct test is whether 0.96 sits inside each
 * strategy's own confidence interval. */
/* FAMILY-WISE CORRECTION. k strategies each tested at 95% is a 1 - 0.95^k
 * chance of at least one false alarm -- 43% at k=11. Each is therefore held
 * to a 1 - 0.05/k interval so the whole gate is the 95% test it claims to be.
 * Two-sided normal quantile, Acklam's inverse-normal, plenty accurate here. */
const zFor = (p) => {
  const a = [-3.969683028665376e+01, 2.209460984245205e+02, -2.759285104469687e+02,
             1.383577518672690e+02, -3.066479806614716e+01, 2.506628277459239e+00]
  const b = [-5.447609879822406e+01, 1.615858368580409e+02, -1.556989798598866e+02,
             6.680131188771972e+01, -1.328068155288572e+01]
  const c = [-7.784894002430293e-03, -3.223964580411365e-01, -2.400758277161838e+00,
             -2.549732539343734e+00, 4.374664141464968e+00, 2.938163982698783e+00]
  const d = [7.784695709041462e-03, 3.224671290700398e-01, 2.445134137142996e+00,
             3.754408661907416e+00]
  const pl = 0.02425
  let q, r
  if (p < pl) { q = Math.sqrt(-2 * Math.log(p))
    return (((((c[0]*q+c[1])*q+c[2])*q+c[3])*q+c[4])*q+c[5]) / ((((d[0]*q+d[1])*q+d[2])*q+d[3])*q+1) }
  if (p <= 1 - pl) { q = p - 0.5; r = q * q
    return (((((a[0]*r+a[1])*r+a[2])*r+a[3])*r+a[4])*r+a[5])*q /
           (((((b[0]*r+b[1])*r+b[2])*r+b[3])*r+b[4])*r+1) }
  q = Math.sqrt(-2 * Math.log(1 - p))
  return -(((((c[0]*q+c[1])*q+c[2])*q+c[3])*q+c[4])*q+c[5]) / ((((d[0]*q+d[1])*q+d[2])*q+d[3])*q+1)
}
const K = STRATEGIES.length
const Z = zFor(1 - 0.05 / (2 * K))          // two-sided, Bonferroni over k
const CONF = (100 * (1 - 0.05 / K)).toFixed(2)

const results = []
for (const [name, target] of STRATEGIES) {
  let sum = 0, sumsq = 0
  for (let i = 0; i < ROUNDS; i++) {
    const survived = survivedFor(rnd())
    const t = Math.max(1, Math.min(target(), CAP))
    const ret = survived >= t ? Mnum[t] / 10000 : 0
    sum += ret; sumsq += ret * ret
  }
  const rtp = sum / ROUNDS
  const variance = Math.max(0, sumsq / ROUNDS - rtp * rtp)
  const se = Math.sqrt(variance / ROUNDS)
  results.push({ name, rtp, se, ci: Z * se })
}

console.log(`   strategy                                realized RTP   ${CONF}% CI      0.96 inside?`)
console.log(`   (each of the ${K} strategies is held to a ${CONF}% interval so the GATE is 95%,`)
console.log('    not 43% false-alarm -- see the note above zFor)')
let inside = 0
for (const r of results) {
  const ok = Math.abs(r.rtp - 0.96) <= r.ci || Math.abs(r.rtp - 0.96) <= 0.0005
  if (ok) inside++
  console.log(
    '   ' + r.name.padEnd(38) +
    r.rtp.toFixed(5).padStart(10) +
    ('  ±' + (r.ci * 100).toFixed(3) + ' pp').padStart(15) +
    ('   ' + (ok ? 'yes' : 'NO')).padStart(9),
  )
}

/* VARIANCE REDUCTION (the spec's remedy for a slow tail): for fixed-target
 * strategies the exact answer is analytic — P_t · M_t — so we report it beside
 * the simulation rather than burning 5 billion rounds chasing the tail. */
console.log('\n   ── variance-reduced cross-check (analytic, fixed-target) ──')
for (const t of [1, 50, 100, CAP]) {
  const exact = (R0 / Mnum[t]) * (Mnum[t] / 10000)
  const seAt = Math.sqrt(analyticVar(t) / ROUNDS)
  console.log(
    `   cash at ${String(t).padStart(3)} dots   analytic RTP ${exact.toFixed(6)}` +
    `   (a ${ROUNDS.toLocaleString('en-US')}-round sample of this strategy has SE ±${(seAt * 100).toFixed(2)} pp)`,
  )
}

check(`\n  0.96 lies inside every strategy's own ${CONF}% CI (family-wise 95%)`, () => {
  const bad = results.filter((r) => Math.abs(r.rtp - 0.96) > r.ci && Math.abs(r.rtp - 0.96) > 0.0005)
  if (bad.length) {
    throw new Error(bad.map((b) => `${b.name} = ${b.rtp.toFixed(5)} ±${(b.ci * 100).toFixed(2)}pp`).join('; '))
  }
  return `${inside}/${results.length} strategies — no strategy out-earns another`
})

console.log('\n' + (fails === 0
  ? '  RESULT: analytic RTP is EXACTLY 96.000000% at every rung of every profile,\n' +
    '          and no simulated strategy — including the bot floor — deviates.\n'
  : `  RESULT: ${fails} FAILURE(S)\n`))
process.exit(fails === 0 ? 0 : 1)
