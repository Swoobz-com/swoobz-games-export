# BUILD REPORT — Security audit fixes 1, 3, 4 (2026-08-27)

Codotty run. Branch `swoobah/mobile-p0-and-mote-discipline`, starting HEAD `8de6cd6`.
Governed by HANDOFF.md §2b "SECURITY AUDIT 2026-08-27" (findings, evidence, fix-direction).
Tim authorized findings 1, 3, 4 only. Finding 2 (seed minted in the browser) is explicitly
deferred to the RGS move and untouched. Finding 5 (`__sealedFake` grep rule) and finding 6
(unfrozen exports) are untouched — out of this pass's authorization.

**VERDICT: BUILD GREEN.** All money-adjacent gates pass; one independent-verifier assertion
(`_vero-xlround-probe.mjs` C6a) is explained below as superseded-by-improvement, not a defect.

## 1 · What changed

- `js/xlround.js` — Fix 1 (re-entrant cash-out) + Fix 3 (commitWithSeed export guard). Hash
  `09decefa2` → `14a24fff1`.
- `_qa-xl-round.mjs` — new section 15 (`15a`-`15d`) + CONTROL 8/9, `probeReentrant` /
  `probeCapReentrant` probes, EXPECTED register updated (81 total assertions, was 77).
- `_qa-xl-play.mjs` — `commitSeeded()` (crypto.getRandomValues monkeypatch) replaces the two
  direct in-page `R.commitWithSeed` calls the play harness used for deterministic seeding, since
  that surface is now guarded off any real page; new assertion `11c`. `PLANNED_CORE` 41 → 42.
- `js/xlplay.js` — **untouched** (hash identical before/after: `04cbc4282`). Audited and confirmed
  not to depend on `s.phase.kind`/`s.outcome` during the 'buster' announcement.
- `js/math.js`, `js/round.js`, `js/tables.js`, `js/entities.js`, `js/xlmath.js`, `js/boardxl.js` —
  **untouched**, verified below.
- No commit made, per instruction.

## 2 · Fix 1 — the re-entrant cash-out on the losing event

**Chosen approach: BOTH (a) settle-before-emit at the two bust call sites, AND (c) a general
re-entrancy guard inside `settle()` itself.** Not redundant — each closes a different half of the
class:

- **The reorder** (`eatDotGame`'s bust branch, `js/xlround.js` — the exploitable instance since
  `phase.kind==='game'` there — and `eatDotRunup`'s sealed-death branch, reordered too for
  consistency though it was never exploitable, since `ropeIsLive()` requires `phase.kind==='game'`
  and a sealed death fires in `'runup'`) makes the state a listener OBSERVES during the
  announcement already the true, recorded state. This is what stops a listener from being ABLE to
  hijack a decided-but-unrecorded loss into a win in the first place.
- **The guard** (`settle()`'s first line: `if (s.phase.kind !== 'runup' && s.phase.kind !==
  'game') return false;`) makes a SECOND call to `settle()`, from anywhere, on any event, present
  or future, a documented no-op. It is the backstop for call sites the reorder doesn't cover.
  Audited every `emit()` call site in the module (11 total) for the same shape; found ONE more
  the original three findings didn't name: **the 5000x cap's own forced `settle()`** in
  `eatDotGame` emits its 'dot' announcement (rope live, phase still 'game') *before* its own
  unconditional cap-settle a few lines later — without the guard, a listener that grabs during
  that 'dot' event and then lets the cap-settle run too double-credits the SAME capped payout.
  Measured directly: with only the guard removed (order intact), 909/909 forced-cap rounds at
  N=190,000 moved the balance by something other than the recorded settlement. CONTROL 9 is this
  exact mutation.
- **Why both, empirically, not just asserted:** reverting ONLY the order (leaving the guard) does
  NOT reproduce a ledger-visible defect at the buster call site — the guard alone already refuses
  the second `settle()` call, leaving one internally-consistent (if wrong-race) settlement behind.
  Reverting ONLY the guard (leaving the order fixed) never lets the buster race happen at all,
  since by the time any emit fires, phase is already `'settled'`. Only reverting **both together**
  reproduces the historically-measured signature exactly: two `settle()` calls actually execute,
  and the balance keeps a win while the final record says lost. CONTROL 8 is this combined
  mutation, and its own printed evidence at N=190,000 (`round 0: balance moved 1825000, the
  settle event said -10000000`) is the textbook shape HANDOFF's finding 1 described.
- `grabRope()` and `forfeitRound()` now **propagate `settle()`'s own return value** instead of
  hard-coding `true` — a caller must not be told a cash-out succeeded when the guard silently
  refused it.

**Consequence for subscribers, stated explicitly (asked for by the brief):** a listener now
receives the `'buster'` event with `s.phase.kind === 'settled'` and `s.outcome` already populated,
where it previously saw `'game'`/`'runup'` and `s.outcome === null`. Audited `js/xlplay.js`'s only
`'buster'` handler, `onBuster()` (js/xlplay.js:663): it reads only `evt.dot`/`evt.fake`, the
player's own drawn cell, and calls `hunterWalk(evt.dot)` — never `round.phase.kind` or
`round.outcome`. `resolveHunter()` reads only `h.__sealedFake`. **No change needed in
js/xlplay.js — confirmed by hash (unchanged) and by the full play gate passing (52/52).**

## 3 · Fix 3 — commitWithSeed / commitSyncWithSeed exported to the page

Guarded with the same `root.document` pattern as `__privateSeam`, but placed as NEW wrapper
functions (`commitWithSeedExport`/`commitSyncWithSeedExport`) exported in place of the raw ones —
**not** applied to the raw `commitWithSeed`/`commitSyncWithSeed` functions themselves, because
`commit()` (the real, unguarded, in-browser bet flow every player uses — it always mints its own
seed via `crypto.getRandomValues` and never accepts a caller-supplied one) calls `commitWithSeed`
directly by internal reference, and `commitWithSeed` calls `commitSyncWithSeed` directly when a
sync digest is installed. Guarding the raw functions would have broken the ordinary bet flow in
every browser; guarding only the exported wrapper closes the attacker surface (a page script
reaching `SwoobahXLRound.commitWithSeed` directly to seal a round on a seed searched offline)
while leaving `commit()` fully functional. Verified directly: `commit()` still works when
`document` exists on the global (module-load smoke test); `SwoobahXLRound.commitWithSeed`/
`commitSyncWithSeed` both throw `'no commit{Sync}WithSeed in a browser'` in that same context; in
plain Node (the verifier's environment, no `document`), both remain fully callable.

**The play harness's own consequence, handled:** `_qa-xl-play.mjs` used the exported
`R.commitWithSeed(st, seedBytes(n), new Uint8Array(8))` INSIDE the real Chrome page (via
`window.SwoobahXLRound`) to seed deterministic test rounds — two call sites, one inside the shared
`fresh(n, fakes)` helper used by most sections, one standalone. Since the guard now correctly
refuses that surface in any real page, both call sites were rewritten to use `commitSeeded(st, n)`,
which achieves the exact same determinism through the **public, unguarded `R.commit()`** by
monkey-patching `crypto.getRandomValues` (installed once, via Puppeteer/CDP page code with no
production equivalent — a normal remote visitor cannot inject anything before the page's own
scripts run) to hand out the chosen 32 bytes for the server-seed call and all-zero bytes for the
8-byte client-seed call — byte-for-byte what the old direct call supplied. Verified: every section
that depends on exact seed determinism (byte-identical hunter-frame comparisons, seed-specific
outcome checks) still passes unchanged; the play gate is 52/52.

## 4 · Emit-call-site audit (did I find other instances of the class?)

All 11 `emit()` call sites in `js/xlround.js` reviewed for "a public event fired while a
state-changing operation is mid-flight, before the decision is recorded":

| site | shape | verdict |
|---|---|---|
| `seal()` → `'commit'` | fires after phase is already fully set | safe |
| `maybeFakeBust()` → `'buster' fake:true` | round genuinely still live; a grab here is a legitimate early cash-out | safe (not the same shape) |
| `refillIfCleared()` → `'relight'` | round still live | safe |
| `emitDot()` → `'dot'` | round still live; a grab here is legitimate (Tim's earliest-cash-out ruling) | safe (not the same shape) |
| `eatDot()` → `'stall'` | fires before any state changed this call | safe |
| `eatDotRunup` sealed-death → `'buster' fake:false` | **reordered** (defense-in-depth; not independently exploitable) | fixed |
| `eatDotRunup` → `'rope-drop'` | phase still `'runup'`, `ropeIsLive()` false by construction | safe |
| `eatDotRunup` → `'whole'` | the moment `ropeIsLive()` FIRST turns true — a grab here is Tim's designed earliest cash-out, not an exploit | safe (verified via `15b`, ledger-clean) |
| `eatDotGame` bust → `'buster' fake:false` | **reordered — THE exploitable instance** | fixed |
| `eatDotGame` → `'dot'` (climb/tik, incl. the capping dot) | round still live for climb/tik; **the cap's own subsequent unconditional settle() was the newly-found latent double-settle** | closed by the general guard (CONTROL 9) |
| `settle()` → `'cashout'`/`'bust'` | fires only after phase is already `'settled'` | safe |

**One residual, found but out of scope, reported honestly, not silently patched:** `eatDot()`'s
own doc comment ("SYNCHRONOUS — the caller is a frame loop") makes no claim about being re-entered
from inside its own emitted `'dot'` event. Testing a listener that calls `eatDot()` reentrant on
*every* `'dot'` tick (not just announcement events) surfaces a **duplicate `'whole'` announcement**
from two stacked `eatDotRunup` frames sharing `s.runupRung` — a nested reentrant call can push
`runupRung` to `RUNUP_RUNGS` during the emit, and the outer, resuming frame's own (pre-emit-computed)
check of the same shared field then ALSO fires the whole-transition a second time. It never
produced a ledger mismatch in testing (money-safe either way — confirmed at N=190,000 via the
comprehensive `13a` reconciliation) — only a presentation-layer double `'whole'` event. **Not
authorized for this pass**: closing it would mean moving where post-emit state is re-read inside
`eatDotRunup`/`eatDotGame`, which risks moving dot-consumption order — explicitly forbidden by the
brief ("no draw order may move"). Flagged for a future, separately-scoped pass. This is why the
gate work's main probe (`15a`/`15b`) deliberately does NOT include a "call `eatDot()` on every
ordinary `'dot'` tick" adversary — it targets the announcement moment specifically (buster/whole),
which is the shape Fix 1 actually addresses, and avoids conflating this separate, non-money,
out-of-scope observation with the security fix under test.

## 5 · Gate work

New section 15 in `_qa-xl-round.mjs` (`15a`-`15d`), new probes `probeReentrant`/
`probeCapReentrant`, new CONTROLs 8/9 (`10h`/`10i`).

**The assertion** (`15a`): a listener subscribed to the round drives it undisturbed to the FIRST
`'buster'` event, then tries every public mutator — `grabRope`, `eatDot`, `eatPowerPellet`,
`newRound`, `forfeitRound` — exactly once, depth-guarded against chasing its own echoes (a refused
`grabRope()` emits `'rope-not-live'`, which the same listener is also subscribed to). Asserted
strictly on the LEDGER — the balance the round actually moved — captured from the `'cashout'`/
`'bust'` event itself at the instant it fires, never read back off `st.outcome` afterward, because
one of the arsenal's own mutators (`newRound`) legitimately nulls `st.outcome` the moment the round
is `'settled'`, and reading it post-hoc would silently skip every round the arsenal's own reset
touched. `15b` repeats it at the `'whole'` event (the legitimate earliest cash-out — proves the fix
didn't over-refuse). `15c` repeats it at the 5000x cap, forced via a direct field write to `st.rung`
(plain object in Node, not a privacy bypass) since reaching rung 2438 randomly is a vanishing
probability. `15d` proves the Fix-3 export guard in Node (both directions: guarded functions throw
in a `{document:{}}` global, `commit()` still works there).

**MUST-FAIL CONTROL, quoted red line (N=190,000):**
```
PASS  10h CONTROL 8: restoring the old buster-before-settle order AND removing settle()'s
      re-entrancy guard turns section 15 red
      2410 of 2529 re-entrant rounds moved the balance by something other than the settlement
      they recorded   round 0: balance moved 1825000, the settle event said -10000000
      (phaseAtSettle=bet-entry, won=false)
PASS  10i CONTROL 9: removing ONLY settle()'s re-entrancy guard turns section 15 red at the
      5000x cap
      909 of 909 forced-cap rounds moved the balance by something other than the settlement
      they recorded, of 909 reaching the capping dot   round 0: balance moved 99990000000,
      the settle event said 49990000000 (cappedOut=true)
```
Verified the control actually injects (both `control()` calls throw "the control could not be
injected" on any anchor mismatch — neither did). **Re-ran every existing control afterward**
(10a-10g unchanged, still green) — `10z` now checks 9/9, was 7/7.

## 6 · Acceptance — quoted

**1. `node _qa-xl-round.mjs 190000`** (ran ~9 min, forced N):
```
============ 15 . THE RE-ENTRANT CASH-OUT (SECURITY AUDIT 2026-08-27) ============
  PASS  15a ... 2,531 Busters caught (101 run-up deaths, 2,430 in-game busts — the exploitable
        call site) of 2,531 settled rounds, 0 ledger mismatches
  PASS  15b ... 733 grabbed exactly at 1.00x, of 760 settled, 0 ledger mismatches
  PASS  15c ... 901 rounds forced to the capping dot, 902 settled, 0 ledger mismatches
  PASS  15d ... commitWithSeed threw "swoobah-xlround: no commitWithSeed in a browser",
        commitSyncWithSeed threw "swoobah-xlround: no commitSyncWithSeed in a browser" ...
        browserish commit() still worked, phase runup
  PASS  13a THE LEDGER: on all 6,228,549 rounds this file settled, the balance moved by
        exactly payout - wager   0 rounds where the money and the record disagreed
  PASS  10z all nine controls went red   9/9 red, 9/9 ran

  81 of 81 assertions ran

  all green
```

**2. `node _qa-xl-money.mjs 300000`**: `all green` — 14/14 strategies at 96%, 4 sim controls +
3b + 8 selfCheck controls = 13/13 mutations, all as before (this pass touches nothing in
`js/xlmath.js`).

**3. `node _qa-xl-play.mjs`**: `52 of 52 assertions ran / 52 passed · 0 failed · 189.0s`. All 10
must-fail controls (`101`-`1010`) red as required, including the pre-existing ones unrelated to
this fix (byte-identical hunter frames, appendix, meter). New `11c` green.

**4. `node _vero-xlround-probe.mjs`**: **30 of 31 green.** The one failure, `C6a`, is explained in
§7 below — a now-superseded regression check, not a defect in this build.

**5. Mutation sweep** (`output/vero-xlround/regen.mjs` then `sweep.mjs 2000`):
```
THE BASELINE FIRST — the unmutated tree at N = 2,000
baseline exit 1, 81/81 assertions ran, red set: 5e, 8c, 9b   (the known CI-width-only reds below
                                                                the forced 190k N — expected)
...
19 caught by a real assertion · 1 known-equivalent (nothing to catch) · 0 MISSED, of 20
```
Exactly the run-book's expectation (19/1/0). M13, M18, M20 (the double-settle-shaped mutants) are
now ALSO caught by the new `15abc`/`15b`/`15c` assertions in addition to their pre-existing
catchers — added redundant coverage from the same family of tests, not a coincidence.

**6. Byte-identity proof** — replayed 4 fixed `(serverSeed, clientSeed)` pairs through the
pre-fix module (`git show HEAD:swoobah-man/js/xlround.js`, HEAD=`8de6cd6`) and the post-fix
module, covering a run-up death, a mid-ladder grab, a deep ride, and a grab at exactly 1.00x:
```
--- A: dies in run-up (seed 3) ---           PRE/POST traceHash a0ba729f05b6a16c  MATCH: true
--- B: rides to rung 60, grabs ---            PRE/POST traceHash 1e6f8a3909b4c1f3  MATCH: true
--- C: rides to a deep bust/high rung ---     PRE/POST traceHash 8c84a20d48ee41f7  MATCH: true
--- D: grabs at exactly 1.00x (rung 0) ---    PRE/POST traceHash 06c59b0d761ef479  MATCH: true
ALL 4 CASES BYTE-IDENTICAL — the math did not move.
```
Same death dot, same rope cell, same per-dot rung/verb trace (hashed), same outcome record, in
every case. The ordering/guard fix touched no money.

**7. `git hash-object`**:
```
math.js      1ac89c85aaaabc36634d10a59049e1f4a40ca465   UNCHANGED
round.js     ef1de09a7e443ad21e000798c5dd85ad91935038   UNCHANGED
tables.js    adf5f71c5827a043444280fbcaf63dfe7b2ccb51   UNCHANGED
entities.js  093c2fdae4cc312506636c149edba8fa4b8691cd   UNCHANGED
xlmath.js    4e5b626e969811acd212b1d825dc50674362181a   UNCHANGED
boardxl.js   f28c0d77d8efef246fcbe338623d8e7bdcf798d4   UNCHANGED

xlround.js   09decefa237aa03c6dbcf2be4f7e40e23d0f70cc -> 14a24fff184b3ee71a0fc57eae5d14842186c20d
xlplay.js    04cbc4282bf6aabc0c070a2ff80870806589c8ee -> 04cbc4282bf6aabc0c070a2ff80870806589c8ee
             (UNCHANGED — audited, no edit needed; see §2's consequence-for-subscribers note)
```

## 7 · The one probe failure — C6a, explained

`_vero-xlround-probe.mjs`'s `C6a` ("the DOUBLE-SETTLE half of the claim by the maker is
CONFIRMED") builds a MUTANT with `ropeIsLive` weakened to `s.rope.dropped` alone (the historical
"dropped-only" edit from session 22's dot-10-trap analysis), then calls the mutant's `grabRope()`
**twice directly** on the same already-settled state to prove that, under that weakened
`ropeIsLive`, a second grab used to ALSO double-settle (because before this pass, `settle()` had
no guard of its own — only `ropeIsLive`'s `phase.kind==='game'` term stood between a stale
definition and a double payout). **With this pass's `settle()` re-entrancy guard now in place,**
the second direct `grabRope()` call on that SAME weakened-`ropeIsLive` mutant is refused by
`settle()`'s own phase check regardless of what `ropeIsLive` says — so `C6a`'s claim ("dropped-only
alone causes a double settle") is no longer true, and its own printed evidence confirms the
mechanism precisely: `[dropped-only] 300/300 dot-10 grabs accepted, 0 paid under the stake, 0
rounds settled TWICE, extra credit 0 lamports`. This is the intended, correct consequence of
"close the class, not just the instance" — the guard now closes this OLDER, adjacent latent risk
too (a future weakening of `ropeIsLive` alone can no longer reopen a double settle), which is
strictly safer than before, not a regression.

**Not edited.** `_vero-xlround-probe.mjs` explicitly "transcribes expectations from
docs/SPEC-XL-ROUND.md BY HAND, never off the module — keep it that way" (HANDOFF's own law, and
the reason spec-drift was ever caught). `C6a` is a regression-confirmation check about a specific
historical mutant's behavior, not a spec-derived contract test, and this build is not authorized
to adapt the independent verifier's own artifact to match a module it just changed — that would be
the module grading its own exam. **Flagged for whoever owns that file next** (verotty / a fairness
QA pass): the honest fix is either (a) retitle/re-scope `C6a` to state what it now actually proves
("the guard makes even a weakened `ropeIsLive` safe"), or (b) add a companion assertion
documenting the NEW behavior explicitly, leaving the original as a dated historical record. Not
applied here.

## 8 · Snapshot

No `snapshot.mjs` helper exists in this project (that convention is from the generic slot-R&D
framework template; `swoobah-man` is a standalone Original with its own `_qa-*`/`_vero-*` gate
suite and no `frameworks/` scaffold). The equivalent evidence for this run is §6 above (every gate,
quoted) plus this file, committed to disk (not to git, per instruction: **no commit made**).

## 9 · Fix 4 — the legacy page (`js/round.js`) — OPTIONS, NOT APPLIED

See the full options-with-costs writeup in the chat response (final message of this run). No edit
made to `js/round.js` or `js/game.js`. `round.js` hash confirmed unchanged above.

## 10 · VERDICT

**BUILD GREEN.** Compiles/loads clean (module selfCheck green throughout every gate run).
Determinism preserved and proven byte-identical on 4 fixed seeds. All money-adjacent gates green
at full scale (190,000 / 300,000 rounds). The one non-green line (`_vero-xlround-probe.mjs` C6a)
is an independent-verifier assertion made stale by a genuine safety improvement, not a defect —
explained in full above, not silently patched. Finding 4 (`js/round.js`) is analysis-only per
instruction, with a concrete (unapplied) minimal diff proposed in the chat response. Nothing about
the ladder, step, tik, buster rate, RTP, or draw order moved — proven by the byte-identity replay
and by the six protected files' unchanged hashes.
