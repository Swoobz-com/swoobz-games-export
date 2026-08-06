# 00 — Framework Audit (Swoobah Man)

**Status:** complete, awaiting go/no-go on §10 (proposed layout).
**Date:** 2026-08-05.
**Scope:** what Swoobah Man should be built *in*, what it can reuse verbatim, and what does not
exist yet and must be built or supplied.

---

## 1. What was read

| Codebase | Path | Verdict |
|---|---|---|
| **Swoobz Originals** (pulse, vault, assay, oo_fisher, oo_rei, vending) | `swoobz-games-export/originals/` | **The framework. Build here.** |
| **Maze Runner / TRAP CASTLE** | `swoobz-games-export/maze-runner/` | Not the chassis, but the **closest existing math + RG precedent**. Mine it. |
| `slot-framework-template` | `~/slot-framework-template` | Phaser 3 slot prototype. **Not applicable** — see §1.1. |
| `duel-slot-framework` | `~/duel-slot-framework` | Older sibling of the above. Not applicable. |
| `animeslot` | `~/animeslot` | Older sibling of the above. Not applicable. |

### 1.1 Why the three prompt-named repos are out

The prompt pointed at `~/slot-framework-template`, `~/duel-slot-framework` and `~/animeslot`. All
three are the **same Phaser 3 + TypeScript reel-slot prototype** at different ages. They are the
wrong host for Swoobah Man on every axis that matters, and Tim confirmed this mid-audit ("check the
originals … pulse, vault and other games have the correct UI"):

- **No server, no wallet, no session, no network layer at all.** A grep for
  `fetch|axios|WebSocket|/api/|POST` across `slot-framework-template/src` returns **one** hit, and
  it is a comment about positioning a `div`. `SlotMachine` (`src/engine/machine.ts`) owns
  `balance` as a local field.
- **RNG is explicitly disclaimed.** `src/engine/rng.ts:5` — *"NOT cryptographically certified —
  swap for a certified RNG before any real-money use."* Mulberry32, seeded from
  `Math.random() ^ Date.now()`.
- **The repo disclaims the product category.** `CLAUDE.md:137` — *"This is a game, not a gambling
  product. RTP/odds … are placeholders."*
- **Wrong render + UI stack.** Phaser 3 canvas game with a bespoke cockpit UI. It shares no
  component, token, font or layout language with swoobz.com.

They stay useful as **reference for one thing only**: the `src/presentation/` layer
(`timing.ts`, `VariantPicker.ts`, `PerfBudget.ts`) is a well-factored, RG-C5-clean tiered-choreography
engine, and its `PerfBudget` 60fps degradation ladder is a good model for §12's "60 fps on a
mid-range phone". Do not import it; read it.

---

## 2. Swoobz Originals — layout, tooling, conventions

### 2.1 Directory layout

```
swoobz-games-export/
  AGENTS.md            framework map (authoritative — read alongside this doc)
  HANDOFF.md           session state
  originals/           ← the git repo boundary lives HERE (repo root is not a git repo)
    _shared/
      audio/           NO-OP SHIM (API surface only)
      BetConsole/      REAL — the one shared UI primitive
      onboarding/      SHIM (returns null) + per-game tutorial data
    assay/  pulse/  vault/  oo_fisher/  oo_rei/  vending/
  assay-run/  pulse-run/  vault-run/  oo-fisher-run/  oo-rei-run/  vending-run/
  maze-runner/         zero-build vanilla JS game (separate lineage)
```

A game is `originals/<game>/`; its runnable app is a sibling Vite harness `<game>-run/` that
imports the Experience directly. No build step between them.

### 2.2 Build tooling

| Concern | Value |
|---|---|
| Bundler / dev server | **Vite 5.4** (`@vitejs/plugin-react`), one config per `<game>-run/` |
| Framework | **React 18.3**, `'use client'` pragma at the top of UI files (Next.js-ready) |
| Language | **TypeScript 5.9**, ESM (`"type": "module"`) |
| Test runner | **Vitest 2.x**, `environment: 'node'` |
| Lint | **None.** No eslint/prettier config exists anywhere in this export. |
| Typecheck | `tsc --noEmit` — **only `assay-run` wires it** (`typecheck` + `test` scripts) |
| E2E / QA | ad-hoc `puppeteer-core` driver scripts dropped in `<game>-run/` |

`tsconfig` (from `assay-run`, the only complete one): `target ES2020`, `module ESNext`,
`moduleResolution: bundler`, `jsx: react-jsx`, and **`strict` + `noUnusedLocals` +
`noUnusedParameters` + `noFallthroughCasesInSwitch`** all on. `include` reaches into the sibling
game folder (`["src", "../originals/assay"]`).

**Gap to close for Swoobah Man:** only assay wires typecheck+vitest. A certifiable game cannot be
the second-loosest harness in the repo — `swoobah-run` must wire `typecheck`, `test`, and a lint
config (there is no repo precedent to inherit, so this is a net-new addition).

### 2.3 The four-file quartet (the convention to match exactly)

| Role | File | Contract |
|---|---|---|
| Money engine | `<game>Math.ts` | pure BigInt fns + **load-time drift self-check that throws** |
| State machine | `<game>Provider.ts` | `<Game>Phase`, `<Game>Outcome`, `<Game>State`, `<Game>HistoryRow`, `<Game>Controller`, `use<Game>Controller()` |
| Sound | `<game>Audio.ts` | **zero-parameter** `play*(): void`, module-const `HZ/VOL/MS` |
| UI / skin | `<Game>Experience.tsx` (+ `<Game>*Canvas.tsx`) | `export function <Game>Experience(): ReactElement` — **zero props** |
| Tests | `<game>Math.test.ts`, `<game>Provider.test.tsx` | vitest |

camelCase for logic modules, PascalCase for TSX. There is **no shared base class or interface** —
the quartet is a convention, replicated per game. The only shared *typed* contract in the whole
export is `BetConsoleTheme` / `BetConsoleProps`.

### 2.4 Module boundaries, error handling, logging

- **Boundary:** math modules are pure (no React, no DOM, no `crypto`); the provider owns state,
  the seed derivation (`crypto.subtle`) and settlement; the Experience owns pixels only.
- **Errors: fail-closed by policy.** Out-of-band inputs `throw` rather than clamp or guess —
  `assayMath.ts:146`, `vaultMath.ts:119` (`unrecognized mode` throws rather than defaulting).
- **Drift gates:** every math module calls `mirrorRoundtripCheck()` **at module load** and throws
  on constant drift. This is release-blocking by design and is the single best convention in the
  codebase — Swoobah Man inherits it directly.
- **Logging:** effectively none. No logger, no telemetry, no structured events. For a certifiable
  product this is a gap (see §9).

---

## 3. The RGS / server contract — **the blocking finding**

> **There is no RGS. There is no server. There is no wallet.**

This is not a shortcoming of one game; it is the shape of the whole export, and `AGENTS.md` says so
plainly (§6.1): *"Wager / balance / RNG … are internal mock state in each provider
(`makeInitialState`, e.g. `INITIAL_BALANCE = 1_000_000_000n`), **not injected**. A real host must
supply real balances, wagers, and settlement."*

Concretely, per the Swoobah Man spec's §4 requirements:

| Spec §4 requirement | Status in the framework |
|---|---|
| `POST /bet` accepted server-side | ✘ Does not exist. Round starts in a React `useCallback`. |
| Outcome resolved **before** any pixel moves | ✔ **Pattern exists.** Pulse pre-resolves `crashBps` at round start; assay pre-resolves the whole bomb bitmap at commit. The client is already a reveal of a decided number. |
| Server-side persistence of `(roundId, u, bustRung, hashes, stake)` | ✘ Nothing is persisted anywhere. |
| Monotonic `nonce` per (serverSeed, clientSeed) | ✘ No nonce concept. `roundId` is an in-memory counter. |
| `SHA256(serverSeed)` published **before** the bet | ⚠ **Partially.** The hash is computed and shown, but the seed is generated **client-side at round start** (`crypto.getRandomValues(new Uint8Array(32))` — `pulseProvider.ts:344`, `vendingProvider.ts:228`). A commitment the client mints for itself is a UX demo of provable fairness, not provable fairness. |
| Player-settable `clientSeed` | ✘ Pulse has a `clientSeed`, but it is `crypto.getRandomValues` — the player cannot set it (`pulseProvider.ts:605`). |
| Seed rotation + reveal | ✘ Not implemented. |
| Standalone public verifier page | ✘ Does not exist. In-game Glass Box re-derivation does (`pulseProvider.ts:748` verify fn) — good bones, wrong deployment shape. |
| Round recovery on disconnect | ✘ No persistence ⇒ no recovery. State is React state; a refresh is a new session. |
| Session / wallet handling | ✘ `INITIAL_BALANCE = 1_000_000_000n` in `makeInitialState`. Progression counters persist to `localStorage`, money does not persist at all. |

**The one first-class seam that does exist** is `oo_fisher/onChainOoFisherProvider.ts` — an injected
`OnChainSubmissionSink { submit(payload): Promise<{signature, error}> }` that wraps the mock
controller, emits a payload at each state transition, and is feature-flagged at module load. That is
the correct shape to follow, and it is the only one in the repo.

**Consequence for §13.** The spec says to stop and ask if *"the framework audit shows the existing
RGS cannot support a pre-resolved multi-rung round."* The honest answer is narrower and worse: the
framework has **no RGS to evaluate**. The *client-side* architecture supports a pre-resolved
multi-rung round very naturally — that is precisely what vault and assay already are. What is
missing is the entire server half. See §9 for the decision this forces.

---

## 4. The math layer — three precedents, one of which is Swoobah Man's theorem

### 4.1 `assayMath.ts` — the pattern to copy

Abyss Line is the closest structural match and is **already the Swoobah Man formula**:

```
T(L)_bps = floor( TARGET_RTP_BPS · Sden / Snum )      ← this is M(n) = R / P_n
S(L) = Snum/Sden = ∏(safe−i)/(196−i)                  ← this is P_n
```

It ships everything the Swoobah Man spec asks for in §3.4 and §10:

- **Exact BigInt rationals.** `survivalRational()` returns `{num, den}`; no float touches the
  payout path.
- **A single final floor**, with the reasoning written out (`assayMath.ts:32-51`) — and an explicit
  warning that vault's per-step floor *"compounds the truncation geometrically and craters RTP"*
  in a forced-completion game.
- **Frozen golden vectors** per tier, asserted against the runtime ladder.
- **A load-time RTP-band gate**: every playable `L` must land in `[9600, 9700]` bps or the module
  throws.
- **A standalone Monte-Carlo harness**, `assaySim.mjs`.
- Flat RTP across all difficulty tiers by construction — bomb density sets *volatility only*.

### 4.2 `maze-runner/js/math.js` — the martingale, already shipped

TRAP CASTLE's Glass Bridge mode is **the Swoobah Man theorem in production**, in Tim's own words
(`maze-runner/README.md`): *"each safe step multiplies your running multiplier by 1 ÷ (the real odds
you just beat) … Every step is individually EV-neutral (q · 1/q = 1), so no strategy out-earns
another."* `pioneerFactor(freshTotal, bombCount) = freshTotal / safe`, RTP folded in once at
cash-out, with a load-time self-check asserting `|q · factor − 1| < 1e-9`.

Two things to carry forward and one to fix:

- ✔ The **EV-neutral-step self-check** is exactly the §10 test #3 (`p_{n+1}·M(n+1) == M(n)`).
- ✔ `rg.js` is the most production-shaped RG surface in the estate (see §6).
- ✘ **It accumulates the multiplier in a float** (`pioneerFactor` returns a `number`, `rawFactor`
  compounds, then `Math.floor(RTP_BPS * rawFactor)`). Swoobah Man §3.4 forbids this. assay's
  exact-rational approach supersedes it.

### 4.3 `pulseMath.ts` — the crash module, and a mechanic Swoobah Man must **not** inherit

The spec's §1.4 says to extend an existing ladder/crash module rather than adding a second one.
`pulseMath.ts` is that module: `deriveCrashBps()` is an inverse-CDF over a 32-byte outcome word,
bit-identical to the on-chain Rust, with a house-edge constant and cap/floor clamps.

**However — Pulse contains an explicit skill-EV mechanic that is fatal to Swoobah Man's invariant:**

```ts
// pulseMath.ts:377
export function perfectHitBonusBps(multiplierBps: bigint): bigint
// cash out within ±2.00% of 1.50×/2×/3×/5×/10×/20× → payout × 1.05–1.15
```

This pays the player *more* for a well-timed cash-out. It is EV-positive, strategy-dependent, and
baked into `payoutLamports` (`pulseProvider.ts:68`). Swoobah Man's §3.1 martingale and §13 stop
condition (*"anything in the design makes player skill move EV, even slightly"*) forbid it
categorically. **Swoobah Man must not import, extend or imitate this function.** I am flagging it
here rather than acting on it — whether Pulse's own published RTP accounts for it is a separate
question for Pulse's owner, and out of scope for this build.

### 4.4 The one real math question this audit raises

assay's `T(L) = floor(R · Sden/Snum)` is a **single house-favored floor**, which costs `< 1 bp` and
is correct for a *forced-completion* game where the player has no stopping choice.

Swoobah Man is **cash-out-anytime**. Under a floor, each rung's realized EV is
`P_n · floor(R/P_n) ≤ R`, and the size of that deficit **varies by rung**. That makes realized RTP
weakly strategy-dependent at the sub-basis-point level — which collides with the spec's
"identical under every possible player strategy … even 0.0001" language, and with the §10 test #2
demand that `P_n · M(n) == 0.96` **exactly** for all n.

This is resolvable and it is a design decision, not a defect. Options, with a recommendation:

1. **Choose `P_n` so the division is exact** — pick rung survival probabilities on a fixed
   denominator (e.g. `1e9`) such that `R·Sden/Snum` is an integer at every rung. `P_n · M(n) == R`
   then holds exactly and test #2 passes as written. **This is my recommendation.**
2. Keep the floor and publish "≥ 96.00% at every rung, exactly 96.00% analytically, with a
   documented house-favored truncation of < 1 bp." Honest and certifiable, but it does not satisfy
   the spec as literally written.

I have not chosen. It is question 1 in §11.

---

## 5. The client render layer

- **Renderer:** React 18 DOM for chrome + **Canvas2D** for the mechanic layer
  (`VaultGridCanvas.tsx`, `PulseCurveCanvas.tsx`, `AssayGridCanvas.tsx`). No Pixi, no game engine.
  oo_fisher is the exception (`three` + `@react-three/fiber`).
- **Canvas discipline** (from the skills + the code): `requestAnimationFrame` lifecycle, refs not
  state for per-frame values, React state changes only at discrete UI moments.
- **Assets:** bundler-URL imports (`import bgUrl from './assets/x.svg'`) or `used-assets/**` served
  from `public/`, with a per-game `MANIFEST.md` recording provenance and licence.
- **Audio:** `_shared/audio` is a **no-op shim** — `isSampleLoaded()` returns `false`, forcing each
  game's built-in **WebAudio synth fallback**. Sampled `.ogg` files serve but do not play. For
  Swoobah Man this is actually *convenient*: §8 demands original WSG-style synthesis, which is a
  synth path, not a sample path. We can build it correctly and never touch the shim.
- **State machine:** `Phase` is a discriminated union (`{kind:'lobby'} | {kind:'bet-entry'} |
  {kind:'round-active'} | {kind:'settling'} | {kind:'settled', outcome}`).
- **i18n:** none. Copy is inline English string constants (`vaultCopy.ts` is the only extracted
  copy module). A Dutch string leak has been caught by QA before.
- **Fonts / tokens:** Geist + Geist Mono, `--font-family-body` / `--font-family-mono` CSS vars, a
  4–6 token palette per game, cyan accent economy.

---

## 6. Reuse map — what §1.3 of the spec asks for vs what exists

| Spec asks to reuse | Exists? | Where |
|---|---|---|
| Bet panel | ✔ **Yes, real** | `_shared/BetConsole/BetConsole.tsx` — wager stepper, presets, **live "TO WIN"**, one dominant CTA, WCAG touch targets. Directly serves Swoobah Man's §9 HUD. |
| Responsible gaming | ✔ **Two, both good** | `maze-runner/js/rg.js` — RG-C8 `postMessage` seam to the platform shell (reality-check, forced-idle, self-exclusion, origin allowlist, **never accepts money/odds over the channel**). Plus `PulseSafetyPanel.tsx` — in-game React panel (reality check, session cap, reduce-motion, take-a-break). |
| History / replay UI | ⚠ Partial | `PulseHistoryRow[]` capped at 20, in memory. Glass Box receipt re-derives one round. No persistent history, no replay. |
| Provably-fair panel | ⚠ Partial | Live commitment readout + in-game verify fn. No player-settable seed, no rotation, no standalone verifier. |
| Autoplay | ⚠ Deliberately constrained | Pulse has `autoCashoutBps` (an auto-cash-out target — exactly what §5.5 wants). But an "auto-repeat rounds" request was **refused** on this codebase and redirected to a manual-confirm preset (`HANDOFF.md` §5e). Swoobah Man's §5.5 "auto-collect pilot mode" must be designed against that precedent. |
| Wallet / session / RGS transport | ✘ **None** | §3. |
| Onboarding | ⚠ Shim | `_shared/onboarding` returns `null`; per-game tutorial *data* exists. |

Also worth taking, not on the spec's list:

- **The load-time `mirrorRoundtripCheck()` drift gate** — non-negotiable, copy it.
- **The Glass Box receipt** — settlement re-derives the payout client-side from the same math
  functions, so drift breaks verification, not just a test.
- **`PerfBudget.ts`** (from `slot-framework-template`) as a model for the 60fps gate.

---

## 7. What Swoobah Man needs that does not exist anywhere

1. **A server.** Bet acceptance, round pre-resolution, persistence, recovery, seed custody.
2. **A real PF commitment scheme** — server-held seed, published hash *before* the bet, player-set
   `clientSeed`, persisted monotonic `nonce`, rotation with reveal.
3. **A standalone public verifier** (`tools/verifier/`).
4. **A tile-grid maze engine** — nothing in the estate is a real-time maze-chase. Maze Runner is a
   turn-based tile game on a serpentine board; it shares the *money model*, not the *engine*.
   Cornering, 60.606 Hz fixed-timestep, tile-based collision, the greedy hunter AI, the speed
   tables — all net-new.
5. **A WSG-style audio synth** (`PeriodicWave` from 32-point 4-bit tables, 16.5 ms stepped
   parameter automation). `assayAudio.ts` is the closest WebAudio precedent but it is not a
   wavetable engine.
6. **The static no-adaptivity check** (§10 test #12) — grep the engine for reads of session P&L
   inside outcome resolution, failing the build on a hit. No such gate exists.
7. **A ≥100M-round Monte-Carlo harness with CI reporting.** `assaySim.mjs` is the template but is
   not built for that scale.
8. **Lint config + a repo-wide gate.** None exists.

---

## 8. Risks worth naming now

| Risk | Why it matters |
|---|---|
| **No server = no certifiable product** | Everything in §4 (predetermined outcome, RTS 7A/7B compliance, PF) presumes server authority. A client-authoritative build cannot be submitted to a lab regardless of how good the math is. |
| **Pulse's `perfectHitBonusBps` precedent** | A skill-EV mechanic already ships in this line. If Swoobah Man is expected to feel like a sibling, someone will ask for one. The answer must be no, in writing, in the cert pack. |
| **Floor vs exact-rational (§4.4)** | Decided now = cheap. Decided after the ladder is frozen and golden vectors are cut = expensive. |
| **`VaultExperience.tsx` is 341 KB / ~8k lines** | The Experience layer in this framework accretes. Swoobah Man's engine must live in `engine/` modules, not in the Experience, or it will not be testable. |
| **No git at repo root** | `originals/` is the only git repo. A UI-overhaul thread already lost work to a lossy reconstruction because of this (`HANDOFF.md` §5b step 3). Swoobah Man's code must land inside `originals/` or git must be initialised at root first. |

---

## 9. The §13 stop-and-ask, stated plainly

The spec's stop condition fires. Restated precisely:

> The framework does not have an RGS that cannot support a pre-resolved multi-rung round. It has
> **no RGS at all.** The client architecture supports pre-resolution natively; the server half —
> bet acceptance, outcome persistence, seed custody, recovery, wallet — does not exist in any form
> in this export, for any game.

Three ways forward, and they change what gets built:

- **A — Client-first, server-seam-ready (recommended).** Build the complete game against a
  `SwoobahSink` DI boundary modelled on `onChainOoFisherProvider.ts`, with a local mock
  implementation. Every payload the real RGS will need is emitted and shaped from day one; the
  math, engine, art, audio, UI and cert-pack math sections are all real and final. Ships as a
  fully playable, fully verified game whose settlement is mocked, and becomes real money the day
  a sink is implemented. Nothing is thrown away.
- **B — Build the server too.** Node service: bet endpoint, seed custody, nonce persistence,
  round store, recovery, verifier. Materially larger scope than the prompt describes, and it needs
  answers about swoobz.com's actual wallet/auth/DB before a line is written.
- **C — swoobz.com already has an RGS I have not been shown.** Entirely possible — this is an
  *export*. If so, point me at it and the audit's §3 changes completely.

**I have not started implementation.** Per §11 step 1, this is the stop.

---

## 10. Proposed file layout

The spec's proposed tree (`games/swoobah-man/…`) does not match the framework. Reconciled to the
convention (§2.3), so the game reads as a sibling of pulse/vault/assay:

```
docs/
  00-framework-audit.md          ← this file
  01-ip-clearance.md
  02-palette.md
  03-game-design.md
  04-math-model.md
  05-provably-fair.md
  10-certification/

originals/swoobah/               ← inside the git boundary
  swoobahMath.ts                 ladder, profiles, exact rationals, golden vectors,
                                 mirrorRoundtripCheck() at module load
  swoobahMath.test.ts            per-rung, martingale, cap, no-clipping
  swoobahLadder.ts               the frozen P_n / M(n) tables + the 4 volatility profiles
  swoobahPf.ts                   HMAC byte stream, uniform_float, resolve_round (pure)
  swoobahProvider.ts             SwoobahPhase/Outcome/State/HistoryRow/Controller,
                                 useSwoobahController()
  swoobahSink.ts                 the DI seam (mock + real), modelled on onChainOoFisherProvider
  swoobahProvider.test.tsx
  engine/                        pure, no React, no DOM — unit-testable
    loop.ts                      fixed-timestep accumulator @ 60.60606 Hz
    maze.ts                      tile grid, 3 layouts, tunnels, reachability validation
    player.ts                    movement + cornering
    hunters.ts                   the §7 greedy AI, wave table, house release
    collision.ts                 tile-based, pass-through quirk
    tables.ts                    §7.2 speed table, §7.3 timings — verbatim, as data
    *.test.ts
  render/
    SwoobahMazeCanvas.tsx        Canvas2D, 224×288 logical, integer-scaled
    palette.ts  tiles.ts  sprites.ts  crt.ts
  audio/
    swoobahAudio.ts              zero-param play*(), module-const timings (RG-C5)
    wsg.ts                       32-point 4-bit PeriodicWave engine
    tables.ts  cues.ts
  SwoobahExperience.tsx          zero props; consumes _shared/BetConsole
  SwoobahPaytable.tsx  SwoobahPfPanel.tsx  SwoobahSafetyPanel.tsx
  sim/
    swoobahSim.mjs               Monte-Carlo, strategy-invariance suite, ≥100M harness
  assets/  used-assets/

swoobah-run/                     Vite harness — port 5183 (free: 5180/5182/5185/5281/5283 taken)
  wires dev + build + typecheck + test + lint

tools/verifier/                  standalone public PF verifier
```

---

## 11. Open questions — answers change the build

1. **§4.4 — exact-rational `P_n`, or accept a `< 1 bp` house-favored floor?** I recommend
   exact-rational so `P_n · M(n) == R` holds exactly and §10 test #2 passes as written.
2. **§9 — path A, B or C?** I recommend **A**. Nothing built under A is wasted under B.
3. **Does swoobz.com have an existing RGS / wallet / auth I have not been shown?** (This is C.)
4. **Naming.** Every game in the line has a two-word evocative name (Abyss Line, Rug or Riches,
   Rich Fisherman). "Swoobah Man" pairs a `-MAN` suffix with the protagonist — §2 flags exactly
   that pairing as the thing to avoid *when combined with a round yellow disc*. It is defensible
   with an original silhouette, but it is the single most quotable line in a cease-and-desist.
   Worth a decision before art starts.
5. **Brand palette.** §6.2 says to pull base hues from the swoobz.com brand palette. The tokens in
   this export are per-game (`BetConsoleTheme`, 4–6 hex each), not a brand-level palette. Is there
   a canonical swoobz.com palette, or do I propose one and show swatches (§6.2's fallback)?

---

## 12. Recommendation

Build in **Swoobz Originals**, as `originals/swoobah/` + `swoobah-run/`, following the four-file
quartet. Take the math discipline from `assayMath.ts`, the martingale self-check from
`maze-runner/js/math.js`, the DI seam from `onChainOoFisherProvider.ts`, the bet surface from
`_shared/BetConsole`, and the RG seam from `maze-runner/js/rg.js`. Explicitly do **not** take
`perfectHitBonusBps` from Pulse, and do **not** take anything from the Phaser repos.

Awaiting go on §9, §10 and the five questions in §11 before writing code.
