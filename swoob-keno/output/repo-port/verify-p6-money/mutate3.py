"""Decisive follow-up mutants.

f2: the AUTHORITATIVE idempotency gate, which lives in SQL (migration 1126, originals_v3_spin_commit
    line 218), not in TypeScript. The four TS replay checks are fast paths; this is the real one.
c2: payout +1 micro everywhere EXCEPT the (1 pick, 1 hit, 1.000000) golden vector, so the
    module-load assertKenoTables still passes and the e2e test has to be the thing that catches it.
a2: drop the post-credit balance assert in writeSpinLedger.
"""

import os
import types

_here = os.path.dirname(os.path.abspath(__file__))
_src = open(os.path.join(_here, "mutate.py"), encoding="utf-8").read()
_src = _src.split("ids = list(MUTANTS)")[0]
mutate = types.ModuleType("mutate")
exec(compile(_src, "mutate.py", "exec"), mutate.__dict__)

MATH = "lib/casino/keno/keno-math.ts"
LEDGER = "lib/originals/session/net-session-store-ledger.server.ts"
# relative to app/platform, so step out to the repo root
SQL = "../../packages/db/drizzle/migrations/1126_originals_v3_spin_commit.sql"

mutate.MUTANTS["f2-sql-idem-gate"] = (
    "the SQL replay gate in originals_v3_spin_commit never fires: the idempotency key is "
    "genuinely ignored on retry",
    [(SQL,
      "  IF EXISTS (SELECT 1 FROM public.originals_net_session_receipt r\n"
      "              WHERE r.lane_id = p_lane AND r.kind = 1 AND r.intent_hash = p_r_intent_hash) THEN\n"
      "    RETURN 'replay';\n  END IF;\n",
      "  IF FALSE THEN   -- MUTANT f2: idempotency key ignored\n    RETURN 'replay';\n  END IF;\n")],
    [mutate.E2E],
)

mutate.MUTANTS["c2-payout-plus-one-evasive"] = (
    "payout +1 micro on every settle except the golden vector, so assertKenoTables still loads",
    [(MATH,
      "\treturn (wagerMicro * kenoMultiplierBps(picks, hits, risk)) / KENO_ONE_X_BPS;\n",
      "\treturn (wagerMicro * kenoMultiplierBps(picks, hits, risk)) / KENO_ONE_X_BPS +\n"
      "\t\t(picks === 1 && hits === 1 && wagerMicro === 1_000_000n ? 0n : 1n);   // MUTANT c2\n")],
    [mutate.E2E, mutate.FLOOR, mutate.KENO_MATH],
)

mutate.MUTANTS["a2-credit-assert-dropped"] = (
    "the post-credit balance assert in writeSpinLedger is removed",
    [(LEDGER,
      "\tif (afterPayout !== afterStake + spin.payoutMicro)\n"
      "\t\tfail(\"the payout credit did not move the ledger by the payout\");\n",
      "\t// MUTANT a2: post-credit balance assert removed\n")],
    [mutate.E2E, mutate.LEDGER_UNIT],
)

for mid in ["f2-sql-idem-gate", "c2-payout-plus-one-evasive", "a2-credit-assert-dropped"]:
    mutate.run(mid)
