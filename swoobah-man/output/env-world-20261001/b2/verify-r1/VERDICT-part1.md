# VERDICT B2 (zone 2 of the Swoobah Man env world) - verify-r1

Verifier: Verotty (Sonnet 5.5, independent of the Opus makers). Round 1. Date 2026-11-11.
Artifact: worktree `C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man/` (branch env-world-20261001, HEAD 08f733dc), uncommitted B2.
Spec: the maker claims in `ENV/b2/BUILD-LOG-B2.md` section "Run 2", the B2 backlog in `ENV/routing/RUN-LOG.md`, and the three user rulings of 2026-11-11.
All evidence is under `ENV/b2/verify-r1/` (ENV = `C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/env-world-20261001/`).

## Hashes (re-hashed at the start and at the end; nothing changed)

| file | start | end | brief |
|---|---|---|---|
| js/envworld.js | 911f7ebefd7b63cda3cc7d25c8380ce9 | END_ENVWORLD | 911f7ebe |
| assets/env-world/zone2/manifest.json | 60fa426468abc73916a757977eaee56e | END_Z2MAN | 60fa4264 |
| assets/env-world/zones.json | f523e1e9833c5d9968d4e03c6b529d2a | END_ZONES | f523e1e9 |
| assets/env-world/zone1/manifest.json (protected) | 6af6c764b7756425c3d61658e6613825 | END_Z1MAN | 6af6c764 |
| boardxl.html (protected) | 486401e381ed40fe113b5cbfd25e686e | END_HTML | 486401e3 |
| js/boardxl.js (protected) | a22e946b82a50fdab16510217fd0b4f9 | END_BOARDXL | a22e946b |
| js/xlplay.js (protected) | 546b89d6c02bd12c95f62058bf3257a5 | END_XLPLAY | 546b89d6 |

## Method and tools (all copies live in `ENV/b2/verify-r1/tools/`, nothing was run from or written to the worktree)

- Own server `node serve.mjs 5486` (PID in `server.pid`), killed at the end by PID. A second read-only server `tools/hangserve.mjs` (ports 5487/5488, own PIDs) holds chosen URLs open for the stall tests.
- Own harness lib `tools/vlib.cjs` (copy of the maker lib, repointed: port, output folder, baselines from `git show` - v6 envworld md5 9ddd9ab0 and v6 zone-1 manifest md5 3b9dc673, identical to the maker snapshot).
- Comparator `tools/cmplib.cjs` classifies every differing pixel as inside zone 2 box+2 canvas px, in the reach ring, or outside the reach, and counts levels (max over R,G,B,A).
- Pins: 54 (desktop) / 41 (phone) env-clock pins, the maker list plus 16 of my own (odd times 777 ... 99999).
- Must-fail controls are in COPIES only (interception serves a mutated engine/manifest; the worktree file is never touched): HALO_ALPHA 0.25 -> 0.26 on v6 (M) and on the B2 engine (MB), laneAlpha 1.0, manifest without the poly, inverted fault expectations plus an injected prototype pollution.
