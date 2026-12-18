# Run log - verotty - Swoobah env-world M1d delta verify (v7d)

## Task
Independent adversarial delta verifier for fix round M1d of the Swoobah Man env-world engine (js/envworld.js v7d, md5 bec92b17259922372bfab3151071be05; presentation-only canvas layer, no money/RNG). Spec: the M1c second opinion (MAJOR 1 limbo, MINOR 2-5) and the M1c verotty minors m-1, m-2. Eight acceptance lines (no limbo with every load step fault-injected for 1/2/3 zones; caps; per-frame allocations; lantern guard; zoneReach; regression; maker's open items; new code). Dispatched by the orchestrator under Jev decision d-20261107T064313-345dd4. Evidence root: output/env-world-20261001/m1d/verify-verotty/ (VERDICT.md there).

## Outcome
OUTCOME_PLACEHOLDER

## What I did right
- Ran the REAL engine file in a node vm with a mock DOM and private functions exposed (md5 asserted), fault at the entry of every load step for 1/2/3 zones, and ran the same harness on v7c as a must-fail control (v7d 0/264 failures, v7c 105/264). Page runs repeated the named cases with one-shot fault hooks and a v7c page control (limbo reproduced).
- Treated my own first pixel references as suspect: they produced 43 false FAILs, I wrote a second runner with the right references (a dropped zone vs a page where THAT manifest 404s) and then separated an engine residue from a timing artefact with a delayed-404 control and a default-URL reference.
- Every new check came with a control that has to fail (reach on v7c 3/8 not covering, caps on v7c 10 over-cap accepted, lantern drift controls, trace control 1,179 differing steps, frames mutation 0/38).
- Applied the maker's diff to v7c and got the artifact md5, so the delta I reviewed is the whole change.
- Hashes of the artifact and the five guarded files asserted at start and end; only my own server child was touched.

## What I did wrong
- A quoting slip (a quote inside a single-quoted JS string) broke the lantern tool and cost one chain step; I now run `node --check` on every generated tool before queueing it.
- A stale result file from a crashed run started the first regression chain too early and cost two killed chains; waiters should key on a marker line written by the chain itself.
- The chain's `play` step exited 127 with an empty log; I re-ran it rather than reading the empty log as a result.
- Three idle background waiters were reaped by the harness under memory pressure; the detached nohup chains survived. I polled logs instead of restarting waiters.
- The browser (Puppeteer) 169-case matrix was not run on v7d (time); I reported the vm full-load differential and said MISSING.

## Next steps
- Orchestrator: hand v7d on; put m-1 (cap zones.json zones), m-2 (load watchdog or reword the header), m-3 (event-box check needs a manifest box) in the B2 backlog.
- If the browser 169-case matrix is wanted for v7d, run vv-faults.cjs with VVCASES=./vv-cases2.cjs, vv-cases3.cjs, vv-cases4.cjs and compare with vv-cmp.cjs.
