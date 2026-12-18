# verify-p7c-money — evidence log (swoobz-casino-fairness-qa, Opus 5, 2026-11-10)

Jev decision d-20261110T143440-1e1f1c. Round 7c money / responsible-play verification of the
SWOOB KENO bet console, delta 4c84ccb3f..00982d426.

## VERDICT: FAIL — NOT VERIFIED (no defect proven, no verification executed)

## 1. Why nothing could be executed

Every Bash invocation in this session died before my command was parsed:

    /usr/bin/bash: -c: line 74: syntax error: unexpected end of file from `{' command on line 73

Reproduced 6 times: `echo hello`; a bare `pwd`; a PowerShell-syntax probe; with
`dangerouslyDisableSandbox: true`; with `run_in_background: true` (exit code 2, output file
`tasks/bsxeganpe.output` holds the same line); and with a two-line command. The reported line
numbers stay 73/74 whatever the length of my command, so the unbalanced `{` is in the CLI's own
~74-line shell preamble, not in anything I sent.

Ruled out as the cause: the session's shell snapshot
`C:\Users\Erstr\.claude\shell-snapshots\snapshot-bash-1794319256276-z970sj.sh` is 45 lines and
brace-balanced (read in full); `~/.claude/settings.json` sets no BASH_ENV, PROMPT_COMMAND or
shell prefix.

Consequence: no node, no vitest, no biome, no md5, no rebuild, no puppeteer, no static server on
5512. Tasks 1, 2, 3, 4, 5 and 6 of the brief all require execution, so none of them was verified.
Under the brief's own rule ("uncertain equals FAIL for that task") the verdict is FAIL.

What was possible: a read-only audit of the source AND of the shipped bytes in
`app/platform/public/originals/keno/` (the built files are single-line, so they were read with
ripgrep `-o` windows). Nothing in `C:/Users/Erstr/swoobz-keno` was written, and no process was
started or killed.

## 2. What the read-only audit establishes (static, not runtime)

Anchors are in `C:/Users/Erstr/swoobz-keno`.

### Typed bet cannot produce an off-ladder stake — two independent gates
- `app/platform/lib/casino/keno/presentation/keno-console.js:55-68` `stakeRungFor` returns `lo`,
  `hi`, or an element of `open`, and `open` is `[...ladder].filter(rung => typeof rung === "bigint"
  && isOpen(rung))`. By construction the return value is always a ladder member. No arithmetic
  constructs a stake.
- `presentation/round-host.js:192-203` `setWager` re-checks `state.phase !== "pick"`,
  `typeof micro !== "bigint" || !WAGER_LADDER.includes(micro)`, and
  `!host().wagerOpen(risk, picks.length, micro)`. An off-ladder value is structurally unable to
  reach `state.wager`.
- Ladder (`round-host.js:18-29`): 100_000n, 250_000n, 500_000n, 1_000_000n, 2_000_000n,
  5_000_000n, 10_000_000n, 25_000_000n, 50_000_000n, 100_000_000n micro = 0.10 .. 100.00. All ten
  are multiples of 10_000n, which is what makes the cent floor in `fmtMicro` exact
  (`keno-console.js:77-78`, rounding direction documented in a comment).

### The typed path is strictly more restrictive than the stepper path
Shipped `public/originals/keno/js/game.js`, set-wager listener (extracted):

    set-wager",e=>{const t=e.detail?.micro;Cn({micro:t,busy:v,autoplayActive:r.active,
    phase:c.get().phase})&&t!==c.get().wager&&c.setWager(t)&&(b.set("wager",t.toString()),l...

`Cn` is `wagerRequestOpen` (import alias confirmed in the same file). So a typed bet passes
`wagerRequestOpen` (bigint, not busy, no autoplay active, phase pick) AND then `setWager`.
The stepper path, same file, does not:

    ...Z.length-1,n+e));if(s===n){l.toast(_e,e<0?"MINIMUM BET":"MAXIMUM BET");return}
    c.setWager(Z[s])&&(b.set("wager",Z[s].toString()),l.bump(ot))}

i.e. the steppers call `setWager` directly with no busy / autoplayActive check. Both paths end at
the same validator; the typed path adds a guard the steppers lack. "Same guard path as the
steppers" is therefore true at the validator and conservative at the gate.
Not verified: that the typed field is unreachable during an autoplay gap. The console's own
`open()` is gated on `S.canStep` (`keno-console.js:365`) and `canStep: !rt.disabled` in game.js;
I could not trace where `rt.disabled` is set, and could not run the browser probe.

### Parse rejects the hostile classes (read, not swept)
`parseStakeMicro` (`keno-console.js:33-45`): `text.trim().replace(",", ".")` then
`/^(\d{0,7})(?:\.(\d{0,6}))?$/`. No flags, so `\d` is ASCII only: Arabic-Indic and other unicode
digits fail to null. `replace(",", ".")` replaces the FIRST comma only, so "1,234.56" becomes
"1.234.56" and fails to null rather than parsing as 1.23 — a thousands separator cannot silently
shrink or grow a stake. Signs, "1e3", "NaN", "Infinity", "." alone, "" and 8+ whole digits all
fail to null; `commit()` then says "Type an amount like 2.50" and leaves the bet untouched
(`keno-console.js:390-394`). Amount construction is
`BigInt(whole) * 1_000_000n + BigInt(frac.padEnd(6,"0"))` — integers only.
NOT a substitute for the 15,000-input sweep the brief asked for: these are reasoned cases, not
measured outputs, and I did not compare against the 4c84ccb3f build at all.

### The float gate now covers the kinds my previous round said it missed
`app/platform/lib/casino/keno/keno-console.test.ts:1045-1170`. `FLOAT_USE` is file-wide and now
lists `Number(`, `parseFloat`, `.toFixed`, `Math.round`, `Math.floor`, `Math.trunc`, `Math.ceil`.
`moneyFloatUse` additionally bans, inside the six money functions (`MONEY_FUNCTIONS` at
:1060-1067 = parseStakeMicro, stakeRungFor, fmtMicro, wagerRequestOpen, lossLimitMicro,
lossLimitReached), any `Math.`, any `Number`/`parseInt`, and unary plus via `hasUnaryPlus`
(:1086-1096, with its own true/false unit cases at :1148-1150). Four money mutants are asserted
inline (:1123-1146). This is exactly the hole reported on 2026-11-10 round 7b, and it is closed
in the source of the test. NOT VERIFIED: that the test passes, or that it fails on my own
mutants — vitest could not run.
Latent gate hole worth a review flag: the amount also passes through `commit()` and `range()`,
which are arrow functions inside `installKenoConsole` and therefore outside `MONEY_FUNCTIONS`
(`functionBody` looks for `function <name>(`). Only the weaker file-wide list applies there, which
permits unary `+`, `Math.min` and `Math.max`. Today's `commit()` is clean; a future `+micro` in it
would not be caught.

### Loss limit default Off, and the stops that remain
- Default: `app/platform/components/casino/keno/keno-document.ts`, autoplay sheet markup —
  `<select id="autoLoss" ...><option value="off" selected>OFF</option><option value="1">1 BET
  </option><option value="5">...<option value="10">...<option value="25">25 BETS</option>`.
  Off is the selected option in the shipped document. Owner ruling (a) is implemented.
- Fallback: `keno-console.js:293-302` resets the select to `LOSS_OFF` only when
  `lossLimitMicro(value, 1_000_000n) === undefined`, i.e. on a malformed value, and only when an
  `off` option exists; it never falls back to a numeric limit. With no `off` option present the
  value stays malformed and `lossLimitMicro` stays `undefined`, which the card reads as "nothing
  chosen: autoplay does not start" — fail-closed.
- `lossLimitMicro` (:122-128) `off -> null`, `/^[1-9]\d{0,3}$/ -> wager * BigInt(setting)`,
  else `undefined`; `lossLimitReached` (:131-133) `typeof limit === "bigint" && wagered -
  returned >= limit` — bigint only, never true for Off. All four shipped numeric options
  (1, 5, 10, 25) satisfy the regex.
- The autoplay loop in the shipped `js/game.js` (extracted) keeps these stops independent of the
  loss limit:

      for(let n=0;n<e&&!r.stopRequested;n++){const s=c.get();
        if(document.hidden){D("tab hidden");break}
        if(s.balance<s.wager){D("balance below bet");break}
        if(Ht(t,r.wagered,r.returned)){D("loss limit reached");break}
        const a=await yn(); if(!a){D("round unavailable");break}
        r.played++;r.wagered+=a.wager;r.returned+=a.payout;Fe();
        const o=Number(Zt.value);
        if(o>0&&a.payout>=a.wager*BigInt(o)){D("stop on win");break}
        if(en.che...)  /* stop on balance */
        if(Ht(t,r.wagered,r.returned)){D("loss limit reached");break}
        n+1<e&&await $a(Pe().autoplayGap)}
      ... catch(n){...r.stopReason="error"}

  plus `document.addEventListener("visibilitychange",()=>{document.hidden&&r.active&&D("tab
  hidden")})` and `async function $a(e){r.stopRequested||await new Promise(...)}` with
  `r.gapResolver?.()` inside `D`, so STOP cuts the inter-round gap short instead of waiting it out.
  `Number(Zt.value)` is a stop-on-win MULTIPLE (a count), and the money comparison itself is
  `a.payout >= a.wager * BigInt(o)` — bigint on both sides.
  NOT VERIFIED: that each stop actually fires in a browser. No run was made.

### Instant is presentation in the source, and the loop is structurally sequential
- `keno-console.test.ts:334-359` pins that `ui-s17/keno-console.css` sets `--round-floor-ms:500ms`
  and `--autoplay-gap-ms:150ms` under `html.instant` and nowhere else, and that across every
  shipped stylesheet the only other setters are `framework/arcade.b1.css :root --round-floor-ms
  1800ms` and `--autoplay-gap-ms 450ms`. That test did not run here.
- The outcome is not computed in the payload at all: `round-host.js:229-251` `commit()` awaits
  `host().requestRound(risk, picks, wager)` and passes it through `readPlayback`, and
  SOURCE-NOTICES records that `js/round.js` is not shipped. Speed classes (`createPace`,
  `keno-console.js:144-148`) only toggle `html.turbo` / `html.instant`.
- `const a = await yn()` is awaited inside the loop and the gap sleep happens after it, so a
  second wager cannot be issued while a round is in flight at the structural level.
  NOT VERIFIED: the brief's actual requirement — 100+ rounds with identical outcome, payout and
  balance sequences across Normal / Turbo / Instant, strictly sequential round ids at the 150 ms
  gap, STOP mid-round, a refused round, and shown balance equal to settled balance after every
  round. That is a runtime claim and no run was made.

### Frozen files and build integrity: claims located, nothing recomputed
- `build-presentation.mjs:29-33` `FROZEN_MD5` lists `"js/math.js":
  "cac313964ca6fb7f3f96d89dacccdf9c"` (matches the brief), and :117-123 throws
  `keno frozen file <f> md5 <got>, expected <want>` before any source is read.
- `public/originals/keno/source-manifest.json:3` records the same md5 for `js/math.js`; :580
  records the shipped sha256 `d4eb6acb6f89086252696d214f1e900ba22133c39b9b3471d51acc880c5c7051`.
- `build-presentation.test.ts` exists and the header comment says `KENO_BUILD_OUT` /
  `KENO_DOC_OUT` let the pin test rebuild into a temp folder and diff.
- NOT VERIFIED: every md5 and sha384 in this section is a value I read, not a value I computed.
  The byte-identical rebuild, the SRI match against the shipped bytes, and "the other frozen files
  changed only via manifest-logged anchored edits" are all unchecked.

## 3. Exposure arithmetic — DERIVED from the pinned constants, NOT measured

The brief asked for measured numbers. These are arithmetic on the CSS constants above and must be
re-measured before they go to compliance.

- Instant minimum round period: 500 ms round floor + 150 ms autoplay gap = 650 ms.
- Rounds per minute on Instant: at most 60000 / 650 = 92.3 (a ceiling; real rounds are slower by
  the host round-trip and the ceremony).
- Maximum stake per minute at the top rung (100.00): 92.3 x 100.00 = at most 9,230.77 per minute.
- Normal for comparison: 1800 + 450 = 2250 ms, at most 26.7 rounds/min = 2,666.67 per minute.
  Instant is up to 3.46x the Normal stake rate.
- Time to play the 500-round cap on Instant: 500 x 0.65 s = at least 325 s = 5 min 25 s.
- Staked in one full 500-round run at 100.00 with the loss limit on Off: 50,000, bounded in
  practice only by the balance (the loop breaks on `s.balance < s.wager`).
- Stops that remain with the loss limit on Off (eight, all read from the shipped loop above):
  the planned round count; STOP (`r.stopRequested`, which also cuts the gap); tab hidden (checked
  before each round and on `visibilitychange`); balance below the bet; a refused or unavailable
  round; the stop-on-win multiple; the stop-on-balance checkbox; and a thrown error.
  No wall-clock, session-length or stake-per-period limit exists in this layer.

## 4. Findings

BLOCKER: none proven, and none excluded — the verification did not run.

MAJOR (process, not code): round 7c is unverified. The five execution tasks must be run before
this delta ships. In particular nothing was compared against the 4c84ccb3f build, no rebuild was
diffed, and no hash was recomputed.

MINOR 1 — `keno-console.test.ts:1060-1067` + `keno-console.js:385-420`: the money-scoped float
gate cannot see `commit()` or `range()` because `functionBody` only finds `function <name>(`.
Fix direction: hoist `commit`'s amount handling into a named exported function, or extend the gate
to the `installKenoConsole` body.

MINOR 2 — `keno-console.js:400-409`: after dispatching `swoob:set-wager`, a refusal is reported as
"Change it between rounds" whatever the cause, so a refusal that came from the host's own stake
limits tells the player the wrong thing. It also assumes the host's state event is synchronous.
Fix direction: distinguish the busy / autoplay refusal from a closed-rung refusal.

MINOR 3 — `keno-console.js:33-45` with `input.maxLength = 12`: 8 or more whole digits is rejected
as invalid ("Type an amount like 2.50") instead of clamping to the top rung, while 1,000.00 clamps
to "Highest here is 100.00". Conservative for money, inconsistent as copy.

## 5. What a replacement run must do (the brief's tasks, untouched)

The 15,000-input sweep against the built console with an A/B against 4c84ccb3f; the browser run of
the loss-limit stops on a static copy on port 5512; the 100+ round cross-speed identity and
sequencing run; the md5 / SRI / byte-identical rebuild check; the keno-scoped vitest run plus six
money or stop-rule mutants and a must-kill control; and the measured rounds-per-minute figures.
Reuse `verify-p7b/tt.mjs` (built set-wager listener extractor) and `verify-p7-money/` (clamp
sweep). Start by checking that `echo ok` runs in bash at all.
