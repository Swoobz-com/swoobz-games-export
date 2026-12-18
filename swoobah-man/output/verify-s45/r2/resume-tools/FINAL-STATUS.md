# S45 tool findings closed

2026-09-13. No commit made. Scope: the two interrupted-review tool findings, not full S45 acceptance.

## Final verification

Primary `opus` pass: PASS. Targeted `fable` diff-only second opinion: PASS. The second pass read only the task packet, not the repository or full test suite. The orchestrator independently confirmed the reviewed patch hash:

`895ceae57cd0d1fa239bbfdeaf4c674965f57a234164c3c809dbe7d4b29d86d5`

Primary executed: durable regressions 12/12; independent statistics/compatibility probes 16/16; attempt-ordering/isolation/archive/failure probes 13/13; cache probes 14/14; syntax checks 3/3; both helper self-tests passed. The captured pre-edit helpers failed the original targeted regressions. The historical r2 fixture remained byte-identical and retained its valid PASS* result.

## Changes

- `tools/s45/histogram.mjs`: latest attempt per cell/rep determines status. New failures or incomplete attempts cannot silently expose older success. Previous evidence is archived. Malformed numerical evidence fails closed; absent historical raw-P95 fields retain the validated rounded-P95 fallback. Failed/invalid/incomplete summaries exit nonzero.
- `tools/s45/cache-breakdown.mjs`: size validation requires at least three distinct integer cached-path board squares with correct dimensions and bucket keys. Duplicate, fractional, and uncached samples cannot supply coverage.
- `tools/s45/_resume-tools-regression.mjs`: browser-free regression controls for both defects and numerical compatibility.

## Routing

Project normative routing documents now point to `~/.claude/agents/AGENTS.md` §1 and use opus/sonnet/haiku/fable aliases. The launcher owns model mapping and effort. Fleet environment was confirmed at `http://127.0.0.1:8317`; the launcher supplied medium effort for its primary, coding, and research mappings. No launcher settings or global agent files were changed.

Documentation-only migration diff: `../../../../../model-route-tier-aliases.diff` from this directory. Historical model attribution and backup snapshots were retained.

## Remaining boundaries

No browser or full performance matrix was run in this scope. No game, art, money, or timing threshold was changed by these fixes. Engine HEAD remains 01c3068a; previous uncommitted page/gate/tool changes remain uncommitted.

Secondary review nonblocking notes: live drift sampled after the draw can cause a conservative false size failure near rounding boundaries; NOT_APPLICABLE for genuinely empty caches must remain distinguished from covered size proof; future cast IDs need explicit matrix support. No renderer integration measurement was claimed.

If every persistent filesystem operation fails, the current process fails closed through its in-memory attempt overlay, but a later process cannot recover an attempt that could not be recorded at all.

Resume S45 with the remaining combined tool/browser checks and quiet-machine performance matrix. These two findings are closed; full S45 smoothness and S46 animation approval are not established by this helper verification.
