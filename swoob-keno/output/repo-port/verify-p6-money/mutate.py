"""One-at-a-time mutants on the keno settle / ledger money path.

Each mutant: exact anchored replacement in the READ-ONLY worktree, run the named vitest files,
restore with `git checkout -- <file>`, and prove HEAD + `git status --short` before and after.
Usage: python mutate.py <mutant-id|all>
"""

import os
import subprocess
import sys

WT = r"C:\Users\Erstr\swoobz-keno"
PLAT = os.path.join(WT, "app", "platform")
OUT = r"C:\Users\Erstr\OneDrive\Bureaublad\swoobz-games-export\swoobz-games-export\swoob-keno\output\repo-port\verify-p6-money"
HEAD = "874f1504cd0c3056071b4e7c849a0ca040255e8f"
NODE = r"C:\Users\Erstr\tools\node-v24.22.1-win-x64"

E2E = "lib/originals/keno-paid-roundtrip.e2e.test.ts"
FLOOR = "lib/casino/keno/pay-disclosure-floor.test.ts"
LEDGER_UNIT = "lib/originals/session/net-session-v3-ledger-play.e2e.test.ts"
KENO_MATH = "lib/casino/keno/keno-math.test.ts"

LEDGER = "lib/originals/session/net-session-store-ledger.server.ts"
CATALOG = "lib/originals/session/session-v3-game-catalog.server.ts"
ADMISSION = "lib/originals/session/net-session-ledger-admission.ts"
SPIN = "lib/originals/session/net-session-v3-spin.server.ts"
LEASE = "lib/originals/session/net-session-admission-lease.server.ts"
MATH = "lib/casino/keno/keno-math.ts"

# id -> (description, [(file, old, new), ...], [test files])
MUTANTS = {
    "a-skip-credit": (
        "the payout credit row is never written (early return before bet_payout)",
        [(LEDGER,
          "\tif (spin.payoutMicro === 0n) return afterStake;\n",
          "\tif (spin.payoutMicro >= 0n) return afterStake;   // MUTANT a\n")],
        [E2E, LEDGER_UNIT],
    ),
    "b-double-debit": (
        "the stake debit row is written twice; the production assert still sees the first move",
        [(LEDGER,
          "\tif (afterStake !== spin.ledgerBefore - spin.stakeMicro)\n\t\tfail(\"the stake debit did not move the ledger by the stake\");\n",
          "\tawait ledgerRow(tx, spin.laneId, spin.nonce, \"bet\", writer, spin.stakeMicro);   // MUTANT b\n"
          "\tif (afterStake !== spin.ledgerBefore - spin.stakeMicro)\n\t\tfail(\"the stake debit did not move the ledger by the stake\");\n")],
        [E2E, LEDGER_UNIT],
    ),
    "c-payout-plus-one": (
        "every keno settle payout is one micro too high",
        [(MATH,
          "\treturn (wagerMicro * kenoMultiplierBps(picks, hits, risk)) / KENO_ONE_X_BPS;\n",
          "\treturn (wagerMicro * kenoMultiplierBps(picks, hits, risk)) / KENO_ONE_X_BPS + 1n;   // MUTANT c\n")],
        [E2E, FLOOR, KENO_MATH],
    ),
    "d-killswitch-removed": (
        "admitNew no longer consults the REAL_OP_ORIGINALS_KENO kill switch",
        [(CATALOG,
          "\t\tadmitNew: () => {\n\t\t\tif (!isRealOpKenoEnabled())\n\t\t\t\tthrow new Error(\"keno is closed for new wagers\");\n\t\t},\n",
          "\t\tadmitNew: () => {\n\t\t\tif (false && !isRealOpKenoEnabled())\n\t\t\t\tthrow new Error(\"keno is closed for new wagers\");\n\t\t},   // MUTANT d\n")],
        [E2E],
    ),
    "d2-killswitch-inverted": (
        "admitNew refuses when the kill switch is ON and admits when it is OFF",
        [(CATALOG,
          "\t\t\tif (!isRealOpKenoEnabled())\n\t\t\t\tthrow new Error(\"keno is closed for new wagers\");\n",
          "\t\t\tif (isRealOpKenoEnabled())\n\t\t\t\tthrow new Error(\"keno is closed for new wagers\");   // MUTANT d2\n")],
        [E2E],
    ),
    "e-cap-removed": (
        "the non-clamp payout cap verdict no longer refuses; the round is admitted",
        [(ADMISSION,
          "\t\t\treturn snapshot.maxPayoutMicro + additionalRiskMicro > dailyCapMicro\n\t\t\t\t? refused(\"payout_cap_exceeded\")\n\t\t\t\t: { kind: \"admitted\", maxCashPayoutMicro: snapshot.maxPayoutMicro };\n",
          "\t\t\treturn { kind: \"admitted\", maxCashPayoutMicro: snapshot.maxPayoutMicro };   // MUTANT e\n"),
         (ADMISSION,
          "\t\tif (verdict.kind === \"payout_cap_exceeded\")\n\t\t\treturn refused(\"payout_cap_exceeded\");\n",
          "\t\tif (false && verdict.kind === \"payout_cap_exceeded\")\n\t\t\treturn refused(\"payout_cap_exceeded\");   // MUTANT e\n")],
        [E2E],
    ),
    "f-idem-outer": (
        "the pre-admission replay-by-intent-hash check is skipped (outer only)",
        [(SPIN,
          "\tif (replay !== null) return format(replay, null);\n",
          "\tif (false && replay !== null) return format(replay, null);   // MUTANT f-outer\n")],
        [E2E],
    ),
    "f-idem-all": (
        "every replay-by-intent-hash check is skipped: the idempotency key is ignored",
        [(SPIN,
          "\tif (replay !== null) return format(replay, null);\n",
          "\tif (false && replay !== null) return format(replay, null);   // MUTANT f-all\n"),
         (LEASE,
          "\t\t\tif (replay) return replay;\n",
          "\t\t\tif (false && replay) return replay;   // MUTANT f-all\n"),
         (LEASE,
          "\t\t\tif (underLockReplay) return underLockReplay;\n",
          "\t\t\tif (false && underLockReplay) return underLockReplay;   // MUTANT f-all\n")],
        [E2E],
    ),
}


def git(*args):
    r = subprocess.run(["git", "-C", WT, *args], capture_output=True, text=True)
    return r.stdout.strip(), r.returncode


def clean(tag):
    status, _ = git("status", "--short")
    head, _ = git("rev-parse", "HEAD")
    ok = status == "" and head == HEAD
    print(f"  [{tag}] HEAD={head} status=[{status}] {'CLEAN' if ok else '*** DIRTY ***'}")
    return ok


def apply_edits(edits):
    for rel, old, new in edits:
        p = os.path.join(PLAT, rel.replace("/", os.sep))
        with open(p, "r", encoding="utf-8", newline="") as f:
            text = f.read()
        if text.count(old) != 1:
            raise SystemExit(f"ANCHOR NOT UNIQUE ({text.count(old)}) in {rel}:\n{old!r}")
        with open(p, "w", encoding="utf-8", newline="") as f:
            f.write(text.replace(old, new, 1))


def restore(edits):
    for rel, _o, _n in {(e[0], None, None) for e in edits}:
        git("checkout", "--", f"app/platform/{rel}")


def run(mid):
    desc, edits, tests = MUTANTS[mid]
    print(f"\n===== MUTANT {mid}: {desc} =====")
    if not clean("before"):
        raise SystemExit("worktree not clean before the mutant")
    log = os.path.join(OUT, f"mut-{mid}.log")
    try:
        apply_edits(edits)
        diff, _ = git("diff", "--stat")
        print(f"  applied: {diff}")
        env = dict(os.environ)
        env["PATH"] = NODE + os.pathsep + env["PATH"]
        env["ORIGINALS_E2E"] = "1"
        cmd = ["npx.cmd", "vitest", "run", *tests, "--reporter=default",
               "--testTimeout=600000", "--bail=0"]
        r = subprocess.run(cmd, cwd=PLAT, env=env, capture_output=True, text=True,
                           encoding="utf-8", errors="replace",
                           timeout=1500, shell=False)
        body = r.stdout + "\n--- stderr ---\n" + r.stderr
        with open(log, "w", encoding="utf-8") as f:
            f.write(f"MUTANT {mid}: {desc}\nedits: {edits}\ntests: {tests}\nexit {r.returncode}\n\n{body}")
        failed = [ln.strip() for ln in body.splitlines()
                  if ("FAIL" in ln or "×" in ln) and "test" not in ln[:4].lower()]
        tail = [ln for ln in body.splitlines() if "Tests " in ln or "Test Files" in ln]
        print(f"  exit={r.returncode}  {' | '.join(tail)}")
        print(f"  killed={'YES' if r.returncode != 0 else 'NO -- SURVIVED'}")
        for ln in failed[:14]:
            print(f"    {ln}")
    finally:
        restore(edits)
        clean("after")


ids = list(MUTANTS) if sys.argv[1] == "all" else sys.argv[1:]
for mid in ids:
    run(mid)
