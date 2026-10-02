# AUDIO-SPEC r1 — diff-only second opinion (Fable 5.1), 2026-10-02

VERDICT: DISAGREE

Read only `C:\Users\Erstr\OneDrive\Bureaublad\swoobz-games-export\swoobz-games-export\streetfighter\audio\AUDIO-SPEC.md`. No repo, no gates.

**Findings, ranked**

**1. HIGH — A5 row 1 / clipClash row / G1 "Block parry = max(0, c0−90)": swing/exert/parry offsets use raw clip ms, contacts use clip ms ÷ CLIP_RATE.**
A2 defines `nominal_i = contacts[i]/CLIP_RATE`; A3.4 uses `c0/CLIP_RATE − 25`; but A5 puts swing at `c0−60`, exert at `c0−250`, parry at `c0−90`, and in the clash row `c0_k − 60` sits beside `c0_k/CLIP_RATE` in the same cell. Concrete: ir37 `special` c0 = 250 → contact at 125 ms real, swing at 190 ms → whoosh peaks 65 ms *after* the impact; thorn strike c0 = 1396 → contact 698, swing 1336. The G1 test pins the undivided form, so the test would lock the defect in. Fix: define all leads in real ms after division (`c0/CLIP_RATE − 60`, etc.) and fix the three G1 cases.

**2. HIGH — §D "no 'finale' arrangement for sanctum or node 10" contradicts the brief and is not required by RG-C5.**
The brief asks for an imposing, recognisable final-boss arrangement for SCARLET SANCTUM. RG-C5 forbids value/streak-driven intensity and financial inputs; `arenaId` is neither, and the spec already keys music by `arenaId` only. The ±1 LU and BPM-band rules suffice. This is a silent criterion move: the deviation is not in the §0 supersession list or WI-15. Fix: allow a distinct sanctum arrangement under the same loudness/BPM constraints, or record it as a brief override for Tim.

**3. HIGH — G5 diff guard allowlist ("`if/else` wrappers of those") is the one path through which money can reach audio and nothing scans it.**
`rgc5Audio` (b)(c) scan `src/audio/**` and `src/fight/**` only; FP is excluded. A future line `if (payout > committedStake) playVictory()` is classified "if-wrapper of a play call", passes the guard, and the RG-C5 structural property dies without any gate failing. Fix: the classifier must whitelist the wrapper's condition (`next.matchOver === 'p1'`, `result === 'failed'`) or the identifier scan must run on every changed FP line.

**4. MED — A3.5 commit rule vs A1's single-source invariant: committed audio is frozen, the visual timer re-bases.**
Audio for contact i commits at the earlier of its re-anchor or `abs_i − 60`; the re-anchor sample arrives at hitstop-off + one presented frame + React effect latency. Spec's own example (thorn throw, contacts 145.5 ms apart real): hitstop-off 1058.5, `abs_1 − 60` = 1144; with ~40 ms frame + ~50 ms effect latency the prediction wins, audio stays at 1204 while the visual moves. `exchangeConductor.test` asserts "visual callback time equals audio perf" — either the visual must also freeze at commit (unstated) or the test must cover this case. Fix: state which consumer wins after commit and add a fake-video case with the sample arriving after `abs_i − 60`.

**5. MED — G1 sweep test is vacuous.**
"Every take … ends all beats + H ≤ W−40, and the clamped-take list is printed." A2 says the clamp makes this true by construction; the only informative output is printed, not asserted. A newly registered take that loses sync never fails anything. Fix: assert the clamped-take set equals a frozen expected list.

**6. MED — G3 MATCH audio ≤ 2.5 MB and "URLs are only the two fighters' folders plus one arena" are subset checks: zero audio passes both.**
Scenario: preload keyed off the wrong phase name fetches nothing; payload gate reports 0 B ≤ 2.5 MB and ∅ ⊆ expected, exit 0. Same shape as the eight prior vacuous passes. Fix: at `pilot`/`final`, assert the URL set *equals* the expected set and audio bytes ≥ a floor.

**7. MED — WI-7 "tap peak < −90 dBFS for 2 s while muted" has no positive control.** Silent because nothing was scheduled also passes. Fix: the same window unmuted must exceed −30 dBFS first.

**8. MED — rgc5Audio (f) "every `<video` in FE carries `muted`" and (g) "10 arena loops ±1 LU" have no count/liveness term.** WI-4 moves the `Fighter` registry and B adds `useVideoFrameSampler.ts`; if `<video>` leaves FE, (f) passes on an empty set. (g) passes on an empty manifest from WI-9 through WI-12. Fix: assert `count ≥ 3` videos across `src/ui/**`; assert exactly 10 loops when status is `final`.

**9. MED — WI-6 FP:859 "gains `else playDefeat()` for `result === 'failed'`" is ambiguous and the friend-mode joiner is unverified.** From the text I cannot tell whether `'failed'` is a lost node or a failed settlement (playing "defeat" on a settle failure is a wrong signal). The claim "local player is always p1" cites FP:686; if the relay joiner is p2, the joiner hears victory when the remote wins — the acceptance ("receipt-driver run logs defeat on a loss") drives CPU only. Cannot be resolved from the spec: INSUFFICIENT on this sub-point. Fix: quote the FP:859 line in the spec and add a friend-mode joiner case to the WI-6 acceptance.

**10. LOW — Traceability "Whoosh at swing … driver onset on the impact tap" contradicts B: `sfxImpactTap` is fed by contact cues only.** Whoosh timing therefore has no runtime measurement. Fix: feed swings to a second tap, or state the whoosh check is test-only.

**11. LOW — Brief asks 3–5 variants for frequent sounds; `clash` (2), `throwGrab` (2), `clashSweet`/`koSweet` (2) are below 3.** Clash fires on every same-move exchange (~1/3). Fix: raise to 3 or label the deviation.

**12. LOW — Non-measurable criteria:** WI-3 "visual drift ≈ +H" (give a band, e.g. H ± 20 ms); §C "correlation check" has no threshold; the defeat sting ("short clear loss feedback") has no max duration. koFall "1, otherwise omitted" conflicts with coverage "every slot ≥ its variant count" for fighters without `koLandMs`. Fix: state the numbers; make koFall optional in the coverage test.

**Arithmetic checked and found consistent:** thorn `[958.5, 1204]`; 117/143/486/529 counts; 1.9 MB budget; 37 MB music buffers.

**Not done:** no repo read, so FP:686/859/868 semantics and whether hitstop applies on the shield/reduced paths (which affects the `i·H` term there) are unverified.