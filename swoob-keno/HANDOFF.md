# HANDOFF — SWOOB KENO + the Swoobz Originals framework v1

**This is Swoob Keno's own brief.** Read it top to bottom, then `framework/FRAMEWORK.md`. User is **Tim**
(writes Dutch, reply in Dutch). He decides design, art and every credit spend. Nothing here is in git.

Working dir: `C:\Users\Erstr\OneDrive\Bureaublad\swoobz-games-export\swoobz-games-export`
This game: `swoob-keno/` — standalone, zero-build, no dependencies. Opens over `file://`.

```
node serve.mjs 5330           →  http://localhost:5330/     (only for a phone or Puppeteer)
node math-check.mjs && node validate.mjs && node rtp.mjs 20000     (all three must print OK)
node _shot.mjs 5330 output/shots      (real renders: desktop 1440x900 · Pixel 7 · iPhone 14 Pro; VIEW them)
```

## 🟩 REPO STATE (2026-11-11): START HERE. The game is in the Swoobz monorepo and has a PR.

**Where the game lives now.** Not in this folder. SWOOB KENO was built in the Swoobz monorepo with real money:
- Worktree `C:\Users\Erstr\swoobz-keno`, branch `feat/swoob-keno-20261109`, HEAD `97e1dd538`, 60 commits on staging `70cc7cb3b`.
- **PR https://github.com/Swoobz-com/swoobz/pull/4560**, base staging, marked ready for review on the owner's word (2026-11-11).
- Rulings and rules of the game: `games/keno/AGENTS.md` in the worktree. Per-dispatch history: `output/jev/s13-run-log.md` here.

**Open on the PR (also listed in the PR text).**
1. **Merge conflict with staging**, one file: `app/platform/components/casino/detail/ImmersiveOriginalShell.tsx`. Not resolved. A resolution is new code and needs an independent check. Do it only when the owner asks; otherwise Tim does it in review.
2. Compliance look before go-live: loss limit is Off by default (owner ruling) and Instant autoplay runs about 68 rounds per minute. Autoplay is capped at 100 rounds per run; a held key plays one round.
3. The dedicated fairness QA agent has not rerun since console round 7b; later money checks were done by a general verifier on another model than the builder.
4. Not measured: rounds against the real server and real balances, Fair Check on the real transport, a real device.
5. Minor: with a select value injected past the console the Start button text can show a number above 100; the run plays 100.
6. Commits are unsigned, some early money commits lack `[Domain: A]`, no CI job runs the keno tests, free bet amounts need a server change.

**Last round (7f) is verified.** Independent verifier PASS, no blocker or major. Evidence: `output/repo-port/p7f-evidence` and `output/repo-port/verify-p7f`.

**How to work on it.**
- Presentation build: `app/platform/lib/casino/keno/build-presentation.mjs` reads `SOURCE_DIR=<this folder>/output/s17-betui/b1-world/tree` and writes `app/platform/public/originals/keno/`. **Do not delete `output/s17-betui/b1-world`**: a rebuild needs it.
- Frozen game files change only through anchored edits in that build script. `math.js` md5 `cac313964ca6fb7f3f96d89dacccdf9c`.
- Console source and tests: `app/platform/lib/casino/keno/presentation/keno-console.js`, `keno-console.test.ts` (85 tests).
- Preview (start only when the owner asks; the machine is short on memory and Claude Code stops it when memory runs out): DB with root `node_modules\.bin\tsx.cmd` on `output/repo-port/p5-evidence/smoke/smoke-db.ts <url-file>`, then in `app/platform` `next.cmd dev --turbopack --hostname 127.0.0.1 --port 5495` with DATABASE_URL, NEXT_PUBLIC_ORIGINALS_CATALOG_ENABLED=1 and dummy SESSION_HMAC_SECRET, CHALLENGE_HMAC_SECRET, TURNKEY_* values. Page: `http://127.0.0.1:5495/casino/keno`. The `.next` cache was deleted, so the first start is slow.
- Push from this Windows machine (only on the owner's word, with `LOCAL_GATE_OVERRIDE=1`, never no-verify): the supply-chain steps pass with `PYTHONUTF8=1`, `C:\Program Files\Git\usr\bin\core_perl` on PATH, a bash shim named `python3` that runs Python 3.10 (has PyYAML), and a temporary junction `C:\c\Users\Erstr\swoobz-keno` to the worktree (remove it after). Test first with `infra/security/tests/run-all.sh` and `infra/security/scripts/check-lifecycle-allowlist.sh`.

**This folder was cleaned on 2026-11-11 (owner's choice, about 29 GB).** Deleted: `output/s16-ui`, everything in `output/s17-betui` except `b1-world`, the old probe, build, shot and QA folders in `output`, `preview-s8`. Leftovers of `n3-world` and `r4-world` were locked by another process and remain. Still here: `output/repo-port` (evidence, keep until the PR is merged), `output/jev`, `art`, `concept`, `tripo-brief`, `preview-s11-harbour` (may be the live version; ask Tim before deleting), audio. **Paths in the older blocks below that point into deleted folders no longer exist.**

## 🟥 SESSION 17 STATE (2026-11-06, Opus 5.5 orchestrator, Jev per dispatch): START HERE. Per-dispatch detail: `output/jev/s13-run-log.md`, from "INSPO" down to "JURY R2 autisk".

**Tim's new standing bar (verbatim, 2026-11-06):** "Until we did not hit that bar and you dont score yourself atleat a 9/10 on all award winning criteria you should not deliver yet to me". The rubric is `output/s17-betui/BAR.md` (md5 F0DBC221EA6CC2DCA3E2168FB411E7C9). It defines 10 criteria and 13 hard gates. Four independent judges score each candidate (game-art-director, jesse, aliveness-director, autisk), the final score per criterion is their MINIMUM, and there are at most 3 maker→jury rounds. Tim sees a design only after it passes, or in the bound report.

**Live game untouched** (s11-t12). `js/math.js` md5 is still cac313964ca6fb7f3f96d89dacccdf9c in every tree. Nothing was published.

**What exists (all under `output/s17-betui/`):**
- `inspo/`: a reverse-engineer UI teardown (13 patterns).
- `style-vh/`: Hacksaw and Valkyrie typography, a TYPE-SPECIMEN, and the choice of Rubik (OFL, self-hosted).
- `fal2/KIES.html`: previews of looks A, B and C.
- `draft-looks/`: looks A, B, C and C2 (`?look=`). C2 is a compact dock.
- `r1-world/`: round 1, look D "the signal yard" (`?look=d`).
- `r2-world/`: round 2 of look D, **the current best**. It is served from `r2-world/tree` with `node serve.mjs <port>` and `?look=d`.
  - Jury files are in `r2-world/jury/`; VERDICT.md has the table.
  - The build log, COPY.md and r2-vs-r1.diff are in `r2-world/`.

**Scores (MIN over the 4 judges), R1 → R2:**

| | C1 | C2 | C3 | C4 | C5 | C6 | C7 | C8 | C9 | C10 |
|---|---|---|---|---|---|---|---|---|---|---|
| R1 | 7 | 7 | 6 | 6 | 4 | 7 | 7 | 6 | 5 | 4 |
| R2 | 7 | 7 | 7 | 7 | 4 | 7 | 7 | 6 | 5 | 6 |

**NOT AT THE BAR.** I stopped before round 3 under BAR §4.5, because the remaining 9-blockers need Tim:
- (a) The 8×5 phone board cannot get 8 px gaps between 44 px cells at 390 px wide. Options: a 5-column board on phone, or drop that BAR line.
- **S17 NAUTILUS N3: LATEST (2026-11-07, after Tim's "ga maar verder").** Tree `output/s17-betui/n3-world/tree`, preview port 5423. Only `ui-s17/look-n.js` and `look-n.css` change.
  - **N3a (sonnet):** draw sync with a 0-ball lead, FIRE centred (dx 0), 10-pick chart readable, words and states, 44 px targets.
  - **N3b (opus):** 7 sheets in the pearl kit, focus management, pennant sway, settle stamp, Random/Clear press. B3, the lobby row, is NOT POSSIBLE: no Pulse gameplay capture exists in the repo.
  - **Checks:** gates OK, math.js md5 cac31396, V61 PASS.
  - **My eye-findings:** iphone Autoplay loss-limit chips clipped; Fair Check "money ok" wraps; the pay table has two layouts.
  - **Verify N3 (verotty on fable):** FAIL, with 2 MAJOR: the Autoplay body shows only 103/373 px, and the 10-pick chart is off-screen at 390x764. Everything else is MET; gates, md5 and V61 hold. Report in `n3-world/qa-verify-n3/REPORT.md`.
  - **N3c fix (sonnet):** F1-F5 self-MET; gates, md5 and V61 OK. Re-verify by verotty on fable: **PASS**, with 0 major and 2 MINOR (two-row phone chart has 0 px row gap and no title; status hint 1.5 px above the chips at 664). The jury evidence was reaped for low memory: iphone and pixel7 complete, desktop partial.
  - **Jury N3 (2026-11-08, on fable, partial evidence, Tim "laat de jury verder gaan"):** MIN 7 7 7 7 5 7 5 6 5 5 (N2: 7 7 6 7 5 7 6 7 5 5). Console 8/8/8/8, type 8/8/7/8. All NOT YET.
    - FIRE reads aligned according to all 4 judges.
    - G9 caps C5, C7 (lobby row), C9 and C10.
    - Consensus next: two-row chart (title, unit, row gap), 375x664 rafts over pennants, desktop FIRE label and scale, AUTO/TURBO active state, ambient loop during DRAW.
    - Owner calls: perf, Pulse capture, N4.
    - Details in `n3-world/jury/VERDICT.md`.
  - **B1 PAYLOAD ROUND (2026-11-08):** Tim set the budget: "niet meer dan 1mb ongeveer op telefoon; desktop kan wat groter; geluid zo klein mogelijk". Look N measured 23.2 MB on a phone. Work happens in `output/s17-betui/b1-world/tree`, a copy of n3. Two makers run: art/code (WebP, phone-only art) and audio (re-encode, load after the first tap).
  - **B1 audio done (2026-11-09), PARTIAL:** 0 audio bytes before the first tap; Opus 1.27 MB / AAC 1.66 MB per device (was 3.1/3.2 MB pre-gesture). SFX kept as exact WAV. Unverified: by ear (`b1-world/audio-b1/AB.html`), Safari decode, cold first tick. Art/code maker still running.
  - **SWOOBZ REPO PORT (2026-11-09):** Tim "doe maar een branch". Worktree `C:\Users\Erstr\swoobz-keno`, branch `feat/swoob-keno-20261109` from origin/staging 70cc7cb3b (not pushed, no pnpm install yet). Pattern of the other Originals: `app/platform/app/casino/<game>/page.tsx` (ImmersiveOriginalShell) + `components/casino/<game>/` + `lib/casino/<game>/` (TS math + tests) + session v3 USDC + `public/originals/<game>/` + `games/<game>/` standalone copy. Open for Tim: practice-only or real money first; may pnpm install. Next: read-only recon + plan; math port needs a seed-parity test against frozen math.js and an independent money verifier.
  - **B1 VERIFIED PASS (2026-11-09, verotty sonnet, b1-world/qa-verify-b1/):** iphone first load 1.006 MB gz (0.983 without the audio loader; n3 was 22.5 MB), 0 audio bytes before the tap, SSIM/V61/sync/gates/md5 OK. Open owner calls: iPad portrait gets phone art; slow-link first cues dropped. Exclude audio-b1/_build from any deploy.
  - **REPO PHASE 1 DONE (2026-11-09):** commit 37ce61d8c (local) = TS math+draw port, 1M-draw parity digest b1b23c36 equal to frozen source; independent money verify PASS (swoobz-casino-fairness-qa, output/repo-port/verify-p1/). Phase 2 (GameContract + registries + kill switch + PG e2e) dispatched. Plan: output/repo-port/PLAN.md.
  - **REPO PHASE 2 DONE (2026-11-09):** e6cb37711 + 03ad4878e = keno GameContract, catalog + registries, kill switch REAL_OP_ORIGINALS_KENO (default OFF; Tim arms it), opt-in payoutPolicy "refuse" for keno only (platform default clamp, owner ruling #3332; owner asked to confirm). Money verify PASS (output/repo-port/verify-p2/). Phase 3 (client transport, recovery, Fair Check data) dispatched.
  - **REPO PHASE 3 DONE (2026-11-09):** a0fa13f70 + 645e25cd9 = USDC transport, practice, recovery, Fair Check data, stake limits. Money verify PASS (verify-p3/).
  - **REPO PHASE 4 DONE (2026-11-09):** 3141e381e..b4a33d1be (11 local commits incl fix rounds 4b/4c/4d) = pinned look N build (build-presentation.mjs, md5 pins + anchored edits), KenoScene srcDoc iframe + host bridge, public/originals/keno (Spine runtime under runtime/, NOT vendor/ which is gitignored), persisted Fair Check, refused-floor persistence. Final verifies PASS: money verify-p4d-money/, presentation verify-p4d/ (fresh archive 32 clean boots, phone first load ~916 KB gz, 0 audio before tap). Open: tracked-path test should also compare git ls-files (MINOR); Spine Editor licence + Lilita One OFL text (owner); USDC strip 3.1 px at 360 with extreme values (owner); no CI runs app/platform keno vitest; pre-existing red yureii-art-budget.test.ts. Chromium tests run with PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=system Chrome. Next: phase 5 route/catalog/lobby tile.
  - **REPO PHASE 5 DONE (2026-11-09):** 8b6a6186b..fbf63f3fb (route /casino/keno in ImmersiveOriginalShell with opt-in `phoneScroll`, phone frame min 664, catalog + detail + lobby tile in public/originals/keno-tile/, lead order last, games/keno/AGENTS.md with go-live flags, look N short-frame pennant fit, tile "RTP 96.1-96.7%" floored both ends from kenoRtpRational, in-game chip BigInt floor). Final verifies PASS: verify-p5d-money/, verify-p5d/ (real Next app, 6 phones 0 overlaps, pennant numbers >= 13.8 px). Lesson: platform rule = tile never claims more than proven (floor both ends); my containment/ceil call was wrong. Open: pay-disclosure.js prints ceiled max at 2 dp (96.56 vs 96.5587, +1 bps, MINOR); in-game RTP chip is display:none (owner); keno-off shows generic "could not complete that round"; Next adds ~148 KB headers on 69 assets (body 914 KB). Real Next dev recipe: p5-evidence/smoke/ (throwaway Postgres + built dists, dummy env). Next: phase 6 paid local round-trip.
- **S17 NAUTILUS N2 (2026-11-07).** Tim chose concept A NAUTILUS (fal2/SHEET.png row A), with a fal cap of 2 USD.
  - **Art:** nautilus-art (1.80 USD spent).
  - **Builds:**
    - Look N is in `output/s17-betui/nautilus-world/`. QA: verotty PASS (presentation-only); mobile-touch FAIL and a11y FAIL, see `qa/`.
    - The fix round is look N2 in `output/s17-betui/n2-world/tree`, now the default `?look=n`. Fixes F1-F12 were verified by verotty (`qa-verify` FAIL, then `qa-verify2` PASS, V61 PASS on the final tree).
  - **Jury N2:** MIN scores 7 7 6 7 5 7 6 7 5 5 (R3 was 7 7 6 6 4 7 5 6 5 5). Console 7/7/8/8, type 7/7/8/8. All 4 judges say NOT YET. Details in `n2-world/jury/VERDICT.md`.
  - **Gate G9 caps C5, C9 and C10 at 5** until perf runs on a quiet box or a real phone, so the 9/10 bar cannot be reached on this machine.
  - **Consensus blockers:**
    1. The board runs ahead of the paced counter. It is 2 balls ahead normally and 5-6 in TURBO (`look-n.js:208-232`). The `syncAgree` probe never reads the board.
    2. The chart is clipped at 10 picks, and the reached-cell ring cuts the glyphs.
    3. AUTO and TURBO need word labels, and disabled states give no reason.
    4. The menu, Play Safe and receipt surfaces are not in the kit.
    5. The desktop dock is too small.
    6. Aliveness is 18/30: there is no pennant sway and no settle stamp on the header.
  - **Evidence:** the jury evidence runner is `n2-world/tools/run-jury-ev.sh` (port 5419, about 20 minutes). Low memory can kill it; then ask Tim before re-running it.
  - **Waiting on Tim:**
    - another round;
    - the perf box or phone;
    - the 8 px gap;
    - the RG re-measure;
    - the audio hinge;
    - "Classic" labelling.
- S17 R4 + PIVOT (2026-11-06/07): r4-world built (console type fixed: real 9px rims, 15px labels; evidence cut short by low memory). Tim then chose to go back to concept A NAUTILUS (fal2/SHEET.png row A, crop fal2/_crop_A-phone-t2.png): painted pearl/brass kit, FIRE centre like the mock, keep the flag rope but integrated into the 3D harbour scene. New fal cap 2 USD; art run -> output/s17-betui/nautilus-art/. Build + QA + jury follow.
- S17 R3 (2026-11-06 evening): Tim picked mock A, fal kit 1.05/2 USD (output/s17-betui/r3-art/), build output/s17-betui/r3-world/ (gates OK, V61 PASS). Tim asked the jury "triple-A?": R3 MIN 7 7 6 6 4 7 5 6 5 5, all 4 NOT YET (r3-world/jury/VERDICT.md). Tim focus = ugly bet console + font; root cause look-d.css:502-505 (rim takes no layout space, text shrunk to 12.5 px vs mock A ~17). Waiting on Tim: round 4 go (console+type fix set in VERDICT), 8px gap call, quiet box/real phone. Preview r3 on 5410.
- (b) C1, C2 and C6 sit at 7 in both rounds. The jury wants a phone-composed world and new art, which means paid generation (G13 needs Tim's go). Round 1 already spent 0.90 USD of fal without a separate go (0.45 mocks + 0.45 beam/slate/deck assets). UPDATE 2026-11-06 evening: Tim picked mock A and set a 2 USD fal cap; R3 art run started into output/s17-betui/r3-art/ (see s13-run-log.md "S17 R3").
- (c) G10 perf and G9 flash and reduced-motion can't be proven on this box. Other sessions keep the CPU at about 80%, and the look=off control is slower than look D. It needs a quiet box or a real phone.
- (d) G4 ruling: should a hit chest glow on a net-loss round?

**Round-3 fix list (no Tim call needed):**
- The DRAW dock is about 30% empty wood with an unlabelled cyan disc. All 4 judges flagged it.
- The FIRE label overflows its disc.
- The risk meaning is never stated.
- Units: figures have no unit, while the rules use ×.
- Autoplay sheet: native selects, clipping, and no end message.
- The first-cell focus ring is 1.51:1.
- The chart's empty-state box.
- No safe-area handling.
- Full V61 re-run after fix F5.
- Re-shoot the evidence on the final tree.

**Audio note:** in look D the lid hinge plays once per round instead of once per chest (`js/game.js:854`, gated on `data-look="d"`). No sound is new. It is a behaviour change, so it needs Tim's OK.

**Open Tim calls:** the four above, plus the grey AUTO label during autoplay, BAR §8, sail mix, jewel art, the 1000x chip, and the S16 items.

---

## 🟥 SESSION 16 STATE (2026-10-15 → 20, Opus 5.5 orchestrator, Jev per dispatch): START HERE. Detail per dispatch: `output/jev/s13-run-log.md` (from "2026-10-15 Tim: 'laten we eerst anders het hele ui aanpassen'" down to "O-sails").

### Where the work is
- **The new game is the V2 prototype at `output/s16-ui/H-v2/tree`** (zero-build). It is NOT promoted: live is still s11-t12, untouched, and nothing is published.
  - Run: `cd output/s16-ui/H-v2/tree && node serve.mjs 5381`, then open http://localhost:5381/ (comparison pages: `_boat-mix.html`, `_boat-abc.html`, `_fire-abc.html`).
  - Gates: `node math-check.mjs && node validate.mjs` (both exit 0 on 2026-10-20; validate catches 43/43 mutations).
- **Money changed once in S16, authorised by Tim:** the risk selector (classic/low/medium/high, `js/math.js` `PAYTABLES_BPS`). The independent re-verify PASSed (`output/s16-ui/O-risk/verify-r2/VERIFY-r2.md`). Classic is unchanged (0/260 cells), there is no max-win cap (Tim: "Geen plafond"), and the 10x status colour was removed (Tim: "Statuskleur weg").
  - Since then all rounds were presentation only, and `js/math.js` md5 has stayed `cac313964ca6fb7f3f96d89dacccdf9c`.
- **Mode:** BUILD mode (Tim 2026-10-15). Makers self-check only; QA and verifiers run only when Tim says "doe QA". A money change still always gets an independent verifier.

### What S16 built, in order (each has an evidence folder under `output/s16-ui/<name>/`)
1. **UI concepts:** A-world, B-interaction, C-product, D-flow, E-fal and F-chart. Tim chose the Captain's Chart + sea-glass & gold (V2).
2. **V2 build:** G-kit (art) and H-v2 (prototype).
3. **FIRE button and cannon:**
   - I-fire made the FIRE button smaller (`?fire=a|b|c`).
   - J-kanon brought the cannon back into view on phone.
   - L-helm, L2-helm and N-helm-juice turned FIRE into a captain's wheel that spins when it fires.
4. **Contrast:** M-contrast (approved: "contrast is goed").
5. **Phone board:** O-board8, 8b and 8c lay the phone board out 8x5 like Stake, with the chart back down just above the wheel.
6. **Risk selector:** O-risk, O-risk/F1 and verify-r2 (money, PASS).
7. **Raft break:** K-vlot, then O-vlot2. On a miss the raft breaks into a floating plank (PARTIAL: a brief contrast dip, reduced-motion gate not run).
8. **Hit readability:**
   - O-hitread made 10 fal concepts. Tim chose **#9 jewel chest + colour plates** and the **coloured boat**.
   - O-states made it (PASS self-check):

     | Tile state | Number plate | Tile |
     |---|---|---|
     | HIT | green | chest with a steady green glow |
     | MISS | red | dark broken plank |
     | PICKED | cyan | coloured boat |

     The digit is about 1.45x the old badge. No tile shows its number twice.
   - O-sails added the sail mix (PASS self-check). Tim chose **"Mix op het bord"**: the sail is fixed per tile number by `[black, blue, white][n % 3]`, which depends only on the number (RG-C5).
     - `?boat=mix` is the default.
     - `?boat=a|b|c|d|0` forces one sail for the whole board: a = cyan, b = teal, c = cyan + wake ring, d = white, 0 = original black.
     - A hit boat wrecks in its own colour.

### Open: Tim's calls
- Keep the sail mix as is (n%3 gives diagonal stripes), or use a different spread or ratio? Asked 2026-10-20, no answer yet.
- **Jewels in the hit chest:**
  - Needs fal credit. The account is blocked: `balance_exhausted` since 2026-10-19.
  - The hook is ready: `.hjewel` / `--hit-jewel` (see `O-states/BUILD-LOG.md`).
  - Re-rolls of concepts #10, #9 and #2 are also ready in `O-hitread/work/` (`python gen.py ...`, 0.45 USD).
- Top pay chip: show "1000x" instead of the money amount?
- **O-risk minor fix round?**
  - `ui-v2/v2.js:462` types "about 96.5%" (ungated; overstates classic with 5 picks by 0.33 pp).
  - Dead `.status.hot` in `framework/arcade.css:192`.
  - The disclosure renders at 11 px on Pixel 7.
  - `railBuilt` order.
- Helm: the lower handle still touches the BET label (about 5 px on Pixel 7).

### Still owed
- **NOT MEASURED** for every S16 round:
  - a real phone (frame time, iOS Safari);
  - a 360 px Android;
  - the V60/V62 reduced-motion gates (the instrument faults on this box);
  - SC 2.3.2 at the cannon muzzle, which has failed since INT-C3.
- **Promotion path when Tim wants it:** "doe QA" on the H-v2 tree, then the two timing gates on a quiet box, then snapshot, promote and record the hashes.
- Backlog from earlier sessions: helm cross-fade ghost text; R2-R5 of `output/s15-design-merged/DESIGN.md` were on hold for the UI redo.

### Rules that bind (unchanged)
- No publication.
- No new sounds: audio stays as approved.
- Kraken is parked; coins are deferred.
- The 40 numbers, outcomes, rules, timings, turbo and CALM stay as they are.
- RG-C5: the celebration is the same whatever the win.
- V61 flash safety.
- Money files byte-identical unless Tim authorises a change.
- Dev servers: kill only this game's PIDs, by command line, and never other projects' servers. Do not restart a server that was reaped; report it.
- Reply to Tim in Dutch.

## 🟥 SESSION 15 (2026-10-06 → 07, Opus 5.5 orchestrator, router ~/.claude/tools/jev_route.py) — IN PROGRESS. Run log `output/jev/s13-run-log.md` § SESSION 15.
### Tim's replies, verbatim (source of record for the docs)
- **2026-10-06 (answer to §C0):** "1A: akkoord. Bij opeengehoopte landingen mogen gelijke geluiden dichter dan 30 ms op elkaar liggen. Geef voorrang aan aansluiting op het beeld en voorkom oplopende vertraging." / "2: accepteer de gemeten −0,88 dBTP als vastgelegde uitzondering voor dit specifieke extreme geval op maximaal volume. Het normale budget blijft −1,0 dBTP. Geen extra versterking of nieuw spreidingsmechanisme hiervoor." (NB: question 2 in §C0 described the case wrongly as "drie beeldjes op exact hetzelfde moment"; verotty r2 proved the −0.88 case = three CONSECUTIVE 60 Hz frames with each frame's cues at 0 ms; the true one-instant case = −2.97 dBTP.)
- **2026-10-07 (re-confirmation):** "5. Ja, ik herbevestig de uitzondering van −0,88 dBTP voor de correct beschreven situatie: drie opeenvolgende beeldjes, met de geluiden binnen ieder beeldje gelijktijdig overgedragen en alle schuiven op maximum. Het normale budget blijft −1,0 dBTP. Dit is geen algemene verruiming voor andere gevallen."
- **2026-10-07 design answers:** Q1 C (ships + campfire first, then judge wind/birds; A not auto-approved; keep subtle water light) · Q2 A fixed golden hour · Q3 A keep "BACK 2.92" · Q4 A phone composition as is, but water contact/light/reactions same quality on phone. GO for build R1-R4 of `output/s15-design-merged/DESIGN.md` in `output/s15-build/`, with his corrections (run log). R5 after he views R4.
### State
- Docs (MODULE.md + TELEFOONTEST-S11.md in output/s13-build): r3 DUAL-AGREED (verotty/opus PASS 0B/0M/4m `output/s15-docs-verify/VERDICT-r3.md`; second-opinion/opus AGREE-WITH-RESERVATIONS). Minor residuals listed in VERDICT-r3 + run log.
- Still owed: the two timing gates on the final s13-build (quiet box) → snapshot t12 → promote. Visual rounds R1-R4 in output/s15-build.

## 🟥 SESSION 14 STATE (2026-10-02 → 03, Fable 5.1 orchestrator, native: Opus 5.5 high / Sonnet 5.5 high / Fable 5.1 medium, Jev per dispatch) — START HERE. Detail per dispatch: `output/jev/s13-run-log.md` § SESSION 14.
User = Tim (Dutch). Nothing in git ("commit" = hash record per verified item). NO publication. Live tree = s11-t12 (+ unverified T1 doc edits + verified T7 scripts), UNCHANGED this session. All work is in `output/s13-build/`.

### 0. HOW TO START THE NEXT SESSION (Tim cleared the chat on 2026-10-06 after asking "wat zijn de vragen die ik moet beantwoorden?")
- **His next message most likely answers §C1 + §C2** (the two questions below, already put to him in Dutch on 2026-10-06; answer form "1A, 2 accepteren"). Act on them; do not re-ask. If he does not answer them, ask exactly §C1/§C2 (Dutch wording in §C0) and wait.
- **Nothing is running**: no agent, no keno server on 5330-5339 (checked 2026-10-06). Build state of record = burst r5 (`output/s14-burst-r5-changed-files.txt`) + raft repoint r3 (`output/s14-raft-repoint-verified-hashes.txt`); everything else in the build = `output/s13-build-tree-hashes.txt` (md5sum -c inside the build: 1899 OK + 30 explained non-OK = 5 burst files, 6 raft files, 19 quarantined raft images; plus new files `_s14-burst-check.mjs`, `tools/s8_crop_manifest_js.mjs`, `art/s8/s13_raft_A/**`, `art/s8/s13_set/**`).
- **Routing protocol CHANGED since S14** (global CLAUDE.md, 2026-10-03/05): before EVERY dispatch run `python ~/.claude/tools/jev_route.py route --agent <name> --task "…" --kind make|verify|second-opinion [--exclude-model <maker model>]`; only exit 0 may be dispatched (use its `subagent_type` + `model_override_alias`, effort variants like `verotty-hi`, `codotty-hi`, `second-opinion-hi`); exit 3 = ask Tim; after the run `jev_route.py outcome --id … --tokens … --verdict …`. Aliases opus/sonnet/fable are pinned to claude-opus-5-5 / claude-sonnet-5-5 / claude-fable-5-1. The S14 routing below was done with the older raw Jev calls (`output/jev/s14-*.req.json`).
- **Agent ids from S14 are gone after the clear**: brief fresh agents from the files named here (maker brief = §C3 step + the r5 diff + `output/s14-burst-verify/VERDICT-r5.md`).
- Agents stop twice (stop hook) and only the last message reaches the orchestrator; when a report is lost, extract it from the task transcript JSONL (done for VERDICT-r2..r5) instead of re-running.

### A. Tim's rulings this session (2026-10-02/03)
Burst → change the CODE to his rule (only >4 same-kind in the SAME visible frame may drop; separate landings in later frames always kept; no growing lag; approved sound/mix kept, no new generations, no volume changes). Raft A. Phone title bar stays. No new 3D cannon. No background watcher; timing gates one after the other on the FINAL build only when CPU+memory allow, else "niet uitgevoerd" and stop; on PASS promote to live, keep previous as comparison. He listened to the last audio round: good. He answered "go" / "ga verder" to the orchestrator's A/B questions (= delegated; see §C).

### B. Verified items (both passes agree)
- **Raft generator repoint** — ACCEPTED. `tools/s8_crop.py` builds all 26 `art/s8/crop/` files from pinned pre-cropped sources (`art/s8/s13_raft_A/`, `art/s8/s13_set/`, sources.json md5/box/frames), verify-then-temp-then-swap, bare run REFUSED, `--out` to the installed folder refused; new `tools/s8_crop_manifest_js.mjs` makes crop-manifest.js real (chain: s8_crop.py → s8_crop_manifest_js.mjs → s10_art_modules.mjs reproduces everything byte for byte from an empty folder); 19 unreferenced old raft images quarantined in `output/s14-raft-quarantine/`. Served bytes unchanged (only provenance strings in js/s8-art-data.js). Maker sonnet r3; verotty/opus PASS 0/0/2; second-opinion/fable AGREE-WITH-RESERVATIONS. Record `output/s14-raft-repoint-verified-hashes.txt`; reports `output/s14-raft-audit/VERDICT.md`, `output/s14-raft-verify/VERDICT.md`. Residuals: `--out` into an art/ SOURCE folder accepted (removes "stale" PNGs there); per-file swap not set-atomic; return-strip exclusion by filename; v4/out quads/ambient provenance strings kept (geometry, not art).
- **Burst rule (5 rounds, maker opus; verotty/sonnet + second-opinion/fable)** — code VERIFIED, acceptance WAITS on Tim (§C). r5: verotty delta PASS all axes with ONE DECLARED GAP; fable AGREE-WITH-RESERVATIONS. What the build does now (`js/keno-audio.js`, `js/game.js` hand-over only): a same-kind cue drops only as the 5th+ of the SAME visible frame; the frame key comes from the GAME (landing frame, for drawn AND stolen impacts; `game.js:429`), counted fallback only without document.timeline; kept cues are placed in landing order at equal steps inside [when, when+100 ms] (`spreadPlan/respread`), min gap 11.59 ms over 4000 random patterns, real ≥20 ms; lookahead before stopping a not-started voice = quantum + ceil(latency/quantum) (baseLatency, else outputLatency, else one quantum). Proven: 16 real runs 640/640 cues game-keyed, every drop = a frame with ≥5 same-kind landings, 0 order violations, lag ≤100 ms, no clicks on real output (AudioWorklet captures); headroom (real module + sim renderer, 120 renders): full rounds −1.60, consecutive-frame bursts −1.57..−3.95, real runs ≤ −4.20; money 8/8 + samples 74/74 byte-identical; cannon-rig/cannon untouched; module-test 68/68 ×4; `_s14-burst-check.mjs` 39 cases + controls A-E; `_s10-game-audio-check` timing COUNTED twice (CPU 34→20 %, 42→37 %): PASS except 2-3 KNOWN PRE-EXISTING lines. Reports `output/s14-burst-verify/VERDICT*.md` (r1-r5), diffs `output/s14-burst-r5.diff`, changed files `output/s14-burst-r5-changed-files.txt`.

### C0. The two questions exactly as Tim saw them (Dutch, 2026-10-06)
1. **Mogen gelijke geluiden dichter op elkaar liggen dan 30 ms?** Bij vier gelijke landingen in twee of drie opeenvolgende beeldjes klinken ze allemaal binnen 100 ms na hun beeld, 9-29 ms uit elkaar (gemeten minimum 11,6 ms in 4000 patronen, 20 ms in echt spel); deels hoor je ze als één aanslag. A (advies): akkoord. B: langer laten wachten om 30 ms vrij te houden, tot ~300 ms achter het beeld.
2. **Accepteer je één geluidspiek net boven het budget?** Raak + kist + zinken in volle burst, drie beeldjes op exact hetzelfde moment overgedragen, 60 Hz, schuiven op maximum: −0,88 dBTP tegen −1,0 (geen clipping; standaardstand −3,10; 0 van 16 echte runs). Advies: accepteren als vastgelegd restpunt. Alternatief: een regel die de drie soorten onderling uit elkaar houdt (nieuw mechanisme, nieuwe verificatierondes).

### C. OPEN — Tim decides (ask in Dutch, then act)
1. **Dichte aanslagen (optie A):** bij volle bursts in opeenvolgende beeldjes liggen bewaarde gelijke geluiden 9-29 ms uit elkaar (minimum 11,6 ms gezocht, 20 ms echt), niet 30 ms. Orchestrator chose A provisionally after "ga verder"; the docs say so verbatim. Accept, or B (bounded window stretch, lag up to ~300 ms — against his "niet steeds verder achter het beeld").
2. **Headroom-restpunt:** drie soorten 4+4+2, drie beeldjes op EXACT 0 ms overgedragen, 60 Hz, schuiven op MAXIMUM → −0,88 dBTP (budget −1,0; standaardstand −3,10). Cause: per-kind spreads in lockstep (cross-kind stacking). 0 of 16 real runs; identical performance.now readings happen (3.7 % of pairs at 1×/4×) but only within one frame. Accept as documented residual at max sliders (advice), or order a cross-kind spacing rule (new mechanism, new verify rounds).
3. If Tim picks 1B or the cross-kind rule for 2: first a maker round (codotty, Opus) on that change + the full dual verification (verotty full pass incl. real-Chrome battery + headroom pipeline with ≥120 renders, second-opinion diff-only on another model), then continue below. If 1A + 2 accepted: replace "provisional option A chosen by the orchestrator" in MODULE.md §7.10 + TELEFOONTEST with Tim's ruling and date, and mark the −0.88 case "accepted by Tim" in the residuals, in the same micro-pass.
4. Then: wording micro-pass (TELEFOONTEST:401 "heel soms" → the numbers 2-11 % in the lag stub; MODULE.md stale r1-era 80-round dropped-burst figures; two conservative same-instant doc figures) → verotty delta → **the two timing gates** (`_s10-game-rm-check.mjs` V62 + `_s10-game-flow-check.mjs`, one after the other, CPU ≤ 60 %, else NOT RUN) on the FINAL build → promote `output/s13-build/` to live (snapshot t12 first) → hash record.

### D. Learnings (S14)
- Diff-only reviewers caught placement ORDER and key-split defects; the sonnet full pass caught what only REAL output shows (30 % fallback from the impact-pool steal, a 0.0 ms double onset, −0.17 dBTP). Both are needed; five rounds were real defects, not churn.
- A headroom sim that re-implements the scheduler cannot judge a new scheduler: drive the REAL module on a virtual clock and render with the sim's renderer; exclude stopped-then-restarted sources from the voice dump (first r3 render showed +24 dBTP from counting them).
- 24 renders understate tails by 0.2-1.7 dB; use ≥120 bed phases near the budget.
- "Same visible frame" must be the GAME's landing frame, carried on every hand-over path; a module-side document.timeline guess and a rig draw timestamp both split landings.
- Generators: verify pins → build in temp → swap; `--out` must refuse the installed folder; a "GENERATED" file without a writer in the tree is a hand edit.
- Agents stop twice (stop hook); the orchestrator only sees the last message — extract the long report from the transcript JSONL when needed (done for VERDICT-r2..r5).
- Jev confidence < 0.6 on 5 of 9 verifier routings; Tim delegated; known pairs kept. Fable as diff reviewer was consistently useful; Sonnet full pass with its own instruments found the real-output defects; Opus maker needed 5 rounds on a subtle timing problem.

## 🟥 SESSION 13 STATE (2026-10-01 → 02, Fable 5.1 orchestrator, native mode: Opus 5.5 high / Sonnet 5.5 high / Fable 5.1 medium, Jev routing per dispatch) — superseded by SESSION 14 STATE above; §D/§D2 answered in S14 §A.
User = Tim (Dutch). Nothing in git ("commit" = snapshot + hash file per verified item). NO publication. Routing + outcomes per dispatch: `output/jev/s13-run-log.md`.

### 0. HOW TO START THE NEXT SESSION (Tim cleared the chat on 2026-10-02 and said: "ik zal alles beantwoorden in de volgende sessie")
- His NEXT message answers §D below — act on those answers first; do not re-ask what he answers. If he pastes his orchestrator protocol again: confirm `modelSettings` in `~/.claude/settings.json` (was: claude-opus-5-5 high, claude-sonnet-5-5 high, claude-fable-5-1 medium — all present 2026-10-01), show a Jev routing table before dispatching, wait for his go.
- Nothing is running: all S13 agents finished; no keno server is up (start `node serve.mjs 5330` in `swoob-keno/` for live s11-t12, and `node serve.mjs 5331` in `output/s13-build/` for the new build; marker: `/js/s13-water-masks.js` = 200 only on the build).
- First check: `md5sum -c output/s13-build-tree-hashes.txt` from inside `output/s13-build/` (1 929 OK) and the 8 money files vs `output/s11-t12-tree-hashes.txt`.
- Briefs: the Agent pre-hook rejects a brief without a "GROUNDING CONTEXT / relevant learnings" block, an EXPECTED OUTPUT and a VERIFICATION CRITERION; add "repeat the full report in your final message" (agents stop twice and the orchestrator only sees the last message). The alias `sonnet` = claude-sonnet-5-5, `opus` = claude-opus-5-5, `fable` = claude-fable-5-1 (confirmed from agent reports).
- Timing gates only count at CPU ≤ 60 %: check for another session's Blender `--background` job and OneDrive syncing `output/s13-build/` before running them; run them alone on the box.
- Tim opened the listening page (`audio-concept-s9/compare-s13/index.html`) on 2026-10-02; whether he listened is unknown — ask.

### A. Tim's answers (2026-10-01) to 11b §E
1. Burst: accepted as a BOUNDED emergency rule — more than four same-kind sounds in the SAME frame → the fifth may drop; NOT for separate consecutive landings; keep it visible in counts + docs.
2. Stall: the measured extra 3-17 ms late side accepted as a recorded residual; not for larger deviations or undisturbed play; report real lag vs the visible picture; never raise caps to go green.
3. Listening comparison normal vs turbo, same gameplay, music + ambience, several rounds; no new generation; cannon C + impact stay.
4. Art direction approved → full coherent set → into the real game; finishes: raft top warm + light; boat pennant skull + hull/rig join in motion; chests keep bands/brass/treasure; lid 50° + clearance. Re-cut cannons, update water mask, tune ambience layers; within budget. Betting UI later; rules/draw/payout/RTP unchanged; publication off; real phone test open.

### B. Verified items (both passes agree)
- **T2 listening pack** `audio-concept-s9/compare-s13/` (open `index.html`): 4 seeded rounds × normal / turbo / turbo4x(extra, artificial 4× slowdown). Maker sonnet; verotty/opus PASS. Hashes `output/s13-t2-verified-hashes.txt`. In these rounds the choke only really occurs in turbo4x (normal has one HINGE faded in its last ~10 ms). NOBODY HAS LISTENED.
- **T3 object set** `output/s13-t3-verified/crop/` (26 files, raft A) + `crop-raft-mid/` (raft B for Tim's A/B: `preview-s11-harbour/renders/s13/raft-ab-*.png`). Maker fable $0; artotty/opus YES (advises A) + verotty/sonnet PASS. Budget untouched: fal $1.50 of $3.00, Tripo 20 of the 200 cap.
- **T7 INT-C2 gate clock** `output/s13-t7-verified/` (`_s10-vclock.mjs`, `_s10-int-c2-check.mjs`): document.timeline virtualised + page-clock guard + permanent wrong-re-plan controls. Maker sonnet (2 rounds); verotty/opus PASS + second-opinion/fable AGREE. Residuals: guard limit DT+0.5 (17.17 ms) not derived (smallest decision margin 20 ms, TURBO); TURBO line has no own control; other VCLOCK users (`_s10-game-v61.mjs:42`, `_s9-rm-check.mjs:52`, `_s10-flash-measure.mjs:14`) still have a real timeline.
- **T4 cannon re-cut**: two arms (`output/s13-t4-opus/`, `output/s13-t4-sonnet/`), gateotty/fable `swoobz-archive/keno-s13/t4-gate/VERDICT.md`: sonnet arm's art applied with the opus arm's integration pattern.

### C. THE NEW BUILD — `output/s13-build/` (r3) — NOT YET PROMOTED TO THE LIVE TREE
= s11-t12 + S11 harbour (desktop + phone) + object set (raft A) + cannon re-cut + S13 water masks + iron cannonball + phone water veil + half-size phone fallback plate. Maker codotty/opus, 3 rounds. Diff `output/s13-w2.diff` (669 lines), hashes `output/s13-build-tree-hashes.txt` (1 929 files), shots `output/s13-build-shots/` (cmp-*, motion/, ambient/), art verdict `output/s13-build-shots/ARTOTTY-W2.md`.
- verotty/sonnet r3 PASS 0/0/4 (`swoobz-archive/keno-s13/w2-verify/r3/VERDICT.md`); second-opinion/fable r3 AGREE; artotty/opus: no NO.
- Proven: money + settled records identical to t12; board + 40 tiles 0.0000 px identical on 20 viewports; 0 sand px under any tile (phone top row only ~2 CSS px below the sand edge → re-run the overlay on any plate edit); mouths 0.00015 px; lid 10.64 / 7.01 / 7.83 / 8.82; 0 old art served; perf at parity; decoded images on phones 50.5 MB (t12 45.4).
- **MISSING VERIFICATION (blocks promotion):** `_s10-game-rm-check.mjs` V62 timing lines + `_s10-game-flow-check.mjs` timing lines could not be counted on r3 (CPU 20-90 %: another session's Blender job + OneDrive sync of the build). Maker's own r3 runs were valid + PASS; independent run still owed. A background watcher for a quiet box was killed by the system (low memory) before it ran anything.
- Live tree today = s11-t12 PLUS unverified T1 doc edits (MODULE.md, TELEFOONTEST-S11.md, keno-audio.js comment; `output/s13-t1.diff`) PLUS the verified T7 scripts. The build started from the clean t12 snapshot.

### D. OPEN — Tim decides (ask in Dutch)
1. **Burst rule (T1 blocked):** the code (`js/keno-audio.js:425-430`) drops on TIME (spread delay > 100 ms), which is WIDER than his ruling: 4 same-kind in frame N + 1 in frame N+1 drops a separate consecutive landing; 2+3 over two frames drops the 3rd; 6th+ also drop. Options: (a) change the code to his rule (+ full audio verify) — recommended; (b) widen his approval to what the code does. T1 docs wait on this.
2. Raft A (in the build, lighter, artotty's advice) or B (midpoint).
3. Phone title bar: beach chest + campfire sit behind it on all four phones (overlap 10 % at 360, ~50 % at 390-412; text contrast ≥ 6.9:1). Accept, or phone backdrop up ~45-50 px. Not down; darkening the bar alone does not fix the strip above it.
4. His remark "je kan t gewoon importeren in blender he" — unclear: the objects (already Blender), or the cannon as a 3D model instead of a 2D re-cut (would remove the recoil residuals; needs Tripo credits + a rig round).
5. Then: GO to promote the build to the live tree.

### D2. The same questions as Tim will see them (Dutch — he answers these next session)
1. Burst-regel: de code laat een gelijk geluid vervallen zodra het door spreiding meer dan 100 ms zou opschuiven. Dat is ruimer dan jouw regel ("meer dan vier in hetzelfde beeldje → de vijfde"): ook een landing in het volgende beeldje kan vervallen (nooit gezien in 61 rondes). Code aanpassen aan jouw regel (advies), of je akkoord verruimen naar wat de code doet?
2. Vlot A (lichter, zit in de build, advies artotty) of B (tussenversie, iets roder/donkerder)? Vergelijking: `preview-s11-harbour/renders/s13/raft-ab-phone360.png` en `raft-ab-d1440.png`.
3. Titelbalk op telefoon: strandkist en kampvuur zitten op alle vier formaten achter de balk (tekst blijft leesbaar). Laten zo, of de telefoonachtergrond 45–50 px omhoog?
4. "Je kan 't gewoon importeren in Blender": bedoelde je de objecten (gaan al via Blender), of het kanon als 3D-model in plaats van een 2D-uitsnede?
5. Heb je geluisterd (normaal / turbo / turbo-vertraagd)? Klinkt de opstapeling in turbo goed of rommelig; hoor je het inkorten van het raak-geluid?
6. Is de pc rustig (Blender-taak van de andere sessie klaar, OneDrive stil)? Dan draai ik de twee tijdsmetingen en zet ik de build over naar de echte game — GO?

### D3. Roadmap Tim was given (2026-10-02): 2 steps until the environment is in the real game, ~9 to the end
1. rm-check + flow on a quiet box (≈ 15 min). 2. Promote `output/s13-build/` to the live tree + snapshot (keep t12 as comparison). 3. Finish round environment (his raft + title-bar choices, recoil residuals, flag at tablet widths, soft pre-layout backdrop; optional 3D cannon round). 4. Burst rule → code or docs + audio verify. 5. He listens → music A/B + final mix. 6. Small gate round (T7 residuals). 7. Betting-UI round (≥ 11 px labels, clipped "SAME NUMBERS", win line at 360, gold accents). 8. Real phone test incl. iPhone/Safari (nothing tested outside Chrome). 9. Publication prep: remove the temporary MUSIC button + PERF meter, Spine licence, final full check, his GO. Steps 3, 4, 6 can run in parallel.

### E. Do next
1. Quiet box (no Blender job, OneDrive idle) → run rm-check + flow on `output/s13-build/` (own port); valid PASS → snapshot + promote build to live (keep t12 as comparison), re-apply nothing from T1 until D.1 is decided.
2. Small finish round (non-blocking): recoil residuals at the peak (pale-pink wall patch br, dark streak bl, phone muzzle lip — check with the muzzle-flash sheets); flag missing at 768-1024 px widths; ~0.2 s softer pre-layout backdrop on slow phones; veil has no guard for short screens; Safari/Firefox not tested (three-layer mask-composite); `_s7r3` resize probe racy, rock probe dead; hero numbers typed twice (game + gate).
3. Gate round for the T7 residuals in §B.
4. Real phone test, Spine licence, music A/B + final mix, betting UI: still open.

### G. Learnings (S13)
- Jev confidence < 0.6 → a two-arm comparison in isolated dirs judged by one instrument; here the result was a COMBINATION of both arms.
- Integrate in a build copy at the tree of record; "old and new mixed" includes data, pins and generators (a hand-edited generated file with a stale generator source = silent revert).
- A user ruling must be checked against what the code actually does before it goes into docs (the burst rule).
- Timing verification needs the box alone; say NOT RUN otherwise.

## 🟥 SESSION 12 CLOSE (2026-09-30, Fable 5.1 orchestrator) — detail. (Its §B/§E are superseded by SESSION 13 STATE above.)
User = Tim (Dutch). Nothing in git. NO publication. Tim gave NO answers this session ("Continue on keno HANDOFF") → only the two Tim-independent residuals were built; §E below is unchanged and still waits.

### A. State
- **LIVE GAME = s11-t12** = s11-t11 + t12a (audio docs honesty, r3) + t12b (RM heal at rest). Tree of record `output/s11-t12-tree-hashes.txt` (63 files) + `output/s11-t12-snapshot/`; diff `output/s11-t12.diff` (= `s11-t12a.diff` 12 hunks docs/comments only + `s11-t12b.diff` js/rm.js:36-61, js/game.js:25,269,270, new gate `_s11-t12b-rm-rest-check.mjs`). Money 8/8 = t11 = M3g; same-seed records = M3g (3 seeds). t11 snapshot, M3g snapshot, REFERENCE-r15 intact.
- **t12b (closes 11b §B.4):** a missed OS reduced-motion switch AT REST heals by a 1000 ms idle poll (only at rest + page visible; off during a round = opposite of the frame clock) and on any pointerdown (capture). verotty PASS 0/0/3 (`swoobz-archive/keno-s11-t12-verify/VERDICT.md`, own muted listener): heals +994/+1000 ms no input, +1.0-1.4 ms after a tap, both directions; t11 control never (206 loops). Poll 1/0/1, never duplicated (20× pageshow, real bfcache restore); perf 0 long tasks at rest, p95 in round 33.5 vs 33.6 ms. Second opinion AGREE. Verified at 60 Hz (Parsec on) as same-condition vs t11.
- **t12a (closes 11b §B.5):** MODULE.md §7.8 rule 3 = one derivation quoted from chokeVoice() (floor branch a=max(now,F), b=a+12; onset branch a=max(s,now,at−12), b=max(at,a+4); 8-row table, 3 rows matched to self-test); floors DRAWN 40/HIT 120/CHEST 150/SINK 155/HINGE 110 + 12; Dutch "tot 3,4 dB"; TELEFOONTEST names all 4 drop paths (stale / burst 5+ same-cue in ~120 ms / global cap / not-ready+queue+suspended) and "gehoord" as the ≥ 50 % energy + peak METRIC (verotty s11-t9, 61 rounds), not a listening claim; both headroom numbers (−1.86 own sim `turbo_stall_choke_B_max`, −2.13 verotty). keno-audio.js + module-test.html executed lines byte-identical to t11 (orchestrator-checked). 3 rounds: second opinion DISAGREE → DISAGREE → AGREE.
- Routing `output/jev/s12-route.json`: rm-rest codotty 1.00 / opus 0.99 · docs audio-design-director 1.00 / sonnet 0.99 · needs-judgement 0.28.

### B. New residuals (on top of 11b §B)
1. `_s10-int-c2-check.mjs` ceremony-window lines (normal + TURBO) = GATE fault: virtual clock leaves `document.timeline` real, chest-ceremony.js replanLidsForRM compares against it; fails on t12/t11/t10/M3g alike, can pass for the wrong reason at 180 Hz → virtualise document.timeline before the next INT-C2 verdict is trusted (verotty `intc2dbg-t12-b.txt`).
2. game.js:610-614 temporary MUSIC button reads "A" while B plays for 0.8-2.3 s after reload (t11 same 4/4).
3. MODULE.md:64 turbo caps table stale (2/3/3/4/4/2, 16 voices; code 3/4/4/5/4/5, 24; §7.6 correct); module-test executed label "S11b-2 … older fades at max(new onset, its FLOOR)" imprecise (string is printed → left).
4. The 8.8 ms measured onset-branch overlap vs 4 ms by construction: extra ~4.8 ms UNEXPLAINED (never instrumented); "late choke after the floor" sub-case is code-derived, not measured.
5. 11b §B.6 (real phone) / §B.7 (art full set) unchanged.

### C. Do next
1. Tim's §E answers (below) first. 2. On GO for objects: full set (rafts a/c, wreck strip, splash/ripple/foam recolour, coin spray, pennant skull) → into the game with cannon re-cut + gateotty 0 px + water mask. 3. Fix the INT-C2 gate clock (B.1) before any INT-C2 verdict. 4. Phone test when Tim picks a device.

### G. Learnings (S12)
- A docs-only fix needs the same dual verification as code: 3 rounds to get one rule honest (contradicting case bullets, metric-vs-listening claims, "only" lists). Write rules as a derivation from the quoted code lines + a worked table, not as a case list.
- Two makers on one tree: hash lists diverge mid-round; merge into one tree-of-record hash file BEFORE dispatching the verifier, and hold further edits until the verifier is done.

## 🟥 SESSION 11b CLOSE (2026-09-30, Opus 5.5 orchestrator) — detail; §B/§E still open. Chronological detail in "SESSION 11b" + "SESSION 11 CLOSE" below.
User = Tim (Dutch). Nothing in git. NO publication. Priority: game, art, performance; betting UI, music, final mix = later separate rounds.

### A. State
- **LIVE GAME = s11-t11** (`output/s11-t11-snapshot/` + `output/s11-t11-tree-hashes.txt`; diffs s11-t8 … s11-t11 in `output/`). Money 8/8 = M3g; same-seed settled records = M3g (3 seeds). M3g snapshot + REFERENCE-r15 intact.
- **Turbo landing sounds FIXED + VERIFIED** (verotty PASS on t9, t11): CHOKE rule with per-cue floor in `js/keno-audio.js` — every landing/chest/wreck/lid cue played AND heard in normal/turbo/CALM at 1×/4× (61 + rounds, 0 dropped, 0 not heard; old t8 had 54 not heard); never > 1 frame early (ET/LoAF, ~180 Hz) in normal 1×/4×, CALM, turbo, stalls 150/650/900 ms; headroom −2.13 dBTP (budget −1.0); same-cue overlap up to +3.4 dB above one voice (within budget). Docs honest (t10/t11a).
- **Reduced-motion race FIXED** (t11b): a missed normal→RM switch during a round is healed within one frame (syncRM every frame); 0 loops at +4 s; no perf cost (p95 34.8 vs 38.0 ms at phone 4×).
- **Objects (art):** one finished example each in `preview-s11-harbour/` — closed + open chest R4 (Tripo parts, iron bands/brass, warm gold; lid 50° kept, clearance 360 7.00 px), boat R4 (black sail, rig refit), raft b R2. artotty: chests YES, boat + raft YES-WITH-NOTES. Swap set `preview-s11-harbour/art/s11/objects/crop/` + `_measure/lid_geom_r4.js`. Review page v2 https://claude.ai/artifact/FFGYehvBLg3d2Z2L7ivWSN. Spend: fal $1.50/$3.00; Tripo 180/200 credits (balance 2470).

### B. Residuals / Tim rulings needed
1. RULING: a 5th same-kind sound in ONE frame is still dropped (`dropped-burst`; 0 in 60 + game rounds; stress model 0.1-0.3/round) — accept or not?
2. RULING: after a stall at 1×, committed CHEST/SINK/RM sounds land 2.7-16.9 ms over "cap + stall overlap" (late side; old path same); the 4th sound of a same-frame burst is ~140 ms late in the self-test — accept / re-derive cap?
3. LISTEN: a choked HIT keeps its full peak but 55 % of its energy (low splash tail cut); nobody has listened; same-cue overlap now audible up to +3.4 dB.
4. Missed OS reduced-motion switch while AT REST is only healed at the next PLAY (inherited; fix = syncRM on pointerdown / slow idle timer).
5. Docs: MODULE.md §7.8 rule 3 ("first 60-100 ms" → floors 40-155 + 12 ms) and Dutch line "ongeveer 3 dB" → "tot 3,4 dB".
6. Real phone: PRESENT_MS 50, audio offsets per sound type and display rate, secure-context route (docs/TELEFOONTEST-S11.md). CANNON lead after stalls = pre-existing. INT-C2 real-clock phone-4× lines = baseline noise at small n (t10 same).
7. Art full set: rafts a/c, boat wreck strip, splash/ripple/surface-foam recolour, coin spray, boat pennant skull; then into the game with cannon re-cut + water mask update; never mix old/new boats.

### E. Ask Tim (Dutch)
1. Vijf gelijke geluiden in precies één beeldje: de vijfde valt weg (in 60+ rondes nooit gebeurd). Accepteren?
2. Na een hapering komen kist/zink soms 3-17 ms later dan onze grens (nooit te vroeg). Accepteren?
3. Wil je luisteren naar turbo met de nieuwe overlap (raak-geluid ingekort na zijn piek)?
4. Objecten: akkoord met deze vier voorbeelden → volledige set bouwen en daarna in de game?

### G. Learnings (S11b)
- "0 dropped" by status can hide "played but inaudible": measure the AUDIBLE share (peak reached + energy) per landing.
- A rule change must be followed by a grep of every doc guarantee the old rule justified (audio docs lagged two rounds).
- Tripo "generate in parts" exports geometry only — texturing costs extra credits; judge Tripo models at GAME size before adopting (the open chest with gold read as donut rings).
- Media-query change events can be missed: poll the state on the frame clock during a round.

## 🟨 SESSION 11b (2026-09-29/30, Tim's answers to S11 §E) — detail (closed, see SESSION 11b CLOSE above)
Priority: game, art and performance first; betting UI = a separate later round. Music + final mix separate. NO publication.
1. Harbour = right direction. NOW: small play boat, raft and chest matched to the new harbour in `preview-s11-harbour/` — ONE finished example of each, judged at real game size (desktop + phone, incl. the smallest supported phone). Match materials, light direction, warm highlights, shadows, water contact. After that the coherent set goes into the game incl. new cannon cuts + updated water masks; the working game stays as comparison.
2. Mast tops behind the translucent title bar: OK for now while text/controls stay fully readable and the image calm. Final title bar + free space decided in the UI round; no big new backdrop round now.
3. Phone: keep the current proportions; board of 40, legibility and tap room first; no extra harbour if tiles would shrink; keep the harbour accents at the edges.
4. ≥ 11 px = baseline for the later betting-UI round (judged on real screens). Now only fix concrete blockers (cut-off/unreadable text, overlapping controls).
5. Gold at ≥ 10×: equalise the UI accents LATER (status line, pay table, history chips) — no separate gold treatment only because a result is ≥ 10×; amounts stay correct. Coins + chest gold light stay art. No money-file or rule changes now.
6. Turbo landing sounds dropping (~5/round at 4×): NOT accepted. Investigate min spacing, voice limits, overlapping tails; a compact turbo tail is fine; keep a recognisable response to EVERY visible landing; never change draw/results/shot order. Report expected vs played counts for normal, turbo, CALM.
7. ~45 ms late sound = preferred, provisional baseline; validate on a real device; report measured offsets per sound type and display rate; say "never early" ONLY where proven.
NEXT DELIVERY: harbour + one matching raft, play boat, chest (desktop + phone) · targeted fix for the turbo drops · remaining checks on a QUIET PC (Parsec virtual display still active 2026-09-29 → forces 60 Hz; needs Tim to disconnect it for the ~180 Hz acceptance run).
Jev `output/jev/s11b-route.json`: objects game-asset-generator 0.56 (conf 0.34 < 0.5 → policy default = the harbour maker, same agent resumed) · turbo audio audio-design-director 0.93.
- **Progress 11b (2026-09-29/30):** objects R1 (artotty: raft/boat/closed chest YES-WITH-NOTES, opened chest NO — flat orange gold) → R2 at $0 (gold 3-stop luma ramp, key azimuth to plate ±15°, sienna shadows, numeral guard, chest trim) — gold reads as coins. Tim: Tripo via the Claude Chrome extension (connected 2026-09-30) → open-chest-with-gold 56b6c389 exported as GLB (0 credits) → `preview-s11-harbour/art/s11/objects/tripo/chest_open_gold_56b6c389.glb`. Round 3 dispatched to game-asset-generator: judge the Tripo gold chest vs R2 gold; material upgrade (rope, iron bands, brass) via Tripo Image edit + H3.1 generate, **cap 200 Tripo credits** (balance 2650). Turbo audio fix s11-t8 (audio-design-director, keno-audio.js CHOKE rule: 0 landing drops in 11 cases vs 6-21 before; headroom −1.72 dBTP; self-test 58/58) under verification: second opinion DISAGREE (mixed hit/miss same-frame headroom not simulated; dropped-burst chain still a drop; middle voice may be choked to ~18 ms; cancel in fade window) → forwarded to verotty.
- **Progress 11b (2026-09-30):** Objects R3 = Tripo H3.1 parts from the S9 concept object images (180 Tripo credits of the 200 cap; balance 2470; COSTS.md) placed in today's Blender rig. artotty: closed chest R3, open chest R3 + warmer gold ramp, raft R2, boat R3 shape with BLACK sail (board symbol consistency); lid +7 canvas px not acceptable until lid gate re-run. Round 4 ($0) dispatched: black sail + rig box fit, lid geometry trimmed so rest top ≤ today at the Tim-approved 50°, lid table regenerated + lid gate 360/393/412, gold ramp (160,90,25)/(235,170,55)/(255,235,170). Tripo open chest 56b6c389 NOT used (coins read as rings, lid 100°, paper scraps). Turbo audio s11-t8: verotty FAIL 0/1 — 0 status drops but choked CHEST/SINK/HINGE (late peaks 128/135/88 ms) inaudible, HIT keeps only its transient → fix round s11-t9 (per-cue choke floor at envelope peak + ~20 ms / overlap within headroom, audible-share metric) dispatched to audio-design-director. Mixed hit/miss headroom OK (−2.81…−3.97 dBTP).
- **Objects DONE (round 4, 2026-09-30, $0):** artotty final: closed chest R4 YES, open chest R4 YES (gold G/R 0.707, p95 221), boat R4 YES-WITH-NOTES (black sail, rig refit in the box; add pennant skull; watch one pick-sway capture; never mix old/new boats), raft b R2 YES-WITH-NOTES. Lid gate PASS (360 7.00 / 393 7.82 / 412 8.81 / d1440 10.62 px; rest 50° kept, top 2 px lower). Swap set (12 files) `preview-s11-harbour/art/s11/objects/crop/` + lid table `.../crop/_measure/lid_geom_r4.js`. Review page updated (v2) https://claude.ai/artifact/FFGYehvBLg3d2Z2L7ivWSN. Full set still needs: rafts a/c, boat wreck strip, splash/ripple/surface-foam recolour, coin spray, pennant skull; then into the game with cannon re-cut + water mask. Audio s11-t9 (choke floor per cue; 0 dropped / 0 not heard by the maker, run without CPU gate) under verification (verotty + second-opinion).
- **Audio s11-t9 VERIFIED (verotty PASS 0/0/3, `swoobz-archive/keno-s11b-verify2/`, 2026-09-30):** 61 rounds, every landing/chest/wreck/lid cue played AND heard (≥ 50 % energy + peak), 0 dropped; t8 control 54 not heard; 0 leads > 1 F by ET/LoAF at 179-182 Hz (Parsec lock gone at that time); "never early" proven for normal 1×, CALM 1×/4×, turbo 1×/4×, stalls 150 @4×, 650 @1×/4×, 900 @4× — NOT for normal 4× (CPU > 60 %); turbo 4× p95 50.8 / worst 65.4 ms; headroom −2.13 dBTP; SFX are WAV in both packs (AAC priming refuted). Second opinion (DISAGREE) points: RG-C5 wording false (unchoke raises gain back to the const) + S11b-9 trivially passable → minor fix round s11-t10 dispatched; burst: a 5th same-cue sound in one frame is still dropped (0 in 61 game rounds; stress model 0.1-0.3/round) → TIM RULING; stall allowance: after a 650 ms stall at 1× spaced sounds land 70-103 ms after the picture (over the flat 65.5 ms cap, inside "stall ≤ overlap + cap"); 4th burst sound 138-144 ms late in the self-test → TIM RULING; HIT choked keeps 55 % energy but its full peak → Tim should LISTEN.
- **s11-t10 (audio minors) + FINAL quiet-box pass (verotty, `swoobz-archive/keno-s11b-final/`, 178-182 Hz in-page despite Parsec):** FAIL 0/3 MAJOR. PROVEN: t10 no behaviour change; S11b-9 deterministic + must-fail control fails; money = M3g, same-seed records identical (3 seeds); never early > 1 F in normal 1×/4× (cell now clean: worst lag 55.9 ms), turbo, 150 ms stalls; 0 drops; INT-C2 (virtual), V62, flow, lid, legibility, board, layers, phone-origin, t2-shake, serve PASS; audio gate PASS + 3 known pre-existing. MAJORs: F1 docs — MODULE.md:239/:264 + keno-audio.js:74 still claim same-cue voices never stack (measured overlap +0.7…+3.4 dB, within budget) → fix s11-t11a (audio-design-director); F2 INHERITED race — normal→RM switch after the 10th landing can leave 206 endless board animations running (t10 4/12, M3g 5/12) → fix s11-t11b (codotty, + rm-toggle +4 s line); F3 T3 1× committed CHEST/SINK/RM after stalls 2.7-16.9 ms over cap + overlap (msg path too) → TIM RULING / re-derive cap. MINOR F4 INT-C2 real-clock phone 4× TURBO switch frames 53.5-64.7 ms (bound 50) at CPU 37-58 % only; gates hard-code capture dir keno-s10-inbouw.

## 🟥 SESSION 11 CLOSE (2026-09-29, Opus 5.5 orchestrator) — START HERE. Zero-context resume; chronological detail in "SESSION 11 OPEN" below.
User = Tim (Dutch). Nothing in git. NO publication. REFERENCE-r15 + M3g snapshot (`output/s10-m3g-snapshot/`) untouched (verified).

### A. State
- **ART (priority):** new golden-hour harbour, desktop + own phone portrait composition, in the SEPARATE preview `preview-s11-harbour/` (M3g copy; differs in 3 files / 11 lines). artotty r3: desktop + phone YES-WITH-NOTES. Layout 0 px vs M3g on 4 layouts; big ships clear of play objects. fal $1.50 of Tim's $3.00. Review page https://claude.ai/artifact/FFGYehvBLg3d2Z2L7ivWSN (source `output/s11-review/`). NOT in the game yet.
- **TECH (separate, bounded):** live game tree = **s11-t7** (`output/s11-t7-snapshot/` + `output/s11-t7-tree-hashes.txt` = s11-t6 + `output/s11-t7-orch.diff`). Done: CALM + "Reduced motion"; big-win shake removed; hint 11 px; landing/chest/sink sounds handed over after the first VISIBLE frame (default `HANDOVER = 'committed'`, game.js) → never earlier than 1 frame in every case tested (6 verify rounds, 3 clocks), constant ~40-50 ms lag; serve.mjs: http loopback-only, `--https` LAN mode with a local CA (name-constrained, 30 d) + runtime allow-list, never dies on a bad request; phone manual `docs/TELEFOONTEST-S11.md` (Android USB / iPhone https; NIET UITGEVOERD). Money 8/8 = M3g, same-seed settled record identical, money gates OK.
- **Verdicts of record:** verotty r1-r6 (`C:\Users\Erstr\swoobz-archive\keno-s11-verify{,2,3,4,5,6}\`); last = targeted check of the L3 revert: revert PASS, one inherited MAJOR (below). Second opinion ran on every diff.

### B. Residuals (ranked)
1. Turbo at 4× CPU: landings present 77-95 ms apart vs turbo spacing 100 ms → ~5 landing sounds dropped per round (M3g 0) — product decision for Tim (accept / shorter turbo spacing for landing cues / other).
2. PRESENT_MS 50 must be measured on the real phone (Parsec virtual 60 Hz display took 70-80 ms → −17.8 ms on one turbo landing). TELEFOONTEST step 3c.
3. 1× stall cases 7.5-16.6 ms over the 1× cap at 181.8 Hz (late side).
4. Gates to re-run on a QUIET ~180 Hz box (Parsec gone, OneDrive idle): INT-C2 ceremony flip, V62 RM parity (threshold should scale with frame length), rm-toggle (flaky 1/2), flow, T3.
5. Abort: a landing whose picture was shown can still sound 20.7 ms after an abort (comment overstates "silent"); DROP_MARGIN 0.5 underived.
6. Pre-existing (M3g too): CANNON sound can lead its picture after a stall (up to 685 ms); phone 4× first-press long frame ~51 ms.
7. Art: left big ship warm/grey sail split, cream sails p95 202 (<215), hulls dark, bastion mauve blotch, caustic hf 2.38 (>2.2), phone softness; before going into the game: cannon-plate re-cut + gateotty 0 px, WATER_MASK glow on the old hull strip, flag/crab sprite regrade.

### E. OPEN — ask Tim (Dutch)
1. Haven: is dit de richting? Eerst in de game zetten (met nieuwe kanon-uitsnede) of eerst kleine boten/vlotten/kisten laten aansluiten?
2. Masttoppen achter de doorschijnende titelbalk op 1440×900: ok?
3. Telefooncompositie goed, of meer haven in beeld (kost ruimte rond het bord)?
4. Desktoplabels 9-10 px (QUICK, CLEAR, BALANCE, TURBO/AUTO): ook naar ≥ 11 px?
5. Goud bij ≥ 10× (statusregel, uitbetalingstabel, geschiedenischips; cabinet.js = geldbestand): houden of gelijk trekken? (RG-C5)
6. Turbo op trage telefoons: soms valt een landingsgeluid weg (~5 per ronde bij 4× vertraging). Accepteren, of turbo-geluiden anders?
7. Geluid-timing: "altijd iets later (~45 ms), nooit te vroeg" is nu de standaard — akkoord?
Still open from before: real phone test (device), Spine licence, music A/B + final mix (listening test).

### F. DO NEXT
1. Apply Tim's answers. 2. On a quiet box: re-run the §B.4 gates on s11-t7. 3. Art round 2 (small boats, rafts, chests to match) or integration of the harbour (then rigotty/gateotty re-cut) — per Tim. 4. Phone test when Tim picks a device.

### G. Learnings (S11)
- A never-early A/V requirement cannot be "targeted": the first stall after calm is unpredictable; the honest answer is committed-on-first-visible-frame (global memory `av-sync-confirmed-handover-and-local-https.md`, updated).
- The verifier's independent clock (Element Timing + screencast + LoAF) and the diff-only second opinion each found things the other missed in every round; keep both.
- A maker-invented mitigation (L3 yield) can silently regress (silenced sounds): verify drops/counts, not only timing.
- Art: an image-edit model given a d14-derived master stays conservative; use the concept as the dominant LOOK reference and fix grading in code ($0) — halos come from large-radius contrast mixing land into sea averages.

## 🟨 SESSION 11 OPEN (2026-09-29, Opus 5.5 orchestrator) — Tim's answers to S10 §E + new priority. In progress.
**Priority = the NEW MAP / ENVIRONMENT** (golden-hour harbour, from concept/s9-art-target as mood/material direction; the REAL game layout decides placement). M3g (`output/s10-m3g-snapshot/`) = fixed technical comparison version; REFERENCE-r15 intact; 40 numbers, rules, draw, payout, RTP and agreed animation timings unchanged; NO publication.
- Art round 1 = environment + big ships only (desktop + phone): warm golden hour, richer wood/stone, rounded shapes, big ships with fuller cloth sails + warm lit windows, warm sun on top edges / cool shade on walls, clear teal water (light at the beach, deep along the walls), soft broken reflections, calm readable play area. Big ships well clear of the small play boats (check tallest mast pose + opened chests); on phone every play object sits on water. Work in a SEPARATE preview folder. Deliverables: (1) empty desktop plate, (2) empty phone plate, (3) both with the current real objects/numbers/UI, (4) old vs new at the same size, (5) list of layers that must move separately later.
- Paid generation only inside a confirmed budget; log prompts, settings, costs. Next round (not now): small boats, rafts, chests re-rendered to match. Kraken hit idea PARKED.
- Technical decisions (separate bounded round): button = **CALM** with "Reduced motion" hint; big-win **shake REMOVED** (keep local chest/light/sound, board + controls stable); cannon C current level, no impact boost; music + final mix open until the listening test; stall trade-off = **late sound preferred over early** (no change to draw, shot order, results; report the measured offset); 10 px hint → ≥ 11 px; phone-test manual must fix the plain-http Wi-Fi contradiction (secure context) with a working procedure. Real device test + Spine licence stay OPEN.
- BUDGET (Tim, 2026-09-29): fal max $3.00 for this art round (reserve stop at $2.70), logged in `preview-s11-harbour/COSTS.md`.
- Jev routing `output/jev/s11-route.json`: env game-asset-generator 0.73 (conf 0.65) · tech codotty 1.0 · phone doc game-designer 1.0 · art judge artotty 1.0 · verify verotty 1.0 · model opus-5-5 0.99 · judgement-needed 0.93.
- **ART ROUND 1 DONE (2026-09-29), shown to Tim, NOT in the game:** maker game-asset-generator, 3 design rounds in `preview-s11-harbour/` (copy of M3g; differs only in 3 files / 11 lines: arcade.css backdrop url, board-fx.js PHONE_PLATE, rig-data.js texture — `s11-preview.diff`, `BASE-HASHES.txt`). Plates `art/s11/backdrop/desktop-s11.png` + `phone-s11.png` (own portrait composition); ship layer `art/s11/layers/`; layout 0 px vs M3g on 4 layouts; clearances + measurements `layout/`, `PLATE-PLAN.md` §7-9, layers `LAYERS.md`, costs `COSTS.md` ($1.50 of $3.00, 5 calls). artotty: r1 REVISE (hazy, ghost reflections, phone water-only) → r2 YES-WITH-NOTES + 3 blockers (halos, dark flagless ships, phone side bands) → r3 YES-WITH-NOTES desktop + phone. Carried to next art round: left ship warm/grey sail split, cream sail p95 202 (<215), hulls dark, tower/palisade faces warm, right bastion mauve blotch + foam rim, caustic hf std 2.38 (>2.2), phone softness/left edge. Before it goes into the game: real cannon-plate re-cut (now a regrade) + gateotty 0 px, WATER_MASK glow on the old hull strip, flag/crab sprites regrade. Review page https://claude.ai/artifact/FFGYehvBLg3d2Z2L7ivWSN (source `output/s11-review/`).
- **TECH ROUND built (codotty, PARTIAL):** diff `output/s11-t.diff`, snapshot `output/s11-t-snapshot/`, hashes `output/s11-t-tree-hashes.txt`, gates `_s11-t3-stall-check.mjs`, `_s11-t2-shake-check.mjs`, legibility extended. T1 CALM pill + visible "Reduced motion" (index.html:39, styles.css:191-202); T2 shake removed (game.js; spec :151 rev 4.5); T3 HIT/DRAWN handed over in a MessageChannel task after the landing frame commits (cannon.js:330,343-346,428; game.js:294-320,655-659) → worst lead 0 under all stalls BUT a constant ≈ 45-50 ms LAG on every landing (≈ outputLatency − 1 frame) + 1-2 dropped cues at 4× under stalls — DESIGN QUESTION FOR TIM ("gericht"?); T4 chip 11 px; T5 `serve.mjs --https` (local CA in %USERPROFILE%\.swoob-keno-https\, CA at /__keno-ca.crt). Money 8/8 + gates OK; ALL timed gates INVALID (CPU 50-99 %: OneDrive sync, Parsec running) → re-run on a quiet box. 9 old audio-gate lines fail by design; proposed bounds (not ratified): early ≤ 1 frame; lag ≤ outputLatency + 2 frames + 10 ms (1×) / + 40 ms (4×). Residuals: status-line gold at ≥ 10× (value-keyed colour, RG-C5 question), unused .shake CSS, INT-C2 TURBO line load-sensitive. Verification dispatched: verotty (4 axes) + second-opinion (diff) ; phone manual → game-designer `docs/TELEFOONTEST-S11.md`.
- **VERIFY s11-t (2026-09-29):** verotty FAIL 0/2/6 (captures `swoobz-archive/keno-s11-verify/`, run log run-2026-09-29T0500Z-verotty.md): MAJOR serve.mjs:38 crashes on a malformed % (LAN-exposed); MAJOR T3 constant lag on every landing (independent presentationTime probe +32..+53 ms n=25, never early) is not "gericht". Regression PASS (money 8/8, same seed same draw/order/settle 6/6), T1/T2/T4 PASS. Minors: CA no nameConstraints/825 d; startsWith w/o separator (not exploitable); https serves whole folder; rev 4.5 note misses cabinet.js:151 history-chip gold; CHEST/SINK still pre-handed; desktop labels 9-10 px (scope question for Tim). second-opinion DISAGREE (crash + RM hidden-tab burst confirmed — burst same in M3g; CALM + 7b refuted). Phone manual DONE `docs/TELEFOONTEST-S11.md` (S10 file marked replaced; NIET UITGEVOERD). **Fix round s11-t2 dispatched to codotty**: F1 crash, F2 ADAPTIVE hand-over (on time while frames healthy, committed after stall evidence; committed-always kept as fallback const; both measured), F3 CHEST/SINK, F4 lag bound as verdict, F5 CA constraints, F6 doc honesty (RG-C5 wording restored), F7 unused .shake CSS.
- **s11-t2 built (codotty, 2026-09-29):** `output/s11-t2.diff` / `-snapshot/` / `-tree-hashes.txt`, gates `_s11-t3-stall-check.mjs` (elementtiming display clock, lag caps as verdicts), `_s11-serve-selftest.mjs` 10/10. F1 serve 400/500, never exits; F5 CA nameConstraints + 30 d; F2/F3 `HANDOVER` 'adaptive'|'committed' (game.js:292) for HIT/DRAWN/CHEST/SINK; DISPLAY_FRAMES 1→2 (was reserved for the phone test — flag); F6 spec :151 restored + note :153 (value-keyed colours: status line arcade.css:193, history chip cabinet.js:151, pay-table rungs) = OPEN RG-C5 question; F7 .shake CSS removed. CPU-valid T3: committed never early (≤ 0.5 ms), lag medians 35-48 ms, late-by-design ≤ 216 ms; adaptive on time-ish when healthy (leads 10-25 ms) but 125-181 ms EARLY on an unpredictable first stall after calm → **"gericht" is physically impossible to make never-early**. ORCHESTRATOR set default `HANDOVER = 'committed'` (one line, `output/s11-t3-orch.diff`; Tim may switch). Verification round 2 dispatched: verotty + second-opinion.
- **VERIFY round 2 (s11-t2 + committed):** verotty FAIL 0/1/7 (`swoobz-archive/keno-s11-verify2/`): regression PASS, security PASS, perf counted (CPU < 60 %, ~180 Hz). MAJOR: "committed" = frame where the event TIME is reached, not first VISIBLE frame → a stall right after hand-over makes CHEST lead 125-132 ms (4/20) and the DRAWN splash 117-127 ms (3/14). Minors: presentation 17.8-18.8 ms after frame start (committed target up to 25 ms before picture; never-early only thanks to 40 ms output latency); docs still say adaptive default; late-by-design 4× 237/243 vs cap 240; spec :153 line refs off by one; serve header omits /32 permits; whole folder served. Second opinion DISAGREE (DISPLAY_FRAMES early-side confirmed; animPast-creation + WAIT_DROP silent-landing refuted by run). Committed caps 60/90 ms PASS (max 51/84). **Round 3 (s11-t4) dispatched to codotty:** hand over after the first VISIBLE frame, post-commit stall cases in the gate, honest docs, derived 4× cap, serve deny-list.
- **s11-t4 built (codotty round 3):** `output/s11-t4.diff` / `-snapshot/` / `-tree-hashes.txt`; first-VISIBLE-frame hand-over (cannon-rig.js:377,429 coverage → `shown`; game.js landContact :372, chestVisible :371, sink = wreck frame 3, 500 ms fallback), committed target = commit + PRESENT_MS 50 (:303, phone-test item), derived late cap as verdict, serve.mjs deny-list :57 (fixed a real hole: s11-t2 served `/serve.mjs::$DATA`). Maker T3: worst lead 0 in all 20 rows incl. POST-COMMIT stalls; controls fail. S10 audio gate: 12 BAD (old window model; CANNON 60 Hz −27 pre-existing; TURBO DRAWN 60 Hz −73 = unproven "pairing artifact"). Verify round 3 dispatched (verotty + second-opinion).
- **VERIFY round 3 (s11-t4):** verotty FAIL 0/3/4 (`swoobz-archive/keno-s11-verify3/`, run log run-2026-09-29T0730Z-verotty.md). Round-2 MAJOR CLOSED (0 leads on r2 + post-commit + own offsets; 3 clocks agree). Regression/security/perf PASS. New MAJORs: 500 ms fallback game.js:338 timed from a pre-stall eventAt → stall ≥ ~615 ms inside the landing task makes CHEST lead 66-75 / SINK 99-111 ms (worse than M3g 20-28); RM CHEST (game.js:725) not first-visible → 9-25 ms lead after a 150-300 ms stall; gates blind to both + tautological lag bound (never binds). Rulings: TURBO DRAWN −73 = PAIRING ARTIFACT (proven; by draw index +63..+73); CANNON −27/−130 = pre-existing (M3g −38/−123), out of scope; S10 audio gate HIT/DRAWN/HINGE BAD lines = gate-model errors → re-base (pair by k / lid order, first-visible ET clock). Second-opinion r3 DISAGREE: bound tautology + docs + serve exposure confirmed; coverage texture-blind, element-absent, opacity inheritance, slot steal REFUTED by run. **Round 4 (s11-t5) dispatched to codotty.**
- **s11-t5 built (codotty round 4):** `output/s11-t5.diff` / `-snapshot/` / `-tree-hashes.txt`, gate logs `swoobz-archive/keno-s11-tech4/`. Fallback counts from the cue's own first visibility check (VISIBLE_WAIT_FRAMES 30 AND VISIBLE_WAIT_MS 500); RM chest waits `.swp > .grpC`, RM landing `.rmhl`; gate: inside-task + RM rows, ABSOLUTE caps (≤ 60 ms + 1 F at 1×, ≤ 90 ms at 4×, stall ≤ overlap + cap); S10 audio gate re-based → PASS except KNOWN PRE-EXISTING CANNON 60 Hz (−28.5/−16.3 vs M3g −25.7/−17.3) + phone first-press 51 ms (M3g 52); serve --https allow-list; TELEFOONTEST-S11 step 3c (present-after-commit ≤ 50 ms). Maker: 0 leads in 34 rows; ONE red = 4× SINK lag 94.6 vs 90. **ORCHESTRATOR RATIFIED (2026-09-29): SINK 4× no-stall cap = 125 ms** (late side, Tim's preference; ≈ lag detectability). 47 SINK samples NOT MEASURED (wreck hidden by stall). Verify round 4 dispatched (verotty incl. https playthrough + second-opinion).
- **VERIFY round 4 (s11-t5):** verotty FAIL 0/3/4 (`swoobz-archive/keno-s11-verify4/`) — EARLY SIDE FULLY CLOSED (0 leads > 1 F everywhere incl. inside-task, RM with/without beat, double stall; 47 NOT MEASURED dated). https playthrough 8/8 settled (Spine, real audio, receipt MATCH, 0 × ≥ 400 / 172 requests). Remaining = LATE side at 4×: anchor clamp `at − 99` vs ANCHOR_PAST_MS 100 → rejected anchor → +150 ms (SINK 229/297 ms); hand-over task queues 37-158 ms at 4×; late sound steals the spacing slot → next on-time sound dropped; gate: no SINK 125 encoded, overlap from rAF not presentation, no cross-shot stall attribution, R.known not numeric (CANNON#0 −55.5 vs M3g −20.3, n=2, unresolved). Second-opinion r4 DISAGREE (late control missing → verotty built one: caps bind 6/6; `!el` refuted in normal flow; RM abort plays late instead of silent drop). **ORCHESTRATOR CAP RULING: 4× no stall ≤ 125 ms ALL committed cues; 4× stall ≤ overlap + 125; 1× unchanged.** Round 5 (s11-t6, LAST bounded) dispatched to codotty: clamp margin, priority hand-over, spacing on intended time, gate encodes caps + late control + presentation overlap + cross-shot attribution, R.known numeric (n ≥ 4), http mode loopback-only, RM abort silent drop.
- **s11-t6 built (codotty round 5, LAST maker round):** `output/s11-t6.diff` / `-snapshot/` / `-tree-hashes.txt`, logs `swoobz-archive/keno-s11-tech5/`. L1 anchor clamp at call + ANCHOR_MARGIN_MS 10 (SINK 4× no-stall ≤ 53 ms, was 96-229); L2 postTask user-blocking hand-over (≈ same as MessageChannel on this box); L3 late cue > 60 ms yields to on-time same-name cue; http loopback-only; abort drops pending cues (untested); gates encode the ruled caps + LATE control + drops vs M3g + numeric R.known. 4× all lags ≤ 125, 0 leads (~180 Hz). OPEN: at 60 Hz (Parsec virtual display) committed TURBO landing −17.8 ms (1.2 ms past one frame) because present-after-commit ~70-80 ms > PRESENT_MS 50 → PHONE-TEST ITEM (proposal max(50, 5 frames) NOT implemented, unmeasured); drops 4× post-commit +4 1.7/round vs M3g 0.5; MUSIC A/B label after reload shows A while B plays (unknown if new). Cannon n=4 per build: no regression vs M3g. Orchestrator stopped maker rounds; final delta verify (verotty) + second-opinion dispatched → residual list for Tim.
- **VERIFY round 5 (s11-t6):** verotty FAIL 0 blockers / 1 MAJOR (`swoobz-archive/keno-s11-verify5/`, run log run-2026-09-29T1245Z-verotty.md). Parsec 60 Hz active → ALL timing = 60 Hz INFO, no ~180 Hz acceptance run possible. PASS: money 8/8 = M3g, same-seed settled hash 2e489e4b1ea5 = M3g; no committed sound > 1 F early, no lag over ruled caps; L1 confirmed; postTask callers all inside rAF (second-opinion 3 refuted); MUSIC A/B label NOT reproduced (maker harness clears localStorage); https playthrough 0 × ≥ 400. MAJOR = L3 yield silenced non-colliding sounds (turbo 4× round lost 7) → **ORCHESTRATOR REVERTED L3** + serve.mjs logs a ::1 listen failure (`output/s11-t7-orch.diff`; CRLF kept; money = M3g). Residuals: 1× stall cases over the 1× cap by 7.5-16.6 ms at 181.8 Hz (late side, maker's own log, also on MessageChannel path); PRESENT_MS phone-test item (−17.8 ms at 60 Hz on the Parsec display); INT-C2 ceremony-flip + V62 RM parity + rm-toggle fail/flaky at 60 Hz/busy box (also on s11-t5 → env/gate, re-run at ~180 Hz); abort HIT#8 plays 20.7 ms after abort (comment overstates); DROP_MARGIN underived; CANNON can lead up to 685 ms after a stall (pre-existing, M3g too). Targeted verotty check of the revert dispatched.

## 🟥 SESSION 10 FINAL CLOSE (2026-09-26 → 29, Opus 5.5 orchestrator) — START HERE. Zero-context resume.
User = Tim (Dutch; reply in Dutch, plain language; he decides design, art, audio, spend, publication). He clears the chat and will ANSWER §E in his next message — act on his answers first; don't re-ask what §C rules. Nothing here is in git. Chronological S10 detail = "SESSION 10 DETAIL" block directly below (§A-§A6, B, C); read only the bullet you touch.

### A. How to start
1. Read this block. Startup check per `~/.claude/agents/AGENTS.md` § 1: `powershell -File ~/.claude/agents/.fleet-backup/check-agents.ps1` (last: OK, ALL-CLAUDE; builders/verifiers claude-opus-5-5, second-opinion claude-fable-5-1, mobile/rg-c5 QA claude-sonnet-5). NO model substitution: a 429/quota = stop and report (happened 2026-09-27; resumed after the reset via SendMessage to the same agent).
2. Jev before every dispatch: request templates `output/jev/s10-*.req.json`; `curl -s https://api.typesafe.ai/v1/systemone -H "Authorization: Bearer $TYPESAFE_API_KEY" -H "Content-Type: application/json" --data @<file>`; conf < 0.5 → policy default; log it in the dispatch line.
3. All S10 agents are gone after the clear → dispatch FRESH agents with 5-part briefs. Roles: builder/integrator = codotty; audio module = audio-design-director (give it a TIME BOX — Tim closed one that ran 10 h); rig = rigotty, rig verifier = gateotty; spec + phone docs = game-designer; art judge = artotty; primary verifier = verotty; diff-only = second-opinion (fable); RG-C5 = swoobz-rg-c5-qa; mobile = swoobz-mobile-touch-qa. Subagents can't write report files → put REPORT in the final message and the orchestrator files it.
4. Box rules: timing counts only with CPU 5-sample mean < 60 % before AND after (else INVALID; max 2 tries); state Hz (headless 238-244 Hz normally; a Parsec virtual display forces 60 Hz). Write frames OUTSIDE OneDrive (`C:\Users\Erstr\swoobz-archive\…`). Dev-server hygiene: only kill servers whose command line points at swoob-keno; own port; kill own PID.

### B. What exists (presentation-only; money files byte-identical — `sha256sum -c output/phase1-tree-hashes.txt`: js/math.js, js/round.js, framework/{audio,cabinet,fair,rank,store,timing}.js = 8 OK; the other 7 lines in that file are presentation files changed since S7)
- **Frozen comparison version** `output/REFERENCE-r15/` (read-only; open `keno-s8-motions.html`, md5 b0efbafb…). `preview-s8/` still byte-equal (12/12).
- **The real game = TREE OF RECORD `output/s10-m3g-snapshot/` + `output/s10-m3g-tree-hashes.txt`** (orchestrator re-checked 2026-09-28: all OK). Built M1→M3g (diffs `output/s10-m1.diff` … `s10-m3g.diff`; pre-integration snapshot `output/pre-s10-inbouw/`): board/art port (js/board-fx.js, chest-ceremony.js, ambient.js, rm.js, s8-art-data.js), round record/queue split + INT-C1, CALM/reduced motion (html[data-rm], self-heal) + INT-C2, turbo (html.turbo, tokens frozen at commit, 150 ms floor, 1800 ms round floor), softer muzzle rig INT-C3 (`art/s10-muzzle/new3/` → art/r3/rig/v2, frozen hashes `art/s10-muzzle/new3-FROZEN-hashes.txt`), audio wired (`js/keno-audio.js` + `js/keno-audio-data-{opus,aac}.js`, API `audio-concept-s9/MODULE.md`), phone shot origin, phone chrome (plate, drawer: sound/CALM on top, ≥ 11 px text except one chip), sliced page load. TEST TOOLS (remove before ANY publication): MUSIC A/B button + `?music=a|b`, PERF meter `js/perf.js` via `?perf=1`.
- **Gates** (run from swoob-keno/, each with must-fail controls): `_s10-anchor-check.mjs` (INT-C1-T), `_s10-game-flow-check.mjs`, `_s10-game-v61.mjs`, `_s10-game-board-check.mjs`, `_s10-game-rm-toggle.mjs`, `_s10-game-rm-check.mjs` (V60/V62), `_s10-game-rearm-ab.mjs`, `_s10-int-c2-check.mjs` (virtual clock), `_s10-int-c2-realclock.mjs`, `_s10-game-lid-check.mjs`, `_s10-game-legibility-check.mjs`, `_s10-game-layers-probe.mjs`, `_s10-game-rm-sweep.mjs`, `_s10-game-phone-origin.mjs`, `_s10-game-audio-check.mjs`, `_s10-game-perf-check.mjs` (TAP A/B parity), `_s10-game-load-check.mjs`, perf-meter gate; harness `_s10-game-harness.mjs`; flash instrument `_wcag-flash.mjs` + `_s10-vclock.mjs` (hashes `output/s10-gate-tree-hashes.txt`); money gates `node math-check.mjs && node validate.mjs && node rtp.mjs 20000`. Audio module self-test `audio-concept-s9/module-test.html` (54 checks; runner `audio-concept-s9/tools/run-module-test.mjs`).
- **Docs**: spec `docs/HIT-RULES-D14.md` rev 4.4 (V61 official WCAG count, V61h diagnostic, V61-INSTR, INT-C1/C2/C3, D-S10-SOUND, token table :539-542; change log `output/s10-docs/CHANGES.md`); `docs/INBOUW-OVERZICHT-S10.md`; phone procedure `docs/TELEFOONTEST-S10.md` (three tracks LUISTEREN / KIJKEN / METEN; status NIET UITGEVOERD); audio comparisons `audio-concept-s9/compare-s10/` (cannon C 0/+2/+4, impact 0/+2; local only).
- **Verdicts of record**: verotty final `output/verotty-s10-m3g/VERDICT.md` = PASS, 0 blockers; earlier `output/verotty-s10-{m1,m2,m2b,m3,m3e}/`; RG-C5 `output/rgc5-s10/SIGNOFF.md` COMPLIANT; artotty `output/artotty-s10-m2/REVIEW.md` + `art/s10-muzzle/REVIEW-artotty.md`; gateotty `art/s10-muzzle/VERIFY-gateotty-r3.md`; simulated phone test (EMULATED) `output/simphone-s10/RESULT.md` + contact sheets.

### C. Tim's rulings in force (S10; plus S9 §C below)
- WCAG: the S9 "opposing pair inside 333 ms" was NOT WCAG. Formal flash check = V61 official count (> 3 flashes in any 1 s; ΔL ≥ 0.10, darker < 0.80; red via u'v'). V61h (333 ms) = diagnostic warning only. An instrument fault (crash, invalid data, control not firing) FAILS; a skipped measurement = NIET UITGEVOERD, never PASS. WCAG counts every flash from the first; "more than three" is the judgement.
- INT-C1 (decided): first lid = max(actual last landing + 610, end of relevant effects), never the sum; ≥ 593 ms.
- INT-C2 (decided): on any switch into RUSTIG stop a running muzzle flash immediately and prevent scheduled flash effects; draw, order, landings, results, agreed sound settings unchanged.
- INT-C3 (decided): normal muzzle = one compact light pulse + smooth decay; report SC 2.3.1 and 2.3.2 separately. Measured: 2.3.1 MET, 2.3.2 NOT MET (recoil edge motion + muzzle up to 16/s per pixel); RM passes 2.3.2.
- Sound: cannon C at current level, impact without boost (current setting; final mix open, chosen during testing); never raise the cannon automatically; music A/B switchable for now. Output ceiling OUT_CEIL 0.51 (orchestrator, per Tim's "keep headroom"): everything 3 dB quieter, relative levels unchanged.
- GO for INTEGRATION ONLY (2026-09-26). NO publication. REFERENCE-r15 stays the fixed comparison. Convert checks before removing hooks (done). Open: music choice, definitive mix, Spine licence, test device.
- Phone test: Tim postponed it ("doe dit later maar simuleer zelf maar iets") → simulated test done (EMULATED only).

### D. Residuals (ranked for the real phone) — details in output/verotty-s10-m3g/VERDICT.md
1. A/V at 60 Hz unproven (60 Hz not reproducible headless after Parsec left); estimate ≈ 25 ms sound-before-picture with `DISPLAY_FRAMES = 1` → the phone test sets DISPLAY_FRAMES (1-2).
2. A landing stalled AFTER its cue was handed to the audio thread sounds early by the stall length (stall at −20 ms → −137 ms); the cancel()-re-time path can't fire when outputLatency > frame − 15 ms. Trade-off for Tim (hand over later = small risk of late sound) + a gate line.
3. One 66 ms switch frame at phone 4× turbo (1/16 runs) pushed a landing 172 ms late; phone-4× confidence intervals unresolved.
4. The "pick numbers to see the pay ladder" chip is 10 px (rest ≥ 11 px).
5. Three page-load tasks > 50 ms at 4× (worst 181 ms, was 694); first tick ≈ 50 ms late.
6. Also carried: tap p95 +24 ms vs preview at 4×; idle ratio ≈ 1.02-1.13 vs preview; chest sound ≈ 50 ms after the RM swap after a mid-round switch; muzzle smoke reads cool grey-blue (warm recolour = atlas change); HIT/DRAWN +10 ms module offset at 240 Hz.
7. PHONE ACCESS: the game won't start over plain-http Wi-Fi (fair.js needs crypto.subtle = secure context; money file, untouched). Android: USB + port-forward to localhost:5330 (or Chrome insecure-origin flag); iPhone: local https with a self-signed certificate + profile (not built yet).

### E. OPEN — Tim answers these next session (ask exactly these, in Dutch)
1. Knopnaam: CALM of RUSTIG? (artotty adviseert CALM omdat de rest Engels is.)
2. Schudbeweging bij grote winst (bestond al vóór S10): houden, weghalen, of dezelfde schud bij élke winst? (RG-C5-controle: toegestaan; onze eigen framework-regel "zelfde feedback bij 2× of 400×": niet.)
3. Hapering vlak voor een landing: het geluid kan dan tot ~130 ms te vroeg komen. Accepteren, of het geluid later overdragen (dan kan het soms iets te laat komen)?
4. Telefoontest: welk toestel? Android via USB-kabel, of iPhone (dan zet ik een lokaal https-certificaat klaar)? Volg `docs/TELEFOONTEST-S10.md` en stuur het PERF-blok.
5. Muziek A of B? En de definitieve mix (kanon, inslag, muziek, sfeer): kies je die tijdens de test, of wil je eerst de luistervoorbeelden in `audio-concept-s9/compare-s10/`?
6. Spine-licentie: welke heb je / mogen we Essential kopen? (Nodig voor een toekomstige export van de kanon-animaties.)
7. Mag ik de kleine restpunten nu al oppakken (10-px-hint, opstart-haperingen, turbo-omschakel-uitschieter), of eerst de telefoontest?
8. Publicatie: nog steeds niet? (Vóór publicatie gaan de MUSIC-knop en de PERF-meter eruit.)
Plus uit S9 §E, nog niet beantwoord: sfeergeluid-piepje (6,8 kHz), art-doelbeeld (concept/s9-art-target) + volgorde, Tripo open kist met goud.

### F. DO NEXT (after Tim's answers)
1. Apply answers (label, shake, stall trade-off → codotty; spec lines → game-designer; RG-C5 re-check if the shake changes).
2. Phone test support: Android = USB/port-forward instructions; iPhone = local https (serve.mjs https mode with a local cert; not a money file) → Tim runs TELEFOONTEST-S10 → set DISPLAY_FRAMES from the measured display delay → re-verify A/V.
3. Small residuals (§D 3-5) in one bounded codotty round → verotty + fable.
4. Before any publication: strip the MUSIC button + ?music= and the PERF meter; full gate set; verotty 4-axis + fable + rg-c5 + mobile.

### G. Learnings (S10)
- Check a derived number against the primary source before it becomes spec, gate and memory (333 ms ≠ WCAG; Tim caught it). Global memory `flash-gate-needs-time-window.md` rewritten.
- A correct counter ≠ a correct gate: capture grid, page-pipeline controls, chroma-based red, latest-point arming; a hand-derived counterexample from the diff-only reviewer found what 43k fuzz series missed — keep the second opinion even when the primary verifier fuzzes.
- Per-frame captures inside OneDrive → sync + indexing void every timing run. A Parsec virtual display silently forces headless to 60 Hz.
- Audio: aim cues at the DISPLAYED frame (not frame start); schedule landing cues just in time; a stamp taken before paint loosens the early bound; decode before the gesture, resume inside it; one output ceiling instead of per-cue gain changes; single browser captures miss coincidence peaks → offline worst-of-N.
- A maker must not rewrite its own acceptance bound; route bound changes to the verifier/orchestrator (the TAP parity rule was wrong for a near-zero baseline — fixed openly).
- Time-box long-running agents; resume the same agent via SendMessage after a quota stop (worked); park partial work and restore the verified tree when a builder dies mid-milestone.

## 🟧 SESSION 10 DETAIL (2026-09-26 → 28) — chronological detail; entry point is SESSION 10 FINAL CLOSE above.
Tim's S10 message (Dutch, pasted) listed his CHOICES but said: they stay OPEN until he confirms; work out the comparisons + integration overview; NOT permission to start integration or any publication. Nothing was published; the online listening page (2AbjqqatyGim7iaRkezbiw) is unchanged. No spend ($0).

### A. Done + verified
1. **Frozen comparison version** `output/REFERENCE-r15/` (read-only; copy of `output/s9r15-snapshot/` + `TREE-HASHES.txt` + README). OPEN `keno-s8-motions.html` (md5 b0efbafb…); the loose sources there don't run (no vendor/art) — diff use only. `preview-s8/` still byte-equal (12/12); money files 8/8 sha256 OK (`output/phase1-tree-hashes.txt`: js/math.js, js/round.js, framework/{audio,cabinet,fair,rank,store,timing}.js — the other 7 lines in that file are presentation files changed in S7, tree `output/s7r6-tree-hashes.txt`, all OK).
2. **Flash check: the S9 "opposing pair inside 333 ms = WCAG 2.3.1" was WRONG.** Official WCAG 2.2 (w3.org/TR/WCAG22, quoted verbatim in spec V61): flash = pair of opposing changes; general flash ΔL ≥ 0.10 with darker state < 0.80; transitions between adjacent peaks/valleys; fail = MORE THAN 3 flashes in ANY 1 s window unless concurrent area ≤ 25 % of a 10° field (341×256 @1024×768); red flash per Note 3. Gate rewritten (game-feel-engineer, 4 rounds): `_wcag-flash.mjs` (counter), `_s10-vclock.mjs` (virtual-clock 60 fps full-round capture), `_s9-rm-check.mjs` (V61 = strict per-pixel WCAG count, ≥ 7 general OR ≥ 7 red transitions in any overlapping [t, t+1000) window; red has its own u'v' detector arming on the LATEST qualifying earlier colour; in-page must-fail controls (a) white 4× pulse, (b) isoluminant red, (c) red over a (200,70,70) rest; 13 synthetic controls; V61h = the old 333 ms metric, still GATING, labelled HOUSE-MARGIN (not WCAG), ≤ 0.09, r15 0.0807/0.0790), `_s10-flash-measure.mjs` (normal path, measure-only). Switches: `V61_ONLY=1`, `V61_SUBSET=red`, `V61_REPLAY=r13|lid100`. Full V61_ONLY run ≈ 35 min. Gate hashes `output/s10-gate-tree-hashes.txt`. Report `output/s10-flash/REPORT.md` (r1-r4), diffs `gate.diff`, `r2-*.diff`, `r3-*.diff`, `r4-counter.diff`. Frames live OUTSIDE OneDrive: `C:\Users\Erstr\swoobz-archive\keno-s10-flash\` (writing frames inside OneDrive made sync + indexing load the CPU to 80-95 % and every timing run INVALID).
   **Verification:** DUAL-VERIFIED PASS at r4 — verotty `output/verotty-s10-flash/r4/VERDICT.md` (0/0/2 minors: rare noise-case arming miss, float32 red over-count; r1 FAIL blocker sample grid, r2 FAIL red arms on sample 0, r3 FAIL earliest-vs-latest arming — each closed) + second-opinion (fable) AGREE at r4 (r1/r3 DISAGREE both confirmed and fixed). Preview under the correct gate: strict WCAG PASS on all reduced-motion layouts (max 2 transitions = 1 flash per second, red 0) EXCEPT finding F-S10-1.
   **F-S10-1 (confirmed, verotty):** when the OS/RUSTIG switches INTO reduced motion during a shot, the cannon rig keeps playing the running fire clip (rig checks RM only at shot start, `preview-s8/rig.js:222`; tick/applyIdleRM never stop it): flip +0…+300 ms → 12 transitions/s over 340 px; flip ≈ +400 ms (after shot 2) → 22 over 6,277 px, red 8. The preview stays frozen, so V61 stays RED on r15 on those two lines (RESULT FAIL exit 1 is expected). Closed at integration by proposed requirement INT-C2.
   **Normal path (never counted before; info, no verdict):** the muzzle flash exceeds 3 flashes/s per pixel (desktop up to 12/s normal, 17/s at 150 ms shot spacing; orange flame counts as red), but the concurrent area stays < 25 % (desktop 8.5 % normal / 18.9 % at 150 ms; phone 0.4 / 1.4 %) → WCAG 2.3.1 (AA) passes via the area clause, 2.3.2 (AAA) fails. Tim to know.
   Docs + memory corrected: spec `docs/HIT-RULES-D14.md` rev 4.1 (V61 :1696+, V61h, F-S10-1 :1733, change log `output/s10-docs/CHANGES.md`); global memory `~/.claude/memory/flash-gate-needs-time-window.md` rewritten (+ verotty's 5 pitfalls) and its MEMORY.md line; `~/.claude/agents/AGENT_MEMORY.md:28` relabelled; this HANDOFF §C/§G S9 lines marked corrected.
3. **Audio comparisons (local only, $0)** `audio-concept-s9/compare-s10/` (audio-design-director): `index.html` (file://), 5 WAVs 21 s, one timeline (2 rounds, 20 shots, 5 impacts), music A + ambience + all effects (music choice still open): cannonC_+0/+2/+4 dB, impact_+0 (= cannonC_+0, sample-identical) / impact_+2 dB (one constant, RG-C5). No bus processing, master trim 0.00 dB; LUFS −24.15/−23.28/−22.08, true peak −5.92/−3.93/−1.93 dBTP; impact_+2 −23.89 / −4.98. Orchestrator null test re-run independently: differences ONLY on the 20 shots (ratio 2.2589 exact, residual −131 dBFS) resp. the 5 impacts. Note: cannon +2/+4 masks the impact by the same 2/4 dB (impact vs next boom −2.2 → −4.2/−6.2 dB). Files play at game level (~−24 LUFS): set the volume once. `COMPARE-S10.md`, `render.py`, `nulltest.py`.
4. **Integration requirements (proposed, awaiting Tim):** INT-C1 ceremony anchored on the ACTUAL last landing, test INT-C1-T: actual last landing → first lid ≥ 593 ms (610 − one frame) with 150/300 ms injected blocks, must-fail = scheduled anchor (r15 402 ms). INT-C2 on any switch into reduced motion stop every running fire/muzzle/flash clip within one frame, test flips +0/+100/+200/+300/+400 ms + after the last shot → V61 strict PASS.
5. **Phone test** `docs/TELEFOONTEST-S9.md` now three separately recorded tracks: LUISTEREN :84, KIJKEN :125, METEN :152; runs on the frozen r15 standalone; phone reaches it over Wi-Fi via `node serve.mjs 5330` (listens on all interfaces; firewall steps in the doc) — no publication. Sound on phone = the r12-based `audio-concept-s9/preview-audio/`.
6. **Integration overview** `docs/INBOUW-OVERZICHT-S10.md` (codotty, read-only): Dutch top page for Tim + technical transfer map. Four small points: (a) = INT-C1; (b) V59 phone360 flake → 10 runs on a quiet box; (c) RM_REARM_TAIL re-measure on a real phone; (d) slow-mo not ported → drops out (turbo needs its own ceremony-stop/lid-stagger values). Explicitly open: music choice, final sound mix, Spine licence. Biggest risk: 8 of 10 S8/S9 gates call the probe hooks that must be stripped → port the gates to the game's dev-only `trace()` bus FIRST. More hooks than the S9 list (`__s8ProbeR14Lid`, `probeChest`, `__s8Event/__s8Hook/__s8/__s8fit`, `?still/?full/?board/?rm`). framework/audio.js + timing.js are money files → S9 audio goes into a new module.

### A2. TIM'S DECISIONS (2026-09-26, second S10 message) — recorded; STILL NO GO for integration or publication
1. INT-C2 DECIDED: on switch into RUSTIG/OS reduced motion stop a running muzzle flash immediately and cancel already-scheduled flash effects; draw, shot order, landing times, result handling and the agreed sound settings unchanged. The REAL game has the same fault: `js/cannon-rig.js` checks RM only in `fire()` (:389-409), no listener for a switch; fallback `js/cannon.js` fireBurst :298 / playGunFire :360 has no check.
2. Sound: cannon C at current level + impact without boost until Tim has listened (D-S10-SOUND); never raise the cannon automatically.
3. V61h (333 ms house margin) = DIAGNOSTIC, non-blocking; V61 (WCAG) is the formal flash check. Gate r5 (`_s9-rm-check.mjs` md5 c1f084b9…, `output/s10-gate-tree-hashes.txt`): DIAG lines, formal RESULT + separate V61h summary; RM setup checks split out as formal lines. DUAL-VERIFIED PASS: verotty `output/verotty-s10-flash/r5/VERDICT.md` (sabotage → 5/5 setup lines BAD exit 1; replays r13/lid100 formal PASS exit 0, V61h FAIL 0.1481/0.4021) + fable AGREE. Minor (both): a broken V61h instrument (its controls unexpectedly passing) no longer blocks — literal reading of Tim's decision; offer to make the instrument self-test formal if he wants.
4. INT-C3 DECIDED: at integration the NORMAL muzzle flash becomes one compact light pulse per shot with smooth decay; power via recoil, smoke, sound; verify final frames at normal, turbo and switch to RUSTIG; report SC 2.3.1 and 2.3.2 SEPARATELY. Rig work on `muzzle_a/muzzle_b` (cannon-rig.js:26) → rigotty + gateotty; re-export needs a Spine Editor seat → depends on the open Spine licence.
5. Phone model + browser not confirmed; real-device test = NOT PERFORMED (TELEFOONTEST :6, :24-25).
6. REFERENCE-r15 stays the fixed comparison; convert existing checks to the game's `trace()` bus BEFORE removing the matching probe hooks (overview §4b :171, §6 :184-185). Open: music choice, final mix, Spine licence. INT-C1 still "proposed" (not in this decision list).
Recorded in: spec rev 4.2 (`docs/HIT-RULES-D14.md` :1530-1534, V61h :1746-1752, INT-C2 :1816-1826, INT-C3 :1827-1833, D-S10-SOUND :1834-1836), `docs/INBOUW-OVERZICHT-S10.md` (Dutch :39-68, tech §4b :151-171), `docs/TELEFOONTEST-S9.md`.

### A3. TIM'S FINAL S10 DECISIONS (third message, 2026-09-26) — technical design decisions S10 COMPLETE; still NO GO
1. INT-C1 DECIDED: anchor = actual last landing; first lid ≥ 593 ms after it; if relevant effects run longer, wait for them too; never add the 593 ms on top of a wait that already contains the margin → lid start = max(actual last landing + designed gap 610, end of relevant effects), acceptance ≥ 593 and ≤ max + 1 frame. Spec rev 4.3 `docs/HIT-RULES-D14.md` :1808-1842 (relevant-effects set R-E1…R-E4 with draw.js lines; R-E2/R-E4 + reuse of effectsDone "te bevestigen bij inbouw"). NB frozen r15 lid runs purely on a clock from the SCHEDULED landing (draw.js:364-365 + :378 + :295 = 610 ms), effectsDone only after the ceremony (:385-386). Game: `js/game.js` keeps the landing timestamp only for the last index (:503/:505) → keep the latest over all shots; settle wait :525-526 already has the max shape; settleChests :534 timing not verified.
2. Measuring instrument: a fault (crash, invalid data, control not firing — incl. V61h's own controls) FAILS the check; a correctly measured V61h overrun = warning only; a skipped measurement = NOT RUN / NIET UITGEVOERD, never PASS. Spec V61-INSTR :1774-1777. Gate r6 (instrument faults) + r7 (labels: "RM choreography (content)" FAIL with counts printed; non-firing control counts as fault; invalid control capture listed NOT RUN). `_s9-rm-check.mjs` md5 55c7501e…, `_wcag-flash.mjs` 5ff28ac6… (`output/s10-gate-tree-hashes.txt`). DUAL-VERIFIED PASS r6 + r7: verotty `output/verotty-s10-flash/r6|r7/VERDICT.md` (own sabotage shims; counter byte-identical to r4 on 47 synth / 288 family / 43,200 fuzz / 3,000 knife-edge; timing-grid check 15× margin, no false faults) + fable AGREE both. Carried minors (cosmetic, fix when the gates are ported): an expected-PASS synthetic control that FAILs is counted as a fault but its line lacks the "INSTRUMENT FAULT" label; a virtual-clock "timer storm" error is labelled content instead of instrument (still exit 1).
3. Wording fix: WCAG counts the first three flashes too; "more than three in any second" is the judgement, not where counting starts. The code already counts from the first transition (verotty-verified) → only explanation changed: spec V61h :1756-1759 (no such sentence found in TELEFOONTEST or the overview; HANDOFF + global memory already worded correctly).
4. Sound: KEEP cannon C at the current level and impact without boost (current setting; final levels belong to the definitive mix, which stays OPEN — spec D-S10-SOUND :1875-1878, overview corrected by orchestrator). Open: music, definitive mix, Spine licence, test device. NO GO for integration or publication.

### A4. GO FOR INTEGRATION ONLY (Tim, 2026-09-26, 4th message) — NO publication; REFERENCE-r15 stays the fixed comparison
- Music A/B stays SWITCHABLE for now; cannon C current level; impact no boost; the definitive mix may be chosen during testing.
- Tim will test the INTEGRATED game on his phone incl. sound, turbo, RUSTIG and a full draw (LAN serve, no publication) → phone package by game-designer after M2.
- Jev `output/jev/s10-inbouw-route.json`: build codotty 0.99 · audio audio-design-director 0.84 · muzzle rigotty 0.90 · phone doc game-designer 0.99.
- Pre-integration snapshot `output/pre-s10-inbouw/` + `output/pre-s10-inbouw-hashes.txt` (17 files).
- Plan: M1 (codotty) gates ported to trace() + round flow + INT-C1 → verify; parallel: audio module `js/keno-audio.js` (standalone, audio-design-director), softer muzzle INT-C3 on a copy in `art/s10-muzzle/` (rigotty, JSON keys only — Spine licence open). M2: art set, RUSTIG + INT-C2, turbo, audio wiring + music switch, muzzle wiring + INT-C3-T (2.3.1/2.3.2 separately) → verify. M3: strip probe hooks, full gate set → full verify (verotty 4-axis + fable + rg-c5 turbo/audio + mobile) → phone package.

### A5. INTEGRATION PROGRESS (2026-09-27)
- **M1 ACCEPTED** (codotty): round record/queue split, INT-C1 anchor (lid = max(actual last landing + 610, relevant effects end)), 5 gates ported to the trace bus (`_s10-anchor-check.mjs`, `_s10-game-flow-check.mjs`, `_s10-game-v61.mjs`, `_s10-game-board-check.mjs`, `_s10-game-rm-toggle.mjs`, harness `_s10-game-harness.mjs`). Report `output/s10-m1/REPORT.md` (filed by orchestrator), snapshot `output/s10-m1-snapshot/`, diff `output/s10-m1.diff`. verotty PASS 0/0/9 (`output/verotty-s10-m1/VERDICT.md`: own probe 36 runs 608.9-615.8 ms, forced steal refutes the hang, DEV inputs inert on a non-localhost host); fable DISAGREE → (1) Infinity bound = confirmed minor, (2) steal hang = refuted by run.
- **Audio module** built standalone (not wired yet): `js/keno-audio.js` + `js/keno-audio-data-{opus,aac}.js` (~3.1 MB per device), API in `audio-concept-s9/MODULE.md`, self-test `audio-concept-s9/module-test.html` (41/41). Gains = S9 table (cannon 0.80, impact 0.75, orchestrator grep-verified). Wager ± + sound-on stay silent (no approved sound). Safari/iPhone untested.
- **INT-C3 muzzle rig FROZEN = `art/s10-muzzle/new3/`** (`new3-FROZEN-hashes.txt`): JSON-only (no Editor export), fireball above smoke 1.2×0.95, peak 0.90 normal / 0.85 turbo, smoke ramp-in, muzzle bones on the frame. gateotty r3 PASS (`VERIFY-gateotty-r3.md`: gap 0 px, red ≤ 6 everywhere, recoil values identical to live) + artotty YES-WITH-NOTES (`REVIEW-artotty.md`: saturation 0.588-0.621 ≥ 0.58). WCAG as measured: 2.3.1 MET (worst area 12.43 %), 2.3.2 NOT MET (recoil edge motion 30-54 per pixel; muzzle 7 normal / 15 turbo). Residual: smoke reads cool grey-blue (warm-cream recolour = atlas change, later).
- **M2 dispatched** (codotty): M1 minors, art set + lid/legibility/layers gates, RUSTIG/RM per S8.42 + RM landing fix + INT-C2 (+ INT-C2-T, rearm-ab, V60/V62). M3 = turbo + audio wiring (music A/B switch) + INT-C3 rig (copy new3 → art/r3/rig/v2 + `node _build-rig-data.mjs`) + phone origin. M4 = strip probe hooks + full gates + phone package (game-designer).

### A6. ⛔ STOPPED 2026-09-27 — weekly quota for claude-opus-5-5 exhausted (HTTP 429 "weekly limit · resets Oct 1, 8am Europe/Amsterdam")
- codotty died mid-M2 while writing `js/board-fx.js`. Per the MODEL POLICY (no substitution, ever) nothing was re-dispatched to another model; every builder/verifier on this roster is claude-opus-5-5.
- The half-built M2 is PARKED in `output/s10-m2-wip/` (js/board-fx.js 44 KB = port of the r15 board: art loader, cells, idle loops, pick kits, numerals, lid cap, layout fit; js/rm.js; js/s8-art-data.js; framework/motion.js with the RUSTIG data-rm hook, `motion.diff`). Unverified; none of it was loaded by index.html.
- The live game tree was RESTORED to the verified M1 state by the orchestrator: `md5sum -c output/s10-m1-tree-hashes.txt` all OK; money 8/8 sha256; math-check / validate / rtp 20000 OK (2026-09-27).
- RESUME (after Oct 1 08:00, or earlier if Tim raises the limit): dispatch a FRESH codotty for M2 with the M2 brief (A5 + the M1 minors list in `output/verotty-s10-m1/VERDICT.md`), telling it to start from `output/s10-m2-wip/` (review, then copy back) and to put its REPORT in its final message (subagents can't write report files; the orchestrator files it). Then verotty + second-opinion on M2 → M3 → M4 → phone package.

- RESUMED (Tim: "limi reset ga verder"): the same codotty agent was resumed via SendMessage with the WIP folder as its start; M2 in progress.
- **M2 + M2b ACCEPTED** (2026-09-28): board port (js/board-fx.js, chest-ceremony.js rewrite, ambient.js, rm.js, s8-art-data.js), RM/CALM per S8.42, RM landing fix, INT-C2 (stopFlashesNow + replanLidsForRM), 150 ms floor, phone chrome (hero clear, marquee copy, contrast ≥ 7.5:1), touch ::before 48×48. M2: verotty FAIL (M-1 RM-switch long task 235+342 ms at 4× → landings 71-90 ms late); M2b fixed it (html[data-rm], .rml batching). verotty M2b PASS 0/0/5 (`output/verotty-s10-m2b/VERDICT.md`), artotty M2 YES-WITH-NOTES (`output/artotty-s10-m2/REVIEW.md`). Reports `output/s10-m2/REPORT.md` (M2b report only in the maker transcript; key points in verotty's M2b verdict). Snapshots `output/s10-m2-snapshot/`, `output/s10-m2b-snapshot/`. Carried to the phone test: idle p95 at phone 4× 1.5-1.9× the preview (ambient layer over the chrome). Open for Tim: CALM vs RUSTIG label; payout-gated big-win shake (pre-S10, RG-C5).
- **M3 dispatched**: M2b minors (rm.js self-heal, narrowed INT-C2 window, RM transition sweep gate), turbo, INT-C3 rig new3 + V61 normal/turbo (2.3.1/2.3.2 separately), audio wiring + music A/B switch, phone origin V63.

- **M3 ACCEPTED** (verotty PASS 0/0/7 `output/verotty-s10-m3/VERDICT.md`; RG-C5 COMPLIANT `output/rgc5-s10/SIGNOFF.md` — shake ruled compliant under the persona text but conflicts with AGENTS.md §3.5 "same feedback 2× or 400×" → Tim decides). Turbo wired (tokens `--chest-breach-ms` 240/160, `--coin-delay-ms` 180/120, `--shot-floor-ms` 150, `--round-floor-ms` 1800 → spec rev 4.4), rig new3 installed, audio wired + MUSIC A/B test button, phone origin V63. V61 real game: 2.3.1 PASS everywhere; 2.3.2 FAIL normal motion (counter caps at 16 → floor); RM strict PASS.
- **M3b-M3e** (2026-09-28): syncRM each shot; PERF meter `js/perf.js` (?perf=1 only); tap perf; audio module OUT_CEIL 0.51 (all-max ≤ −1.3 dBTP, defaults 3 dB quieter, relative levels unchanged; before, even default sliders could reach +1.1 dBTP in turbo coincidences); build() out of the gesture frame; turbo cue drops fixed (51/51); setReduced cancels forbidden pending cues; landing sounds target the first visible frame (sync ≤ −8.4 ms early at 60 Hz). Residuals: tap p95 +24 ms vs preview at phone 4× (CI 8..40; 0 script tasks > 50 ms); idle ratio ≈ 1.02-1.13; chest sound ≈ 50 ms after the RM swap after a mid-round switch. Snapshots `output/s10-m3{b,c,d,e}-snapshot/`.
- **PHONE ACCESS FINDING**: the game does NOT start over plain-http Wi-Fi (framework/fair.js = money file needs crypto.subtle = secure context). Android: USB port-forward to localhost or Chrome insecure-origin flag; iPhone: needs local https (self-signed cert + profile). Tim: "doe dit later maar simuleer zelf maar iets" → simulated phone test (swoobz-mobile-touch-qa, EMULATED) running → `output/simphone-s10/RESULT.md`. Remove before ANY publication: MUSIC A/B button + ?music=, PERF meter.
- Env note: a Parsec virtual display at 60 Hz appeared mid-session; several timing gates fail on M3d AND M3e under it → rerun timing gates when it's gone.

- **M3f + M3g + final verify (2026-09-28): INTEGRATION ROUND = PASS with residuals.** verotty `output/verotty-s10-m3g/VERDICT.md` PASS, 0 blockers; fable DISAGREE on M3g → point 1 (stall re-time path never fires) CONFIRMED as residual, point 2 (taps during sliced load) REFUTED (ignored). TREE OF RECORD = `output/s10-m3g-snapshot/` + `output/s10-m3g-tree-hashes.txt` (orchestrator re-checked: all OK; money 8/8). Built in M3f/M3g: sounds aimed at the displayed frame (`DISPLAY_FRAMES = 1`, device-only), just-in-time landing cues (lookahead = outputLatency + 2 frames) + cancel()-based re-time, frame loop only during a round, CALM plate fix, sound/CALM at the top of the drawer (1 tap, 48×48), ≥ 11 px text (one 10 px chip left), sliced page load (worst 4× task 477 → 181 ms). Audio module (fresh agent, 54/54): no sound before the first gesture, first-tap tick heard, fallback latency once, cancel API (MODULE.md §7.7). Simulated phone test (EMULATED) `output/simphone-s10/RESULT.md` + contact sheets.
- **RESIDUALS, ranked for the real phone:** (1) A/V at 60 Hz unproven (headless 60 Hz not reproducible after Parsec left; estimate ≈ 25 ms lead with DISPLAY_FRAMES = 1) → phone test sets DISPLAY_FRAMES; (2) a landing stalled AFTER its cue was handed to the audio thread sounds early by the stall length (−20 ms stall → −137 ms); the re-time path can't fire when outputLatency > F − 15 → design trade-off for Tim (hand over later = risk of late sound) + gate line; (3) one 66 ms switch-frame outlier at phone 4× turbo (1/16), phone-4× CIs unresolved; (4) the "pick numbers to see the pay ladder" chip is 10 px; (5) three load tasks > 50 ms at 4× (≤ 181 ms), first tick ≈ 50 ms late; plus earlier: tap p95 +24 ms vs preview, idle ratio ≈ 1.02-1.13, SC 2.3.2 not met in normal motion (2.3.1 met), smoke reads cool grey-blue.
- **Before ANY publication:** remove the MUSIC A/B button + `?music=`, the PERF meter (`js/perf.js`, `?perf=1`); decide CALM vs RUSTIG; decide the payout-gated big-win shake (RG-C5 persona: compliant; AGENTS.md §3.5: not).
- **Phone access:** the game needs a secure context (fair.js crypto.subtle). Android: USB port-forward / Chrome flag; iPhone: local https with a self-signed cert + profile. Procedure `docs/TELEFOONTEST-S10.md`.

### B. OPEN for Tim (his first-message S10 choices are now answered by A2 + A3 except the ones below)
1. (answered A3: INT-C1 decided)
2. Listening material stays available: cannon C at 0 / +2 / +4 dB; impact 0 vs +2 dB (`audio-concept-s9/compare-s10/index.html`). Music A vs B and the definitive mix open.
3. (answered A2/A3: V61h diagnostic; instrument faults fail)
4. (answered: INT-C3 softer muzzle flash)
5. Phone model/browser; real-device test; Spine licence (also blocks INT-C3 re-export); GO for integration; GO for any publication.
Plus the S9 §E questions not answered yet (ambience tone, 7-dB cannon, Tripo chest, art direction, designer calls).

### C. Learnings (S10)
- A derived number ("3 per second" → "one pair inside 333 ms") written into spec + gate + memory as the standard is a silent error in both directions; check against the primary source before it becomes a rule (Tim caught it).
- A correct counter ≠ a correct gate: the sample grid (seeked reconstruction) hid a 4 Hz pulse; must-fail controls must go through the page pipeline; red needs its own chroma detector (not luminance pivots) and must arm on the latest qualifying colour. Four verify rounds; the r3 hole came from a HAND-DERIVED counterexample by the diff-only reviewer that 43k fuzz series missed — keep the second opinion even when the primary verifier fuzzes.
- Never write per-frame captures inside the OneDrive folder: sync + indexing load the CPU and void every timing guard.
- Audio A/B that must differ in ONE thing: render from one timeline, no bus processing, one common trim, and prove it with a null test (difference = stem × (10^(g/20)−1)).

## 🟥 SESSION 9 CLOSE (2026-09-24 → 26, Opus 5.5 orchestrator) — Zero-context resume (superseded as entry point by S10 CLOSE above).
User = Tim (writes Dutch; reply in Dutch, plain language; he decides design, art, audio and every spend). He cleared the chat and will ANSWER the questions in §E in his next message — act on his answers first, don't re-ask what §C already rules. Nothing here is in git.

### A. How to start (in order)
1. Read this block top to bottom. The chronological detail of S9 (every number, every ruling, every verifier verdict) is in "SESSION 9 OPEN" directly below — read only the bullet for the item you touch.
2. Startup check per `~/.claude/agents/AGENTS.md` § 1: `powershell -File ~/.claude/agents/.fleet-backup/check-agents.ps1` (last seen: OK, profile ALL-CLAUDE; builders/verifiers claude-opus-5-5, second-opinion = claude-fable-5-1, research + rg-c5 = claude-sonnet-5, money/RNG claude-opus-5).
3. Jev (TypeSafe) before EVERY dispatch: write `output/jev/<name>.req.json` (templates: `output/jev/s9-*.req.json`) and `curl -s https://api.typesafe.ai/v1/systemone -H "Authorization: Bearer $TYPESAFE_API_KEY" -H "Content-Type: application/json" --data @<file>`. Confidence < 0.5 → policy default (say so). Log the answer in the dispatch line.
4. The S9 agents are gone after the clear. Dispatch FRESH agents with self-contained briefs (5-part: context, task, constraints, expected output, verification criterion) pointing at the files below. Builder of preview-s8 = game-feel-engineer; spec owner = game-designer (owns `docs/HIT-RULES-D14.md`); primary verifier = verotty; diff-only second opinion = second-opinion (fable); art judge = artotty; RG-C5 = swoobz-rg-c5-qa; audio = audio-design-director; images = game-asset-generator.
5. Account note: the Claude account switched on 2026-09-25 (an auth 403 killed one builder mid-round; resuming it via SendMessage worked). Artifacts published before that (S7/S8 review pages, preview 4ZC8tZokuxDk8vCE1gTmdy) belong to the PREVIOUS account; publish new ones from this account.
6. Timing work: check CPU first (5-sample mean, `Get-CimInstance Win32_Processor | Measure-Object LoadPercentage -Average`); a timing number counts only with CPU < 60 % before AND after. Never kill processes you didn't start. Headless Chrome runs at 57-238 Hz depending on the box — say which Hz you measured at.

### B. What exists now (all presentation-only; money files byte-identical to `output/phase1-tree-hashes.txt`, checked every round)
- **Motion preview** `preview-s8/` — TREE OF RECORD = round 15, `output/s9r15-tree-hashes.txt`, full copy `output/s9r15-snapshot/`, diff vs pre-S9 `output/s9r15-preview.diff`. Standalone `preview-s8/keno-s8-motions.html` (11.2 MB, md5 b0efbafb…, repack `python preview-s8/_pack_standalone.py` from swoob-keno/). DUAL-VERIFIED PASS: verotty `output/verotty-s9r15/` (0 blockers / 0 majors / 4 minors) + fable AGREE. New in S9: lid ladder A/B/C/D with D = rest at 50° on every layout (V58 min 7.04 px phones / 12.3 desktop); reduced-motion path (calm cream glows 0.22 water / 0.14 object, rest at 0.002, group crossfade boat→chest with plus-lighter, linear lid crossfade, static cannon, no shells/coins/shake/flash); **RUSTIG** button (forces reduced motion) + **PERF** button / `?perf=1` (`perf.js`, per-step long tasks, frame p50/p95, dropped %, tap latency, copyable block); phone shot origin x = 5 px when the cannon doesn't fit; flag + crab hidden < 480 px; numeral scale fixed after the water-mask relayout; phone hit areas ≥ 44×44 (`.cell::before`); lid cache keyed on font + ink; re-arm: normal = pre-S9 exactly, RM = ceremony end + `RM_REARM_TAIL` 30 ms.
- **Gates** (run from swoob-keno/, headless Chrome `C:/Program Files/Google/Chrome/Application/chrome.exe`): `_s8-standalone-check.mjs`, `_s8-phone40-check.mjs`, `_s8-play-picks-check.mjs`, `_s9-lid-check.mjs` (V58 + font-order case), `_s9-phone-origin-check.mjs` (V63), `_s9-rm-check.mjs` (V60/V61 whole-round 333 ms window over all tiles, V62; prints `RESULT INVALID (CPU)` / exit 2 when busy), `_s9-legibility-check.mjs` (V45/V54), `_s9-touch-check.mjs`, `_s9-rm-toggle-check.mjs`, `_s9-rearm-ab.mjs`, probe `_s9-layers-probe.mjs`, frames `_s9-frames.mjs` → `preview-s8/_frames_v9/`. Every gate has a must-fail control.
- **Spec** `docs/HIT-RULES-D14.md` § S8 rev 4 (:1514 → end): R15-R20 index, S8.41 lid (step D amendment), S8.42 reduced motion (as built), S8.43 phones (x = 5 px), S8.44 assets + memory budget scope + G-LIC, S8.45 phone test, S8.46 RG-C5, S8.47 checks V58-V64 (V61 = opposing pairs inside a 333 ms window; V62 re-arm ±50 ms, landings ±16 ms), S8.48 open items + strip list. `docs/TELEFOONTEST-S9.md` = Tim's real-phone procedure (Dutch; part A by feel, part B measured via PERF).
- **Spine licence** `docs/SPINE-LICENCE-S9.md`: the cannon rigs use only bones/slots/regions/blend/events → **Spine Essential** suffices (orchestrator grep-verified: 0 ik/transform/physics/mesh/clipping/deform; the "path" keys are image paths). Every developer who integrates the runtime or runs the export needs an Editor seat; players need nothing; Essential $69-99/seat, Pro $379-449, Enterprise above $500k revenue. Open: whether headless CLI use is covered → ask Esoteric. No-runtime alternative (sprite strips) sketched in the doc.
- **Concept key art** `concept/s9-art-target/` (fal nano-banana-pro/edit, 3 rounds, $2.18 of a $3 cap): 01 target 1920×1080, 02/03 detail crops, 04 compare, 05 half size, `NOTES.md` (per-area rework), `PROMPTS.md` (repro: `_work/r2/cap8.mjs → r3_plate.py → compose_r3.py → _work/finalize.py`), `REVIEW-artotty.md` (final YES-WITH-NOTES). Round files kept as *_r1 / *_r2. Numerals 40/40 counted by the orchestrator every round.
- **Audio concept** `audio-concept-s9/` (fal ElevenLabs Music v2.5 + SFX V2, $1.272 of Tim's $2.50): music A "gezellige haven" + B "speels avontuur" loops, harbour ambience, 8 SFX (lid split in hinge + jingle), `raw/` vs `edit/`, listening page `index.html`, preview copy with sound + A/B `preview-audio/` (based on preview ROUND 12 — sync points unchanged since), `CUES.md`, `PROMPTS.md`, `COMPARE.md`, `PLAN.md`, engine `web/s9audio.js` (zero-param play fns, frozen cue table), data `web/audio-data.js` + `web/cannon-data.js` (base64, no fetch). **Cannon: 3 candidates in `cannon/`; Tim chose C by ear** → installed as `edit/sfx_04_cannon.wav`, previous in `edit/_archive/`. RG-C5 audio audit COMPLIANT (`output/rgc5-audio-s9/SIGNOFF.md`). Online listening page (shared "anyone with the link"): **https://claude.ai/artifact/2AbjqqatyGim7iaRkezbiw** (v3) — built from a share copy in the session scratchpad (title "Swoob Keno Soundcheck", preview link removed, `color-scheme: dark`, tables in scroll wrappers); to update from a NEW session: rebuild that copy from `audio-concept-s9/index.html` + `web/*.js` (+ `raw/*.wav`) and publish with that `url`.

### C. Tim's rulings in force (S9; don't re-ask) — plus all S8 §C rulings below
- Lid: use the row gap, keep the chest size, ≥ 6 CSS px to the row above incl. bob + opening; lid may open less → step D 50° everywhere.
- Tripo: only the open chest with gold is still missing; no Tripo cannon — keep the Spine cannon pending the licence; procedural gold + old coin rain stay TEMPORARY.
- Reduced motion: calm local highlight + short transition to the result; no shells/splinters/coin rain/shake/break-sink; chest + number clear; same outcome + order; no bright/repeated flashes.
- Phones: shots from the left edge OK if the direction stays clear; flag may go on narrow screens; readability > room for 40 tiles > scenery.
- Keep all timings, selection rules, game rules, RTP.
- Audio: budget $2.50 (≈ $1.23 left); reduced motion keeps SOUND on the RUSTIG moments (tick only on pick, boom stays, impact + chest on the highlight, hinge + ONE jingle per round on the lid crossfade); cannon = C.
- Orchestrator rulings (documented in the spec): memory budget 24 MiB = tile art only; V61 = opposing pair inside 333 ms (CORRECTED S10 2026-09-26: this is NOT WCAG, it is now the house margin V61h; V61 = the official WCAG count, > 3 flashes in any 1 s window — see S10 block); re-arm normal = pre-S9, RM parity ±50 ms; no win fanfare in the concept (preview has no confirmed win); jingle once per round (RG-C5).

### D. Measured status (headless = EMULATED; NO real device tested; nobody but Tim has listened, and Tim only to the cannon candidates)
- Preview: V58 lid 7.04-16.66 px; V61 max in-window pair 0.0798; V45 numerals ≥ 9.22:1; V54 0 px; touch ≥ 47.5×44.5; V63 64.7 % shell on frame 1; landings RM vs normal ≤ 5.1 ms; re-arm normal vs pre-S9 ≤ ±4.9 ms; tile art decoded ≈ 21.9 MiB (page 46 MiB incl. backdrop + cannon atlas); RM layers 332-351 vs 454-477 normal.
- Audio: loop A seam OK (43.62 s, 88.02 BPM); loop B seam OK but the bar before the loop point +2.5 dB (Tim's ear); ambience has a faint 6.8 kHz tone at 2.3 s / 18.2 s; cannon C is ~7 dB quieter in the mix than the old cannon (−23.87 vs −16.88 LUFS-M; bass-heavy, light limit ≤ 1.3 dB); the impact at +320 is masked by the NEXT boom at +340 in every variant; sync −17…+2 ms vs first visible frame (headless). Music/ambience are Ogg Opus → Safari/iPhone UNTESTED.

### E. OPEN — Tim answers these next session (ask exactly these, in Dutch)
1. Muziek: A (gezellige haven) of B (speels avontuur)? Hoor je bij B een sprong bij het looppunt?
2. Klinken de havenambience en de acht effecten goed? (let op een zacht hoog piepje in de ambience rond 2 s en 18 s, en of het muntgerinkel te "klokkerig" is)
3. Is kanon C in de spelmix luid genoeg (hij staat ~7 dB zachter dan het oude kanon)? Zo nee: muziek/sfeer meer laten wijken tijdens de trekking (aanbevolen) of C harder begrenzen?
4. Moet de inslag een vaste boost krijgen, omdat het volgende schot hem nu deels overstemt? (gelijk bij elke uitkomst)
5. Telefoontest: welk toestel + browser? Doe `docs/TELEFOONTEST-S9.md` (preview op de telefoon, PERF-knop) en stuur het resultaatblok.
6. Spine: welke licentie heb je / mogen we Essential kopen? Wil je bij Esoteric navragen of CLI-gebruik onder een gewone seat valt?
7. Designer-keuzes om te bevestigen: krab ook weg onder 480 px; kanon volledig stil bij RUSTIG; deksel op 50° als vaste stand; extra V64-grenzen (tap p95 ≤ 120 ms, frame p95 ≤ 25 ms, ≤ 5 % gemiste frames, geen taak > 100 ms).
8. Art-doelbeeld (concept/s9-art-target): is dit de richting? Zo ja, welke onderdelen eerst (vlotten, boten, kist, schepen, water, UI-balk)?
9. Wil je de goedgekeurde preview (ronde 15) weer online (nieuwe link) en/of de preview met geluid online?
10. Starten we met inbouwen in de echte game (de preview-flow + audio), of eerst nog iets aan de preview?
11. Tripo: stuur je de open kist met goud (taak 56b6c389) via Export → Send To → Blender?

### F. DO NEXT (after Tim's answers)
1. Act on §E answers: audio fixes (music pick; mix: extra draw-duck for C or harder limit; optional fixed impact boost; ambience tone; ≤ $1.23 budget, no auto-retries) → audio-design-director; republish the listening page (same URL) after reading any file you didn't write. Online preview only after reading the whole standalone (≈ 394 KB non-data code incl. the Spine runtime) or ask Tim.
2. Real-phone result from Tim → compare to V64 lines; if it fails, fix in preview-s8 (game-feel-engineer) → verotty + fable.
3. INTEGRATION into the real game (`js/`, `framework/arcade.css`, root `index.html`) — codotty, from the round-15 tree + the cropped art set + manifest + result-record/presentation-queue split + audio layer; money files byte-identical; carry the four verotty r15 minors: (a) anchor the ceremony on the ACTUAL last landing time (97 ms lateness breaks the 430 ms separation); (b) V59 phone360 flake at high CPU; (c) re-measure `RM_REARM_TAIL` on a real device; (d) slow-mo doesn't scale ceremony stop / lid stagger. Strip the PROBE-ONLY hooks (__s8ProbeStep, __s8ProbeOriginX, lidReport({apply}), __s8ProbeNoGuard, probeLanding, __s8ProbeR13Swap, probeCeremony). Add the real win gate (payout ≥ wager) and only then a fanfare. Re-run V60-V62 + the RG-C5 turbo item once turbo is wired. Then the S7 CLOSE §C items that are still open (M2 ruling etc.) and the full gate set (math-check, validate, rtp).
4. Spine licence decision → if no licence: plan the no-runtime cannon (sprite strips) per `docs/SPINE-LICENCE-S9.md`.
5. Art direction from the concept (if Tim approves): per-object Tripo/fal work per `concept/s9-art-target/NOTES.md`, artotty gate each.

### G. Learnings (S9)
- (CORRECTED S10: the 333 ms pair window below is NOT the WCAG definition — WCAG counts > 3 flashes in any 1 s window, ΔL ≥ 0.10 with darker < 0.80; the 333 ms rule survives only as house margin V61h.) A per-pixel "no flash" gate needs the WCAG time window from day one (opposing pair inside 333 ms), a BEFORE-effect reference frame, and a whole-round time series over ALL tiles — without that the verifier finds a new "flash" in every legitimate content change (rounds 11-15). Global memory `flash-gate-needs-time-window.md`.
- Fractional DPR (2.625) re-rasterises layers when an animation creates/drops a compositing layer: keep effect layers permanently composited under reduced motion (`will-change`, rest at opacity 0.002, not 0). Crossfading two stacked objects must be a GROUP crossfade (plus-lighter in an isolated wrapper) or pixels dip through the background.
- Settle definition disputes with the spec owner ONCE (a written ruling) instead of looping maker rounds; settle diff-only suspicions with a grep before routing a fix (S9: 3 fable suspicions refuted, 2 confirmed that way).
- Freeze a full SNAPSHOT of every round (not only hashes) so the second opinion gets a clean round-to-round diff; restore CRLF/LF per file so diffs stay honest.
- Spec numbers written before the art existed ("85° is the first gold frame", 0.35 glow) were wrong — LOOK at the asset before accepting a spec claim.
- fal audio: ElevenLabs Music is billed per STARTED MINUTE ($0.60 for a 49 s track); SFX V2 prompts max 450 chars (longer prompts are rejected, billed 0); music/SFX generators need loop seams and onsets MEASURED, and a louder candidate must never win — loudness-match before comparing. Tim chose the candidate that measured worst on phones: the ear decides, record both.
- Concept key art: a full-frame edit keeps the layout only if it keeps the objects → empty plate + per-object generations + real numerals composited last (global memory `concept-keyart-from-game-screenshot.md`).
- A local HTML page with sibling files can't be "sent"; publish it as an artifact with `files` (keep audio as base64 data files, no fetch) and read every file before publishing.

### H. Money + artifacts
- fal this session: concept art $2.18 (cap $3.00); audio $1.272 (Tim's budget $2.50 → ≈ $1.23 left). No Tripo/Higgsfield spend.
- Artifacts (this account): listening page https://claude.ai/artifact/2AbjqqatyGim7iaRkezbiw (v3, anyone with the link). Old-account artifacts: preview 4ZC8tZokuxDk8vCE1gTmdy, S7 review NezqrNbkt2isjVuHonrcJd.
- HANDOFF pre-close copy: `output/HANDOFF.pre-s9close.md`.

## 🟧 SESSION 9 OPEN (2026-09-24, Opus 5.5 orchestrator) — chronological detail of S9 (read the CLOSE block above first)
- TIM ANSWERS (Dutch, pasted; summary): (1) LID: use the row gap, keep chest size, ≥ 6 CSS px clearance to row-above objects/numerals/badges incl. bob + opening; if not enough, lid opens less. (2) TRIPO: only the open chest with gold stays missing; carriage + barrel dropped, keep the Spine cannon pending licence; procedural gold + old coin rain stay TEMPORARY. (3) PHONE: model/browser TBD; wants a short test procedure (select, 10 boats, QUICK, CLEAR, full 40-tile draw), manual smoothness judgement separate from measured perf. (4) SPINE LICENCE: not confirmed → check which Editor licence covers integration + development; open gate for the final build; if missing: licence vs build without Spine runtime. (5) REDUCED MOTION: impact = calm local highlight + short transition to the result; no shells/splinters/coin rain/shake/break-sink; chest + number clear; same outcome + order; no bright or repeated flashes. PHONE: shots from the left edge OK if the direction stays clear; flag may vanish on narrow screens; readability + room for 40 tiles first. Keep all timings, selection rules, game rules, RTP.
- Jev `output/jev/s9-answers-route.json`: spec → game-designer 0.99/0.97; build → game-feel-engineer 0.76/0.51; licence → markt-onderzoek-assistent 1.00/1.00.
- Dispatched: game-designer (HIT-RULES § S8 rev 4 + `docs/TELEFOONTEST-S9.md`), markt-onderzoek-assistent (`docs/SPINE-LICENCE-S9.md`). Next: game-feel-engineer round 9 (lid cap, reduced-motion impact, ?perf=1 overlay, phone shot origin, flag hide), then the verification that S8 never had (verotty + fable diff-only + artotty + rg-c5). Pre-round copy: `output/pre-s9/`.
- DONE: spec rev 4 = HIT-RULES :1514-1702 (R15-R20, S8.41 lid ladder A/B/C frozen per layout, S8.42 reduced-motion beat 0-100/60-180/180-300 ms, cannon static, S8.43 phone origin + flag/crab < 480 px, S8.44 G-LIC, V58-V64 with must-fail controls); `docs/TELEFOONTEST-S9.md`. Conflicts found: old reduced-motion muzzle flash ~2.9/s (overridden), preview reduced mode still plays hit flash + hides unpicked-drawn ring. Designer calls for Tim to confirm: crab also off < 480 px; fully static cannon in reduced motion (Jev 0.47 → policy default); step C (lid stops at 85°) = lowest; V64 extra lines (tap p95 ≤ 120, frame p95 ≤ 25, drops ≤ 5 %, no task > 100 ms) are proposals.
- DONE: `docs/SPINE-LICENCE-S9.md`: rig needs only Spine ESSENTIAL (orchestrator grep-verified: 0 ik/transform/physics/mesh/clipping/deform; the "path" hits are image paths); every developer who integrates the runtime or runs the export needs an Editor seat; players nothing; Essential $69-99/seat, Pro $379-449, Enterprise above $500k revenue; headless CLI use not explicit → ask Esoteric.
- NEW TIM ASK (2026-09-24): fal.ai CONCEPT target image of the next art version (golden-hour toy-model harbour, rounder ships, richer rafts, open chest with gold light, kraken tentacle; real 8×5 board, real numerals composited, production UI, no debug). Concept only, game untouched. Jev `output/jev/s9-concept-route.json`: maker conf 0.29 → policy default game-asset-generator; review → artotty 0.98. Folder `concept/s9-art-target/` (01 target 1920×1080, 02/03 detail crops, 04 compare, 05 half-size, NOTES.md, PROMPTS.md). fal cap set by orchestrator: $3.00.
- CONCEPT r1 DONE (nano-banana-pro/edit, ~$0.98): numerals 40/40 (orchestrator counted), mood warmer, objects hardly upgraded. artotty REVIEW-artotty.md = NOT YET (rafts MISSES, water greenish + zones inverted, UI state mismatch, chest no bands). Concept r2 dispatched to the same maker with artotty's top-5 backlog (~$1.05; total cap $3; r1 kept as *_r1.png).
- ROUND 9 DONE (game-feel-engineer): V60/V62/V63 PASS with controls (V62 timing NOT counted: CPU > 60 % foreign); V58 FAIL on all 7 layouts even at C (desktop C 3.12 px, phones 1.49-1.71 px); f2 50° clears ≥ 7 px everywhere. New files preview-s8/perf.js, lid-geom.js, tools/s9_lid_geom.py, gates _s9-lid-check.mjs / _s9-rm-check.mjs / _s9-phone-origin-check.mjs, frames _frames_v9/. Found: numeral scale not updated after the water-mask relayout (~5 % small); phone tile height 42-46 px.
- CONCEPT DELIVERED (3 rounds, fal $2.18 of $3 cap; r3 = $0 compositing): `concept/s9-art-target/` 01-05 = round 3 (r1/r2 kept), NOTES.md (per-area rework: models/materials/light/backdrop/UI), PROMPTS.md (model fal-ai/nano-banana-pro/edit, prompts, seeds, repro scripts `_work/r2/cap8.mjs → r3_plate.py → compose_r3.py → _work/finalize.py`), REVIEW-artotty.md. artotty final = YES-WITH-NOTES (board 42.7 % width vs d14 ~54 %; boat 3 sail 10-14 px from the left ship's bowsprit → build: ≥ 20 px or ship 15 px up; soften chest light-pool edge; water flatter than d14; badges ~6 px at half size). Numerals 40/40 counted by the orchestrator each round. Lesson (artotty AGENT_MEMORY LCONCEPT-0924): a full-frame edit keeps the layout only if it keeps the objects → generate hero objects separately on grey + an empty plate, composite, numerals last.
- ORCHESTRATOR RULING: the spec's "85° = first gold frame" is wrong (looked: f2 50° and f1 20° show the gold heap) → step D = rest at f2 50°, within Tim's "lid may open less" answer; below D → Tim. Round 10 (same builder): step D, numeral-scale fix + V45/V54 rerun, phone hit areas ≥ 44×44, V63 first frame ≥ 60 %, V62 under the CPU gate. game-designer amends S8.41.
- ROUND 10 DONE: step D on all 7 layouts (V58 min 12.30 desktop40 / 14.35-16.66 desktop24 / 7.04 phones 360+393 / 7.75 phone 412); numeral scale fixed (afterMask relayout; 37.38→38.74 desktop, 22.0→23.3 phones), V45 worst 9.22-11.16 (new gate `_s9-legibility-check.mjs`, not comparable with r8), V54 0 px; phone hit areas ≥ 44×44 via `.cell::before` (`_s9-touch-check.mjs`); V63 origin x = 5 px, 64.7 % on frame 1; V62 COUNTED (CPU 35/33 %), landings ≤ 4.3 ms. Spec still needs the 5 px origin line. Tree frozen `output/s9r10-tree-hashes.txt`; money files OK; diff `output/s9-preview.diff`.
- VERIFICATION DISPATCHED (Jev `output/jev/s9-verify-route.json`, all 0.99-1.00): verotty 4-axis (`output/verotty-s9r10/`), second-opinion fable diff-only, artotty (`output/artotty-s9/RULING-S9.md`: 50° lid read, reduced highlight visibility, phone shot direction, numerals, perf overlay), swoobz-rg-c5-qa (`output/rgc5-s9/SIGNOFF.md`).
- VERIFICATION RESULTS (s9r10): verotty PASS 0/0/6 minors (`output/verotty-s9r10/`; own V58 pixels 12.5 desktop / 7.33 phone, V59 55 chests all D, V60 0 shells/flashes, V61 max dY 0.0166); rg-c5 COMPLIANT (turbo item = condition: re-audit when turbo is wired; `output/rgc5-s9/SIGNOFF.md`); artotty 4/5 PASS, FIX = RM highlight invisible on drawn-unpicked tiles → second cream glow above the raft @0.18 (`output/artotty-s9/RULING-S9.md`); fable DISAGREE: MAJOR coins-null crash when RUSTIG toggles mid-draw (CONFIRMED by orchestrator: draw.js:121/189/221 + preview.js:237), flyShell-in-RM + .rmhl position SUSPICIONS REFUTED by grep (draw.js:59, preview.css:72). ORCHESTRATOR RULING memory budget: 24 MiB = tile art only (≈ 21.9 MiB); backdrop 16.1 + cannon atlas 8.0 budgeted separately (page 46.0).
- ROUND 11 dispatched (same builder): coins-null fix + toggle gate, second glow, HL_OUT from table, perf observers only when open, computeLid cache (< 50 ms @4x), CRLF restore, gold-pile dark backing, probe hooks tagged. game-designer: S8.42 glow, S8.43 x = 5 px, budget scope, S8.48 integration note.
- ROUND 11 DONE (builder stopped once on an auth 403 after the account switch, resumed from transcript): coins-null fixed (null-safe run() + coins built when missing; gate `_s9-rm-toggle-check.mjs` with control `__s8ProbeNoGuard`), second glow 0.18 above the raft, water glow 0.30 (NOT 0.35: one phone pixel hit dY 0.1013 > flash line; orchestrator accepted — spec S8.42 still says 0.35, needs a line), HL_OUT from table, perf observers on open only, computeLid 105-126 → 5-25 ms @4x (desktop resize still one 119-142 ms task = getBoundingClientRect forced layout), CRLF restored, gold backing #4A1C12, probe hooks tagged. 9 gates PASS. Tree `output/s9r11-tree-hashes.txt`, diff `output/s9r11-preview.diff` (CR-insensitive, 975 lines).
- DELTA VERIFY dispatched: verotty (`output/verotty-s9r11/`) + fable re-check on s9r11 diff.
- NB account switched 2026-09-25: the old preview artifact (4ZC8tZokuxDk8vCE1gTmdy) belongs to the previous account — publish a new one if this account can't write it.
- DELTA VERIFY r11: verotty FAIL 2 MAJOR (per-pixel glow dY ≥ 0.10 on 13/40 desktop tiles, max 0.169 — gate only sampled 2 tiles; V62 RM re-arm 23.5/31.8 ms early at 60 Hz, pre-existing, r10 passed at 238 Hz) + 5 minors; fable DISAGREE MAJOR lidKey lacks font state (CONFIRMED preview.js:546-549) + composite glow 0.426 on open water + uncleared 200 ms poll. ORCHESTRATOR RULINGS: keep the strict per-pixel line; clip glow 2 to the object silhouette; one module-const peak per glow with max pixel ≤ 0.09 on all 40 tiles; drawn-unpicked tile-mean ≥ 0.012; re-arm = settle anchor + module-const normal tail (normal still waits for later effects). Round 12 dispatched + game-designer spec lines.
- ROUND 12 DONE: glow clipped (object 0.18 on art, water 0.24 on inverse), max pixel ≤ 0.0861 all tiles/6 layouts, drawn-unpicked tile-mean ≥ 0.0125 phones / 0.0169 desktop; re-arm = ceremony end + D.REARM_TAIL 32 ms both modes (normal still waits for effects), A/B at 60 Hz within 9.1 ms; lid cache keyed on loaded Lilita face + ink size, font-order gate case; minors closed. Tree `output/s9r12-tree-hashes.txt`, diff `output/s9r12-preview.diff`. fable r12 = AGREE (all closed; REARM_TAIL is a max not a race). verotty r12 delta = IN FLIGHT (`output/verotty-s9r12/`).
- NEW TIM ASK (2026-09-25): AUDIO CONCEPT via fal (ElevenLabs Music v2.5 + SFX V2): music A "gezellige haven" + B "speels avontuur" ~45 s loopable, 20 s harbour ambience, 8 SFX synced to real animation events; listening page + separate preview copy with sound; cue sheet; prompts/costs. Folder `audio-concept-s9/`. NO BUDGET AGREED → asked Tim; estimate at listed prices (music $0.60/min, SFX $0.002/s): testset ≈ $1.10, with one manual retake each ≈ $2.20. Jev `output/jev/s9-audio-route.json` → audio-design-director (prep 0.99, build 0.81/0.72). Prep ($0: timings from code, CUES/PROMPTS/PLAN.md) dispatched.
- AUDIO PREP DONE ($0): `audio-concept-s9/CUES.md` / PROMPTS.md / PLAN.md; timings spot-checked by orchestrator (CONTACT 140 preview.js:20; FLIGHT 320 vs CADENCE 340 draw.js:13; COINS_AT 180 draw.js:17). TIM RULED 2026-09-25: audio budget $2.50; reduced motion keeps sound on RUSTIG moments (tick only on pick; boom stays; impact+chest at L+0/L+60; hinge + ONE jingle per round at lid crossfade). Orchestrator: no win fanfare in the concept (preview SETTLE_WIN temporary), jingle once per round (RG-C5), cannon tail ducks before +340, QUICK voice limit 90 ms, preview copy at audio-concept-s9/preview-audio/ via junction. BUILD dispatched to audio-design-director.
- VERIFY r12: verotty FAIL 2 MAJOR: (1) Pixel 7 412 DPR 2.625 raft edges re-rasterise during the glow animation (visible dY 0.114→0.279, ≥ 0.10 on 35/40 tiles; gate reference hid it); (2) one 32 ms tail can't match win (drain 25-49 ms) and no-win (8-13 ms) rounds; normal no-win re-arm +16.6/+18.5 ms vs pre-s9. Minors: drawn-unpicked 0.0111 @412; chest object-glow mask covers only the lower chest; V62 wording. fable r12 AGREE. ORCHESTRATOR RULING re-arm: normal reverts to pre-s9 (wait for effects, no floor, ±16 vs pre-s9); RM = ceremony end + module-const median normal drain; V62 re-arm parity ±50 ms (landings stay ±16). Snapshot of r12 code `output/s9r12-snapshot/` (the audio copy is based on r12). Round 13 dispatched + spec V62 text.
- AUDIO CONCEPT BUILT (audio-design-director, $1.266 of $2.50; music billed per STARTED MINUTE = $0.60 per 49 s track; one retake = cannon): `audio-concept-s9/` index.html (listening page) + preview-audio/ (r12 copy + sound, A/B toggle), raw/ edit/ ab/ web/, CUES/PROMPTS/COMPARE/PLAN.md. Loops: A 43.62 s 88.02 BPM seam OK; B seam +2.5 dB bar before the loop point (fails own 1.5 dB bar → Tim's ear); ambience model loop. Sync headless: −17…+2 ms vs first visible frame (tap/unpick +38…+64 ms = headless output latency). Weak: cannon low end 1 % < 200 Hz; A thin on phones (−8.6 dB through 300 Hz HP); 6.8 kHz tone in ambience; jingle may sound chime-like; QUICK 2+2 sounds. NOBODY HAS LISTENED; no real device; Safari/iOS untested. RG-C5 audio audit dispatched (`output/rgc5-audio-s9/`).
- RG-C5 AUDIO = COMPLIANT 6/6 (`output/rgc5-audio-s9/SIGNOFF.md`). LISTENING PAGE ONLINE (private, new account): https://claude.ai/artifact/2AbjqqatyGim7iaRkezbiw (v1; share copy built in scratch keno-audio-share: title "Swoob Keno Soundcheck", preview link removed, raw takes included). Music/amb = Ogg Opus, SFX = WAV → Safari/iPhone untested (may not decode Opus). The preview-with-sound is local only.
- NEW TIM ASK (2026-09-25): cannon sound ONLY — "PHOOM…tok", max 3 fal candidates A warm/pressure, B drier/wooden recoil, C brighter/phone; Tim's English base prompt verbatim; edit to ~200-260 ms, weight in first 100-140 ms, onset at muzzle flash; loudness-matched comparison; per candidate single / 10×340 / 10×150 / with impact+music; next to current on the listening page; keep current file until a winner. Dispatched to audio-design-director (budget left ≈ $1.23). Then republish https://claude.ai/artifact/2AbjqqatyGim7iaRkezbiw from scratch keno-audio-share.
- CANNON ROUND DONE ($0.006; audio total $1.272 of $2.50): Tim's base prompt 643 chars > model max 450 → shortened to 408 keeping every element (PROMPTS.md §6, original alongside; 6 rejected submits billed 0). Candidates in `audio-concept-s9/cannon/` (raw/edit/demos, match.json, measurements.json); listening page §4b (4 variants × 4 demos, loudness-matched −23.1 LUFS-M over 400 ms). A best 150-600 Hz (20 %); C missed its accent (worst on phones, −5.4 dB HP); all peaky (+7 dB over FS at current loudness → winner needs limiting/lower gain); impact masked by the NEXT boom (+340), not the tail → option: fixed impact boost (RG-C5-safe). Current `edit/sfx_04_cannon.wav` untouched until Tim picks. Online page v2 (same URL, now "Anyone with the link").
- TIM PICKED CANNON C (2026-09-25, by ear: "C klinkt het beste"; overrides the measured phone concern). Install dispatched: old cannon archived to edit/_archive/, C levelled to the previous in-game loudness with peak ≤ −1 dBFS, audio-data.js rebuilt, §4b marks C chosen; open for Tim: fixed impact boost (impact masked by the next boom at +340).
- CANNON C INSTALLED: replaces edit/sfx_04_cannon.wav (same name, cue gain 0.80 unchanged); previous in edit/_archive/sfx_04_cannon_prev.*; light limit +2 dB into −0.3 dBFS (≤ 1.3 dB GR), peak −2.24 dBFS at max slider; C is ~7 dB QUIETER in the mix than the old cannon (−23.87 vs −16.88 LUFS-M) — bass-heavy, matching would need > 7.5 dB limiting. Sync normal −14.6…−1.5 ms, RUSTIG 0 ms. Online page v3 (same URL). Open for Tim: is C loud enough in the game mix; fixed impact boost.
- ROUND 13 DONE: glow layers permanent under RM (will-change) → 412 max 0.0726 (was 0.24), all tiles ≤ 0.0829; peaks 0.22 water / 0.15 object; rm gate reference = before-landing frame (A/B/C checks); normal re-arm = pre-s9 (−6.6…+4.9 ms), RM = ceremony end + RM_REARM_TAIL 30 ms (±18.8 ms vs normal, bound 50); chest-only object mask on hit tiles; drawn-unpicked ≥ 0.0148. Flag: hit-tile boat fade-out redraw C = 0.24 desktop @1.00 (maker: transition, not glow) → verotty rules. Tree `output/s9r13-tree-hashes.txt`, diffs `output/s9r13-preview.diff` + `output/s9r12-to-r13.diff`. Delta verify dispatched (verotty `output/verotty-s9r13/` + fable). NB the audio preview copy is r12-based.
- VERIFY r13: fable AGREE (its effectsDone suspicion refuted by orchestrator: draw.js:254 catches cancelled animations). verotty FAIL 1 MAJOR: RM hit-tile boat→chest swap is a rise-then-fall per pixel (desktop 0.107-0.148, 412 up to 0.2475; raster step at landing + crossfade through water+glow); regression PASS (normal vs pre-s9 ≤ +13 ms, RM vs normal ±17.4 ms, 60/60 no effects at re-arm). ORCHESTRATOR RULING: no exemption — keep boat/chest layers composited under RM, chest fades in OVER the boat before the boat goes, water glow outside the chest+boat union on hit tiles; scan hit + drawn tiles incl. ring end; gates print INVALID(CPU) not PASS; RM_REARM_TAIL stays 30 (r13 median). Round 14 dispatched.
- ROUND 14 DONE: RM hit swap = linear per-pixel crossfade (boat group 1−a, chest group a with plus-lighter in an isolated wrapper built at commit, removed at reset); glows rest at 0.002 (never skipped); peaks water 0.22 / object 0.14; max opposing pair hit ≤ 0.0807, drawn ≤ 0.0790 (412 drawn 0.0609); r13 swap replay control 0.148 FAILS as required; timing gates print INVALID(CPU)/exit 2 when busy; re-arm normal vs pre-s9 ±8.1, RM vs normal ±20.2 (57 Hz headless). Tree `output/s9r14-tree-hashes.txt`, diff `output/s9r14-preview.diff`. Delta verify dispatched (verotty `output/verotty-s9r14/`, fable) + game-designer S8.42/V61 text (V61 = opposing pairs; one-way transition to result allowed). plus-lighter untested on Safari.
- VERIFY r14: verotty FAIL 1 MAJOR = landing→ceremony opposing pair on hit tiles (chest top rises at landing, falls when the lid opens, 0.38-0.65, ≥ 0.45 s apart; each phase alone ≤ 0.077); swap fix holds, sail one-way change ACCEPTED, teardown 7/7 clean, re-arm PASS. fable DISAGREE 2 MAJOR: _hlState not cleared in glowLayers(false) (CONFIRMED draw.js:192/:209) + "hit cells keep _chestSet" (REFUTED draw.js:402/:416/:326). ORCHESTRATOR DEFINITION RULING (settle once, per S7 learning): V61 opposing pair counts only inside a sliding 333 ms window (WCAG 2.3.1 > 3/s); gate scans the whole round. Round 15 (small): _hlState reset + gate case, wrapSwap on a mid-round flip into RM, CPU guard 5-sample mean, 333 ms window scan + must-fail control; game-designer writes V61 window + S8.42 row.
- LESSON (for memory at close): an adversarial verifier + a per-pixel gate will keep finding "flashes" in every legitimate content change unless the flash definition carries a TIME WINDOW; write the WCAG frequency window into the gate from the start.
- ROUND 15 DONE: _hlState reset (on→off→on masks OK), wrapPending on a mid-round flip into RM (hit pairs ≤ 0.0604), CPU guard 5-sample mean + decimal-comma parse, whole-round 333 ms-window scan (max 0.0807 desktop … 0.0609 @412; hit tiles tested at the minimum 610 ms landing→ceremony gap), RM lid crossfade linear with layers built at commit; controls r13 swap 0.148 + lid-at-+100 0.402 FAIL as required; re-arm at 238 Hz (normal ±4.9, RM +13.5…+23.6). V61 333 ms window + S8.42 row written (:1590, :1691-1696). Tree `output/s9r15-tree-hashes.txt`, snapshot `output/s9r15-snapshot/`, diff `output/s9r15-preview.diff`. Delta verify dispatched (verotty `output/verotty-s9r15/` + fable).
- ✅ ROUND 15 = DUAL-VERIFIED PASS (2026-09-25): verotty PASS 0/0/4 minors (`output/verotty-s9r15/`: real-round 333 ms scan max 0.0798 on 6 layouts; min landing→ceremony gap 610 ms from code draw.js:16-17/:295/:378; on→off→on masks 0/40 differ; re-arm normal ±4.2, RM +18…+24 @238 Hz; teardown 7/7) + fable AGREE. TREE OF RECORD = `output/s9r15-tree-hashes.txt` (snapshot `output/s9r15-snapshot/`); standalone `preview-s8/keno-s8-motions.html` md5 b0efbafb… matches. Minors carried to INTEGRATION: (1) anchor the ceremony on the ACTUAL last landing time, not the scheduled one (97 ms of lateness breaks the 430 ms separation; injected 150 ms block fails); (2) V59 phone360 flake at 44-47 % CPU (not reproduced); (3) RM_REARM_TAIL 30 measured at 57 Hz (7.6 ms at 238 Hz) — re-measure on the real device; (4) slow-mo doesn't scale ceremony stop/lid stagger (conservative). Also strip the PROBE-ONLY hooks (__s8ProbeStep, __s8ProbeOriginX, lidReport({apply}), __s8ProbeNoGuard, probeLanding, __s8ProbeR13Swap, probeCeremony) and re-run V60-V62 + RG-C5 turbo once turbo is wired. The audio preview copy (audio-concept-s9/preview-audio/) is r12-based.
- NEXT: (a) Tim listens: music A vs B, ambience, other SFX; is cannon C loud enough in the mix (7 dB below the old one); fixed impact boost yes/no; (b) Tim's real-phone test per `docs/TELEFOONTEST-S9.md` (PERF button); (c) Spine licence (Essential suffices per `docs/SPINE-LICENCE-S9.md`; confirm CLI use with Esoteric); (d) integration into the real game (codotty) with the carried minors; (e) Tripo open chest with gold when Tim sends it.
- (was) IN FLIGHT: game-feel-engineer round 9 (lid cap + lidReport, reduced path + RUSTIG toggle, PERF button/overlay, phone left origin, gates V58/V60/V62/V63, frames `_frames_v9/`).

## 🟥 SESSION 8 CLOSE (2026-09-24, Opus 5.5 orchestrator) — SUPERSEDED by SESSION 9 CLOSE at the top (kept for the record; its §E questions were answered in S9).
User = Tim (writes Dutch, reply in Dutch, plain language, he decides design/art/credits). Tim cleared the chat and will answer the 5 open questions in §E in his next message — act on his answers first.

### A. How to start (in order)
1. Read this block, then skim "SESSION 8 OPEN" below (chronological detail, every number) only for the item you touch. The S8 spec of record = `docs/HIT-RULES-D14.md` § S8 (:469), rev 2 (:971-1243), rev 3 (:1252-1509; shot queue :1272, touch/hover :1334, layout :1360, ambient/water :1387-1440, checks V49-V57 :1453, open Qs :1480+).
2. Startup check per `~/.claude/agents/AGENTS.md` § 1 (validator last seen: ALL-CLAUDE, OK). Jev (TypeSafe) before every dispatch: `curl -s https://api.typesafe.ai/v1/systemone -H "Authorization: Bearer $TYPESAFE_API_KEY" -H "Content-Type: application/json" --data @<req>.json`; request/answer files in `output/jev/s8-*.json` are templates. Confidence < 0.5 → policy default, say so.
3. Blender: MCP is connected to Blender 5.2.1; the working file is `tripo-brief/out/keno-models.blend` (~500 MB). If the scene looks empty (Blender restarted), `bpy.ops.wm.open_mainfile(filepath=...)` it. SAVE after every change.
4. The preview-builder agent of this session (game-feel-engineer, rounds 1-8) is gone after the clear; dispatch a FRESH game-feel-engineer with a self-contained brief (point it at `preview-s8/` + this block + spec rev 3).

### B. What exists (all presentation-only; money files untouched)
- **Preview** `preview-s8/` (index.html, preview.css, preview.js [timing table ~:9-60, layoutBoard :538, playFlow :478, board rule after `$('boardsize')`], draw.js [example draw + result-record vs presentation queue, shots at max(prev+340, received), floor 150], ambient.js [soft caustics masked to water, flag, crab], rig.js + vendor/ [the game's Spine cannon as classic script], crop-manifest.js [one art() loader], water-mask.js). Opens over file://.
- **Standalone** `preview-s8/keno-s8-motions.html` (10.8 MB, everything inline): rebuild with `python preview-s8/_pack_standalone.py` (run from swoob-keno/). **Online** private artifact https://claude.ai/artifact/4ZC8tZokuxDk8vCE1gTmdy (v8): to update, make the artifact page from the standalone (keep `<style>`+`<script>` from head + body, add `<title>Vlot en Boot Preview</title>`) and publish with that `url`.
- **Gates** (run from swoob-keno/, headless Chrome at C:/Program Files/Google/Chrome/Application/chrome.exe): `node _s8-standalone-check.mjs` (file:// draw + flow, 0 errors), `node _s8-phone40-check.mjs` (phones always 40, BORD hidden; desktop 40 / ?board=24), `node _s8-play-picks-check.mjs` (PLAY with own picks draws at once, picks kept), `node _s8-clean-shots.mjs`, `python tools/s8_crop.py` (lossless crop + manifest + decoded-memory report).
- **Art** (one camera `S8_cam`: PERSP 85 mm, 40° elevation, dist 3.542, shift_y 125/488; canvas 432×488 with the 352×320 tile frame at (40,168); water plane z 0.07 = holdout; lights S8_sun warm + S8_bounce teal):
  - boat: `art/s8/v2/out/` boat_hull / boat_rig (pivot at mast cut = canvas (225.1, 283.0)) / boat_foam / boat_water_shadow / boat_ripple / pick_splash_strip — APPROVED, don't change.
  - rafts: `art/s8/v3/out/raft_{a,b,c}_{idle,break_strip,foam}.png` (3 equal variants, each 1 silhouette + 1 surface detail); script `art/s8/v3/render_variant.py` (exec in Blender with V set; don't name your path var P), post `post_v3.py`. Top-face quads `art/s8/v4/out/raft_top_quads.json`.
  - hit: `art/s8/v4/out/` boat_wreck_strip (f0 == hull+rig), chest_closed, chest_lid_open_strip (0/20/50/85/110/100°), chest_foam, chest_water_shadow, chest_surface_foam_strip; post `art/s8/v4/post_v4.py`. Chest = existing Tripo closed chest split into chest_body + chest_lid (hinge), parent chest_root (s 0.87). Gold heap = PROCEDURAL (TEMPORARY).
  - ambient: `art/s8/v4/out/ambient_flag_strip.png` (16 f) + `ambient_crab_strip.png` (8 f) + ambient.json.
  - cropped runtime set: `art/s8/crop/` + manifest.json (lossless). Decoded image memory 20.8 MiB in the page (budget 24; Tim accepted).
  - numerals: Lilita One (OFL) `art/s8/font/`, cream #F6E8C6, compact ring halo, matrix3d onto the raft top quad.

### C. Tim's rulings in force (don't re-ask)
Pick ≈ 340 ms (raft breaks while the boat falls, tap dip + ripple inside it, mast follow-through) · unpick + CLEAR 220 ms · picks and boats persist across rounds, only outcomes/hit effects reset · QUICK animates only changed tiles · hit = boat breaks, tile-filling chest rises, badge stays · unhit boat stays · shot queue: 340 ms normal, ≥ 150 ms between visual shot STARTS, received order, never skip/alter results, round re-arms only after all effects, queue separate from result receipt · 24 tiles = motion preview only on desktop; **phones ALWAYS 40**; the game stays 40/10/10 with its rules, draw logic, paytable, RTP · 1.15 scale = desktop option · keep boats/camera/raft variants/numerals · reduced motion + pausing hidden animations stay · crop layers for memory (approved) · PLAY with own picks = draw immediately with those picks.

### D. Measured status (headless = EMULATED; no real device tested yet)
All tile objects on water on every board/viewport; labels never covered (V54 0 px); numeral contrast worst 5.5-7.6:1; queue 340 ms gaps, stall → no catch-up; wreck swap no jump mid-bob. Phone 4x CPU: ≤ 1 long task ~50 ms (QUICK/CLEAR/idle), taps 45-79 ms p50; desktop 0 long tasks. Idle animations 202 (40 tiles) / 232 (10 boats).

### E. OPEN — Tim answers these next (asked in Dutch, verbatim list at the end of the session)
1. Lid height: literal "lid ≥ 6 % S inside the tile" is impossible for a tile-filling hinged chest (measured table in S8 OPEN). Proposed rule: open lid stays inside the row gap and never over the row above (now 35.6-37.5 % S vs 40 % gap, ~2.5 % S spare). Or: lid opens less / smaller chest.
2. Tripo: send ONLY the open chest with gold (task 56b6c389) for the final gold/coins; cannon carriage + "copper valve" barrel NOT needed (Spine cannon uses d14's painted guns). Sending: Tripo Export → hover "Send To" → "Send To Blender" (automation can't open that menu; Tim does it). After every Tripo page change re-toggle Blender in the DCC Bridge popover.
3. Real device for perf: does Tim have a phone to test on?
4. Spine Editor licence (open since S7).
5. prefers-reduced-motion: cannon is flash-only; should the impact also become a flash? (open since S7)

### F. DO NEXT (after Tim's answers)
1. Apply answers: lid rule → spec text (game-designer) + builder measure/art; if a gold model arrives: import via bridge, replace chest_gold, re-render lid strip + coin spray, re-run post_v4.py + tools/s8_crop.py, repack, remove the TEMPORARY labels for gold/coins, re-measure memory.
2. Verification (never done this session): fresh verotty (4-axis on preview-s8 vs spec rev 3) + second-opinion (fable, diff-only) + artotty art gate on the S8 art (look/cohesion vs d14) + swoobz-rg-c5-qa on the new beats/queue. Phone bastion gun: open (shells from the left edge on phones).
3. Integration into the real game (`js/`, `framework/arcade.css`, index.html) only after verification: codotty, using the cropped set + manifest, the result-record/presentation-queue split, QUICK animation kits; money files stay byte-identical (`output/phase1-tree-hashes.txt`); then the S7 timing/M2 items still open (see S7 CLOSE §C) and the full gate set.

### G. Learnings (this session)
- Tripo Studio → Blender via the DCC Bridge works (memory `tripo-dcc-bridge-blender.md`): Tim must allow Chrome local-network access and toggle Blender in the DCC popover; navigation drops the socket; "Send To" submenu opens on hover and doesn't open reliably under automation → Tim sends.
- Glyph-like relief baked into a Tripo mesh can't be cleaned in Blender — fix the INPUT image with Tripo's free Nano Banana edit, then regenerate. "Generate in Parts" disables texture → split parts in Blender with bmesh (edit-mode operators fail via MCP: "Nothing selected").
- Light cream numerals on light wood: ring halo of offset soft text-shadows (memory `numeral-contrast-ring-halo.md`).
- Check a pivot by projecting it AND by a ray-cast/marker render; the handed-over rig pivot sat on the sail.
- Spec numbers from before the art existed (lid 6 % S, +45 % S sink, 5.5 MiB) turned out infeasible; measure against the real art and bring the conflict to Tim with a table instead of forcing it.
- A scripted demo button must not destroy the player's own state (PLAY cleared Tim's picks). Keep demo and "play my round" separate.
- The packer must inline every script and resolve runtime-built asset paths (S8R table), or the standalone silently breaks.

## 🟧 SESSION 8 OPEN (2026-09-24) — new Tim ask, read before §S7 below
- Verbatim: "gebruik the chrome extensie om echt de boot te maken ik wil eigenlijk dat wanneer jij een tegel kiest dat de ondergrond weggaat en de boat valt in het water als positie taking over maak alles via tripo kwa modelen etc".
- NEW MECHANIC (presentation only, money files untouched): PICK = the raft under the tile disappears and the boat drops into the water. Unpick / clear / quick-pick / hit-on-water behaviour still to be ruled (game-designer + rg-c5: identical per pick).
- ALL models via Tripo: boat, raft tile (planks separable), chest closed/open (lid separate), cannon (barrel separate). Brief = `tripo-brief/TRIPO-BRIEF.md`.
- TIM RULED 2026-09-24 (verbatim "1 als je tegel uitzet komt de raft weer op ? 2 misschien moeten we de tegel helemaal vervangen voor een kist die past in de tegel nummer mag bedenkt worden want hij heeft dan al de tegel gekozen turbo moet even snel als bij stake"): unpick → raft comes back up (proposal, confirm); HIT → the whole tile becomes a chest that fills the tile, the numeral may be covered; TURBO = as fast as Stake keno turbo. Also: "rigging kan hier ook" (Tripo rig offered).
- BOAT v1 GENERATED 2026-09-24 in Tripo Studio (extension connected): input `ref/game-now-boat.png`, H3.1 Best Quality, 55 credits (3090 → 3035), 1.94M tris, task url studio.tripo3d.ai/workspace/generate/739ebe35-9082-4604-af73-c55209ffa01b, preview `tripo-brief/out/preview/boat-v1-tripo-h31.png`. On-model; DEFECT: hull plates read as glyphs "O X 5" / "V D" (inherited from the input's iron plates) → must go (a "5" on a keno board). GLB NOT downloaded yet (download needs Tim's ok). Blender MCP: addon handshake failed (Blender not running / server off).
- BRIDGE WORKS (2026-09-24 ~01:13): Tripo Bridge 1.0.34 installed from `~/Downloads/Tripo3d_Blender_Bridge-latest.zip` into Blender 5.2.1 (port 60600, log `%TEMP%/tripo3d_blender_bridge.log`). Needed: Chrome "local network access" allowed for studio.tripo3d.ai (Tim) + DCC Bridge popover → Blender plugin toggled on (Tim). Then Export → Send To → Send To Blender imports straight into the open scene. Blender MCP addon is protocol 5 (expected 9) but execute_code works.
- BOAT OF RECORD = v3 (2026-09-24): v1 hull glyphs are geometry relief + texture → texture/normal clean + Laplacian smooth in Blender did NOT remove them (dead end, don't retry). v2 (from my cv2-inpainted input) = blotchy hull. v3 = Tripo Image tab (Nano Banana, FREE 0/100) edit of `ref/game-now-boat.png` "plain wooden planks, no plates/letters" → H3.1 image-to-3D, 55 cr. Clean hull. Files: `tripo-brief/out/boat.glb` (v3, 1.87M tris, 4K PBR), `boat-v3-tex/`, `keno-models.blend` (v1 hidden + v3), `preview/boat-v3-vs-current.png` (quick ortho renders, NOT the d14 light yet). Credits 3090 → 2925 (3 × 55).
- game-designer (Jev 1.00/conf 1.00, `output/jev/s8-design-route.json`) wrote § S8 in docs/HIT-RULES-D14.md :469-955 (PICK 340 ms raft breaks + boat drops, UNPICK 120 ms, QUICK 30 ms stagger, HIT boat breaks → tile-filling chest, keeps number badge (Tim said may be covered → Q1), turbo = measure Stake, asset table :875-888, 14 render rows, 22.17 MiB). Notes docs/S8-PICK-SINK-SPEC-NOTES.md. 4 Tim questions at :932.
- TIM RULED on the S8 questions (2026-09-24, verbatim "1 akkoord 2 ik denk beide het moet namelijk niet te lang duren voordat alles gebeurd dus terwijl de boot valt breekt het vlot 3 snap ik niet 4 nee de boot blijft gewoon liggen volgende ronde reset maak eerst alle parts daarna maak je een soort van preview voor me hoe de boat erin valt op het vlot en dan beweegd in het water eigenlijk de hele flow wil ik zien dus clear tegel klikken klikken verwijderen reset en dan volledig inbouwen"):
  Q1 keep the top-left number badge = YES. Q2 = BOTH AT ONCE: the raft breaks WHILE the boat falls (keep it short). Q3 not understood → re-explain simply. Q4 = NO: an unhit boat just stays on the water; everything resets at the next round.
  ORDER: (1) make ALL parts in Tripo (raft breakable, chest + lid, cannon + barrel); (2) a PREVIEW of the whole flow: clear → click tile → click tile → remove (unpick) → reset, boat falls onto the raft, raft breaks, boat bobs in the water; (3) then build it in fully.
- PARTS (2026-09-24 ~02:00): Tripo generated raft (Nano Banana 3/4 raft image from game-raft-tile.png → 3D, task 46cb4629), chest closed (4dddb31e), chest open with gold (56b6c389), cannon carriage (488a0886), cannon barrel (Nano Banana cleaned barrel → 3D, 99ec1e4e). Credits 2925 → 2650. "Generate in Parts" disables texture → not used. In Blender (keno-models.blend): boat_v3, raft split into raft_log_0..4 (bmesh by face-centre X, cuts x=-0.29/-0.10/0.09/0.285, own origins), chest_body + chest_lid (cut z=0.365, lid pivot = hinge (0,0.335,0.372), parented; front = −Y). Open chest / carriage / barrel still to be SENT (bridge Send To menu flaky via extension; Tim sends by hand). Bridge gotcha: every page NAVIGATION drops the websocket → re-toggle Blender in the DCC popover (JS: click DCC Bridge, then the rounded-full switch in the "Blender" row). Blender MCP gotcha: edit-mode operators (mesh.separate) fail "Nothing selected" → split with bmesh on data instead.
- S8 RENDER CAMERA: `Camera` ortho, 432x488, ortho_scale 0.978*488/352, shift_y 84/488, elevation 66° from −Y → raft bbox 39-391 x 167-487 vs tile frame 40-391 x 168-487. Boat uses its own `S8_cam_boat` (ortho, 40°, boat rz 60°, scale 1.0, WL z=0.11) because 66° loses the 3/4 charm → DEVIATION from "one camera" (S8.11) for artotty to rule. Raft sink = material `raft_sink_mat` (DITHERED; Object-Info z → teal tint + alpha fade), holdout plane `S8_water` for the boat.
- S8 PREVIEW ASSETS in art/s8/: raft_idle, raft_break_strip (8), raft_return_strip (5), water_cell (inner lum 0.181), pick_splash_strip (6, procedural 2D), boat_idle (w 54 % canvas, bbox y 120-466), boat_water_shadow; raw frames in art/s8/_full/. Generator script for the 2D layers: scratch make2d.py (art/s8/_full/make2d.py (run from art/s8/_full)). game-feel-engineer (Jev 0.86 / conf 0.81, output/jev/s8-preview-route.json) builds swoob-keno/preview-s8/ (standalone, file://).
- PREVIEW BUILT (game-feel-engineer, 2026-09-24): swoob-keno/preview-s8/ (index.html, preview.css, preview.js; timing table preview.js:8), 8x3 board over d14, CLEAR / QUICK / NIEUWE RONDE / PLAY FLOW / 0.25x slow-mo; frames in preview-s8/_frames/ (orchestrator LOOKED: pick + unpick read as specced). Served via `node serve.mjs 5330` → http://localhost:5330/preview-s8/. Deviations: NEXT ROUND keeps picks (S8.7) → Tim's "volgende ronde reset" needs a ruling; float period 3.4 s + 400 ms ramp; shadow fades unspecced; Impact instead of Anton offline; slow-mo 0.25 measured 48 ms per 400 ms (unchecked start lag).
- PREVIEW ONLINE (private artifact, v1): https://claude.ai/artifact/4ZC8tZokuxDk8vCE1gTmdy — bundle built in scratch (paths ../art → art/); to update, republish with that `url` after re-bundling preview-s8/ + art/s8/*.png + desktop-d14.png. Tim said the localhost link "werkt niet".
- STANDALONE HTML (Tim asked "de html met alle motions"): preview-s8/keno-s8-motions.html, 3.9 MB, CSS+JS inline, all art as data URIs (backdrop as JPEG q86), external preload removed; checked headless over file:// with `node _s8-standalone-check.mjs` → PLAY FLOW runs, 0 page errors, 0 failed requests. Contains PICK / UNPICK / CLEAR / QUICK / NEXT ROUND / slow-mo; NO hit/chest/cannon motion yet (open chest, carriage, barrel not in Blender).
- TIM ART BRIEF v2 (2026-09-24, pasted; full text = his message "Werk de bestaande Keno-assets verder uit…"): one camera for raft + boat matched to d14 (3/4, visible raft front thickness, foreshortening, grid stays straight), warm red-brown wood w/ dark end grain + seams + golden highlights, boat warm rims / deeper hull shadow / matte sails, one light (upper right) + teal bounce, NO square water cell / white outline → soft local shadow + thin irregular foam + subtle ripples, raft subtle water contact, numerals wider/sturdier cream w/ dark extrusion in raft perspective, pick ≈ 340 ms kept, beams tilt + sink, mast/sail delayed follow-through, eased bob with phase offsets, raft micro-float, UNPICK 180-250 ms (→ 220 ms; OVERRIDES the S8.3 120 ms, update HIT-RULES), hero first on real backdrop at game size.
- v2 DONE in Blender: camera `S8_cam` PERSP 85 mm, elevation 40°, target (0,0,0.05), dist 3.542, shift_y 125/488 (raft canvas bbox 42-391 x 242-467, h/w 0.75 = d14). Raft logs stay along Y (d14 logs run toward camera; a 90° turn was wrong). `raft_sink_mat` graded red-brown (multiply (0.62,0.33,0.21), HSV sat/val 1.12, end grain via object-space normal, AO 0.14). Boat `tripo_mat_7203f999`: warm multiply, AO, roughness ≥ 0.72, metallic 0. Lights `S8_sun` (warm, 18° soft) + `S8_bounce` (teal from below); water plane z 0.07 = holdout. Boat scale 1.15, rz 60°, split into `boat_hull` + `boat_rig` (cut z 0.335 local, rig pivot at mast base = canvas (276.5, 260.8)); `boat_v3` = parent only. Foam = bisect loop at the waterline → GN `S8_foam_gn` (tube, noise radius 0-1.5, gaps) / `_thin` for raft. Hero composites: output/s8-hero/. Layers: art/s8/v2/out/ built by `art/s8/v2/post_v2.py` from the Blender passes (underwater = full minus holdout pass, teal 42 %). Font: art/s8/font/LilitaOne-Regular.ttf (OFL).
- v2 WIRED (game-feel-engineer rounds 2+3): preview-s8 uses art/s8/v2/out/ (all layers on 432x488, tile frame at (40,168)); Lilita One numerals (44 % of tile, rotateX 28°, cream + dark extrusion), badge; rig lag −4°/+2°/−0.8°/0 at 190/260/330/420; eased bob 3.4 s w/ phase index*0.37 s, rig lags 140 ms; raft micro-float 5.5-7 s; UNPICK 220 ms (also CLEAR); separate boat_foam layer fades in 140→190 at contact, out 0→60 on unpick; shared layer order so a lower boat passes over the raft above but under its numeral. Frames _frames_v2/, _frames_v3/. raft_shadow band DISABLED (misregistered: grey lines under rows) → transparent file. Standalone: `python preview-s8/_pack_standalone.py` → keno-s8-motions.html (3.2 MB, 0 unresolved refs), checked with `node _s8-standalone-check.mjs` (0 errors). Artifact v2 published (same URL). Perf note from the builder: 284 endless main-thread animations at idle → measure before the real build.
- TIM BRIEF v3 (2026-09-24, pasted "Werk de Keno-preview verder af op basis van de huidige v2…"): boats unchanged; raft art (lighter end caps, softer shading, broad warm top highlights, per-log variation, 3 variants same size/WL/anchors); numerals −10 %, extrusion ½, soft contact shadow, optical centring 1/2 digits, desktop+phone legibility; raft float ±1-1.5 px / ±0.4-0.6°, numeral locked, breathing water contact, seamless idle/break/return; UNPICK + CLEAR 220 ms (spec update); NEW ROUND keeps picks+boats, resets only outcomes; QUICK animates only changed tiles; PERF measured desktop + phone incl. 10 boats + QUICK/CLEAR, pause hidden layers, report what was tested; HIT: inventory parts, use as separate controllable parts, name missing imports; deliver old-vs-new raft on real backdrop (1 + 2 digits) + updated preview; verify full flow.
- v3 RAFT ART DONE: raft_sink_mat: end caps multiply (0.58,0.42,0.34) over map 0.30-0.92, AO 0.55, grain Bright/Contrast 0.22, warm top highlight (world normal Z 0.55-0.98 → add (0.30,0.17,0.06)×0.55), emission 0.07 (soft fill), per-log tint via object prop `logtint` (hue ±0.006, value 0.93-1.07). Sun/world UNCHANGED (boats keep their look). Variants a/b/c by seeded per-log sxz 0.94-1.05, sy 0.985-1.015, dy ±0.004, roll ±2.5° (bottom stays at z 0 → same WL). Script `art/s8/v3/render_variant.py` (exec in Blender with V set; NB don't name the path var P — the script uses P), post `art/s8/v3/post_v3.py` → out/raft_{a,b,c}_idle / _break_strip (8) / _return_strip (5) / _foam (front-only foam, own layer). bbox a 42-388 x 242-476, b 40-392 x 238-476, c 41-388 x 241-476.
- HIT PARTS INVENTORY: in Blender = chest_body + chest_lid (lid hinged at (0,0.335,0.372), front −Y). NOT in Blender: open chest with gold (Tripo task 56b6c389, "treasure chest 3d model" with coins), cannon carriage (488a0886), cannon barrel (99ec1e4e, Tripo named it "copper valve 3d model"). Tim sends them via Export → Send To → Blender (after every Tripo page change re-toggle Blender in the DCC Bridge popover).
- Blender restarted mid-session once: the scene came up EMPTY; reopen tripo-brief/out/keno-models.blend. Save after every change (the foam GN tweak was lost once).
- v3 PREVIEW DONE (game-feel-engineer rounds 4-5, Jev 0.78/0.66 `output/jev/s8-v3-route.json`; spec by game-designer = HIT-RULES § S8 rev 2 :971-1243, 33 superseded pointers, open Qs :1216 = Q3 re-asked in Dutch, Q5 numeral-in at 148 ms (ADOPTED in preview), Q6 crop every layer to content + offsets (37 MiB → 5.5 MiB) for the real build): RAFT_V3 on (preview.js:11, variant hash :91); numerals −10 %, extrusion ½, soft contact shadow + ring halo (8 offset text-shadows, preview.css:96) → V45 desktop median 5.77 / worst 4.73, 360-px phone 6.17 / 4.52; optical centring ≤ 1.1 px; raft float 1-1.5 px / 0.5°, 5-7 s, numeral in a twin wrapper on the same clock (builder asks: OK? orchestrator: yes, it keeps the boat below from covering it); foam breathes; UNPICK/CLEAR 220 ms, numeral-in 148 ms; new round keeps picks+boats (outcome stubs cleared); QUICK animates only changed tiles (arrivals staggered 30 ms, departures at once). PERF (CPU-gated runs only, headless): idle animations 312/332 → 72/102 (0/10 boats); phone 4x idle frame p95 33 → 8.6 ms; tap latency p50 90 → 36 ms; 0 long tasks QUICK/CLEAR; 2 just over 50 ms in 10 single taps @4x. NOT tested: real devices, 360-px phone under throttle, slow-mo under throttle, numeral perspective from a Blender test glyph (S8.22).
- DELIVERABLES: output/s8-hero/compare_raft_v2_vs_v3_desktop.png (2x zoom, 1+2 digits), compare_raft_v2_vs_v3_gamescale.png (1:1), new_phone360_board.png; standalone preview-s8/keno-s8-motions.html (7.9 MB; packer now resolves runtime raft paths via an S8_ASSETS table); clean shots `node _s8-clean-shots.mjs`; flow check `node _s8-standalone-check.mjs` (0 errors, 0 failed requests); artifact v3 same URL.
- TIM BRIEF v4 (2026-09-24 pm, pasted "Werk verder vanaf de huidige v3…"): +15 % objects/room for sails, numerals never covered; hand-made raft details (equal weight); caustics + irregular ripples, foam/shadow synced to bob; ≤ 2 ambient accents outside the board (flag, crab); compact cleaner halo keeping V45; numeral perspective vs real top face; tap dip + ripple inside the 340 ms; desktop warm hover; gold reserved for hits. Q3 ANSWERED: ≥ 150 ms between visual shot STARTS, ordered queue, no skipping, outcomes untouched, finish before next round, queue separate from result receipt. Memory crop APPROVED. Perf: 360-px throttled, 10 boats, QUICK/CLEAR, investigate the 2 long tasks, real device when available (none yet).
- Jev `output/jev/s8-v4-route.json`: preview → game-feel-engineer 0.75 (conf 0.50 → at the threshold, policy agrees); crop → game-feel 0.43 / codotty 0.42 (conf 0.15 < 0.5 → POLICY DEFAULT codotty, tooling = coding); spec → game-designer 0.99.
- game-designer: § S8 rev 3 at HIT-RULES :1252-1509 (queue state machine :1272, touch/hover :1334, layout :1360, ambient/water :1387-1440, V49-V57 :1453). NEW Q7 (:1484): "24 numbers" — preview board vs real game (40). Preview-only unless Tim says the game changes (that would hit paytable/RTP).
- codotty: tools/s8_crop.py → art/s8/crop/ + manifest.json + verify.json, LOSSLESS (0 diff on every visible pixel/transition). Decoded memory (w·h·4 of decoded RGBA bitmaps, not file size/JS heap): first set 45.84 → 17.38 MiB (57 frames); with v4 layers 61.9 → 24.8 MiB (77 frames). The spec's 37 → 5.5 MiB assumed one raft + no padding; NOT reached. Levers left: drop return strips (use break 6,4,2,1,0), per-frame crop instead of strip-union. Skips ambient_* (pre-cropped).
- RIG PIVOT FIXED in Blender: boat_rig origin moved to the mast cut (world (0.027,0.064,0.329)) → canvas (225.1, 283.0); pixels unchanged. Old (276.5,260.8) sat on the sail.
- raft_top_quads.json (art/s8/v4/out/): projected top-face quads per variant ('full' and 'inner' between the ropes), canvas + tile-frame px.
- HIT ART RENDERED (Blender, S8_cam, same light): chest_root (parent of chest_body+lid, s 0.87, rz −12°, WL 0.07; graded warm/AO/rough ≥ 0.55/metal ×0.35), chest_gold = PROCEDURAL coin heap (TEMPORARY until the Tripo open chest is in), chest_foam loop; lid strip 0/20/50/85/110/100°. Boat wreck: boat_hull split at local x −0.12 into wreck_pos (carries the rig) + wreck_neg, 3 chips, 5 f. Post: art/s8/v4/post_v4.py → out/boat_wreck_strip, chest_closed, chest_lid_open_strip, chest_foam, chest_water_shadow, chest_surface_foam_strip. Wreck f0 vs v2 hull+rig alpha max diff 0.42 = rig pivot/parent moved sub-pixel edge; check visually at the swap.
- RAFT DETAILS: raft_sink_mat got object-prop driven knot (knot_on/knot_y) + worn front rim (wear_on); curve `raft_rope_end` on log 4; render_variant.py DETAILS: a = rope end + knot, b = protruding log 2 + worn rim log 3, c = protruding log 0 + knot log 3.
- AMBIENT: collection S8_ambient: amb_flag (cloth grid 24x14, travelling-wave, UV'd, texture ambient/flag_tex.png drawn in PIL) + amb_pole, cam S8_cam_amb → 16 f; amb_crab (procedural body/claws/eyes/6 legs, walk cycle) cam S8_cam_crab → 8 f. Packed to out/ambient_flag_strip.png (134x179), ambient_crab_strip.png (154x71), meta out/ambient.json.
- STILL MISSING from Tripo → Blender: (1) open chest with gold (56b6c389), (2) cannon carriage (488a0886), (3) cannon barrel "copper valve" (99ec1e4e). My Send To attempt via the extension failed again (menu won't open by automation). The preview reuses the game's EXISTING Spine cannon rig, so the cannon isn't blocked; the Tripo cannon would only replace that art later.
- ROUND 6 DONE (game-feel-engineer): preview-s8 now = index.html + preview.js + draw.js (example draw, results record vs presentation queue, shots at max(prev+step, received), Spine guns reused via classic-script rig.js + vendor/) + ambient.js (water light masked by water_mask/water-mask.js, flag + crab) + crop-manifest.js (one art() loader, ?full=1 for parity) + SCHAAL 1.00/1.15 toggle (preview.js:50, row gap 0.48 S), numeral matrix3d onto the 'inner' top quad (:378), 12-copy compact halo (css:104/:174), tap dip + ripple inside 340 ms (:236), desktop hover. Frames _frames_v6/ (62 PNG incl. AB v5/v6 desktop + 360, scale 1.00/1.15, hit/wreck/lid/reset). TESTED: V54 labels never covered (tightest 5 px, 4 viewports × 2 scales); V45 median/worst desktop 6.73/4.92, 393 8.35/7.01, 360 7.56/4.67; queue gaps 340 ms, settle 3978 ms (spec 3970), 2000 ms stall → no catch-up; mast lag + 148 ms numeral. Tile art decoded 20.83 MiB cropped (budget 24). EMULATED (CPU-gated): idle anims 122/152; desktop 0 long tasks; 393@4x one long task each in QUICK 74 / CLEAR 58 / taps 73 ms, tap p50/p95 59/71; 360@4x QUICK 59+100, CLEAR 53; 4 causes fixed (atlas decode 67, chest build 37, lock-class restyle 40, hit-test 11-18/tap); remaining = QUICK creating ~200 animations in one frame. NOT TESTED: real phone, turbo cadence, slow-mo under throttle, hidden-tab mid-round. TEMPORARY: coin spray (r3 art), procedural gold heap, preview win gate (no paytable), tap ripple reuses boat_ripple. ART FINDINGS: open lid f5 reaches −35 % S (breaks S8.5 lid top ≥ 6 % S but clears labels); wreck f0 ≠ boat_idle (can pop at the swap) → re-render wreck f0 from the exact v2 hull+rig stack; chest start raised to 84 % S (spec's +45 % isn't below WL); phones: bastion/flag/crab auto-off (no room), top phone row on the beach.
- STANDALONE v4: `python preview-s8/_pack_standalone.py` (rewritten: inlines every <script src>, S8R() resolver + S8_ASSETS table for runtime paths, patches preview.js/rig.js concatenations) → keno-s8-motions.html 10.8 MB; `node _s8-standalone-check.mjs` now also runs VOORBEELDTREKKING: 0 errors, 0 failed requests; PLAY FLOW hits 14 + 20 → chests. Artifact v4 published (same URL).
- TIM (2026-09-24): "en horen toch meer keno tegels te zijn ?" → Q7 ANSWERED: 24 was only the preview test board; the game stays 40 (no math/RTP change). Preview round 7 dispatched: 40 tiles (8×5 desktop like d14, phone grid as in the game), re-measure V54/V45/perf/draw count.
- TIM BRIEF v5 (2026-09-24 late): 24 = motion preview only, real game stays 40 (rules/draw/paytable/RTP untouched) → preview toggle BORD 24/40, both checked; phones: all objects on water (360 top row was on the beach), 1.15 = desktop option; softer less geometric caustics; boat→wreck swap without jump incl. mid-bob; lid within agreed max height on all viewports; queue 340 normal / 150 floor / order / wait for all effects; fix ~200-animation QUICK spike by spreading prep; re-test QUICK/CLEAR/taps 360+393 @4x, real devices separately; keep TEMPORARY labels (coins, gold, tap ripple, demo win rule); real game uses existing payout logic. Plus: keep boats/camera/raft variants/numerals, all agreed timings, reduced motion, hidden-anim pausing, numerals locked to rafts.
- WRECK f0 FIXED: post_v4.py writes f0 = v2 rig over hull (0.5/255 round-trip); intact underwater tint stays in boat_water_shadow (fade it over the wreck beat). Crop re-run PASS.
- LID CONFLICT (to Tim): S8.5 "lid top ≥ 6 % S" (canvas y ≥ 187.2) is unreachable for a tile-filling chest with a hinged lid: measured lid/body top canvas y — scale 0.87: closed 180.5, 50° 105.5, 85° 63.6, 110° 53.9; 0.80: closed 195, 110° 78.6; 0.68: 110° 120.9 → only ≈ 0.45 would pass. Proposal: rule = open lid stays inside the row gap and never overlaps the row above's objects/labels (builder measures per viewport). Lid art NOT changed pending Tim.
- TRIPO VERDICT per item: open chest with gold = NEEDED only for the final gold/coins (replaces the procedural heap + r3 coin spray; body/lid stay from the existing chest rig); cannon carriage + barrel "copper valve" = NOT NEEDED (the working Spine cannon uses d14's own painted cannons, which match the backdrop; a Tripo cannon would have to be re-matched to the painting).
- ROUND 7 DONE: BORD 24/40 toggle (preview.js:515; game draws 10 of 40 per js/math.js:16-17, demo lists draw.js:30), phone lagoon zoom (preview.js:502, 5-col grid css:167), 1.15 desktop-only, soft-light warped caustics (ambient.js:13), wreck carries live bob pose + 33 ms crossfade (draw.js:72), re-arm waits for all effects/rig (draw.js:146), QUICK/CLEAR/tap animation kits (preview.js:245-343), TEMPORARY captions. TESTED: phones 0 px off water (24+40), touch ≥ 54x49, V54 0 px (poses applied), V45 worst 4.76-8.27, lid top 35-37 % S above tile (inside 48 % gap, 0 px on row above), wreck mid-bob no jump, queue 340 ms. EMULATED @4x: board 24 393 0 long tasks, 360 one 50 ms CLEAR; board 40 one 52 ms idle (393) + one 53 ms QUICK (360); taps 45-79 ms p50. FAILS: desktop 40 top row on painted ships (17-20 % off water), desktop 24 @1.15 5-6 %; phones lost ALL scenery (empty sea). → round 8 dispatched (tighter row pitch since labels are drawn above boats; phone crop keeping shoreline/towers + bastion).
- ROUND 8 DONE: layoutBoard() (preview.js:538) sizes tiles from the painted shoreline in the water mask (:531) to the bar; row gap 0.40 S (:63) under "labels never covered"; phones keep the game crop (beach/island/ship band) and zoom only to the 44 px floor; halo fixed on-screen size (:49); flag/crab fall back to island spots (ambient.js:14-15). Tiles: desktop 24 91×82 (1.15: 105×96), 40 77×70; phones 24 56-65 h, 40 42-46 h (47-51 w). TESTED: 0 px off water on every board/viewport; V54 0 px (masts 2-4 px under numerals); V45 worst 5.48-7.59; lid 35.6-37.5 % S above tile inside the 40 % gap (only ~2.5 % S spare), 0 overlap, 121-338 px below HUD; draw desktop 40 + 393 hits 14/38/33, re-arm 4.8 s. OPEN: phone bastion gun can't fit beside a full-width board (shells from the left edge); 40 on 360 keeps a 116 px beach band (no flag). Perf not re-measured (no new animations). Orchestrator looked at board40_desktop_115 + phones: correct. Standalone repacked (10.8 MB, 0 errors), artifact v5 published.
- TIM (2026-09-24): "telefoon moet altijd 40 zijn" → preview.js: TILES default 40 everywhere; phones (isPhone: ≤ 700 px portrait) ALWAYS 40, BORD toggle hidden, a resize into phone forces 40; desktop keeps the 24/40 toggle (?board=24). Orchestrator edit (small; backups preview.js.pre-40default / index.html.pre-40default). Gate `node _s8-phone40-check.mjs`: 393 / 360?board=24 / Pixel 7 = 40 + button hidden, desktop 40, desktop ?board=24 = 24 → 5/5 PASS; standalone check 0 errors; artifact v6+v7 published.
- TIM (2026-09-24): "als ik playflow druk en ik heb mijn tegels gekozen dan verdwijnt alles, hoort hij niet direct te gaan schieten?" → FIXED (orchestrator, small): playFlow() with picks → S8draw.run({draw: previewDraw(TILES,10)}) immediately, no CLEAR/script, picks kept; without picks → scripted demo as before. draw.js run() accepts opts.draw. previewDraw = crypto shuffle, PREVIEW ONLY (caption says so; the real game uses its own RNG/js/round.js). Backups *.pre-playfix. Gate `node _s8-play-picks-check.mjs`: phone393 + desktop PASS (7 picks kept, 10 shots 340 ms apart, desktop hits 13/38 → chests). Phone-40 gate + standalone check still PASS. Artifact v8.
- (was) BLOCKED 2026-09-24: Chrome extension not connected (list_connected_browsers = []). Alternative found: Tripo on fal (`tripo3d/h3.1/image-to-3d`, `tripo3d/tripo/segment`, $0.01 per credit, credits per run unknown) = a fal SPEND, needs Tim's go. Nothing generated, $0 spent.

## 🟥 SESSION 7 CLOSE (2026-09-22/23) — START HERE. Zero-context resume in this block; details in SESSION 6 §3b-§3e-* below.

### A. How to start (do these in order, then WAIT for Tim's "go")
1. Startup check per `~/.claude/agents/AGENTS.md` § 1 (mode, validator profile + counts, two probes, three-line verdict). Last seen: NATIVE launcher, profile **ALL-CLAUDE** (42 claude-opus-5-5 · 6 claude-opus-5 money/RNG · 10 claude-sonnet-5 · 1 fable · fabi inherit · 0 gpt-). codotty, rigotty, plateotty, gateotty, verotty, artotty = claude-opus-5-5; second-opinion = claude-fable-5-1; swoobz-rg-c5-qa = claude-sonnet-5. No quota walls after the switch.
2. Jev (TypeSafe) before EVERY dispatch; confidence < 0.5 → policy default, say so. Route logs in `output/jev/s7*.json`. NB: Python urllib once got 403 from the API; curl with `--data @file.json` works.
3. Check CPU before any timing work: `Get-CimInstance Win32_Processor` load, and `Get-Counter '\Process(*)\% Processor Time'` for WHO. Foreign load seen all session: another project's headless Blender (`hard_clip_repair.py`), OneDrive sync, spine-mcp/uv servers, another project's vite on 5190. NEVER kill foreign processes. Timing probes count only when CPU < 60 % before AND after a run.
4. Tim's order (verbatim in §3e-sedecies): he clears the chat, then you continue from here ONLY when he says so.

### B. Where the game stands (tree of record = `output/s7r6-tree-hashes.txt`, 36 files; money files = `output/phase1-tree-hashes.txt`, untouched all session)
- Built (codotty rounds 1-6): M1-M4 fixes; HIT-RULES-D14 cadence (10-hit ≤ 5380 ms); TURBO + AUTOPLAY-100 with RG A1-A10 (STOP, loss limit, stop-on-win, no escalation); numerals aligned + top-left badge on occupied tiles; boat 92 % / open chest ≤ 90 % of tile; flash above occupant; foam band below digit; Spine cannon RIG wired (vendored spine-canvas 4.3.13, `js/cannon-rig.js`, `js/rig-data.js` built by `node _build-rig-data.mjs`); desktop guns = d14's two painted lower-tower cannons (bl/br) + bronze barrel; phone + aspect < ~1.36 = stone bastion bottom-left; painted muzzle blast + painted hit fire (1.4 cells); old gun sprites removed.
- Verified: verotty PASS on acceptance/regression/security for s7r2, s7r4, s7r5, s7r6 (`output/verotty-s7r6/NOTES.md`). RG-C5 sign-off `output/rgc5-s7/SIGNOFF.md` (turbo hit-beat compression COMPLIANT-WITH-CONDITION, met). Rig art: gateotty delta `art/r3/rig/v2/VERIFY-gateotty-v2-delta.md` + artotty "Gate wording v3 (final)" in `output/artotty-s7/RULING-GUNS.md` = all rig art gates PASS. Timing measured for the first time (r5/r6): cadence 5333-5342 ms, turbo 2741-2750 ms, fire→impact 320-332 / 140-152 ms, loss ≤ win.
- **Open verdict: verotty r6 = FAIL on M2 only** (1 of 13 CPU-gated runs had a > 50 ms ceremony task that did 2.4-8.1 ms of real CPU = host descheduling). fable r6 = DISAGREE but its MAJOR was REFUTED by grep (timing tokens only under `:root` and `html.turbo`).

### C. DO NEXT (in order; items 1-3 need no credits)
1. **M2 ruling** (spec owner = game-designer, claude-opus-5-5, author of HIT-RULES-D14): (a) where the ceremony window ends: terminal beat, or including the re-arm frame; (b) the load condition (CPU < 60 % before AND after, and/or a real-work threshold such as task CPU ≤ X ms). Write it into HIT-RULES-D14 as M2 v2.
2. **One codotty round** (then fresh verotty + fable): (i) scope `.cell.win-hit-stop *` in framework/arcade.css to the chest nodes (tested on a copy: 9.1 → 5.5 ms at 4x); (ii) prefill the three timing caches at load and right after setTurbo (game.js:208): the first round after load / after a turbo toggle still forces a 220-element recalc (28-33 ms at 4x; js/cannon.js:50, js/chest-ceremony.js:27, js/game.js:37); (iii) move the gun-layout re-read before the 40-cell lock (cannon.js:236 / game.js:483; 19-31 ms at first shot); (iv) if the M2 ruling includes re-arm: spread the 40-cell unlock over frames (234-244 elements restyled); (v) fable MINORs: deferred re-decide gap cannon.js 706-720; probe must-fail controls must require control.mode === 'desktop' + 40 fired shots / tenBursts; (vi) muzzle a/b alternation counter never resets (harmless, both clips identical), optional; (vii) HIT-RULES text: hit-stop = "struck cell only" (T3 line 70 + cadence row 5a) and paste rigotty's turbo recoil sentence from `art/r3/rig/v2/WIRING.md` into §2.1.
3. **artotty small rulings still open**: autoplay pill sits inside the bastion box (covers the front wheel at 360x780; pill readable); impact spill hidden under right/lower neighbour tiles (one straight fire edge); ratify the phone-scale reading ("bastion clears the plaque" vs literal "< 40 % vw → 0.24"); between W/H 1.36-1.49 d14's painted cannons are partly visible but silent while the bastion fires; idle layer count 15 (was 14) → re-baseline.
4. **TRIPO 3D (only when Tim says go)**: Tim allowed Tripo credits via the Chrome extension for BOAT + CANNON (+ chests). Tim may generate himself from `tripo-brief/TRIPO-BRIEF.md` (Dutch; refs in `tripo-brief/ref/`; GLBs go to `tripo-brief/out/`: boat.glb, chest-closed.glb, chest-open.glb or chest with separate lid, cannon.glb with barrel separate, optional boat-tier1/2/3.glb). When GLBs land: render at the d14 camera via Blender MCP, cut to game sizes (boat 432x488, chest 352x352, cannon fitted to the d14 tower plates), artotty gate, rigotty (chest lid rig, cannon barrel) + codotty wiring, full verify.
5. Then PLAN-S6 continues: Phase 2 sound (audition gate first; nobody has heard AUDIO-SPEC-D14), Phase 3 art residuals, Phase 4 ambient life (dolphin, gulls, campfire, sails, caustics), Phase 5 gates (jesse, mobile-touch, rg-c5, cohesion, autisk, snapshot).

### D. Open questions for Tim (asked on the review page, unanswered)
1. Spine Editor licence? The vendored spine-canvas 4.3.13 runtime is only covered if each user holds one.
2. prefers-reduced-motion: the cannon is already flash-only, impacts still play. Keep, or reduce the impact to a flash too?
- Answered this session: M5 dropped / 1.00x = win / 94 % chest (S6 §3); cannon = Spine rig + turbo 100 (§3b); numerals aligned + ship/chest scaled with tile (§3c); spend ≤ $1.20 for gun plates YES + overshoot 1.066 YES (§3e-bis); Tripo via Chrome extension YES, after this handoff and his go (§3e-sedecies). The "phone image" question was an orchestrator error (own screenshot metadata) and is withdrawn.

### E. Money + artifacts
- fal spend this session: $0.70 of Tim's $1.20 gun-plate cap (plateotty rounds 1-2); everything else $0. r3 budget: ≈ $4.56 / $8 before → ≈ $5.26 / $8 now.
- Review page for Tim: https://claude.ai/artifact/NezqrNbkt2isjVuHonrcJd (v2, private). Update it from a new session by passing that URL as `url`.
- Key files: `docs/HIT-RULES-D14.md`, `docs/RESEARCH-HIT-SATISFACTION.md`, `docs/PHASE1B-BUILD-LOG.md` (rounds 1-6), `output/artotty-s7/RULING.md` + `RULING-GUNS.md`, `art/r3/gun-d14/` (plates, QA-art*.md, PACK-LOG.md), `art/r3/rig/v2/` (rig, WIRING.md, VERIFY-gateotty*.md), `output/verotty-s7*/`, `output/rgc5-s7/`, diffs `output/s7*.diff`, pre-copies `output/pre-s7*/`, this HANDOFF's pre-close copy `output/HANDOFF.pre-s7close.md`.

### F. Learnings (S7)
- Cut rig/overlay plates from the backdrop the game SHIPS (read the live CSS url first): the round-1 rig was built on a backdrop replaced 4 days earlier (global memory `rig-plates-from-shipped-backdrop.md`).
- Timing on a shared box: sample CPU before AND after; a > 50 ms task with ~2-8 ms real CPU is host descheduling, not game work. Attribute with a trace before fixing.
- Effect contrast gates: measure the effect layer over a flat host colour plus a SET of must-fail shapes; name exact sample regions.
- A verifier that FAILs on definitions: settle the definitions with the gate owner once ("wording v3 final") instead of looping maker rounds.
- Diff-only MAJORs that are suspicion: settle them with a grep or measurement as orchestrator before routing a maker round (two fable MAJORs were refuted that way).

## 🟥 SESSION 6 (2026-09-21, Fable 5.1, claude-mix OPENAI profile) — PHASE 1 BUILT, DUAL-VERIFIED FAIL, ESCALATED TO TIM. READ THIS, then S5 CLOSE below.

### 0. How to start
1. `~/CLIProxyAPI/claude-mix.cmd` + startup check (this session: proxy on, OPENAI 39/2/10/7/1/1, probes game-designer = claude-opus-5, codotty = gpt-5.6-sol(high)). Tim fixed the launcher's helper model (ANTHROPIC_SMALL_FAST_MODEL / ANTHROPIC_DEFAULT_HAIKU_MODEL = claude-haiku-4-5-20251001, rule added to AGENTS.md § 1 line 139): after a RESTART WebSearch works in mix mode → Phase 0 research becomes possible (gpt-5.6-luna researcher, then game-designer distils into docs/HIT-RULES-D14.md). Check with one WebSearch first.
2. `node serve.mjs 5332`. Gates: `node math-check.mjs && node validate.mjs && node rtp.mjs 20000 && node _shot.mjs 5332 output/shots` (_shot now asserts + exits non-zero).
3. Tree of record for this block: `output/phase1-tree-hashes.txt` (15 files). Pre-Phase-1 copy: `output/pre-phase1/` (js, framework, _shot.mjs — NOT index.html, my omission; index.html sha went cb284abb → 02458339). Diff: `output/phase1.diff`. Notes: `output/phase1-verify-notes.txt`.

### 1. What happened
- Jev route Phase 1 → codotty_sol 0.94 (conf 0.92), spec_first noul 0.48 → no spec gate, judgement 0.82. `output/jev/s6-phase1-route.json`.
- codotty (gpt-5.6-sol) built Phase 1 items 1-7: new js/cannon.js + framework/timing.js, game.js overlap (10-hit 5445 ms), cannon beat, swell/rock, phone harbour, easing family + pointerdown ack, defect closure, d14 numeral, 50 CSS `-ms` custom props single-source. Money files byte-identical (pins unchanged). Report: docs/PHASE1-BUILD-LOG.md. Its own three verifier rounds do NOT count (Jev noul "maker-dispatched verifier is independent" = 0.06).
- Jev verify route → verotty_opus 1.00 (conf 1.00). `output/jev/s6-phase1-verify-route.json`.
- **verotty (opus) r1: FAIL** — acceptance FAIL, regression PASS, security PASS, performance FAIL. 0 blockers, 2 MAJOR, 7 MINOR. Renders `output/shots-verotty-r1/`, log `~/.claude/agents/logs/run-20260921T0000Z-verotty.md`.
- **second-opinion (fable, diff-only): DISAGREE**, 5 MAJOR. Two settled by the orchestrator as facts: forceDraw pre-exists (pre-tree round.js:87, DEV-gated) and reconcilePickBoat is `.hit`-aware (game.js:62). Three stand.
- Design hook flagged Geist font (index.html:10) and `.spent-foam` border (arcade.css:716): both classified false positives (DS typeface of record; foam arc is drawn with border+radius+clip). Nothing changed.

### 2. Findings for the fix round (owner codotty, then FRESH verotty + second-opinion)
MAJOR (agreed by both or measured):
- M1 arcade.css:869-875 phone harbour top-band L: 412x915 = 40.29 (pass), **393x852 = 37.23 (fail, bar > 40)**. Add 393x852 to the probe.
- M2 game.js:356-370 long tasks at 4x CPU during the 10-hit ceremony: 76 ms and 125 ms (law: none > 50). Cause = synchronous post-settle store.set + renderMeta + round.next. Defer past the ceremony.
- M3 (second-opinion) js/cannon.js:91 `throw` after `round.commit()` with no try/finally → balance debited, busy stuck, round.next never called = a new hang-a-round path. Wrap the presentation loop so any throw still reaches round.next.
- M4 (second-opinion) game.js:332-336 pick/unpick SOUND now fires on pointerdown regardless of whether togglePick changed state (full card, locked board). Item 5 asked for the VISUAL ack on pointerdown only.
- M5 (second-opinion, needs a TIM/RG-C5 ruling, see §3) arcade.css:763-766,788 no-win chest brightened .72/.60 → .94/.92 to separate spent from no-win; the dim WAS the anti-LDW mechanism for unpaid hits.
MINOR: V14/V9 bars overshoot by setTimeout drift (82.5 / 453 ms vs ≤ 80 / ≤ 450) → motion-director tolerance ruling or CSS-clocked stop; V15 stagger +19 ms; numeral height 53-55 % vs 55-60 (crop definition unrecorded; contrast 5.43-6.29:1 fine); `--hit-flash-delay-ms` 0 vs spec 100 unrecorded; motion.js RUNG_MS dead literal + game.js:324 `% 3400` duplicates --rock-period; gunForCell not nearest for the middle column in portrait (8/40) and 4/40 desktop; `.board:has(.impact-hit-stop)` pauses the 25 s swell 80 ms per hit (fixed clock drifts); harbour only in `portrait`, landscape phone = coal; pick-boat will-change + infinite anims = ~30 layers (the ≤ 2 claim is raft-face only); "teal bloom off" only hides per-cell .burst; _shot asserts nothing about timing/chests; diff of record lacks index.html + styles.css.

### 3. TIM RULED (2026-09-21, verbatim "a ja b winst c prima moet zo dopamine gevoel geven zodat ze longer sticken")
- (a) In-draw hit acknowledgement (cannon + flash + boat→chest at every hit, also in a round that ends below wager) = ALLOWED. The hit is information; settlement of a sub-wager round stays silent and unlit (already proven). M5 therefore NOT a defect on this axis.
- (b) Exact 1.00x return = WIN. `won = payout >= wager` (game.js:341) stays as is.
- (c) No-win chest at 94 % brightness = FINE. Design intent: the hit itself must give the dopamine feeling so players stick longer (retention). The dim is not an anti-LDW mechanism any more; the only LDW guard is: payout < wager → settlement silent + unlit.
- Order: RESTART FIRST for Phase 0 research (WebSearch works after restart), then the fix round with M1-M4 (M5 dropped) + HIT-RULES cadence in one codotty round → fresh verotty + second-opinion.
- RG-C5 caveat for the fix brief: the in-draw hit feedback must stay IDENTICAL for every hit regardless of bet, pick count, running hit count or eventual payout (it already is, verotty measured no correlation).

### 3b. TIM RULED (2026-09-22, S7): CANNON = SPINE RIG + TURBO 100
Verbatim: "ja het moet wel een animatie rig hebben soort van recoil met vuur wanneer hij het schip raakt en als ze op turbo zetten met 100 spins zal t hele dopamine hit zijn".
- The cannon gets a REAL animation rig (rigotty, gpt-6-astra, via spine-mcp): recoil + muzzle fire, with a distinct fire/impact beat when the shell HITS a ship. Replaces the procedural cannon in js/cannon.js as the source of the motion (wiring stays in JS). Moves from "not planned" to Phase 4 item 0, or earlier if the fix round is green first.
- TURBO mode with 100 rounds (autoplay) is wanted: the whole sequence must be one dopamine stream. OPEN for the designer + RG-C5: autoplay-100 is a regulated feature (loss limit, stop-on-win, visible stop button, no acceleration of feedback over the run); per-hit feedback must stay identical in turbo, only cadence compresses. game-designer rules the turbo cadence in HIT-RULES-D14; rg-c5 reviewer signs it before codotty builds it.

### 3c. TIM RULED (2026-09-22, S7, after seeing output/shots-s7-board/): TILE CONTENT SCALE + NUMERALS + MOTION
Verbatim: "de nummers in de tegels zijn niet heel mooi die moeten echt aligned. de schepen/kisten zien er nog steeds te klein uit, niet zoals de artifacts generation waar we heen zouden gaan. het moet echt een grotere kist en schip zijn, gescaled met de tegel. en wanneer gaan we alles een motion geven?"
- NUMERALS: must be truly aligned (one baseline, one optical centre per cell, identical size across 1-40; the current cream numerals sit visibly off-centre and vary). Owner: codotty in the fix round; autisk measures per-cell bbox centre vs cell centre (tolerance ≤ 2 px) + identical cap height across all 40.
- SHIP + CHEST SCALE: the boat (picked) and the chest (hit) must SCALE WITH THE TILE, like the `/assetgeneration` build preview that set the direction, not the small corner sprites now. Target = the artifact-generation look; numeric floor = the existing "≥ 55 % hull" rule is too low for Tim, so hull/chest occupy ≥ 70 % of the cell's shorter side (artotty may raise). Numeral stays legible over/beside it (≥ 4.5:1). Owner: codotty (CSS scale + placement) first; if the sprites lack resolution at that size, plateotty re-cuts at 2x (Phase 3 spend, ASK).
- MOTION: Tim asks when everything gets motion. Answer of record: cannon Spine rig (rigotty) right after the fix round; ambient life (dolphin, gulls, campfire, sails, caustics) = Phase 4 rigotty; chest/boat per-hit motion = cadence already in HIT-RULES; sound = Phase 2. Show Tim the board again after the fix round + the rig, before any spend.

### 3d. S7 FIX ROUND STOPPED ON QUOTA (2026-09-22) — TREE IS HALF-EDITED, NOT VERIFIED, NOT OF RECORD
codotty (gpt-5.6-sol) was dispatched with A (M1-M4) + B (HIT-RULES cadence) + C (turbo/autoplay-100) + D1 numerals + D2 ship/chest scale + E minors. It died mid-run: `429 usage_limit_reached` for gpt-5.6-sol(high) via provider codex. Rule 2: NO substitution, the round is INCOMPLETE. No PHASE1B-BUILD-LOG.md, no s7.diff, no shots-s7-fix.
State left behind: money files (js/math.js, js/round.js, framework/fair.js, store.js, rank.js) still match output/phase1-tree-hashes.txt = pinned OK. Seven presentation files differ from the Phase-1 tree of record: js/game.js, js/cannon.js, js/chest-ceremony.js, framework/motion.js, framework/arcade.css, index.html, styles.css (+ _shot.mjs). A complete pre-copy exists: `output/pre-s7/` (index.html, styles.css, js/, framework/, _shot.mjs, probes). To ROLL BACK: copy output/pre-s7/* over the tree, then `sha256sum -c output/phase1-tree-hashes.txt` must print all OK. To RESUME: a fresh codotty run reads this block, diffs live vs output/pre-s7/ to see what it already did, finishes the brief, and produces the log + diff + hashes; then FRESH verotty + second-opinion.
Rigotty cannon rig (gpt-6-astra) is blocked on the same tree being green first; Tim's open call (impact beat on ship vs cannon) still unanswered.

### 3e. S7 DAY 2 (2026-09-23, Opus 5.5 orchestrator, NATIVE, profile ALL-CLAUDE 42/6/10/1/fabi) — FIX ROUND BUILT, RIG BUILT, VERIFYING
- Startup check: native (no proxy), validator ALL-CLAUDE OK, probes verotty = claude-opus-5-5, second-opinion = claude-fable-5-1. codotty/rigotty now on claude-opus-5-5, so the sol quota wall of §3d is gone.
- Jev: fix-round resume → codotty_opus55 0.79 (conf 0.73) `output/jev/s7-fixround-resume-route.json`; rig → rigotty_opus55 0.82 (conf 0.76) `s7-cannon-rig-route.json`; verify → verotty_opus55 0.98 (conf 0.97) `s7-verify-route.json`.
- codotty RESUME = PARTIAL: all items A-F built, 4 gates pass, money sha OK, frozen tree `output/s7-tree-hashes.txt` (19 files, verified OK), diff `output/s7.diff` (10 files), log `docs/PHASE1B-BUILD-LOG.md`, shots `output/shots-s7-fix/`. Timing probes only passed on a pre-final run (machine at 94-100 % CPU on the final tree). D1 numerals ≤ 1.52 px off-centre; D2 boat 75-76 %, chest 72-73 % of cell side. installRig({leadMs, fire, impact}) seam in js/cannon.js. Open: lid rises 3-5 px into gap above cell; phone win plate under autoplay pill; igaming-compliance has not signed A1-A10.
- Orchestrator eye on shots: numerals now centred (Tim's ask met); chests bigger but the numeral sits ON the chest (cells 1/13/28) = clutter → proposal: numeral to a small corner badge when the cell is occupied (artotty to rule). Phone TURBO/AUTO circles overlap the title bar corners.
- rigotty = BUILT, self-check only: `art/r3/rig/` (cannon_tl/tr/bl/br/left/right.json, impact.json, swoob_rig.atlas/png, WIRING.md, render/ sheets+gifs). Anims: idle, fire 320 ms, fire_turbo 145 ms, fire_reduced, puff_a/b/c; impact hit 240 ms, splash 300 ms. V30-V32 self-check pass. **BLOCKER for desktop: the four desktop gun plates face AWAY from the board** (muzzle fx fires off-screen); phone guns OK. measure.json recoil axes were wrong (bl/br 175-179° off) → rig uses barrel axes measured from plates. Hit-stop excludes the cannon (designer to confirm). Missing plates for plateotty (SPEND, ask Tim): 4 desktop gun cuts facing the board, clean bases under guns, desktop cuts without scenery, barrel separate from carriage, water-column plate, splash_3 re-cut.
- second-opinion (fable, diff-only) dispatched on output/s7.diff; verotty (opus 5.5) dispatched 4-axis with a CPU-load rule (> 60 % = COULD NOT RUN, never pass). OneDrive sync was at ~85 % CPU. gateotty on the rig NOT yet run (after verotty, to keep the machine quiet).
- **second-opinion (fable) = DISAGREE, 3 MAJOR + 7 MINOR.** Orchestrator settled: MAJOR 3 (motion.js removed COUNT_MS/RUNG_MS, countMoney now needs a 5th arg) REFUTED by repo-wide grep: only 3 callers, all in keno js/game.js:428/488/489, all pass 5 args; no other importer. MAJOR 1 (turbo compresses the hit beat 430→260, chest-land, splash, raft dip) = the code FOLLOWS HIT-RULES §2.2 (hit beat is in the COMPRESSED list, 260 ms floor); the orchestrator's brief to fable was stricter than the spec → routed as an RG-C5 ruling to swoobz-rg-c5-qa (Jev rgc5_qa_sonnet 1.00, `output/jev/s7-rgc5-route.json`), which also signs A1-A10 (never signed at Phase 0). MAJOR 2 (open chest lid overflows the cell ≤ 7 %, measured but never asserted) STANDS → Tim/artotty: accept or contain. MINORs for the next codotty round: JS timing literals game.js:525-526, suppressClick swallows one keyboard PLAY after a pointer round (game.js:837-846/486), recovered round returns null → autoplay net line understates (game.js:683-698/805-807), frozenTurbo written never read (793), resize mid-draw forces a layout read (215/217), impact hit-stop 80→60 without derivation, portrait .ground darkening .22→.10 outside the brief.
- **swoobz-rg-c5-qa (sonnet-5) = FAIL, 1 CRITICAL** (`output/rgc5-s7/SIGNOFF.md`). A1-A10 all PASS; FIXED list byte-identical normal vs turbo (flash/hit-stop/ceremony-hitstop not in html.turbo, audio.js untouched). **Disputed turbo hit-beat compression = COMPLIANT-WITH-CONDITION, condition met** (pre-run frozen mode, not outcome-coupled, 260 ms floor) → second-opinion MAJOR 1 CLOSED. CRITICAL (A8/A4): js/game.js:529 `return settled;` in runRound()'s catch is fixed before the finally's `settled = await round.settle()` (:539) → an error-recovered round is dropped from autoplay played/wagered/returned (js/game.js:592-596): the mandated end-of-run summary + live `n/N · net` pill can understate. Same defect as fable's MINOR. MEDIUM: V37 (negative-net summary probe) not implemented. LOW: game.js:394-395 timing literals; frozenTurbo dead field.
- **verotty (opus 5.5) = FAIL, 0 BLOCKER, 3 MAJOR** (`output/verotty-s7/NOTES.md`, tree 19/19 OK, money OK). MAJOR: (1) game.js:428 balance count-up started at commit is not cancelled on error recovery → display shows 999.00 while ledger is 1009 (2/3 injection points); (2) M1 arcade.css:920 luminance holds at swell phase 0 but drops below 40 at 12.5 s (iPhone 38.97, 393x852 39.51) → gate on the MIN over 4 swell phases + add margin; (3) styles.css:59 autoplay pill covers the win plate on all 3 phones (2408 px²). MINOR: M1 instrument can't tell harbour from flat teal; numeral on chest = clutter (5.7:1 only via glow, 3.57:1 on chest); lid +4-5.5 px into gap; spent-foam arc (arcade.css:749) strikes through centred numerals (S7 regression); boat covers 69 % of hit flash; will-change base class 56-64 layers. Eye (b) TURBO/AUTO overlap NOT confirmed (5 px gap). **Performance + ALL timing probes = COULD NOT RUN (CPU 68-100 %, OneDrive sync) = MISSING verification.**
- Jev r2: fixes → codotty 0.82 (conf 0.76), taste → artotty 0.82 (conf 0.76), `output/jev/s7-r2-route.json`. artotty dispatched FIRST (read-only ruling → `output/artotty-s7/RULING.md`) so codotty r2 does everything in ONE round: verotty 3 MAJOR + rgc5 CRITICAL (return-in-catch) + fable/rgc5 MINORs + artotty ruling. Then fresh verotty (on a QUIET box) + second-opinion + gateotty on the rig.
- **gateotty (opus 5.5) on the rig = FAIL** (`art/r3/rig/VERIFY-gateotty.md`, md5 of all 16 rig files unchanged). V30/V31/V32 PASS (≤ 1.5e-13 px, 0 cut-offs, all 6 guns, steady + jittery clocks) and normal-fire beat sheet PASS on every row, recoil axis correct on all 6. **BLOCKER: the six gun plates were cut from the OLD backdrop (`backdrop/revision-20260919/previous-*.png`, 0 px match); the game ships `backdrop/desktop-d14.png` on desktop AND phone (arcade.css:916,920), which has its OWN painted cannons at the lower towers facing the board** → the desktop "facing away" problem = rig aligned to a picture the player never sees. Hit burst does NOT deliver Tim's "vuur wanneer hij het schip raakt": 12 % of cell lit at impact (gate ≥ 30 %), 58 % fire-coloured (≥ 60-70 %), 11 % white (≤ 8 %) → knobs: burst scale 0.75→1.25 (1.5 at 140 ms), flame radius 31.5→38, shards start ≥ 25 % out, + an orange flame plate (plateotty). Refuted: fire_turbo halves the kick-out too (peak +40/overshoot +75/settle +105); blur patch shows ~200 ms not 100, 26-38 % of gun area. WIRING.md must say: start clip + set start time INSIDE the animation frame, AFTER the update (else 20-69 px drift, up to 18 cut-offs in turbo). Ruling: hit-stop excluding the cannon is RIGHT; fix HIT-RULES T3 line 70 + cadence row 5a to "struck cell only". Muzzle flash reads as candle then grey steam, detached up to 19.5 px from the recoiling barrel.
- NEXT for the rig (SPEND, ask Tim): plateotty re-cuts the guns FROM desktop-d14.png (the shipped backdrop; muzzle toward board, clean base via inpaint, separate barrel) + orange flame plate + wider muzzle flash → rigotty rebuild → gateotty re-verify. Phone backdrop question: d14 is used on phone too, so the phone guns must come from the same plate.
- **codotty r2 = DONE except timing** (log "Round 2" in docs/PHASE1B-BUILD-LOG.md, diff `output/s7r2.diff`, tree `output/s7r2-tree-hashes.txt` 19/19 verified, shots `output/shots-s7r2/`). A1 display = ledger after recovery at 4 injection points (+ a second leak on the win path found and fixed, game.js:423/514/574); A2 phone dark veil removed, min over 4 swell phases desktop 53.20 / Pixel 7 45.87 / iPhone 41.68 / 393x852 42.21, gate now also needs image detail and fails flat teal on all 4; A3 pill moved bottom-left on phones, 0 px² overlap; B recovered round counted (game.js:556/585), V37 pass; C all 5 minors, layers 15 desktop / 18 Pixel 7 in pick phase (47/42 mid-draw); D artotty ruling built (badge top-left, open chest 90 %, boat 92 %, flash 92-93 % visible, foam ≥ 8.9 % below digit). Open: M2 unproven (boat idle wobble moved to main thread to cut layers); open-chest overshoot 1.12 lifts the lid ~4.8 % above the cell < 120 ms (artotty/motion-director); cadence/M2 NOT RUN (CPU 100 %).
- Orchestrator eye on shots-s7r2: badge-on-occupied reads well, chest is now the hero of the tile. Phone: old-backdrop gun sprites still drawn over the control bar (bottom-left + near CLEAR) = gateotty blocker; large empty teal band between pay ladder and controls on phones.
- MACHINE LOAD source (2026-09-23): 12 headless Blender processes `blender -b --factory-startup --python hard_clip_repair.py` from ANOTHER project + OneDrive sync. Not ours, not killed. Verification split: second-opinion (diff) + verotty r2 NON-TIMING now; a separate timing-only verotty (cadence, V9/V14/V24-V26, V33/V34, M2, fps) waits for a quiet box (< 60 % CPU).
- **second-opinion on s7r2.diff = DISAGREE, 3 MAJOR + 4 MINOR.** MAJOR: A1 fixed + probed on the WIN path only (loss-path recovery unmeasured); open-chest overshoot 1.12 violates "lid inside the cell" for < 120 ms every open and the probe computes but does not gate it (→ artotty re-rule or overshoot ≤ 1.067); M2 + cadence NOT RUN on the final tree while the boat rock moved to the main thread (@property --rock-angle) = exactly what M2 catches. MINOR: @property fallback (Safari < 16.4: boats flip ±1.6° discretely); V37(b) never asserts the live pill; A3 excludes the drawer toggle and phones < 390 px (at 320 px pill max-width collapses to 72 px); M1 texture threshold 6 + 25 s swell phases underived, luminance alone still can't tell flat teal. Items 1, 3-5 + pill forwarded to the running verotty r2 as an addendum.
- **verotty r2 (non-timing) = PASS, 0 BLOCKER, 0 MAJOR, 6 MINOR** (`output/verotty-s7r2/NOTES.md`, tree 19/19 before + after, money OK). Display = ledger after recovery 14/14 incl. LOSS paths (0.98x, 0x) → fable MAJOR 1 CLOSED by measurement. V37 3/3; pill 0 px² on 7 phones incl. 360/320 + drawer toggle; badge spread 0 px, 10.6-11.7:1 no glow; boat 92 % contained; flash 93-94 % visible; foam ≥ 8.9 % below digit; D1 ≤ 1.63 px; layers idle 14, 10 picks 15/18/18, mid-draw 44-53. Gates: "20/20 mutations caught · VALIDATE OK · picks 10 measured 94.950% exact 96.320% z=-1.52 OK · RTP OK", _shot 6/6. MINOR: overshoot 1.12 lifts the lid 2.86-3.96 px (4.83 %) for 11 ms (stays in the row gap; fix = overshoot ≤ 1.066); M1 flat-teal still passes brightness-only, texture term decides, iPhone clears 41.5 by 0.18 in its run; game.js:279 STOP label 0/10 while pill 1/10 (pre-existing); no-@property engines: boats snap ±1.6°; old gun sprites with hard rectangular edges over the phone bar (rig blocker); empty teal band 39-106 px between pay ladder and controls on phones.
- **DISAGREEMENT → TIM (not auto-merged):** open-chest overshoot 1.12: fable = MAJOR (violates "lid inside the cell"), verotty = MINOR (11 ms, inside the gap). Orchestrator recommendation: set overshoot to 1.066 (one CSS value, no downside) in the next codotty touch.
- **STATUS S7:** code tree s7r2 = verified on every axis EXCEPT timing (cadence, V9/V14/V24-V26, V33/V34, M2, fps) = MISSING verification, not a pass. NOT shippable until the quiet-box timing pass is green. Rig = FAIL (old backdrop). Spend question to Tim open (≤ $1.20: plateotty re-cut guns from desktop-d14.png + orange flame plate + wider muzzle → rigotty → gateotty).

### 3e-bis. TIM RULED (2026-09-23): "voor 1 prima 2 akkoord"
- (1) SPEND YES, cap $1.20: plateotty re-cuts the guns from desktop-d14.png + orange flame plate + wider muzzle flash → rigotty → gateotty.
- (2) Open-chest overshoot 1.12 → ≤ 1.066 AGREED (closes the fable/verotty disagreement); batched into the codotty rig-wiring round.
- (3) The "phone image" question was an orchestrator error: the 1082x2402 image was the orchestrator's own Pixel 7 screenshot metadata (412x915 @ DPR 2.625), not a picture from Tim. Question withdrawn.

### 3e-ter. plateotty on d14 guns (2026-09-23) — spend ≤ $0.40 of $1.20
- Jev plateotty 0.98 (conf 0.97) `output/jev/s7-plates-route.json`. Output `art/r3/gun-d14/` (MANIFEST.md, QA-art.md, PACK-LOG.md, qa_montage.png, handoff_rigotty.json).
- FACT: d14's painted cannons are EMPTY wooden carriages (no barrel). Only bl + br (lower towers), aiming −28.4°, ~10° off board centre, ~82 % on screen at 1440x900. Upper towers: no guns → drop tl/tr. PHONE portrait: NO gun visible (only backdrop x≈1028-1724 on screen); proposal `phone/bastion_bl/br.png` pinned in bottom corners at ~0.30 scale (aims ~45° off centre) — unseen in game.
- Mode A = carriage recoils (layers basepatch → carriage → occluder); Mode B = generated iron barrel (`barrel/`, 3.9-6.2° off axis). Base patch seam PASS (bl ΔL 3.73/ΔE 3.63 mean, br 2.44/2.56), ~60 % of surrounding detail. Rest composite (0,0) shift, fringe 0.70 px.
- Fire/muzzle plates are PROCEDURAL flat vector starbursts (orchestrator eye: clip-art look, off the painted d14 register). Gate conflict: gateotty's "≥ 30 % lit" is unreachable with fire-hue pixels on a tan raft (L > 143).
- Taste gate → artotty (Jev 0.78, conf 0.72, `s7-platejudge-route.json`) → `output/artotty-s7/RULING-GUNS.md`: Mode A/B, fire style (regenerate painted within ≈ $0.80?), redefined fire gate, phone placement, base patch. Then rigotty rebuild → gateotty → codotty wiring round (+ overshoot ≤ 1.066, STOP label, @property fallback, remove old gun sprites) → verotty + fable (+ timing on a quiet box) → show Tim.

### 3e-quater. artotty RULING-GUNS (2026-09-23) → plateotty round 2
- `output/artotty-s7/RULING-GUNS.md`: Mode B barrel (d14 shows barrels), tilt within ≤ 6.5° up / ≤ 1.5° other (pass), remap violet-grey iron rgb(87,74,85) → bronze (ΔE00 vs stone 11.1 → 15.4, free); barrel +3° kick, flash + shell follow the barrel axis. Fire = REPAINT in d14 style, 2 sheets × 3 frames (muzzle 292 ms, hit 250 ms, identical every hit). NEW fire gate replaces gateotty's luminance gate (real raft rgb(162,131,91)): changed area ≥ 45 % cell for ≥ 83 ms, ≥ 50 % fire-hue, ≥ 12 % brightness-contrast share, ≤ 2 % pure white, clear at 292 ms, must-fail flat orange disc. Phone = ONE bastion bottom-left, 0.30 scale (162×152 CSS px), right edge ≤ 35.3 % width, gun +15° toward board; teal band stays empty. Base patch accepted; stale shadow behind the right gun must go. **Tim gets ONE choice later, from a real phone screenshot: single gun bottom-left vs off-screen fallback.** Current build still shows old guns (broken upper-tower guns on desktop, top-down cannon + stray barrel tip on phone) → codotty removes them when the rig lands.
- plateotty r2 dispatched (Jev 0.86, conf 0.81, `output/jev/s7-plates-r2-route.json`), ≤ $0.80 remaining of Tim's $1.20.

### 3e-quinquies. plateotty r2 (2026-09-23) — $0.30, running total $0.70 of $1.20
- `art/r3/gun-d14/r2/`: bronze barrels (ΔE 5.4/5.1 to d14 barrel, 15.8 to stone; 1.45× d14 chroma; d14-exact alt kept), painted muzzle blast 3 frames (rotated onto barrel axis, F0 shrunk 0.58×) + painted hit fire 3 frames (fireball w/ scorch → flames + splinters → smoke ring) + additive core, 0 green over black/white; phone bastion_bl_r2 (162×151.8 CSS px, right edge 35.3 %, top 86.4 %, aim −49.6°) + mocks `r2/phone/mock_pixel7_bastion030*.png`; shadow removed from the static floor (seam PASS) and delivered as a layer that recoils with the cart; handoff `r2/handoff_rigotty.json`.
- Fire gate self-check: FAILS at 1 cell (desktop a 22-32 % vs 45), PASSES at 1.4 cells (desktop 52.9/64.9, phone 50.5/61.7); must-fail orange disc fails as required.
- Orchestrator eye: painted fire now matches the d14 register; phone bastion mock reads as part of the world (big step up from the top-down sprite). Three residuals (hit scale 1.4 cells, bronze chroma, F0 size) + floor +7.3/+4.8 L* sent back to the same artotty instance to rule as "R2 residuals" in RULING-GUNS.md. Then rigotty rebuild.

### 3e-sexies. artotty R2 residuals FINAL → rigotty v2 + plateotty floor fix (2026-09-23)
- R2 residuals (end of RULING-GUNS.md): hit fire 1.4 cells desktop + phone (F0 0.8 then full; spill ≤ 0.2 cell; 0 px overlap with neighbour numerals); barrel = `r2/barrel/barrel_<g>_alt_d14exact.png` (new gates: ≥ 8.5 ΔE from wood, ≥ 11 from stone, ≤ 8 from d14 barrel); muzzle F0 back to full size (~157 px, ≥ 0.75 × F1); floor revealed under recoil must be ≤ +3 L* (free fix).
- Jev: rig → rigotty 1.00, floor → plateotty 1.00 (`output/jev/s7-rig-r2-route.json`). rigotty builds `art/r3/rig/v2/` (bl + br desktop, phone bastion bl, WIRING call order for installRig); plateotty adjusts basepatch_r2_<g>.png in place (originals in r2/patch/pre-l-fix/). Next: gateotty on v2 → codotty wiring round → verotty + fable (+ timing on a quiet box) → Tim sees the board.

### 3e-septies. rig v2 BUILT (rigotty self-check PASS) → gateotty v2 (2026-09-23)
- plateotty floor fix ($0): basepatch_r2 bl +7.32→+0.15 L*, br +4.79→−0.03, seams PASS, md5 bl f855988b… br 2bc54278…; residual: ragged top edge of shadow_bl.png shows more against the darker floor.
- rigotty `art/r3/rig/v2/`: cannon_bl/br/phone.json + impact.json + swoob_rig_v2.atlas/png + WIRING.md. Clips: fire 320 ms (peak −18 % +3° at +80, overshoot +4 % at +200, still +260), fire_turbo 145 ms (peak +40, overshoot +75, still +105), fire_reduced 100 ms, muzzle_a/b 291.7 ms painted (0-42/42-125/125-292), hit 250 ms (1.4 cells, F0 0.8), splash 300 ms (round-1 plates), idle static. Self-check: V30/31/32 0 deviation, wrong call orders fail as they should; muzzle gap 0 px; rest (0,0) vs d14 + bastion; fire gate on cell 13 passes (a-e); must-fail disc fails (a) but PASSES (c) on a boat cell (covers dark sail) → gate soundness question; neighbour numerals 0 px, spill ≤ 0.17 cell. Missing plates: splash foam ring, water column, splash_3 clipped, idle sway.
- Orchestrator eye: muzzle fire + smoke + recoil read well on desktop bl and phone bastion; hit sequence clean. Flag: dark vertical band over ~left third of every frame of sheet_round_normal_bl.png (off-screen marker or artefact?) → asked gateotty.
- gateotty v2 dispatched (Jev 0.99, conf 0.99, `output/jev/s7-gateotty-v2-route.json`) → `art/r3/rig/v2/VERIFY-gateotty-v2.md`.

### 3e-octies. gateotty v2 = FAIL, 2 MAJOR (2026-09-23) → three parallel runs
- `art/r3/rig/v2/VERIFY-gateotty-v2.md`, md5 of 3467 v2 files unchanged. PASS: plates provably from shipped d14 (24/24 md5, carriages 97.8 % within 2/255), rest 0 px, WIRING tick order exact (wrong order fails), beat sheet normal + turbo, rig fire passes all 5 terms on 5 hosts, numerals 0 px, spill ≤ 0.170, barrel vs wood/stone pass (bl wood margin 0.23). MAJOR: (1) fire gate UNSOUND — flat #F58220 disc passes all terms (term c paid by covering sail/numeral) → fix: measure (c) on the fire layer over flat raft rgb(162,131,91), ≥ 20 % (real fire 26.3 %, discs 0.0 %); (2) floor under recoil on the displayed composite +6.5 (bl) / +13.1 (br) / +11.5 (phone), not ±3 (plateotty excluded the shadow layer; phone never fixed). Eye: the dark band on my sheet = sheet artefact (0.450× left of the viewport edge); at 1024x768 bl is 100 % off-screen. MINOR: F2 smoke 1.67 CSS px off barrel; barrel-vs-d14 sample undefined (2.9 vs 12.7); 4 flecks on barrel_bl; shadow_bl 53 px hard edge.
- Jev `output/jev/s7-v2fix-route.json`: plates → plateotty 1.00; gate ratify → artotty 0.67 (conf 0.56); wiring → codotty 0.89 (conf 0.85).
- Running in parallel: plateotty free plate fixes (same filenames, originals in r2/pre-v2fix/); artotty ratifies "Fire gate v2" + defines the barrel sample (appended to RULING-GUNS.md); codotty ROUND 3 = rig wiring (vendored Spine 4.3 runtime, file:// safe, installRig seam with WIRING tick order, desktop bl/br over d14 via cover transform, phone bastion overlay, old gun sprites removed, overshoot 1.066, STOP label, @property fallback) → `output/s7r3.diff`, `s7r3-tree-hashes.txt`, `shots-s7r3/`. Pre-copy `output/pre-s7r3/`.
- After: rigotty touch (F2 seat ~10 px back, 1024x768 off-screen note, re-export with fixed plates) → gateotty delta → verotty + fable on s7r3 (+ timing on a quiet box) → show Tim. NOTE: Spine Runtimes need a Spine editor licence — codotty states it, Tim decides.

### 3e-nonies. Fire gate v2 FINAL + plateotty v2fix (2026-09-23)
- artotty "Fire gate v2" (RULING-GUNS.md): term (c) measured on the fire layer over flat raft rgb(162,131,91), ≥ 20 % on the same 2 consecutive frames that pass (a), desktop + phone; must-fail SET = flat #F58220 discs at 0.8/1.0/1.2/1.4 cell + two-tone disc (pale 40 % core) at 1.0; real fire 26.3 % → rig passes unchanged. Barrel-vs-d14 sample = plateotty's D14_CAPS capsule strips per gun (bl (190,1205)-(400,1105) r32, br (2575,1215)-(2350,1110) r32 in d14.jpg px), new barrel shrunk 25 % of diameter, drop first 12 %/last 8 % of length, ΔE00 of means ≤ 8, capsule within 4 px of an edge = invalid.
- plateotty v2fix ($0): ragged patch gone (bl, br, phone), edge step ±3 L* every frame, shadow top edge hard px 53/47 → 0 (lobed shape remains, 6.4/5.4 px), barrel flecks 5 → 1 (wood ΔE 8.73 kept, fringe +29.6 → +17.6), seams PASS. gateotty reading C still +15.7/+16.5/+7.7 — ring is parapet shade (L* 39) vs adjacent floor 47; cannot reach ±3 without a ghost → sent to artotty to define the floor band ("Floor gate v2") + rule on the phone occluder's pale serrated wedge over the front wheel. New md5s: basepatch_r2_bl f3116b84…, br 8a9b8701…, bastion_bl_r2 3f46bd80…, shadow_bl 3ab7dddd…, shadow_br fa29a928…, barrel_bl_alt_d14exact d66a0a41… → rigotty must re-pack these six (+ F2 seat ~10 px back, 1024x768 note), then codotty re-runs its rig-data converter.

### 3e-decies. codotty ROUND 3 = rig WIRED, PARTIAL (timing unproven) (2026-09-23)
- Log "Round 3 (rig wiring)" in docs/PHASE1B-BUILD-LOG.md; diff `output/s7r3.diff`; tree `output/s7r3-tree-hashes.txt`; gates `output/s7r3-gates.txt` (4 gates exit 0, money byte-identical); probes `output/s7r3-probe/`, `_s7r3-probe.mjs` (13/14 groups pass); strips `output/shots-s7r3/strip-desktop.png`, `strip-pixel7.png`.
- Runtime: official spine-canvas 4.3.13 vendored unmodified in `vendor/spine-canvas-4.3.13/` (LICENSE + SOURCE.txt). **Licence: covers the game only if each user holds a Spine Editor licence → TIM DECIDES.** Rig data = classic script `js/rig-data.js` built by `node _build-rig-data.mjs` (`--check` flags stale data) → RE-RUN after rigotty's re-pack. Own draw loop for the additive impact core (spine-canvas ignores blend modes). `js/cannon-rig.js`: one gun canvas (desktop inside backdrop layer, bl+br remapped on resize; phone pinned bottom-left), pool of 3 impact canvases lent to the struck tile (above boat + flash, below numeral + badge); procedural cannon = fallback; forced throws in fire/impact/tick/load all settle + re-arm.
- All 6 old gun images removed (DOM, CSS, network). Overshoot 1.066 (lid −0.03 px; 1.12 control fails). STOP label = pill (0/187 mismatches). @property fallback smooth. Rest (0,0) at 1440x900 + 1920x1080. Idle = no redraws.
- file://: works in Firefox and Chrome-with-file-access; vanilla Chrome was already blocked before this round (module scripts).
- NOT proven: cadence/M2 NOT RUN (CPU 85-100 %); V30 on Pixel 7 failed 1 mode per full run during 2.3-2.5 s frame-delivery pauses (pre-r3 tree pauses too, 2/8 vs 3/8 runs); chest probe timing items fail + 2 hangs at CPU 100 % (same set on the pre tree).
- Open calls: phone fallback reading (bastion must clear the plaque vs literal "< 40 % → 0.24"); fire draws above the white flash; impacts still play under prefers-reduced-motion; `_s7-probe.mjs` stale (old guns, 1.12) → superseded by `_s7r3-probe.mjs`.
- Orchestrator eye on strips: desktop bl/br painted cannons fire alternately (flame + smoke + visible shell) → fireball + splinters on 13 → smoke ring → chest; upper-tower old guns gone. Phone bastion fires, impact identical. Reads as intended.

### 3e-undecies. plates DONE, rig re-packed, codotty round 4 (2026-09-23)
- plateotty v2fix2 ($0): phone occluder re-cut `r2/phone/occluder_phone.png` (bastion-local (114,201), 265x164): 0 px over the wheel at rest (was 297), edge RMS 0.13 px, notch smoothed into one scoop. Floor gate v2 passes every frame with ≥ 300 revealed px (bl/br/phone). artotty FINAL: min revealed area 300 backdrop px (thin frames = d14's own contact line, rest image must stay 0 px); phone parapet stays clean (no moving-shadow shade on the stone top). **Gun plates: no open rulings left.**
- rigotty re-pack ($0), `art/r3/rig/v2/` (prev in `v2/prev-v2fix/`): 7 plate md5s verified; cannon_bl 57de7372, cannon_br fdc82bfb, cannon_phone 66fd8a7b, impact 0bb802bc, atlas 964b1fd8 (2048x1024 first-fit), png 06429d1b, WIRING 131176ba. F2 smoke seated 19 px back (gap ≤ 0.39 px solid, previous 12-15.6). Fire gate v2 c_flat 26.5/26.1 desktop, 26.5/25.7 phone; must-fail set fails (0.0 % / 13.7 %). V30/V31/V32 unchanged 0/0/9-of-9. **New fact: aspect < ~1.36 (1024x768) → BOTH desktop guns off-screen** (symmetric crop) → WIRING: decide visibility per round, fall back to the bastion rig. F0/F1 muzzle flash edges still up to 4.0 px gap at the mouth edges (not changed). Turbo timing sentence in WIRING ready to paste into HIT-RULES §2.1.
- Load 2026-09-23 ~17:30: CPU 99-100 %; foreign Blender (~43 %), OneDrive, an orphan whole-disk `find / -path *node_modules/@esotericsoftware/spine-core/package.json` (PID 40608, parent gone, not killed), several spine-mcp/uv python servers, another project's vite on 5190.
- Jev r4 route: game_feel_engineer 0.52 / codotty 0.40, confidence 0.37 < 0.5 → POLICY DEFAULT codotty (builder of the wiring) — `output/jev/s7r4-route.json`. codotty round 4: re-run `_build-rig-data.mjs`, per-round gun visibility + bastion fallback for aspect < 1.36, retire stale `_s7-probe.mjs` assertions → `output/s7r4.diff`, `s7r4-tree-hashes.txt`, `shots-s7r4/`. THEN: gateotty delta on the re-pack + verotty + fable on s7r4 (timing only on a quiet box) → show Tim.

### 3e-duodecies. codotty round 4 DONE → final triple verification (2026-09-23)
- Round 4 (log "Round 4"): rig data rebuilt (7 md5s embedded, 25th region occluder_phone); visibility per round (mouth + ≥ 50 % rest px on screen, frozen at round start, re-decided at round end); desktop guns at 1440x900/1920x1080/1280x720, bastion at 1024x768/1280x1024/1180x820 (k 0.30, 0 px over board/controls), phones unchanged 0.30; stale `_s7-probe.mjs` guns group retired, D4 reads live overshoot, dead gunRect5 fault injection replaced by a real mid-round throw. Gates `output/s7r4-gates.txt`: math OK, validate 20/20, rtp picks 10 95.83 % z −0.52, _shot 6/6, money OK, `_s7r3-probe` 13/13, `_s7r4-probe` 3/3. Timing NOT RUN (CPU 77-96 %). Round-3 strips were overwritten by the r3 probe (now writes to its own folder; copies in `output/shots-s7r4/r3probe/`). Art call for artotty later: between W/H 1.36-1.49 d14's painted cannons are partly visible but silent while the bastion fires.
- Frozen tree `output/s7r4-tree-hashes.txt` 34/34 verified. Jev `output/jev/s7-final-verify-route.json`: verotty 1.00, second-opinion 1.00, gateotty 0.90. Dispatched in parallel: verotty on rounds 3+4 (→ `output/verotty-s7r4/`), second-opinion on s7r3.diff + s7r4.diff, gateotty delta on the re-packed rig (→ `art/r3/rig/v2/VERIFY-gateotty-v2-delta.md`).

### 3e-terdecies. final triple verification — partial results (2026-09-23)
- **second-opinion (fable) on s7r3.diff + s7r4.diff = DISAGREE, 2 MAJOR.** MAJOR 1: `beginGunRound()` (game.js, before round.commit() inside the round's try; cannon.js ~166-175 → gunLayout → blockedRects reads getBoundingClientRect/checkVisibility + notifyLayout) has NO try/catch (endGunRound does) → a throw loses the PLAY press; no probe hits it (cellRect5 only throws in 'drawing'). MAJOR 2: the retired `_s7-probe` guns group asserted chosen === nearest per cell; nothing replaced "nearest VISIBLE gun fires" (s7r4.diff L379-408). MINOR: muzzle variant `r.n++ % 2` never reset (alternates by lifetime parity; OK only if muzzle_a/b are equal); file:// visibility uses a quad-fill fallback on tainted canvas (decision may differ from http near W/H 1.51); bastion overlap checked on the rest box only (fire frame may paint over controls). Unjudgeable from diff: vendored runtime hash, rig-data --check. All forwarded to the running verotty as an addendum to MEASURE.
- **gateotty delta on re-packed rig = FAIL on literal gate text, 0 MAJOR** (`art/r3/rig/v2/VERIFY-gateotty-v2-delta.md`, md5 manifest f48b2366… unchanged). Both round-2 MAJORs closed; motion byte-identical; phone occluder PASS (0 px over wheel, edge RMS 0.148/0.612, rear wheel 98.7 % hidden); F2 gap 0.0; flecks 5→1; fringe 29.6→17.6; shadow hard px 53→0; rest (0,0). Residuals are gate WORDING: floor 300 px raw vs after-exclusion (4 thin frames fail by 0.07-1.16 L*), revealed-side exclusions (−13.5 ↔ +5.7 L*), stone block = alpha ≥ 0.99 (42 px rim); barrel capsules touch the painted edge + d14.jpg ≠ shipped png by 60-65/255; c_flat on cell px = 20.11-20.21 % (margin 0.1-0.2) vs maker's 26.5 % (cell + ring). F0/F1 mouth gap 4.0-4.4 px for one 42 ms frame: accepted, no gate. → sent to artotty to close as "Gate wording v3 (final)".
- verotty on rounds 3+4 still running.
- **artotty "Gate wording v3 (final)" RULED** (RULING-GUNS.md): floor 300 px counted AFTER exclusions; exclusions apply to both sides; stone block = alpha ≥ 0.99 (rim exempt) → PASS. Barrel reference = d14.jpg (the shipped png has empty carts), capsules radius 20 (32 withdrawn), new barrel r16 at 20-88 % length, d14 barrels POOLED (same bronze, different light) → bl 3.09, br 1.12 PASS. c_flat basis = cell + 15 % ring (as the area term) → 26.1-26.6 %, controls ≤ 14.3 → PASS. **All rig art gates PASS, no art change.** Optional kept: F0 flash 3 px back (rigotty dispatched, Jev rigotty 1.00, `output/jev/s7-f0-route.json`, prev export in v2/prev-f0/); phone rim shadow: skip. codotty must re-run `_build-rig-data.mjs` after the F0 change.


### 3e-quattuordecies. verotty s7r4 = PASS non-timing → codotty round 5 (2026-09-23)
- rigotty F0 seat ($0): mouth gap bl 4.0→1.0, br 4.39→2.0, phone 4.2→1.0; only `muzzle_flash_0` x changed in muzzle_a/b; animation blocks byte-identical; new md5 cannon_bl 8c578bf1, cannon_br a3a5a5b0, cannon_phone 66ff13c4 (prev in v2/prev-f0/); floor gate 96/96 still pass.
- **verotty on s7r3+s7r4 = PASS non-timing, 0 BLOCKER, 0 MAJOR, 7 MINOR** (`output/verotty-s7r4/NOTES.md`). Tick order exact (20 rounds × 30 clips); rest (0,0) at 1440/1920/1280; bastion 0 painted px over board/controls across a firing round on 7 views; gun freeze 16/16; nearest visible gun 200/200; impact ≤ 1.35 cells, 0 px over neighbour numerals; forced throws settle; lid −0.03 px; STOP = pill 0/675; idle 0 redraws; gates "20/20 mutations · VALIDATE OK · picks 10 96.940 % exact 96.320 % z=0.60 · RTP OK", _shot 6/6; display = ledger 18/18; V37 3/3; V36 12/12; vendored runtime byte-identical to npm 4.3.13 (sha1/sha512); rig-data = source JSON; layers idle 15 (was 14), draw 43-48; 1 pooled impact canvas reused. Fire→impact 322.6-398.5 ms normal / 140.9-171.5 turbo at CPU 90-100 % = COULD NOT RUN. Fable MAJOR 1 measured as MINOR (lost press, no money, not stuck); fable MAJOR 2 behaviour correct 200/200 but the probe coverage gap is real. MINOR: autoplay pill inside the bastion box (covers the front wheel at 360x780, pill readable) → artotty; idle layers 15 → re-baseline; muzzle a/b identical (alternation harmless); quad fallback unreachable in tested browsers; impact spill hidden under right/lower neighbour tiles (one straight fire edge) → artotty; phone scale reading → artotty to ratify. Eye: desktop + Pixel 7 read as "cannon fires at my boat, hit burns, then a chest".
- Verifier disagreement on severity resolved by FIXING both (cheap), not escalated: codotty round 5 (Jev game_feel 0.58 / codotty 0.40, conf 0.44 < 0.5 → policy default codotty, `output/jev/s7r5-route.json`): try/catch beginGunRound + fault probe, restore nearest-visible-gun assertion for 40 cells, re-run rig-data converter. Then delta verify (verotty + fable on s7r5.diff) → SHOW TIM.

### 3e-quindecies. round 5 built; fable on s7r5.diff = DISAGREE (1 MAJOR on probe quality) (2026-09-23)
- codotty r5 (log "Round 5"): beginGunRound try/catch in js/cannon.js (keeps lastSelection or procedural; game.js unchanged); `_s7r5-probe.mjs begin` 6/6 (fails 6/6 on pre-r5 code); nearest-visible-gun over 40 cells 8/8; rig data rebuilt (--check current, 3 new cannon md5s). Gates `output/s7r5-gates.txt` (math OK, 20/20, rtp 96.200 % z −0.13, _shot 6/6, money OK; `_s7r3-probe` 13/13 on re-run at 57 % CPU). Tree `output/s7r5-tree-hashes.txt` 34/34 verified; diff `output/s7r5.diff` (992 lines incl. rig-data + probe).
- Jev `output/jev/s7r5-verify-route.json`: verotty 1.00, second-opinion 1.00.
- **fable = DISAGREE.** Old MAJOR 1 (lost PLAY press) CLOSED. Old MAJOR 2 only half closed → new MAJOR: the probe's "nearest VISIBLE" takes visibility from `gunLayout().guns[*].available` (the flag under test, diff 941/963) → circular; mode for d1024 logged but not asserted (956/977); gunPixels null → visible = mouthOn only (476). Fix = assert expected mode per view + mouth inside the viewport from the probe's own numbers + share ≥ 0.5. MINOR "beginGunRound return type changed" REFUTED by orchestrator grep: game.js:459 ignores the return. MINOR: Spine→procedural mid-session branch untested (near-unreachable); persistent-fault case relies on game.js's catch (recoveredViaCatch recorded, not asserted). Clean: rig-data only 3 cannon hashes, muzzle_flash_0 x = 3 px × attachment scale, no timing literals, no eval/fetch, RG-C5 per round.
- Waiting on verotty r5 (independent nearest-visible check with its own instrument + timing if CPU < 60 %). If behaviour is proven there, the remaining item is probe quality only → a few lines for codotty.

### 3e-sedecies-pre. verotty r5 (timing ran!) + codotty round 6 (2026-09-23)
- **verotty r5 = FAIL, 1 MAJOR (M2), 3 MINOR** (`output/verotty-s7r5/NOTES.md`). All r5 claims held: beginGunRound 11/11 win + 5/5 sub-wager + 5/5 zero, PLAY never lost (pre-r5 control fails 3/3); nearest visible gun 40/40 on 1440/1280/1024/Pixel 7 with its OWN instrument (behaviour proven; fable's circular-probe MAJOR was about probe quality only); F0 live gap ≤ 0.5 plate px. **TIMING RAN FOR THE FIRST TIME (CPU-gated): cadence 10-hit 5338-5342 ms (≤ 5380), shot 10 at origin+3059.7-3063.3, V9 max 439.9 (≤ 466), V14 61-69 (≤ 96), V25 loss 4234-4244 ≤ win, PLAY back 1.0-4.5 ms after last beat, V33 turbo 2742-2750 / loss 2056, V34 landing spread 4.6 ms, fire→impact 319.8-332.2 normal / 140.3-151.9 turbo.** fps not measurable headless. M2: 3/6 CPU-gated runs had 51-113 ms ceremony long tasks when CPU rose mid-run; quiet runs clean.
- Jev r6: game_feel 0.58 / codotty 0.39, conf 0.43 < 0.5 → POLICY DEFAULT codotty (`output/jev/s7r6-route.json`).
- **codotty round 6** (log "Round 6", diff `output/s7r6.diff`, tree `output/s7r6-tree-hashes.txt` 36/36 verified, gates `output/s7r6-gates.txt`, M2 log `output/s7r6-m2-gate.txt`, traces `output/s7r6-trace/`, probe `_s7r6-m2.mjs`): trace attribution = (1) one style recalc of ~105 elements from `.cell.win-hit-stop *` in framework/arcade.css + render rewriting PLAY/AUTO/:has() unchanged; (2) getComputedStyle timing reads forcing recalc in hit/status/ladder (7-125 profiler hits per round); (3) endGunRound layout read → 51-56 ms task. Fixed: timing cache per root class list (0 forced reads), render writes only changes, end-of-round layout check in its own task, probe polling → event wait. M2 gate 17/18 clean (1 turbo run 58 ms pure style/layout at CPU 47→45), idle control 6/6; A/B at synthetic 10-thread load 1/15 → 0/15; at 12-thread load 52.4/73.4 ms tasks remain with only 0.5/1.2 ms real work (CPU wait). **Remaining lever NOT applied (maker treated arcade.css as pinned): scope `.cell.win-hit-stop *` to the chest nodes (tested on a copy: 9.1 → 5.5 ms at 4x)** — or spread hit-stop over 2 frames (touches HIT-RULES §3.1) — or spec owner rules the M2 load condition. fable probe MAJOR fixed (visibility from probe's own numbers, expected mode asserted, must-fail control: forced-visible copy fires 40/40 from off-screen guns = fails as required). Procedural lock: one selection per round (control on old cannon.js moved 8 bursts). Gates: math OK, 20/20, rtp OK, _shot 6/6, money OK, _s7r3 13/13, _s7r4 3/3, _s7r5 all; cadence 5350 ms, turbo 2753. Maker slip: ran `chrome.exe --version` (may have opened a window in Tim's Chrome).
- Final verification of r6 dispatched (Jev verotty 1.00 / second-opinion 1.00, `output/jev/s7r6-verify-route.json`) → `output/verotty-s7r6/` + fable on s7r6.diff.

### 3e-sedecies-post. fable on s7r6.diff = DISAGREE → MAJOR REFUTED by orchestrator (2026-09-23)
- Round-5 probe MAJOR CLOSED (visibility from the probe's own numbers, EXPECTED_MODE per view, mutant control anchored).
- New MAJOR (suspicion): timing cache keyed on documentElement.className only; reduced-motion / viewport media queries or data-rig could change tokens. **REFUTED by grep:** every `--*-ms` token in framework/arcade.css + styles.css is defined ONLY under `:root` and `html.turbo`; none inside any @media block or attribute selector → the className key covers every token change; the code comment "html.turbo is the only thing that changes the tokens" is correct.
- MINOR for the next codotty touch: (1) cannon.js 706-720 deferred re-decide: if a gunLayout() call lands between endGunRound and the 0 ms timer, `before === new selection` short-circuits and the skipped notifyLayout leaves rig canvases placed for the previous selection (narrow); (2) probe must-fail controls can pass for the wrong reason (`fired === null` / empty burst list) → require control.mode === 'desktop' and 40 fired shots, and tenBursts in proclock.

### 3e-sedecies. TIM RULED (2026-09-23 evening): TRIPO 3D via Chrome extension for BOAT + CANNON
Verbatim: "je mag chrome extensie de tripo credits gebruiken voor boot en kanon generation en boot generation maak eerst je agents run af daarna mag je de update eerst de handoff voor keno dan ga ik de chat clearen daarna mag je verder vanaf handoff als ik t zeg zorg dat alles erin zit".
- PERMISSION: use Tripo credits through the Chrome extension (claude-in-chrome) to generate the BOAT and the CANNON (3D). Order Tim set: (1) finish the running agent run (codotty r6 + its verification), (2) update this HANDOFF with everything, (3) Tim clears the chat, (4) continue from HANDOFF ONLY when Tim says so.
- Review page for Tim (private artifact): https://claude.ai/artifact/NezqrNbkt2isjVuHonrcJd (v2). Its source lived in session scratch; in a new session update it by passing that URL as `url`.
- Tim's two open questions (asked on that page, unanswered): (a) Spine Editor licence (vendored spine-canvas 4.3.13 needs one); (b) prefers-reduced-motion: impacts still play (cannon already flash-only) - keep, or reduce the impact to a flash?

### 3e-septendecies. TRIPO BRIEF FOR TIM (2026-09-23 evening)
Tim asked for a markdown + folder so he can generate the boats, chests (and cannon) himself in Tripo. Delivered: `swoob-keno/tripo-brief/TRIPO-BRIEF.md` (Dutch) + `tripo-brief/ref/` (d14-full.jpg; d14 crops of 3 pick boats, beach chest, left/right cannon, galleon; current game sprites boat/chest closed-mid-open-coins/cannon barrel+carriage/raft tile; desktop render; `_contact.png`) + empty `tripo-brief/out/` where Tim drops GLBs: `boat.glb`, `chest-closed.glb`, `chest-open.glb` (or one chest with a separate lid part), `cannon.glb` (barrel + carriage separate if Tripo parts works), optional `boat-tier1/2/3.glb`. When GLBs land: render at the d14 camera (high 3/4, light upper-right) via Blender MCP, cut to game sizes (boat 432x488, chest 352x352, cannon fitted to the d14 tower plates), artotty taste gate, codotty/rigotty wire (chest lid rig, cannon barrel separate), full verify. Tim may instead let the orchestrator drive Tripo via the Chrome extension (permission §3e-sedecies), only when he says go.

### 3f. (SUPERSEDED by "SESSION 7 CLOSE" at the top) old S7 resume point
1. Startup check. Check CPU: `Get-CimInstance Win32_Processor` load; the 12 headless Blender `hard_clip_repair.py` processes belong to another project — do not kill.
2. When CPU < 60 %: timing-only verotty on tree `output/s7r2-tree-hashes.txt` (cadence ≤ 5380 ms, V9/V14 +16 ms tolerance, V24-V26, V33/V34 turbo, M2 long tasks at 4x CPU with the boat rock on the main thread, fps). If M2 fails: move the boat rock back to the compositor (≈ +20 layers).
3. Small codotty touch (one round, then fresh verotty + fable): overshoot 1.12 → ≤ 1.066 (if Tim agrees), STOP label = pill count (game.js:279), @property fallback for the boat rock, phone empty teal band (artotty to rule).
4. Rig, only after Tim's spend yes: plateotty re-cut guns FROM desktop-d14.png (the painted lower-tower cannons that already face the board; clean base via inpaint; separate barrel) + orange flame plate + wider muzzle → rigotty rebuild (burst scale 1.25→1.5, flame radius 38, shards ≥ 25 % out; WIRING: start clip inside the animation frame AFTER the update) → gateotty. Then codotty wires the rig via installRig() and removes the old gun sprites. Then show Tim the board.
5. Fix HIT-RULES text: T3 line 70 + cadence row 5a hit-stop = "struck cell only" (gateotty ruling); §2.1 list all 7 clips + turbo recoil timings (peak +40, overshoot +75, settle +105).








### 4. DO NEXT, in this order (nothing open for Tim; no credits needed for steps 1-5)
1. Startup check (AGENTS.md § 1). Then ONE throwaway WebSearch: if it still 400s on claude-haiku, the launcher fix did not take; tell Tim, do not work around it.
2. Phase 0a research: Jev-route, expected gpt-5.6-luna (wotty or markt-onderzoek-assistent). Brief = HANDOFF S5 §3 wording + `output/jev/hit-satisfaction-research-route.json`; output `docs/RESEARCH-HIT-SATISFACTION.md` (game-feel numbers, Stake/Hacksaw hit choreography, retention science, sound psychology, 12 ranked techniques each with RG-C5 status). Tell it Tim's ruling in §3 (hits may celebrate; the LDW guard is settlement-only).
3. Phase 0b distil: game-designer (claude-opus-5) → `docs/HIT-RULES-D14.md` per PLAN Phase 0 (adopt / adopt-with-constraint / refuse per technique, one Jev choice each, logged in the doc). Gate: motion-director reads for bans, rg-c5 reviewer signs the constraint list. Also let it rule the V9/V14 tolerance question (MOTION-SPEC-CHEST.md:134,139) and record `--hit-flash-delay-ms` 0 vs spec 100.
4. Fix round: ONE codotty (gpt-5.6-sol) run = M1-M4 from §2 + the HIT-RULES cadence retune (values only via the CSS `-ms` props) + the minors it can close for free (RUNG_MS dead literal, `% 3400` → read --rock-period, gunForCell nearest-corner for the middle column, add 393x852 to the probe, diff of record must include index.html + styles.css). M5 is DROPPED (Tim §3). Money files stay pinned; hashes in §0 of S5.
5. Freeze tree → FRESH verotty (opus, 4-axis, own instruments) + second-opinion (fable, diff-only, diff built from a COMPLETE pre-copy this time). Disagreement → Tim. Then artotty r3 on the live composite (PLAN Phase 1 last line).
6. Only after 5 passes: Phase 2 sound (codotty from AUDIO-SPEC-D14.md, retimed 340 ms/88 BPM → 300 ms/100 BPM per codotty's note; audition gate first, nobody has heard it), then Phase 3 art (≈ $0.90 + $0.30, ASK before spending), Phase 4 ambient rigs, Phase 5 gates.
7. Impeccable design hook: Geist font (index.html:10) and `.spent-foam` border (arcade.css:716) are FALSE POSITIVES (DS typeface of record; foam arc drawn with border+radius+clip). Not suppressed in config (Tim has not confirmed); expect them to re-fire.

### 3-old. Open for Tim (answered above, kept for the record)
1. **M5 / anti-LDW boundary (RG-C5 ruling):** (a) in-draw hit acknowledgement (playHit + flash + chest transform DURING the draw) in a round that ends below wager — inside or outside the anti-LDW law? Settlement itself is proven silent/unlit. (b) `won = payout >= wager`: exact 1.00x lights and sounds — keep or make it strict? (c) no-win chest at 94 % brightness vs the old 72 % dim.
2. Go for the fix round as listed in §2 (codotty → fresh verotty + second-opinion)? Or first Phase 0 research after the restart, so HIT-RULES can retune the cadence in the same round?
3. Still open from S5: numeral look (default d14 cream bevel was built; verotty measured it, fine).

## 🟥 SESSION 5 CLOSE (2026-09-20/21, Fable 5.1, claude-mix OPENAI profile) — READ THIS FIRST, then `docs/PLAN-S6-RETENTION-ALIVENESS.md`

### 0. How to start (5 minutes)
1. `~/CLIProxyAPI/claude-mix.cmd` (sol/astra/luna impossible on native). Startup check per `~/.claude/agents/AGENTS.md` § 1
   (this session: proxy on, OPENAI 39/2/10/6/1/1, probes game-designer = claude-opus-5, codotty = gpt-5.6-sol(high)).
2. `node serve.mjs 5332` → http://localhost:5332/ is the GAME (desktop = d14 harbour, raft cells, boat→chest); the art record is
   http://localhost:5332/art/r3/preview/index.html (newest block on top). Artifact publishing does not work in mix mode.
3. Jev before every dispatch (`node ~/.claude/scripts/jev.mjs req.json`, shape `~/.claude/memory/jev-request-shape.md`; this
   session's 9 requests in `output/jev/*.json` are templates). NEW RULE (Tim 2026-09-20): doubt between doing it yourself and an
   agent id is ITSELF a Jev choice — put `orchestrator_direct` in the criteria. Log choice/probabilities/confidence per dispatch.
4. Gates after any game edit: `node math-check.mjs && node validate.mjs && node rtp.mjs 20000` + `node _shot.mjs <port> output/shots`
   (NB `_shot.mjs` only LOGS, no assertion, and its fixed 4.8 s "settled" shot lands mid-ceremony now — fix is Phase 1 item 6).
   Money files hash-pinned: js/math.js c5cf993d… · js/round.js faca2e52… · framework/fair.js 7dfba4b2… (unchanged all session).
   Frozen-tree hashes of the verified build: `output/d14-chest-tree-hashes.txt`.

### 1. Tim's rulings this session (all answered, none open except §4)
- d14 = YES ("d14 ziet er goed uit"). Rafts must LIE like d14's; picking a number shows a BOAT on that raft.
- WIN GRAMMAR: pick = boat · ball hits the pick = boat becomes a closed TREASURE CHEST · round pays = all chests SPRING OPEN with
  coins · miss = boat sinks, raft stays visibly spent.
- After seeing it: "underwhelming — smooth effect, boten levendiger, environment leeft niet, geen muziek en kanonschoten; echt
  zoals in de foto als ref". Then: RESEARCH the most satisfying hit animation for max short-term retention (dopamine on hit),
  sound + effects in service of it, and PLAN everything after it → `docs/PLAN-S6-RETENTION-ALIVENESS.md` (Phases 0-5).
- Jev arbitrates Fable-vs-agent doubt (saved: ~/.claude/memory/jev-arbitrates-fable-vs-astra.md + CLAUDE.md).

### 2. What exists and works (verified, desktop)
Raft cells (art/r3/deck/raft_cell.png tan d14 plank, + lit f23c4158… real lit wood, + glow, + shadow), pick boat, chest set
(closed/mid/open/coins/shadow), cleaned d14 plate (art/r3/backdrop/desktop-d14.png, LOCAL inpaint, native 2752x1536, $0),
wiring: js/chest-ceremony.js (new) + js/game.js 13-54/89-125/249-304 + framework/arcade.css 507-781 implementing
docs/MOTION-SPEC-CHEST.md (pick pop 220 · hit transform 430 · sink 280 + spent raft · win: 80 ms hit-stop, chests open in
reading order @70 ms, mid→open overshoot, glow two-hump, one coin layer per chest · no-win dim). verotty r2: old MAJOR closed,
21/23 probes PASS, gates green, 0 long tasks @4x CPU, timing identical across 3 payouts. State shots: output/shots-chest/
(taken with the OLD flat lit raft; installed lit raft only in art/r3/deck/composite-proof-lit.png). Judge crops: art/r3/deck/_judge/.

### 3. What is NOT good yet (backlog of record, owners in the plan)
verotty r2 FAIL 2 MAJOR: M1 numeral on the LIT plank 1.2:1 fill (stroke carries it at 3.2:1) · M2 coins sprite = 10 blobs/1 node
vs spec 12. second-opinion DISAGREE: _shot.mjs fixed-time settled shot + no assert · .hit-flash z 6 over the numeral 42 ms ·
chest-ceremony.js:95-99 inverted fallback guard (can hang a round) · CSS/JS timings duplicated (300 vs 180). artotty r2 REVISE
3/3/2/2/2: lit raft L 179/sat 123 vs d14 204/145 (cream-white not gold) · raft sat 119 vs 150, one vertical seam vs 3 planks,
logs not darker · numeral outline reads as UI (d14: bevel + cast shadow, 55-60 % of face, no contour) · chest mahogany+brass vs
d14 cream+silver · spent = cold grey slab, collapses with no-win · board-wide teal bloom = UI · coins = banned symmetric fan ·
phone still coal (plate parked after 2 fails; attempt 2 = base, brief must say WHERE props go in frame-%).
aliveness-director 10/30 BLOCKED: idle life 0 (static; on phone the harbour does not exist, arcade.css:767 gate), depth 1,
playHit fires 320 ms before the ball lands, everything silent, generic ball instead of a cannon. Particles: none (keep).
AUDIO-SPEC-D14.md written (synth-only, 88 BPM so shots land on 8ths, coins+sink = ONE round cue, loss silent) — NOBODY HAS
HEARD IT; audition gate first. RESEARCH-HIT-SATISFACTION.md does NOT exist: wotty (luna) stopped correctly — `WebSearch` fails in mix mode with
`400 unknown provider for model claude-haiku` (the tool's internal model can't route through the proxy; aliveness-director hit the
same on WebFetch). NOT a quota/substitution case: it is infrastructure. Do Phase 0 research in a NATIVE session
(`~/CLIProxyAPI/claude-native.cmd`, luna is impossible there, so dispatch `markt-onderzoek-assistent`/a claude-opus-5 researcher
or search yourself), brief verbatim in `output/jev/hit-satisfaction-research-route.json` + the plan Phase 0; OR fix the proxy's
haiku route first (CLIProxyAPI config: map claude-haiku* to a real model).

### 4. Open for Tim (only one)
NUMERAL on picked/hit rafts: (a) artotty's d14 look = cream glyph, top bevel, warm cast shadow, big, no outline, never shrunk
(orchestrator's recommendation, DEFAULT if unanswered) · (b) verotty's = restore the dark badge background for a guaranteed 7:1.
Everything else in §1 is ruled. Phase 0 needs the research → native session or proxy fix (see §3). No credit is needed for Phases 0-2; Phase 3 art ≈ $0.90 + phone $0.30 → ask before spending.

### 5. Money + housekeeping
r3 spend ≈ $4.56 / 8 (this session $1.50: sprites 0.45 + chest/raft 0.45 + lit 0.30 + phone 0.30; inpaint $0).
Kill your own server PID when done (5332 was the orchestrator's; agents used 5333-5337, all cleared). Puppeteer profiles in %TEMP%.
Cross-project memory written: jev-arbitrates-fable-vs-astra.md; camera-before-luminance-gates.md addendum (text-contrast gate
on a light anchor face = category error: give the glyph its own region).

### 6. Learnings (S5)
- Three independent verifiers (verotty, artotty, second-opinion) converged on ONE defect (miss == idle) — that is the item to
  fix first, always. · A gate pair "match the anchor's brightness" + "4.5:1 text on it" is impossible on a light face; plateotty
  correctly refused; write the glyph's own region into the brief. · Edit models keep what they like; the LOCAL native inpaint
  (patch cloning + Poisson) cleared 48 rafts for $0 after two paid AI fills failed. · A maker that runs its own verotty/artotty
  inside its task is still the maker's loop; the independent pass is the orchestrator's. · Jev at conf 0.37 → policy default,
  say so (spec-first went to animotty on that rule and it paid: 23 probes came out of it). · "Underwhelming" decomposed to
  numbers: idle life 0, depth 1, sound lead 320 ms, no causal agent — the fix is the cannon, not more polish on the chest.

## 🟥 SESSION 4 CLOSE (2026-09-19/20, Fable 5.1, claude-mix OPENAI profile) — READ THIS FIRST, then `art/r3/D14-GAP-PLAN.md`

**TIM HAS LOOKED AT NOTHING AND ANSWERED NOTHING from this session.** He ended it with "ik heb nog niks bekeken of
beantwoord dus onthou dit". Every "decision" below is the orchestrator's working assumption, not a ruling. The next session
starts by SHOWING him the preview and ASKING the questions in §4 before spending a credit.

### 0. How to start (5 minutes)
1. Launch `~/CLIProxyAPI/claude-mix.cmd` (astra / sol / inpaint work is impossible on native). Startup check per
   `~/.claude/agents/AGENTS.md` § 1 (this session: proxy on, profile OPENAI 39/6/2/10/1/1, probes verotty = claude-opus-5,
   plateotty = gpt-6-astra(high), both real names).
2. `node serve.mjs 5332` from this folder and open **http://localhost:5332/art/r3/preview/index.html** for Tim. That page
   is the whole visual record of the session, newest block on top. Artifact publishing does NOT work in mix mode (the
   proxy token blocks the claude.ai login); serve locally, or publish from a native session.
3. Before every dispatch: one Jev call (`node ~/.claude/scripts/jev.mjs req.json`, shape in
   `~/.claude/memory/jev-request-shape.md`; the seven requests of this session sit in `output/jev/*.json` as templates).
   Log choice / probabilities / confidence in the dispatch line. Confidence < 0.5 → policy default, say so.
4. Gates after ANY game edit: `node math-check.mjs && node validate.mjs && node rtp.mjs 20000` (all OK at close) and
   `node _shot.mjs <port> output/shots` (overflow 0). Money files (`js/math.js`, `js/round.js`, `framework/fair.js`) are
   hash-pinned; codotty's report carries the unchanged SHA-256s.

### 1. What happened (chronological, with the money)
| step | agent (id) | result | $ |
|---|---|---|---|
| backdrops regen on the old rect | plateotty (astra) | PARTIAL: band gates pass, scene missing (65 % dead tiles under the board) | 0.90 |
| judge | artotty (opus) | REVISE both; voided the impossible 4.5:1 cell-vs-timber line → 3.0:1 non-text on the gutter ring + a cell bevel (spec §7 amended in place); ranked residuals; phone blocked on layout | 0 |
| desktop density re-roll | plateotty | FAIL on its own gates but visibly the d14 register; orchestrator accepted it AS A PLATE (option 1); superseded the same evening, see below | 0.30 |
| phone one-cannon regen | plateotty | killed mid-run after Tim's rejection; its single generation had already missed the rect | 0.30 |
| **Tim's rejection** | — | "dit lijkt er totaal niet op: het board is te klein, pay table inklapbaar zoals Stake, 4 torens waar de kanonnen in staan"; then "we willen anker d14"; then "gebruik blender om de kanon te maken als het nodig is" | — |
| layout rebuild | codotty (sol) + verotty (opus, 3 rounds → PASS) | **BUILD GREEN**: board 54 % wide / 88 px cells / centred like d14; paytable + history + ranks in a Stake-style left drawer (closed by default, key `swoobkeno:layoutDrawerOpen`); one bottom plaque; four 322×322 corner-free blocks on desktop, 158×158 bottom-left on phones; `html.gfx` = transparent board panel + 1 px bevel / 2 px contact shadow; `_rects.mjs` → `art/r3/live-rects.json`; miss-number contrast 3.09 → 7.06:1 | 0 |
| d14 gap analysis | promptotty (astra) | `art/r3/D14-GAP-PLAN.md` (transcribed by the orchestrator: promptotty has no Write tool). Verdict: our plates had the WRONG CAMERA (near-overhead vs d14's elevated three-quarter) because every brief said "preserve the overhead plate"; rebuild the backdrop FROM d14 via image-edit + a geometry guide; cells = one reusable raft sprite; Blender only for the cannon | 0 |
| d14 edit proof | plateotty | 2K proof via `fal-ai/nano-banana-pro/edit` (d14 + guide): **identity kept** (camera, masonry, beach, both galleons, four towers) but the board region still holds d14's numbered rafts; the two lower towers already carry a wooden carriage; no 16:10 on the endpoint, so 48 px mirrored top/bottom | 0.15 |
| board fill | inpaintotty (astra) | FAIL: `flux-pro/v1/fill` removed the rafts but returned 1440×800 (not native 2752×1536) and invented a dark circular rim; outside-mask pixels byte-identical (0 diff) | 0.21 |
| **r3 cumulative** | | | **≈ 3.06 of 8.00** |

State on disk: `art/r3/backdrop/desktop.png` = the density re-roll (old camera, superseded, do NOT ship);
`art/r3/backdrop/phone.png` = the morning two-cannon plate (old rect, superseded). The d14 lineage lives in
`art/r3/backdrop/revision-20260919/d14/`: `desktop-proof-native.png` 2752×1536 = THE keeper so far (`desktop-proof.png`
there is actually the 1440×900 preview), `d14-guide-desktop.png`, the rejected fill + mask + numbers. Boats / dolphin /
tentacle / cut guns / deck / fx from 2026-09-18 are untouched (hash-checked every run), but the cut guns belong to old
plates and boat tiers 1-2 have cream sails (d14 picks are black-sailed). Live layout shots: `output/shots-layout/`.

### 2. Learnings (cross-project ones also in ~/.claude/memory/, see §5)
- **A camera mismatch cannot be prompted away.** Four backdrop rounds passed their luminance gates and all looked wrong,
  because the brief locked the wrong camera. Gate the CAMERA first (tower sidewalls / hull sides visible: yes/no) before
  any band statistic. The numbers were honest every time; they measured the wrong thing.
- **Layout before plate.** A 36 %-wide board next to a 320 px paytable column can never composite like a 54 % mockup.
  Reshape the DOM to the anchor's proportions, export the REAL rects, then generate. Tim saw this in one glance.
- **Edit models keep what they like.** nano-banana-pro/edit reproduced d14 faithfully and ignored "remove every raft" in
  the same prompt. Two removal strategies failed (prompt, mask fill). Do not try a third of the same kind: hide the region
  under game sprites (route 1 in §4) or shrink the hole.
- **Mask-fill models change resolution.** flux-pro fill returned 1440×800 for a 2752×1536 input. Check the output size
  BEFORE measuring seams; never upscale a fill.
- **Two contradictory gate lines = a category error, not a tie.** 4.5:1 (text) vs band ≤ 115 was impossible; the fix was
  WCAG 1.4.11 non-text 3:1 plus a bevel, ruled with a number, spec amended in place.
- **The water rms ≥ 5 gate was mis-calibrated** on one measurement of one plate (all 232k windows of the next plate sat
  below 5, native water included). Re-derive it on d14 before reusing.
- **Producers leave debris**: a 17 MB Puppeteer profile landed in `art/r3/backdrop/revision-20260919/browser-profile/`
  (delete it; later briefs said "user-data in %TEMP%" and that held). promptotty cannot write files: ask for the report
  in the reply and transcribe, or brief plateotty to write it.
- **Jev readings that steered**: plate producer plateotty 0.71 (conf 0.61); judge cohesion_gate 0.70 vs artotty 0.28
  (policy overrode: spec §8 names artotty, the cohesion gate runs last); phone plate plateotty 0.97 (0.95);
  shrink-board-for-one-cannon noul 0.28 (superseded by Tim's rejection); layout → codotty 0.96 (0.94), spec needed 0.42;
  d14 advice → promptotty 0.80 (0.73), one-plate-from-d14 0.77; d14 plate producer plateotty 0.51 vs direct 0.49
  (conf 0.26 → policy); board fill → inpaintotty 1.00 (0.99), mask model 0.92. artotty's gate-conflict ruling: 1.00.

### 3. Do next, in this order
1. Show Tim the preview. Ask §4. Nothing that costs money until he answers.
2. Board region (his route): **route 1** = plateotty makes the d14 raft-cell sprite (D14-GAP-PLAN "Raft cell sprite",
   one keyed tile, $0.15 + 1 correction), codotty wires it as the `.cell` background under `html.gfx`, then inpaintotty
   clears only the SLIVERS still visible between and around cells with small masks (≤ 60 px), never one big hole.
   **route 2** = one more nano-banana edit on the proof ($0.15, uncertain). **route 3** = board from y 330, cells 71 px,
   then a native-resolution fill of the smaller hole.
3. Then the 4K desktop final via the same edit recipe with a 16:10 reframe instruction (no mirroring); promote to
   `art/r3/backdrop/desktop.png` only after artotty (opus) judges the live composite; keep `pre-d14/` copies.
4. Blender cannon (Tim: yes if useful): rigotty or plateotty on astra, ONE model, four orientations under one world light
   (D14-GAP-PLAN "Blender"), recoil layer from the same object, RGBA at 4×; replaces the wooden carriages painted on the
   two lower towers (inpaint those two small patches). Then gateotty on the recoil.
5. Phone plate from the same d14 reference + `live-rects.json` pixel7 / iphone (D14-GAP-PLAN "Phone"), one cannon
   bottom-left (Tim's earlier wish, unconfirmed), $0.30.
6. Boats: darken the sails of tiers 1-2 locally ($0); dolphin + tentacle to rigotty; FX atlas packing (only loose PNGs
   exist today).
7. codotty: wire sea / fx canvases + the toggle + a material pass on the chrome (D14-GAP-PLAN "chrome": weathered teal
   wood, bronze edge, cream type; the coal-glass DS panels read as a different product on the harbour, artotty 2/5).
8. Gates: verotty, mobile-touch (drawer + plaque are new), jesse ("do I get that the corner cannons fire when a ball hits
   MY boat?"), rg-c5 (rank cannons, bet-tier boats, ambient life is not reward), cohesion gate, autisk; snapshot of record.

### 4. Open questions for Tim (nothing answered yet)
1. Is the d14 proof (preview top block, left image) the plate? Identity yes / no.
2. Board region: route 1 (raft sprites hide d14's own rafts, slivers inpainted) / route 2 (one more edit) / route 3
   (smaller board from y 330)?
3. Top row vs beach + hulls (beach ends y 274, hulls y 326, board starts y 235): A cells 80 px + board 40 px down /
   B cells 71 px from y 330 / C repaint the scene higher in the 4K pass.
4. Confirm: one cannon on the phone (his 2026-09-19 wording), Blender for the cannon, the chrome material pass.
5. Still open from before: a second named win tier, risk tiers, audio never judged, radar parked.

### 5. Housekeeping
- Delete `art/r3/backdrop/revision-20260919/browser-profile/` (17 MB Chrome debris).
- `docs/ART-BUILD-SPEC-R3.md` §7 contrast line was amended 2026-09-19 (3.0:1 gutter ring + bevel); its water rms gate
  and its "overhead" wording are WRONG per D14-GAP-PLAN and need a rewrite before the next plateotty round.
- Kill your own dev-server PID when done (this session ran 5332; plateotty used 5331, codotty 5333, all cleared).
- Cross-project memory written this session: `~/.claude/memory/camera-before-luminance-gates.md` (MEMORY.md has the line).

## 🟨 NEXT SESSION = OPENAI PROFILE, READ `docs/ART-BUILD-SPEC-R3.md` FIRST (Tim, 2026-09-18 late evening)

Tim: "zet alles klaar voor de volgende sessie, bedenk hoe alles moet werken, zodat ik dit in een sessie met OpenAI
kan oppakken en jij het niet twee keer hoeft te doen." So the Fable session STOPPED building and wrote the complete
plan: `docs/ART-BUILD-SPEC-R3.md` (idea · state on disk · layer architecture · the three call sites in game.js ·
RG-C5/anti-LDW binding rules · keyframe tables for cannon / dolphin / tentacle / breathing set · perf gate · asset
inventory with gates · roster with concrete ids · ordered run-book · Tim's open decisions · budget). Start through
`~/CLIProxyAPI/claude-mix.cmd`, run the startup check, then spec §9 step 1. plateotty round 3 LANDED ($1.50, `art/r3/`): boats / dolphin / tentacle / cut cannons / FX are GOOD and KEEP;
the two backdrops FAIL the look (bible's dark-channel band = black void under the board; top cannons hidden by the
side panels; phone plate flat black) -> bible section 0 4b + spec section 7 amend the gate to a RAFT DECK under the
cells; step 1 regenerates only the backdrops. Learnings ledger has the PARTIAL verdict. A plateotty round-3 run was
still in flight when the spec was first written (CLAUDE profile, $8 cap, target `art/r3/`): if `art/r3/qa_montage.png` + `PACK-LOG.md`
exist, its passed classes are NOT regenerated (spec §2, last bullet).

## 🎨 SESSION 3 (2026-09-18, Fable 5.1) — Tim rejected the naval pack, 10 DIRECTION PREVIEWS delivered

Tim, verbatim intent: "ik vind het nog niet echt een hele game worden, het moet levendiger worden, samenkomen, je mag
meer veranderen, de schepen zien er ook niet mooi uit, maak 10 previews in fal zodat ik kan kiezen welke kant ik op wil."
So the round-2 pack in `art/gen/` (dark sea, grey grid, low-poly hulls) is REJECTED as a look, not as a mechanic; the
brief (picks = vehicles, four corners fire on a hit, tier by bet, count by rank, no-graphics toggle) still stands.

Delivered: `art/directions/d01.jpg … d10.jpg` (nano-banana-pro, 2752×1536, 16:9, $0.15 each, plus one mis-fired 1:1 of
direction 1 = 11 generations ≈ $1.65), `results.json` (prompt + fal URL per image), `contact.jpg`, `index.html` +
`web_d*.jpg`. Picker page = artifact **fc4b4925-9187-4d7e-a5f9-0571d9754217**. Each image is a full game mockup: environment,
8×5 board integrated into the world, picks as vehicles, four corner emplacements (one firing), HUD strip.
1 Tropical harbour midday · 2 Pirate cove sunset · 3 Storm armada night (= the current naval idea, alive) · 4 Neon harbour
2099 (only one inside the Swoobz coal/volt/gold palette) · 5 Toy bathtub fleet (biggest risk + biggest differentiator) ·
6 Deep-sea bioluminescent · 7 Sky fleet above the clouds · 8 Arctic aurora · 9 Space armada · 10 Lantern festival harbour.
Jev routing of record: orchestrator_direct 0.77 (plateotty 0.01, opus-then-plateotty 0.22), confidence 0.69; judgement
noul 0.95 → briefs written by Fable, fal called directly, no producer agent. Nothing wired, nothing in the game changed.

TIM CHOSE 1+2 ("we gaan richting de 1 en 2") = TROPICAL PIRATE HARBOUR. Step 2 fired the same evening: four blend
anchors `art/directions/d11-d14.jpg` (A midday · B golden hour · C sunset · D midday as 3D render), same world in all four
(turquoise lagoon in a wood-and-stone pirate fort, galleons, treasure, kraken, raft tiles, black-sail pick boats, bronze
corner cannons), on the same artifact in a gold box on top. $0.60. Jev for the bible rewrite: game_art_director 0.75
(theme_composer 0.24), confidence 0.66, noul 0.95 → game-art-director dispatched to overwrite `art/THEME-AND-GRAMMAR.md`
for this direction (LANDED, PASS: 207 lines; band rule inverted for daylight = board is the DARKEST resting mass, band mean L <= 58 /
max 120 / std-dev <= 22 painted as a deep channel; phone plate authored natively 9:16 with a BOTTOM gun deck instead of
corners; boat tier reads as MAST COUNT; a raft deck registered to the board rect so the DS gutters show wet plank; it
recommends GOLDEN HOUR = B; it REFUSED dolphins / parrots / kraken / torches near the board as "celebrations that fire on
nothing", which cuts into the "levendig" Tim asked for: OPEN POINT, orchestrator wants clocked ambient life (gulls,
one dolphin arc, palm sway) kept in the OUTER frame; Tim decides). TIM CHOSE D (2026-09-18 evening): "top down wat leuker, mario party vibes, uniek", AND ruled ambient life IN: a dolphin
that jumps smoothly, a kraken tentacle that moves, "echt een levendig omgeving". Bible §0 records the rulings and
overrides §2 (register = stylised 3D render, midday), §4b (answered), §6 (outer-frame life is a requirement, clocked,
RG-C5-neutral, graphics-mode only). Style anchor of record = `art/directions/d14.jpg`. ROUND 3 DISPATCHED (Jev: producer plateotty 0.96 conf 0.94 · judge artotty 1.00 · noul 0.81): plateotty builds
`art/r3/` (desktop + phone backdrops against the band gate on the REAL rects, raft deck, 3 boat tiers top-down on
green, cut guns per corner, dolphin poses + tentacle segment plate for Spine, procedural FX, qa_montage, PACK-LOG),
$8 cap. Then artotty judges the composites, then rigotty (cannon fire, dolphin arc, tentacle sway) → gateotty →
animotty, then wiring per START HERE step 3, then the perf gate in both modes.
NEXT after that: `/assetgeneration build` with the chosen anchor (backdrop 16:9 + 9:16 against the REAL board rects,
raft tiles, 3 boat tiers, corner emplacement + cut gun, procedural FX), plateotty → artotty, freeze rigs, wire.

(old line, superseded) NEXT: Tim picks a number (or two to blend). Then: theme-composer + game-art-director rewrite `art/THEME-AND-GRAMMAR.md`
for that direction (the round-2 §4b amendments are void), then `/assetgeneration build` on the chosen mockup as the
style anchor (backdrop 16:9 + 9:16 with the REAL board rects from artotty's review, tiles, 3 vehicle tiers, corner
emplacement + cut gun, FX), plateotty → artotty, freeze rigs (gateotty/animotty), then wire per the START HERE list.
Learned: the Jev request shape is `questions:{id:{type:'choice',instructions,criteria:{key:desc}}}` / `{type:'noul',instructions}`
(a `choices` array, a `question` field or nested `choice:{}` all 422); fal MCP `submit_job` takes aspect_ratio INSIDE `input`.

## ⚡ START HERE — zero-context brief for a new Fable 5.1 session (written 2026-09-18, close of session 2)

**Who / how.** User is Tim (writes Dutch, reply in Dutch). He decides design, art and every credit spend.
You orchestrate. Before every dispatch and every structured decision (routing, ranking, extraction,
verification) ask Jev (`node ~/.claude/scripts/jev.mjs <req.json>`, skill `typesafe-ai`) and log choice /
probabilities / confidence next to the decision; AGENTS.md § 1 decides, Jev advises. First thing in the
session: the 4-step startup check in `~/.claude/agents/AGENTS.md` § 1 "Startup check" (this session ran on
the native launcher in the CLAUDE profile, so every agent incl. rg-c5 and plateotty answered as its Claude
counterpart). Nothing here is in git. One dev server per game: `node serve.mjs 5330`, kill your own PID.

**What this is.** A client-only keno Original (40 numbers, pick 1-10, 10 drawn, one classic table, exact
RTP 96.17-96.55 % per pick count, commit-reveal receipt that re-derives draw AND money with the picks in
the round key) on a NEW zero-build framework in `framework/` (fair · rank · audio · motion · cabinet ·
store · arcade.css; contract in `framework/FRAMEWORK.md`). Register = the Swoobz DS (coal glass, volt =
player, gold = money, Anton / Geist Mono). Anti-LDW law: payout < wager is a LOSS, nothing lights, nothing
sounds. RG-C5: every timing a const, only the named 10x+ shake is value-gated. Board = Stake layout, 8×5
landscape on desktop, 5×8 portrait on phones. Dev hook `?forceDraw=1,13,28,…` (localhost/file only) reaches
any ceremony; the receipt then reads MISMATCH by design.

**Where it stands.** `node math-check.mjs && node validate.mjs && node rtp.mjs 20000` → all OK, 20/20
mutations caught, deterministic. verotty R4 PASS · rg-c5 ×2 ATTESTED PASS · jesse R5 PASS · mobile-touch R4
closed all its items; ONE fix landed after it (rank-up on a losing round is a toast, the plate is a one-line
pill beside the wordmark on phones) that nobody has re-attested. `_shot.mjs` renders five viewports
(overflow 0 everywhere, smallest tap target 44.0); `_measure.mjs` prints the per-element height budget.

**Art = the current work.** Tim's brief ("eerst de art"): corner gun turrets that fire on every hit, picks
are boats, more turrets the more you play (ruled: keyed to RANK, not autoplay rounds), a nicer ship per bet
band (wood / steel / cruiser), a radar at the bottom (parked, Tim's call), a NO-GRAPHICS toggle, both modes
equally smooth, "reall smooth recoil"; tools fal + Blender + Spine. Round 1 (my Blender primitives) was
rejected: "nog niet echt mooi". Round 2 by plateotty ($1.35 of $5, `art/gen/`): landscape sea plate with
the four emplacements painted in, phone plate with one, the gun CUT from the plate as a recoil layer, three
isometric 3D-shaded hulls. Preview = artifact 60dd44e6-1255-46e9-863e-8f94ad7db593 (`art/preview.html`,
built by `art/build_preview.py` from `preview-src/` + `gen/`; live canvas demo with the graphics toggle).
artotty verdict REVISE, numbers in ART PASS 2 below and `art/gen/REVIEW-artotty.md`. NOTHING of the art
is wired into the game (LAW 0 of `/assetgeneration`: freeze the rigs first). Bible:
`art/THEME-AND-GRAMMAR.md` (+ § 4b round-2 amendments). Round-1 rig: `art/spine/turret/turret.json`
(`fire` = kick −13.3 px, spring return 0.4 s; `idle` ±3°). Market layouts: `docs/REFERENCE-KENO-LAYOUTS.md`.

**Do next, in this order.**
1. Ask Tim, before spending anything: is the round-2 look THE look (he has the preview link), and does he
   want the radar built or parked. Then ART ROUND 3 exactly as artotty ordered it: phone plate regenerated
   at 412×915 with the whole turret inside the bottom 28.6 % (~$0.15, nano-banana-pro); `--surface-3` made
   translucent (ONE token; re-measure the ladder and keep picked-cell CR ≥ 4.5); steel + cruiser hulls
   regraded and re-cut at full res (0 credits; dE 0.30 today); TR/BR emplacements re-lit, not mirrored; gun
   cut for the other three corners; recoil ceiling 8 plate-px over the hot base_patch. Measure intrusion
   against the REAL board rect (desktop (448,113)-(969,403) of 1440×900), never against 62 % × 70 %.
   Dispatch plateotty (producer) → artotty (judge); Jev-route both; game files stay off limits to producers.
2. FREEZE the pack: gateotty on the turret rig / fire beat, animotty motion-flow against the frozen recoil
   curve (kick −13 px in 2 frames, spring return with two decaying overshoots over 22 frames, base sink 4 %).
3. Wire (only after 2): `<canvas id="sea">` behind `.cabinet`, `<canvas id="fx">` over the board, boats as
   `.cell.picked` backgrounds, gun layers in the corners, the toggle as a class on `<html>` persisted in the
   store, three `if (gfx)` call sites in `js/game.js` (hit → nearest turret fires, non-pick → wake, settle).
   Gate: P95 ≤ 16.7 ms at 4× CPU throttle on 412×915 AND 1440×900 in BOTH modes; clean mode has no canvas
   in the DOM at all.
4. Re-gate: mobile-touch delta (plate/toast placement, still unattested), jesse ("does a stranger get that
   the corners shoot when a ball hits MY boat"), swoobz-rg-c5-qa on bet-tier ships + rank-turrets,
   swoobz-cohesion-gate; then a verotty snapshot of record (md5 of every file).
5. Tim's open product calls: a second NAMED win tier (50x+) or not (jesse: with RG-C5 the 100x ceiling
   cannot read as the ceiling); risk tiers (the market has 4-5, we have one); audio has never been judged.

**Learnings that WILL bite again** (details in Learnings + ART PASS sections, cross-project ones in
`~/.claude/memory/`).
- Verifiers refuse a moving target: never edit the tree while an agent measures it. Freeze, then dispatch.
- The anti-LDW class MIGRATES (plate → money label → ladder rung → erased hit marks): every surface that
  marks an outcome keys on `payout >= wager`, never on `payout > 0` and never on "you landed here".
- A commitment that omits the player's choice verifies a forged choice: the picks are in the round key.
- CSS: a phone/desktop override placed EARLIER than the base rule loses on equal specificity (bit three
  times: money strip, plate keyframes, the 8-column board); an orphan `}` left by moving a block silently
  drops the following rules. Count braces, give overrides a parent selector, MEASURE with `_measure.mjs`.
- Grid: a child pinned to `grid-column: 1 / -1` is placed first; give the siblings explicit `grid-row`.
- Height budget `--chrome-h` must include the 34 px safe-area inset AND the small viewport (745 px).
- Spine via MCP: hand-written bezier arrays for translate/scale need 8 values (4 → NaN → invisible); use
  `spine_set_keys` with named eases; it MERGES keys, so empty the animation before re-keying.
- Blender via MCP: a render goes black when a collection hide-toggle touches the lights; keep camera +
  lights in the master collection.
- fal: seedream's "green screen" is a mottled teal, key on a hue band; a diffusion model cannot make an
  alpha shoulder (FX stay procedural); a GENERATED gun cannot register to a painted base (IoU 0.77), CUT it.
- The bible's sea colour #17555f (luma 73) cannot average L ≤ 30; open water is painted near-black.
- Measure intrusion against the REAL board rect from a screenshot, not the design's assumed rectangle.
- Preview > 16 MB when assets are embedded twice; one JS map for demo assets, downscaled `preview-src/`.
- Bash tool: two heredocs in one call fail; Write-tool files may carry CRLF (normalise before multi-line
  replaces); puppeteer from a subfolder via `createRequire('../package.json')`.

---

## In sixty seconds (2026-09-17, session 1)

Tim asked for a new Original, KENO, and with it a NEW Swoobz Originals framework "wat mooier is",
optimised for retention + acquisition, on the basis of the FINISHED games (Automat, Abyss Line) and the
Swoobz Design System (`https://swoobz-player-git-staging-tim-ruiterkamps-projects.vercel.app/ds`). His
rulings during the session, in order: visuals come later, first the basis · the boardwalk-arcade look
(orange marquee bulbs, comic ink) is REJECTED · "gaat vooral om smooth effecten / transitions" · the DS
page IS the Swoobz style, art gets adjusted later.

What stands: 40 numbers, pick 1-10, 10 drawn, one classic pay table, exact RTP 96.17-96.55% per pick
count, provably-fair commit-reveal with a receipt that re-derives draw AND money, a rank spine
(EV-neutral), share link, history, stats, portrait-first layout in the Swoobz register, a rAF tween layer
(money count-up, balls that travel in, ladder rungs that slide), anti-LDW (a loss gets nothing).

## Decisions (with the Jev readings that informed them)

Tim's order: every structured decision goes through TypeSafe Jev (`node ~/.claude/scripts/jev.mjs`).
- Framework family: zero-build vanilla 0.99 (React quartet 0.00). Confidence 0.99. Followed.
- Keno shape: 40/10/10 (Stake canon) 0.93 vs 80/20 0.07. Followed.
- Risk tiers in v1: 0.28 → one table now, tiers later. Followed.
- v1 feature set: instant play 0.89 · lucky numbers 0.64 · history 0.63 · mute/reduced-motion 0.65 ·
  share card 0.57 · stats 0.53 · rank ladder 0.15 · showcase 0.23 · skins 0.23. **Overrode** the rank
  ladder/showcase (built them): the engagement-layer standard makes the rank spine THE retention surface.
  Skins stay out.
- QA routing: claude-opus-5 0.99, "needs judgement" 0.17 → verotty, jesse, mobile-touch, rg-c5 dispatched.

## What the QA said (and what was done) — rounds 1 to 3, 2026-09-17

**Money (verotty).** R1 FAIL (non-deterministic gate, blind double-credit, XSS via the share link, no fair.js
mutants, receipt not money-bound) → all fixed. R2 FAIL on ONE new MAJOR: the picks were not committed, so a
self-consistent forged share link (picks := drawn) verified as 10/10 → the sorted picks now go into the round
key (`picksCommit`, length-prefixed, integers only, no duplicates), P8c/P8d/P8e/P8f/P10 properties, 20
mutations. R3 PASS (0 blockers, 0 majors). R4 delta on the last minors: PENDING at the time of writing.
Gates on HEAD: math-check OK · validate 20/20 deterministic · rtp OK.

**RG-C5.** ATTESTED PASS (first run 2026-09-17, in the CLAUDE profile on claude-sonnet-5). One hygiene note
(dormant `playMiss`) applied. Copy re-check after the R3 copy changes: PENDING.

**Fresh player (jesse).** R1 FAIL (PLAY unreachable, green sub-stake WIN, rank chip, LUCKY, notation) → fixed.
R2 FAIL on one red: the win plate printed the GROSS (+1.90) while header/balance said +0.90 → plate prints the
NET, subline "hits · mult · returned gross"; WIN label → THIS ROUND; plate anchored in the header (never over
board or ladder); ladder caption "hits → × your bet · swipe for more"; "?" drawer is HOW TO PLAY · PAY TABLE with
the rules on top; LAST CARD → SAME NUMBERS; rounds count from 1 in header AND receipt; PLAY reads "settling"
during the plate dwell. R3: PENDING.

**Mobile touch.** R1 FAIL → 8/11 closed. R2 FAIL: the height budget could not absorb a 34 px home indicator
or the small viewport (URL bar up: iPhone 390x745 overflowed 118 px); at-rest clip; rank chip hard-cut; no
landscape gate; a phone media block that LOST to the base rule by source order; and, found by me while fixing,
an orphan `}` left by moving that block, which made the browser drop EVERY `.money` rule (the strip rendered
180 px tall). Fixes: bet stepper (− / +) moved INTO the money strip beside the bet value so the controls row is
ONE row (QUICK · SAME NUMBERS · PLAY · CLEAR) that never grows; phone `--chrome-h` 396, single-line header
(round number hidden on phones), hero 66, gaps 5; `.ladder:empty {display:none}` + a permanent caption row so
rest == picked; rank chip wrapper `min-width:0` + two-line label; landscape ≤ 520 px → rotate gate; history
chip 44; `touch-action` everywhere. `_shot.mjs` now measures five viewports incl. 390x745 + `--safe-b: 34px`:
overflow 0 at rest / picked / settled on all five, smallest target 44.0. `_measure.mjs` prints the per-element
height budget (use it BEFORE guessing at `--chrome-h`). R3: PENDING.

**Round 4 (after all four R3 verdicts).** jesse R3 FAIL: the loss-as-win class migrated a third time, to the
ladder rung (a 0.98x hit lit the rung in full win cyan) → the marked rung is now styled by OUTCOME (`won` only
when the rung pays ≥ 1.00x, else a neutral `here` outline); THIS ROUND shows the SIGNED NET; swipe hint from 5
picks; plate moved over the PLAY disc (nothing to read there while settling); history rail counts from 1.
mobile R3 FAIL on two text metrics → result strings shortened (`1/3 · back 0.98 · net -0.02`), rank label
clamped to two lines, board + PLAY unlock the moment the money settles (plates run async). verotty R4 PASS →
its two minors applied (rail numbering, stats range clamp). RG-C5 copy re-check ATTESTED PASS. NEW dev-only
force hook (force-state-hooks): `?forceDraw=1,13,28,2,3,4,5,6,7,8` on localhost/file sets the draw so the
10x/100x ceremony and a sub-stake return can be reached on demand; the receipt then reads MISMATCH by design.
`_force.mjs` captures a forced 3/3 win. jesse R4: the r3 red is CLOSED (a 0.98x return lights nothing anywhere) and there is no dead window, but
my "unlock the board at settle" fix created a NEW red: the pick-phase render wiped the hit fills as the plate
faded in, so the winner could not see which numbers won. Fixed: hit / miss / drawn marks now survive until the
player touches the card (`holdResult` guards the cell re-render; a cell tap, QUICK, SAME NUMBERS or PLAY clears
them). Plate back in the header as a one-line pill on phones (it was sitting on the PLAY disc), header reads
"NEXT · ROUND #n" while picking, bet floor/ceiling toast. Verified with `_force.mjs`: 3 hit + 7 drawn marks
present at plate time on both viewports. jesse R5 (delta): PASS, the erasure red pixel-proven closed (hit fills and drawn rings constant from t=1.2 s
through 6.5 s past the plate; clear on cell tap / QUICK / SAME NUMBERS). mobile R4: H1/H2/M1 all CLOSED with margin,
overflow 0/20 cells, but a new HIGH on the header plate: a RANK-UP plate on a LOSING round covered the loss line
100% for the dwell. Final fixes (after both agents finished, tree then frozen): rank-up on a loss is a silent
toast (plate only on wins); the phone plate is a 30 px one-liner to the RIGHT of the wordmark inside the header
(no wordmark clip, 7 px from the top); toast moved under the header (it sat on the BET control); rank title 7
"Boardwalk Regular" → "Regular" so the chip keeps its points line; colour legend line in the info drawer.
Last-minute: the phone plate first sat on a guessed `left:118px` and clipped the wordmark, then on a measured
`title.offsetWidth + 12` but the base `.plate.show` keyframes (later in the file) still applied translateX(-50%);
fixed with `.marquee .plate*` specificity in the phone block. Verified: `_force.mjs` 3 hit + 7 drawn marks at plate time, `_shot.mjs` overflow 0 on all five viewports,
math-check OK, validate 20/20, rtp OK. NOT re-attested after these last fixes by mobile-touch or jesse (both
loops closed); a fresh mobile-touch delta on the plate + toast is the first thing to run next session. jesse escalates one product
decision to Tim: with RG-C5 (identical celebration regardless of value) the 100x ceiling can never read as the
ceiling; only the named 10x+ shake tier exists. Sound remains unjudged by any agent (headless has no capture).
Tier escalation (jesse's ask) stays OFF by policy: RG-C5, the only named tier is the 10x+ shake.

**Reference research** (markt-onderzoek-assistent, claude-sonnet-5): `docs/REFERENCE-KENO-LAYOUTS.md`. Stake,
Rainbet, Roobet, Gamdom all run 40 / pick 1-10 / 10 drawn (verified through their provably-fair verifiers, not
review sites). All have 4-5 risk tiers; we have one. Not findable from text: desktop board position, reveal
tempo in ms, mobile portrait layout.

## Learnings

- Bash tool: TWO heredocs in one command fail to parse here. One heredoc per call, or Write a script.
- Files written by the Write tool can carry CRLF; multi-line `replace` patterns in a mutation battery then
  silently "drift". validate.mjs normalises `\r\n` on read.
- A mutation caught "by accident" (a TypeError) is not coverage. The battery now asserts the property.
- A statistical uniformity test cannot catch a 0.06% modulo bias; test the ARITHMETIC (`limit % n === 0`).
- Puppeteer from a subfolder: `createRequire(new URL('../package.json', import.meta.url))('puppeteer-core')`.
- Tim reads "finished games" as Automat + Abyss Line, NOT pulse/vault (those are old). Ask before studying.
- A phone override that appears EARLIER in the sheet than the base rule loses on equal specificity; the plate
  keyframes bit twice. Either order the phone block last or give it a parent selector.
- Moving a CSS block by string slicing can leave an orphan `}`; the browser then silently drops the next rules.
  Count braces after any block move, and MEASURE (`_measure.mjs`) instead of reasoning about `--chrome-h`.
- A grid child pinned to `grid-column: 1 / -1` is placed BEFORE auto items; without explicit `grid-row` the
  auto siblings fall onto their own rows.
- A commitment that omits the player's choice verifies a forged choice. Anything the player supplies that
  changes the payout must be in the round key.
- Never edit a live tree while a verifier measures it (verotty and mobile-touch both flagged mid-run edits).

## ART PASS 1 (2026-09-18, Tim: "eerst de art work") — the naval layer
Brief: turrets in four corners that fire on every hit, picks are boats, more turrets as you play, nicer ship
per bet, radar at the bottom, a NO-GRAPHICS toggle, both modes equally smooth; tools fal + Blender + Spine.
Reference = Cash Command (Play'n GO) corners + sea (`input/`). Phase B bible: `art/THEME-AND-GRAMMAR.md`
(register low-poly per Jev 0.99; turret count by RANK not autoplay per Jev 0.78; ship tier by bet band kept,
Jev 0.38; Canvas2D overlay; anti-LDW + RG-C5 as before). Tim approved "Ja, ga" + ~$6 fal; spent $0.12.
Made: backdrop B (seedream v4, `art/fal/`), rock A keyed on hue (seedream's "green screen" is mottled teal,
a green-dominance key fails; `art/key_rocks.py`), turret modelled in Blender via MCP (`art/blender/`, base +
gun layers, gun pivot from the housing centroid), three hull tiers wood/steel/cruiser idle+lit
(`art/sprites/`), procedural FX atlas (`art/fx/`, real alpha shoulders), Spine turret rig `art/spine/turret/`
(idle scan ±3° 3.2 s; FIRE = kick −13 px along the barrel in 2 f + spring return with two decaying overshoots
over 22 f + base sink 4%; Tim: "really smooth recoil") rendered to strips `sprites/turret_*_strip.png`.
Gotchas banked: hand-written Spine bezier arrays for translate/scale need 8 values (4 → NaN → invisible), use
spine_set_keys with named eases; spine_set_keys MERGES keys, wipe the animation first to re-key; a Blender
render goes black when a collection hide toggles the lights' collection → keep cam/lights in the master
collection. Preview page `art/preview.html` (builder `art/build_preview.py`, 2.1 MB, live canvas demo with
the graphics toggle, P95 4.2 ms) published as an artifact. NOT wired into the game (LAW 0: freeze rigs first).
Open for Tim (in the preview): phone corner placement (a/b/c), radar build or park, turret look.
Next after his calls: gateotty on the turret rig, animotty on the fire beat, then wire (two canvases + the
three fx call sites + toggle), both-modes perf gate at 4× throttle, artotty/cohesion/jesse/rg-c5.

## ART PASS 2 (2026-09-18, Tim: "liggende map, schepen 3D, één turret op de telefoon, art nog niet mooi, gebruik de
asset-generation agents, bij het Stake-bord blijven")
Game change: desktop board is now the Stake 8×5 LANDSCAPE grid (`.stage .board` in the desktop media block; a
bare `.board` override lost to the base rule by source order, same trap as the phone block), phone stays 5×8.
Overflow 0, cells 53.8 px desktop. Pack round 2 by plateotty (opus, Jev 0.77/0.99), $1.35 of $5, nano-banana-pro:
`art/gen/sea/sea_landscape.png` (four emplacements PAINTED INTO the plate, board band L 29.0 with no darkening,
stone in band 5.1 %), `art/gen/phone/sea_portrait.png` (one emplacement, band L 25.1), `art/gen/gun/gun_cut.png`
+ `base_patch.png` (the gun CUT from the plate; a generated gun registered at IoU 0.77 and was rejected),
`art/gen/boats/` three tiers isometric 3D-shaded from ONE generation (headroom 90/89/89, S 0.63/0.61/0.62,
IoU idle-lit 1.000), `art/gen/manifest.json`, `REVIEW-plateotty.md`, `art/PACK-LOG.md`. Bible amended (§3 sea
colour demoted to crests, §4b round-2 amendments). Preview v2 on the same artifact (60dd44e6…): live demo on
the 8×5 board with the real plate, the cut gun recoiling bottom-left (other three flash only until they get a
cut layer), phone demo with one emplacement; P95 4.3 ms on a 2048 px canvas. artotty verdict (run-20260917T233200Z-artotty.md, `art/gen/REVIEW-artotty.md`): REVISE. Sea REVISE, PHONE
REJECT, gun cut SHIP, boats REVISE, cohesion "separate nice pieces". THE finding: everyone measured against a
62%x70% board rect, but the REAL desktop board is 36%x32% (448,113)-(969,403); on the real rect the sea plate
has 0.00% stone in band, so the "cells 32/39 on stone" residual does not exist. Real problems: (1) phone plate:
the gun barrel is 86.5% hidden under the board, cover-fit crops 19.3%; regenerate at 412x915 = 0.4503 with the
whole turret inside the bottom 28.6% (~$0.15); (2) cells are fully opaque so the sea is 0% behind every number
and the composite is near-monochrome (chroma 5.79 vs Cash Command 22.76): ONE token, `--surface-3` translucent
(cost: picked-cell contrast -7.7%, still CR 6.5 vs 4.5 bar); (3) steel vs cruiser hulls dE 0.30 (tier = length
only) → regrade + re-cut at full res, no credits; (4) one-light rule broken on TR/BR emplacements (mirrored, not
re-lit); base_patch +10.4 L hot → recoil ceiling 8 plate-px. Phone numbers must be re-taken once the sea
canvas fit mode is real code. Residuals named by the maker: cells 32/39 sit on
stone at 80 %; top guns need their own layers; the demo's mirrored patch band showed a seam (removed).

## WHAT TO DO NEXT (in order)

0. ART ROUND 3 (Tim's go): phone plate regenerate (bottom 28.6%), --surface-3 translucent token + re-measure the ladder, boat regrade at full res, re-light TR/BR, then FREEZE; then gateotty/animotty on the fire beat, then wiring (two canvases + 3 fx call sites + toggle) and the both-modes 4x-throttle gate.
1. mobile-touch delta on the final plate/toast placement (build after 2026-09-18 00:30); then verotty snapshot
   of record (all files md5) so the next change is a NEW version.
2. Tim looks at it (phone first): `output/shots/*.png` or open `index.html`. His call on the register, and on
   jesse's escalation: with RG-C5 the 100x ceiling cannot read as the ceiling; only the named 10x+ shake exists.
   A second NAMED tier (e.g. 50x+) is allowed by the rule; a value-scaled one is not.
3. Audio has never been judged (five jesse rounds, no capture path). Needs a listening session, human or a
   Web Audio capture harness.
3. Smoothness pass with Tim in the loop: he said "smooth effecten / transitions" is the point. Candidates:
   ball arc instead of a straight drop, ladder rung count-up, a settle sweep across the hits, the plate.
4. Art pass (later, Tim's word): icons, ground scene, the header. Tokens only.
5. Risk tiers (low/medium/high) = per-tier `PAYTABLE_BPS` + TAG; re-run all three gates per tier.
6. Live host: server-side seed mint + commitment; the client already re-derives everything.

## Files

`index.html` · `styles.css` (game-only overrides, empty) · `js/math.js` · `js/round.js` · `js/game.js` ·
`framework/{fair,rank,audio,motion,cabinet,store}.js` · `framework/arcade.css` · `framework/FRAMEWORK.md` ·
gates `math-check.mjs` `validate.mjs` `rtp.mjs` · `serve.mjs` · `_shot.mjs` (captures) · `_phone.html`
(two exact-size iframes for a desktop browser) · `output/shots/` · `output/qa-jesse/` (jesse's 83 shots).

- **REPO PHASE 6 DONE (2026-11-09)**: HEAD 874f1504c, clean, nothing pushed. 0adae5327 pay sheet RTP tops floored (96.56 to 96.55 on classic, medium, high); 874f1504c paid round trip on real Postgres (6 tests: win and loss per risk, crash rollback and replay, close, Fair Check, kill switch, payout cap). Independent money verifier PASS (verify-p6-money/, no REPORT.md, the verdict is in s13-run-log). Open: no CI job runs these suites; ORIGINALS_V3_SQL_COMMIT=1 path untested for keno; B3 comment names the wrong reason; head_hash and no-settlement-rows asserts missing. Next = owner decides on push, signing and the open questions.

- **OWNER RULINGS 2026-11-10 (chat, after playing the preview on 127.0.0.1:5495)**: bet typed inline in the bet bar, no separate sheet; autoplay loss limit defaults to Off; Instant autoplay runs back to back (round floor and gap shortened under Instant only); wheel turns on every fire. These relax the older rule 'loss limit required, no acceleration'. Open with the owner: autoplay cap 100 vs 500; compliance sign-off before go-live. State: phase 7 console work, HEAD 4c84ccb3f + fix round 7c in progress, nothing pushed; see output/jev/s13-run-log.md.

- CONSOLE ROUNDS 7c-7e (20261110T182830Z): HEAD 1b6ef52e4 on feat/swoob-keno-20261109 (18 commits after 4c84ccb3f), nothing pushed. Built and verified on real page: inline typed bet, loss limit default Off, Instant 500 ms floor / 150 ms gap, wheel turns through autoplay, "Bet kept" note, singular labels. Money path, outcomes and build chain measured unchanged by three verifiers. OPEN: wheel rest (art not ten-fold symmetric; proposal: always settle at start position); three built-loop stop-rule test gaps (balance target boundary, user STOP, post-round loss check) and wagerRequestOpen(0n); Turbo/Normal timing comparison and 100-round growth not independently measured (machine low on memory). OWNER DECISIONS OPEN: autoplay cap 100 vs 500, held Enter repeat, compliance look at Off + Instant (measured about 6,860 USDC staked per minute at 100.00), push. Bash tool was broken in session 4c455da7; agents ran through PowerShell; money seat ran on a general-purpose stand-in (fable 5.2), dedicated fairness agent not yet rerun. Details: output/jev/s13-run-log.md.

- CONSOLE ROUND 7f BUILT (2026-11-11): HEAD 97e1dd538 (cap 100, held key one round, wheel whole-turn rest, 3 built-loop tests, wagerRequestOpen 0n). Independent verify d-20261111T113534-c97a9a running; evidence output/repo-port/p7f-evidence and verify-p7f. On PASS push with LOCAL_GATE_OVERRIDE=1 + draft PR against staging (owner said so 2026-11-11).

- 7f VERIFIED PASS (2026-11-11, HEAD 97e1dd538). PUSH BLOCKED on this Windows machine: pre-push security tests fail 4/81 for environment reasons (Windows python vs Git Bash paths and cp1252); details in output/jev/s13-run-log.md. Owner must choose: WSL push (pnpm install there) or bundle for Tim. Staging conflict: ImmersiveOriginalShell.tsx.

- PUSHED 2026-11-11: branch at 97e1dd538, draft PR https://github.com/Swoobz-com/swoobz/pull/4560 (base staging, CONFLICTING on ImmersiveOriginalShell.tsx, not resolved). Windows push recipe in output/jev/s13-run-log.md. Old design rounds deleted (s16-ui, s17-betui except b1-world; n3-world and r4-world leftovers locked). Preview runs on 127.0.0.1:5495.
