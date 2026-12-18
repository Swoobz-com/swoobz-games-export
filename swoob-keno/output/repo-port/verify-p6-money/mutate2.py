"""Follow-up mutants: variants that EVADE the module-load self-checks, so the new e2e test
is the only thing that can catch them. Reuses mutate.py's harness."""

import os
import types

# Load mutate.py WITHOUT running its CLI tail (it may still be running as a process).
_src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "mutate.py"),
            encoding="utf-8").read()
_src = _src.split("ids = list(MUTANTS)")[0]
mutate = types.ModuleType("mutate")
mutate.__dict__["__file__"] = "mutate.py"
exec(compile(_src, "mutate.py", "exec"), mutate.__dict__)

MATH = "lib/casino/keno/keno-math.ts"
LEDGER = "lib/originals/session/net-session-store-ledger.server.ts"

mutate.MUTANTS["c2-payout-plus-one-evasive"] = (
    "payout +1 micro on every settle EXCEPT the (1 pick, 1 hit, 1.000000) golden vector, "
    "so assertKenoTables still loads",
    [(MATH,
      "\treturn (wagerMicro * kenoMultiplierBps(picks, hits, risk)) / KENO_ONE_X_BPS;\n",
      "\treturn (wagerMicro * kenoMultiplierBps(picks, hits, risk)) / KENO_ONE_X_BPS +\n"
      "\t\t(picks === 1 && hits === 1 && wagerMicro === 1_000_000n ? 0n : 1n);   // MUTANT c2\n")],
    [mutate.E2E, mutate.FLOOR, mutate.KENO_MATH],
)

mutate.MUTANTS["a2-credit-one-short"] = (
    "the payout credit is written but the post-credit balance assert is dropped, "
    "so a short credit would pass production",
    [(LEDGER,
      "\tif (afterPayout !== afterStake + spin.payoutMicro)\n\t\tfail(\"the payout credit did not move the ledger by the payout\");\n",
      "\t// MUTANT a2: post-credit balance assert removed\n")],
    [mutate.E2E, mutate.LEDGER_UNIT],
)

for mid in ["c2-payout-plus-one-evasive", "a2-credit-one-short"]:
    mutate.run(mid)
