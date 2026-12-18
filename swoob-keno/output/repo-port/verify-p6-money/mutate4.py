"""The decisive combined idempotency mutant.

f-idem-outer survived because the SQL gate + the two other TS gates still fired.
f-idem-all   survived because the SQL gate (migration 1126 line 218) still fired.
f2-sql-idem-gate survived because the TS fast paths still fired.

f3 removes EVERY replay-by-intent-hash gate on the real ledger spin path at once:
  1 lib/originals/session/net-session-v3-spin.server.ts        pre-admission fast path
  2 lib/originals/session/net-session-v3-spin-commit.server.ts  prefetched one-statement lane read
  3 lib/originals/session/net-session-v3-spin-admission-batch.server.ts  the pipelined batch gate
  4 lib/originals/session/net-session-v3-spin-commit.server.ts  the 'replay' return code of the DB call
  5 packages/db/drizzle/migrations/1126_originals_v3_spin_commit.sql     the authoritative SQL gate
Only then is "the idempotency key is ignored on retry" actually true in the code.
"""

import os
import types

_here = os.path.dirname(os.path.abspath(__file__))
_src = open(os.path.join(_here, "mutate.py"), encoding="utf-8").read()
_src = _src.split("ids = list(MUTANTS)")[0]
mutate = types.ModuleType("mutate")
exec(compile(_src, "mutate.py", "exec"), mutate.__dict__)

SPIN = "lib/originals/session/net-session-v3-spin.server.ts"
COMMIT = "lib/originals/session/net-session-v3-spin-commit.server.ts"
BATCH = "lib/originals/session/net-session-v3-spin-admission-batch.server.ts"
SQL = "../../packages/db/drizzle/migrations/1126_originals_v3_spin_commit.sql"

mutate.MUTANTS["f3-idem-every-gate"] = (
    "every replay-by-intent-hash gate on the ledger spin path is removed (3 TS + the DB "
    "return code + the SQL gate): the idempotency key is genuinely ignored on retry",
    [
        (SPIN,
         "\tif (replay !== null) return format(replay, null);\n",
         "\tif (false && replay !== null) return format(replay, null);   // MUTANT f3/1\n"),
        (COMMIT,
         "\tif (row.replay_wire !== null)\n",
         "\tif (false && row.replay_wire !== null)   // MUTANT f3/2\n"),
        (BATCH,
         "\tif (replay !== null) return { kind: \"replay\", replay };\n",
         "\tif (false && replay !== null) return { kind: \"replay\", replay };   // MUTANT f3/3\n"),
        (COMMIT,
         "\t\t\tif (code === \"replay\") {\n",
         "\t\t\tif (false && code === \"replay\") {   // MUTANT f3/4\n"),
        (SQL,
         "  IF EXISTS (SELECT 1 FROM public.originals_net_session_receipt r\n"
         "              WHERE r.lane_id = p_lane AND r.kind = 1 AND r.intent_hash = p_r_intent_hash) THEN\n"
         "    RETURN 'replay';\n  END IF;\n",
         "  IF FALSE THEN   -- MUTANT f3/5\n    RETURN 'replay';\n  END IF;\n"),
    ],
    [mutate.E2E],
)

mutate.run("f3-idem-every-gate")
