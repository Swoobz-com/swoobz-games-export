"""Prove the probe, then run the union mutant.

sql-control (MUST FAIL): originals_v3_spin_commit always returns 'stale'. If the e2e test still
  passes, the migration file on disk is NOT applied to the test container and every SQL mutant
  result above is vacuous. This control must be KILLED for f2/f3/f4's SQL edit to mean anything.

f4: the UNION of all seven replay-by-intent-hash gates on the ledger spin path:
  1 net-session-v3-spin.server.ts                pre-admission fast path
  2 net-session-v3-spin-commit.server.ts         prefetched one-statement lane read
  3 net-session-v3-spin-admission-batch.server.ts  the pipelined batch gate
  4 net-session-v3-spin-commit.server.ts         the 'replay' return code of the DB call
  5 net-session-admission-lease.server.ts        the pre-lock gate
  6 net-session-admission-lease.server.ts        the under-lock gate
  7 migration 1126 originals_v3_spin_commit.sql  the authoritative SQL gate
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
LEASE = "lib/originals/session/net-session-admission-lease.server.ts"
SQL = "../../packages/db/drizzle/migrations/1126_originals_v3_spin_commit.sql"

SQL_GATE_OLD = (
    "  IF EXISTS (SELECT 1 FROM public.originals_net_session_receipt r\n"
    "              WHERE r.lane_id = p_lane AND r.kind = 1 AND r.intent_hash = p_r_intent_hash) THEN\n"
    "    RETURN 'replay';\n  END IF;\n"
)

mutate.MUTANTS["sql-control-always-stale"] = (
    "MUST FAIL CONTROL: the SQL commit function always returns 'stale'. A pass here means the "
    "migration on disk never reaches the test container and every SQL mutant is vacuous.",
    [(SQL, SQL_GATE_OLD,
      "  IF TRUE THEN   -- SQL CONTROL\n    RETURN 'stale';\n  END IF;\n")],
    [mutate.E2E],
)

mutate.MUTANTS["f4-idem-all-seven-gates"] = (
    "the UNION of all seven replay-by-intent-hash gates is removed: the idempotency key is "
    "ignored on retry everywhere it is checked",
    [
        (SPIN,
         "\tif (replay !== null) return format(replay, null);\n",
         "\tif (false && replay !== null) return format(replay, null);   // MUTANT f4/1\n"),
        (COMMIT,
         "\tif (row.replay_wire !== null)\n",
         "\tif (false && row.replay_wire !== null)   // MUTANT f4/2\n"),
        (BATCH,
         "\tif (replay !== null) return { kind: \"replay\", replay };\n",
         "\tif (false && replay !== null) return { kind: \"replay\", replay };   // MUTANT f4/3\n"),
        (COMMIT,
         "\t\t\tif (code === \"replay\") {\n",
         "\t\t\tif (false && code === \"replay\") {   // MUTANT f4/4\n"),
        (LEASE,
         "\t\t\tif (replay) return replay;\n",
         "\t\t\tif (false && replay) return replay;   // MUTANT f4/5\n"),
        (LEASE,
         "\t\t\tif (underLockReplay) return underLockReplay;\n",
         "\t\t\tif (false && underLockReplay) return underLockReplay;   // MUTANT f4/6\n"),
        (SQL, SQL_GATE_OLD,
         "  IF FALSE THEN   -- MUTANT f4/7\n    RETURN 'replay';\n  END IF;\n"),
    ],
    [mutate.E2E],
)

for mid in ["sql-control-always-stale", "f4-idem-all-seven-gates"]:
    mutate.run(mid)
