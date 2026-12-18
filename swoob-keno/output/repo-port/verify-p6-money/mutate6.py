"""f5: the single chokepoint. Every TS replay lookup (committedReceipt, replayByIntentQuery,
the prefetch and the batch) decodes its row through decodeReplayRow. Forcing it to return null
makes EVERY replay-by-intent-hash gate on the live TS path blind at once, including any gate
I have not located by reading. This is the one-point mutant for "the idempotency key is ignored".

Control note: the SQL commit function (migration 1126) is NOT on this path -- it runs only under
ORIGINALS_V3_SQL_COMMIT=1, which the keno e2e never sets. Proven by mut-sql-control-always-stale,
which forced that function to return 'stale' and the suite still passed 6/6.
"""

import os
import types

_here = os.path.dirname(os.path.abspath(__file__))
_src = open(os.path.join(_here, "mutate.py"), encoding="utf-8").read()
_src = _src.split("ids = list(MUTANTS)")[0]
mutate = types.ModuleType("mutate")
exec(compile(_src, "mutate.py", "exec"), mutate.__dict__)

SQLTS = "lib/originals/session/net-session-store-sql.server.ts"

mutate.MUTANTS["f5-replay-decode-blind"] = (
    "decodeReplayRow always returns null: every TS replay-by-intent-hash gate is blind, so the "
    "idempotency key is ignored on retry",
    [(SQLTS,
      "\tif (row === undefined) return null;\n",
      "\tif (true) return null;   // MUTANT f5: every replay lookup is blind\n")],
    [mutate.E2E],
)

# Control that the anchor is on the live path at all: make it throw instead.
mutate.MUTANTS["f5-control-decode-throws"] = (
    "MUST FAIL CONTROL: decodeReplayRow throws. If the suite still passes, decodeReplayRow is "
    "not on the live path and the f5 result is vacuous.",
    [(SQLTS,
      "\tif (row === undefined) return null;\n",
      "\tthrow new Error(\"f5 control: decodeReplayRow reached\");   // CONTROL\n")],
    [mutate.E2E],
)

for mid in ["f5-control-decode-throws", "f5-replay-decode-blind"]:
    mutate.run(mid)
