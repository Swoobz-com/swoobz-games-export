# PLAN: SWOOB KENO on Swoobz, real money (read-only recon, 2026-11-09)

- **Source.** Plan agent on opus, Jev decision d-20261108T232621-9eea02, 291,833 tokens. The orchestrator transcribed the report: the facts and file:line references are the agent's, and some prose is condensed.
- **Repo.** Worktree `C:\Users\Erstr\swoobz-keno`, branch `feat/swoob-keno-20261109`, from origin/staging 70cc7cb3b.
- **Keno source (SRC).** `swoob-keno/output/s17-betui/b1-world/tree/`.

**Headline.** Keno needs no new API route, no migration, no relayer change and no Anchor program. It slots into the shared single-shot v3 catalog, as YUREII and Assay v2 do. What blocks it:
- the owner calls in section F;
- the phone budget (2.5 MB before the gesture today, against about 1 MB);
- the Node pin (24.22.1).

## A. Facts found (file:line in the worktree)

### Money path
1. **One spin route for every game.** `app/platform/app/api/originals/session/[laneId]/spin/route.ts:4-12` (`v3SingleShotGame`, `spinV3`). No game has its own route.
2. **`spinV3`** (`lib/originals/session/net-session-v3-spin.server.ts`):
   - derives the session seed from the server secret `r` (:109-117);
   - replays a receipt that already exists (:132-135);
   - applies the new-wager gate (:136-138);
   - calls `game.quote` for cover (:162);
   - calls `game.resolvePayout` inside `admitNetSessionSpin` (:198-204).
3. **Seeds** (`session/session-seed.ts:5-8,45-62`):
   - `s = SHA256(tag‖r‖session‖player)`;
   - `commit = sha256(s)`;
   - `seed_n = HMAC(s, hex(clientSeed):nonce)`.
   - The client mints a 32-byte clientSeed per intent (`session/session-intent-key.client.ts:732`).
4. **The response carries `outcomeSeedBase64`** (`session/net-session-v3-spin-format.server.ts:40-42`). The client verifies it in `verifyV3SpinResponse` (`session/session-v3-client-verify.client.ts:191,256`).
5. **The per-game hook is `GameContract`** (`session/session-game-contract.ts:9-29`):
   - `encodeParams` / `decodeParams`;
   - `maxMultiplierBps`, `edgeBps`;
   - a synchronous `resolvePayout`.
   - Games are registered in `GAMES` (`session/session-v3-game-catalog.server.ts:141-184`), with a duplicate guard at :185-187.
6. **The config advertises `gameCodes`** (`session/session-v3-config-body.server.ts:100-103`). The client admits only codes on that list (`components/casino/OriginalsSessionEntry.tsx:604,661`).
7. **Assay v2 is the pattern** (`lib/originals/assay-v2-game-contract.server.ts:43-99`): byte params, the payout floored once, and edge = 10000 − RTP.
8. **The YUREII client:**
   - `OriginalsSessionEntry` provides practice, demo and USDC play (`components/casino/yureii/YureiiGame.tsx:101-113`);
   - a pending round is recovered through `pendingSpinIntent` / `retryPendingSpin` (:52-78);
   - the transport replays from `outcomeSeed`, halts on a mismatch, and runs one flight per wager (`yureii-usdc-transport.ts:47-102,104-182`).
9. **RG is shared:**
   - `checkOriginalsMoneyRgGate` (`session/net-session-admission-lease.server.ts:641`) calls `checkRgGate` (`money/money-rg-gate.server.ts:510`);
   - `ExclusionGate` is mounted globally (`app/layout.tsx:282`);
   - the Kelly cap uses each wager's edge (`session/net-session-admission-math.ts:181`).

### Registration surface
10. **Route:** `app/casino/yureii/page.tsx:1-28`, inside `ImmersiveOriginalShell`.
11. **Catalog:** the row is at `lib/data/games.ts:264-276`. The flags `NEXT_PUBLIC_ORIGINALS_CATALOG_ENABLED` and `ORIGINALS_CATALOG_RELEASE_IDS` are at :537-551.
12. **Detail page and lobby:**
    - `lib/casino/detail/game-detail-branch.ts:63,77-85,132,158`;
    - `components/casino/detail/GameDetail.tsx:327`;
    - `app/casino/[gameId]/page.tsx:51`;
    - `components/casino/original-card-art.ts:92`;
    - `components/home/home-originals-data.ts:20`;
    - `lib/data/originals-lead-order.ts:22`.
13. **RTP tile:** `lib/casino/originals-tile-rtp.ts:151-159`. A game with no case shows no RTP.
14. **Max-multiplier registries:** `lib/originals/lane/lane-max-multiplier.registry.ts:59,98` and `lib/originals/stake-clamp/stake-clamp-multiplier.ts:72,112`. Base stake defaults to `stakeMicro` (`session/session-base-stake.ts:24`).
15. **Media:** `LOCAL_ORIGINALS_GROUPS` (`lib/originals/media-url.ts:52`). The cache-extension list has no `wav` (`lib/originals/originals-asset-cache.ts:14-25`).
16. **Flags are shared by all Originals, none is per game:**
    - `ORIGINALS_USDC_SESSION_ENABLED` (`session/originals-usdc-session-flag.server.ts:9-11`);
    - `ORIGINALS_NET_SESSION_V3_ENABLED`, the money mode and the allowlist (`session/session-v3-route-guard.server.ts:300-307`);
    - `MONEY_ENABLED`, `ORIGINALS_MONEY_MODE` and `ORIGINALS_MONEY_ALLOWLIST` (`money/money-mode-flag.ts:7-25`).
17. **No migration for single-shot games.** Only the interactive tables constrain `game_code` (`packages/db/drizzle/migrations/0892_originals_interactive_wagers.sql:47`, `0897...:38`).
18. **The Anchor stub does not matter.** `programs/games/keno/src/lib.rs:1-15` is empty, because v3 settles net through the shared router (`docs/money-path/ORIGINALS-USDC-INTEGRATION.md:7`).

### Presentation precedent
19. **YUREII mounts its plain-JS game in a same-origin `srcDoc` iframe** with a postMessage bridge (`components/casino/yureii/YureiiScene.tsx:291-298`). It is not a React port.
20. **The runtime is rebuilt from a pinned source** with exact anchored replacements (`lib/casino/yureii/build-presentation.mjs:1-3,15-39`).
21. **Pins and budgets.** Oracle fixtures pin the source engine hash (`lib/casino/yureii/generate-oracle.mjs:1-25`). There is a per-file art budget test (`lib/originals/perf/yureii-art-budget.test.ts:1-15`).

### Gates
22. **GitHub Actions is billing-blocked,** so `local-gate.sh` is the merge proof.
    - An app route needs `--e2e --base origin/staging` under `with-build-slot` on the exact head (`scripts/ci/LOCAL-GATE.md:3-21`).
    - The pre-push hook runs the scoped gate (`.husky/pre-push:185-187`).
23. **Dash gate** on the added lines of every tracked text file (`tools/copy-lint/check-dashes.mjs:15,61-99`). It bans `number` in money code and bans em-dashes (`CLAUDE.md:71,76`).
24. **Branch and commit conventions:**
    - branches are named `feat/<scope>`;
    - commit messages follow Conventional Commits;
    - money commits add `[Domain: A]` (`CONTRIBUTING.md:23-56`).
25. **UI PR requirements:**
    - a UI PR needs a `Design skills:` line, `interface-review`, and `review-animations` when it has motion (`docs/invariants/frontend-domain-c.md:37-58`);
    - the Originals journey requires autoplay stop conditions, flash ≤ 3 Hz and reduced motion (`docs/invariants/journey-play-originals.md:39-49`).
26. **RTP band:** target 9650, band [9600, 9700] (`packages/game-calibration/src/rtp-band.ts:9-11,49`).
27. **Node pin.** `.nvmrc` 24.22.1 and engines ">=24.22.1 <25" (`package.json:7-9`).
    - `test:rtp` refuses any other runtime (`scripts/ci/rtp-test.mjs:7-13`).
    - It covers only Strikeline today (`app/platform/vitest.rtp.config.ts:9`).
    - The local machine has v24.15.0. Docker 29.9.2 is reachable.

### Keno source
28. **Frozen files are intact.** `js/math.js` is cac31396 in n3 and in b1. `game.js`, `chest-ceremony.js` and `rm.js` match between n3 and b1. `fair.js` is 0097b9ca.
29. **`SRC/js/math.js`:**
    - 40 numbers, 10 drawn, 1-10 picks (:16-23);
    - four risk tables with no max-win cap, up to 1000x (:85-93);
    - the payout is floored once (:157-160);
    - a load-time RTP gate (:186-208).
30. **RTP over the frozen tables:**
    - 96.17% for classic with 5 picks, up to 96.75% for low with 1 pick;
    - all inside the band;
    - the max multiplier is 10,000,000 bps.
31. **Draw** (`SRC/framework/fair.js`):
    - async WebCrypto (:17);
    - round key SHA256(server:client:nonce:tag:Ppicks) (:65-71);
    - a SHA256 counter stream, 16-bit rejection sampling and a partial Fisher-Yates (:35-55,74-87).
32. **`SRC/js/round.js`** mints the server seed locally (:40-44). It holds `TAG` (:13) and `WAGER_LADDER`, 0.10 to 100 (:15).
33. **`SRC/js/game.js`:**
    - imports round.js (:8) and uses commit/settle (:742,834);
    - the Fair Check calls `verifyReceipt` (:1047);
    - an en-dash in the player copy "pick 1–10" (:509);
    - dev hooks keyed on hostname (:97).
34. **Payload.** The b1 phone page is 2,502,948 B before the first gesture. Audio after the gesture is 1.27 MB as Opus (`b1-world/BUILD-LOG.md:93,104`). The art maker is still running.

## B. Target file list

### New
- **`app/platform/lib/casino/keno/`:**
  - `keno-math.ts`: bigint tables plus the load gate;
  - `keno-draw.ts`: a synchronous port of fair.js on `@noble/hashes`;
  - `keno-constants.json`;
  - `generate-oracle.mjs`: md5-pinned to SRC;
  - `oracle/`: vectors plus a digest;
  - `build-presentation.mjs`;
  - tests.
- **`app/platform/lib/originals/keno-game-contract.ts`.** It is not `.server`, because the client replays with it.
  - Params are `[v1, risk, n, ...sortedPicks]`.
  - The stake must be on `WAGER_LADDER`.
  - `maxMultiplierBps` is the top cell of the row.
  - `edgeBps` is 10000 − ceil(exact RTP).
  - `resolvePayout` uses `seed_n`.
- **`app/platform/lib/originals/`:** `keno-net-session.e2e.test.ts` and `keno-rtp-montecarlo.test.ts`.
- **`app/platform/components/casino/keno/`:**
  - `KenoGame.tsx`, `KenoScene.tsx` (the iframe);
  - `keno-usdc-transport.ts`;
  - `keno-host-wire.ts`, `keno-host-bridge-source.ts`;
  - `keno-document(-resolved).ts` (SRI);
  - `keno-practice-seeds.ts`, `use-keno-stake-limits.ts`;
  - tests.
- **`app/platform/public/originals/keno/`:**
  - the built `runtime.js` and `host-bridge.js`, and the CSS;
  - the b1 art (phone and desktop), `fonts/b1`, `audio-b1/{sfx,opus,aac}`;
  - `tile.webp`, `SOURCE-NOTICES.txt`.
- **`round-host.js`** (built in). Same API as round.js, but `commit` asks the host for the outcome.
- **`app/platform/app/casino/keno/`:** `page.tsx` and `loading.tsx`.
- **`app/platform/lib/originals/perf/keno-payload-budget.test.ts`.**
- **`games/keno/AGENTS.md`:** source pins and how to run the gates.
- **`docs/money-path/`:** a note.

### Modified
- **Session and limits:** `session-v3-game-catalog.server.ts`, `lane-max-multiplier.registry.ts`, `stake-clamp-multiplier.ts`.
- **Catalog and detail page:** `games.ts`, `game-detail-branch.ts`, `GameDetail.tsx`, `[gameId]/page.tsx`.
- **Lobby and tile:** `original-card-art.ts`, `home-originals-data.ts`, `originals-tile-rtp.ts` (band computed from `rtpRational`), `originals-tile-variants.generated.ts`.
- **Media:** `media-url.ts` (add `keno`), `originals-asset-cache.ts` (add `wav`).
- **Docs:** `THIRD_PARTY.md` (Rubik and Geist, OFL), `PRODUCT.md`.

## C. Phased commit plan

### 1. `feat(keno): port frozen math and draw to TS with parity oracle` [Domain: A]
- **Acceptance:**
  - all 4×10 rows match cell for cell, and `rtpRational` matches exactly for all 40 rows;
  - every row lies in [9600, 9700];
  - a SHA-256 digest over 1,000,000 draws equals the digest of the frozen math.js and fair.js. That is 4 risks × 10 pick counts × 25,000 seeds, seeded with `sha256("keno-parity:"+i)`;
  - a mutated table throws at load.
- **Gate:** `vitest run lib/casino/keno`, `pnpm typecheck`, biome. The verifier then reruns `generate-oracle.mjs` against SRC on its own.

### 2. `feat(keno): v3 GameContract and catalog registration` [Domain: A]
- **Acceptance:**
  - params round-trip;
  - the contract refuses unsorted picks, duplicates, numbers off the board and stakes off the ladder;
  - `maxMultiplierBps` and `edgeBps` match values derived by hand;
  - a Monte-Carlo through `resolvePayout` holds the exact RTP inside its 95% CI for every row;
  - a chi-square of hit counts against `hitWays` passes;
  - the real-PG `appendSpinReceipt` suite passes: debit and payout, replay, rollback, cap.
- **Gate:** `ORIGINALS_E2E=1 vitest run lib/originals/keno-*` on Docker, then the independent money verifier.

### 3. `feat(keno): USDC transport, practice and recovery`
- **Acceptance:**
  - playback is rebuilt from `outcomeSeed`;
  - a receipt with a changed payout halts play;
  - a retry with the same wager joins the open flight;
  - a reload with a pending intent recovers the round.
- **Gate:** vitest and typecheck.

### 4. `feat(keno): mount look N via pinned build, assets and budget`
- **Acceptance:**
  - the build pins the SRC md5s and swaps round.js for round-host.js;
  - it drops looks a-d, the dev probes, `_build` and `perf.js`;
  - a cold load on a 390×844 phone is ≤ ~1,000,000 B before the gesture, with zero audio bytes;
  - V61 still passes;
  - SRC `math-check`, `validate` (43/43) and V61 pass on the pinned tree;
  - the dash gate is clean.
- **Gate:** chromium tests (boot, a practice round, RM), `keno-payload-budget.test.ts`, `check-dashes`, Impeccable, interface-review and review-animations.

### 5. `feat(keno): lobby tile, route, RTP disclosure`
- **Acceptance:**
  - the tile reads "RTP 96.1-96.7%", taken from the exact rationals;
  - the detail branch resolves `keno`;
  - the route renders inside the shell.
- **Gate:** the `GameCard.rtp-honesty`, `page.shell` and `original-card-art` tests.

### 6. `test(keno): paid local round-trip`
- **Acceptance:**
  - one paid round per risk, on the local validator with PG, relayer and worker;
  - a kill mid-round, followed by a reload, recovers the round;
  - the lane closes;
  - `verifySession` with the keno resolver reconciles stake, payout and balance to the micro-USDC.
- **Gate:** `bash scripts/ci/local-gate.sh --e2e --base origin/staging` under `with-build-slot`, on the exact head SHA.

## D. Money verification plan
Done by an independent, read-only verifier, never the maker.
- **RTP:**
  - the exact rationals for all 40 rows;
  - a 10M-round Monte-Carlo through the contract;
  - a chi-square on hit counts.
- **Parity:** the verifier regenerates the digest from SRC.
- **Settle on real PG:**
  - the debit equals the wager on the ladder, and the payout equals floor(w × bps / 10⁴);
  - the receipt chain conserves, and replay works;
  - the boundaries are tested at the 0.10 minimum on every paying cell;
  - a 100 × 1000x wager must be refused by cover, not clamped.
- **Fairness:** the commit comes before the picks; a forged receipt halts play; `verifySession` passes after close.
- **RG:**
  - a self-excluded player, or one at a limit, is refused at keno admission;
  - the autoplay loss limit uses the host balance;
  - RG-C5: 0.98x and 1000x get identical ceremony timings;
  - anti-LDW: a payout below the wager gets no plate and no cue.

## E. Go-live steps for Tim after merge
1. Review the PR to `staging` and do the signed merge.
2. On staging web and worker, confirm these are set:
   - `ORIGINALS_USDC_SESSION_ENABLED=1`
   - `ORIGINALS_NET_SESSION_V3_ENABLED=1`
   - `MONEY_ENABLED=true`
   - `ORIGINALS_MONEY_MODE=1`
   - `ORIGINALS_MONEY_ALLOWLIST`
   - `NEXT_PUBLIC_ORIGINALS_CATALOG_ENABLED=1`. This one is read at build time, so it needs a redeploy.
3. Play one small paid round per risk on staging, then close the lane.
4. Release staging to main. No migration or admin action is expected (UNVERIFIED, see G).
5. Capture the deployed `/casino/keno` after a Ready deploy that is newer than the merge.

## F. Open questions for the owner
1. **Fair Check honesty.** `s` is revealed only when the lane closes, so a per-round "hash ok" would be self-attested. May the Fair Check sheet in game.js change, so it shows the session commit and verifies after close?
2. **Frozen-file edits at build time.** Two anchored replacements in game.js: the en-dash at :509 and the hostname dev hooks at :97.
3. **1000x with no max-win cap.** The 1% payout cap limits the stake to cap/1000, so the top high-risk rungs are disabled. Accept that, or add a cap? A cap is a math change.
4. **Draw mapping.** Keep fair.js with `serverSeedHex = hex(seed_n)`, `clientSeed = hex(intentClientSeed)` and `nonce = 0`, with the picks still in the key?
5. **Kill switch and lobby.** A per-game kill switch through the catalog `admitNew` hook (:57-59)? Demo credits? Where in the lead order?

## G. UNVERIFIED
- The production values of the shared flags, and whether YUREII is already live with USDC.
- That the relayer and worker are game-agnostic. This is inferred from grep only.
- That no migration or admin toggle is needed. This is inferred from grep.
- That biome ignores `public/`.
- Whether pnpm enforces `engines`.
- Whether b1 reaches about 1 MB.
- How `r` reaches the client at close.
- Hosted-media upload, and the tests that pin `LOCAL_ORIGINALS_GROUPS` and the cache extensions.
- The session clock and reality check in `ImmersiveOriginalShell`.
- **Not possible on this machine:** real-phone perf, Safari decode, audio by ear, production Turnkey.
- **Needs an owner decision:** Node 24.22.1 for `test:rtp` and the gate unit.

## H. Owner decisions (2026-11-09, AskUserQuestion)
- **Real money from the start.** pnpm install is allowed.
- **Node.** Update to 24.22.1. It is installed PORTABLE at `C:\Users\Erstr\tools\node-v24.22.1-win-x64`, verified against the official SHA256. The system Node 24.15.0 is untouched. For repo work, prepend the portable folder to PATH.
- **F1 Fair Check.** Show the session commit immediately and verify all rounds once the session closes. This is the recommended option; it is not a per-round self-attested "hash ok".
- **F3 1000x with no max-win cap.** Accept it. The math stays identical, and stakes the cover cannot back are disabled.
- **Phase 1** can start now. Commits stay local; push only on the owner's word.
- **Defaults taken by the orchestrator, not asked:**
  - F2: build-time anchored replacements for the en-dash and the hostname dev hooks. SRC itself stays byte-identical.
  - F4: keep the fair.js algorithm and map the v3 seeds onto it.
  - F5: a kill switch through `admitNew`, demo credits as YUREII has them, and keno last in the lead order. The owner can still change these.
