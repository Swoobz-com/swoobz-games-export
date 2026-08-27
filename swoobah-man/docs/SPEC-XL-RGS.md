# SPEC-XL-RGS — the server-seed split

**Status: CONTRACT. Written 2026-08-28 by the orchestrator, before any implementation existed.**
This document is the authority. `_qa-xl-rgs.mjs` transcribes its expectations from **this text, by
hand** — never off `rgs.mjs` or `js/xlnet.js`. If the implementation and this file disagree, the
implementation is wrong. Changing behaviour means changing this file **first**, in its own commit,
with a reason.

Companion to `docs/SPEC-XL-ROUND.md`, which remains the contract for the round itself. Nothing here
changes the money, the ladder, the step, the tik, the Buster rate, the rope, or the draw order.
**This document is only about WHERE THE SECRET LIVES.**

---

## 1 · The defect this closes, measured

Security finding 2 (audit 2026-08-27, recorded in HANDOFF SESSION 25 §5). The server seed was minted
**in the browser** — `js/xlround.js:679`, `commit()` calling
`crypto.getRandomValues(new Uint8Array(SEED_BYTES))` in the page. That function is patchable by any
extension, userscript or devtools paste.

Because `prfInput`, `drawFromDigest`, `ropeCellForDraw`, `SwoobahXL.runupDeathDot` and
`SwoobahXL.outcomeFor` are all public, capturing the seed inverts the whole tape. Measured against
the real build: **120/120 run-up survivals predicted, 7/7 exact death dots, 119/119 rope cells**, and
a ride-to-one-dot-before-the-bust policy returned **attacker RTP 227.27%** against a house 96.00%.

Every defence session 22b built is intact and none of it matters, because none of it was the
problem. **The secret lived where the adversary lives.** No scheduling trick fixes that — not minting
late, not revealing per dot, not a hash chain. Only moving the secret does.

## 2 · The trust boundary

```
   BROWSER  (adversary-controlled: every byte, every function, every timer)
     · mints the CLIENT seed                          <- correct, and required
     · renders, animates, accepts input
     · knows: the commitment, its own client seed, and the result of every dot
              it has ALREADY eaten
     · never knows: the server seed, any future draw, the death dot
  ─────────────────────────────────────────────────────────────────────────────
   SERVER   (authority)
     · mints the SERVER seed with a server CSPRNG
     · owns the round state and resolves every step
     · reveals the server seed at settle, and not one instant earlier
```

The round module `js/xlround.js` is **unchanged and runs on the server**. It already accepts an
injected seed — `commitWithSeed(s, seedBytes, clientSeed)` at `js/xlround.js:659`, and its sync twin
— and it already keeps the seed in a `WeakMap` that a page cannot reach. The split is therefore a
**relocation, not a rewrite**: no money code moves.

## 3 · Why the order of the two seeds is not negotiable

The PRF is `u(i) = SHA-256( serverSeed(32) ‖ clientSeed(8) ‖ tag ‖ i )` — see `js/xlround.js:57`.
Both halves feed every draw.

- If the **client** picked last and the **server** picked first, the server cannot aim: it is
  committed before it sees the client's contribution.
- If the **server** picked last, it could grind serverSeed candidates against the known clientSeed
  until it found one whose death dot suited the house. This is exactly the risk `js/xlround.js:28`
  already names.

Therefore the exchange is **two requests, in this order, always**:

1. `open` — the server mints the seed and publishes **only** `SHA-256(serverSeed)`.
2. `commit` — the client sends its own seed, and the wager.

A single-request commit that carries both is **non-conforming even if it behaves identically today**,
because it removes the property, not merely the symptom.

## 4 · The protocol

All bodies are JSON. The session is carried in an `X-Swoobah-Session` header. All money is lamports
as decimal strings (BigInt does not survive JSON).

### `POST /rgs/session` → `{ sessionId, balanceLamports }`
Opens a session at the module's `INITIAL_BALANCE`. `sessionId` is 32 bytes of server CSPRNG, hex.

### `POST /rgs/open` → `{ roundNonce, serverSeedHashHex }`
- Mints `serverSeed = server CSPRNG(SEED_BYTES)`; stores it privately against `roundNonce`.
- Returns the **full 64-hex** SHA-256. A truncated commitment is non-conforming (the legacy page
  truncated to 128 bits; see `legacy-warden.html`).
- Refuses with `409` if a round is already live on this session.
- `roundNonce` is 32 bytes of server CSPRNG, hex, and is **single-use**.

### `POST /rgs/commit` `{ roundNonce, wagerLamports, clientSeedHex }` → round view
- Refuses `409` if the nonce is unknown, already spent, or belongs to another session.
- Uses the client's bytes **verbatim**; validates only the length (`CLIENT_SEED_BYTES`). The server
  may not substitute, re-roll, or "improve" them. An all-zero client seed is a legal client choice.
- Calls the module's seeded commit with (storedServerSeed, clientSeed).
- Response is a **round view** (§5) with `audit.serverSeedHex === null`.

### `POST /rgs/eat` → round view · `POST /rgs/pellet` → round view
### `POST /rgs/grab` → round view · `POST /rgs/forfeit` → round view
One step each. The server resolves it and returns what the browser needs to **render that step and
nothing more**. If the step settles the round, the view carries the outcome and the revealed seed.

### `GET /rgs/verify/:roundId` → `{ serverSeedHex, clientSeedHex, serverSeedHashHex, steps: [...] }`
Only for **settled** rounds. `404` while live.

## 5 · The round view — what a response may contain

May contain: `phase`, `balanceLamports`, `wagerLamports`, `dotsEaten`, `pelletsEaten`,
`pelletsEatenThisBoard`, `runupRung`, `rung`, `boardsCleared`, `dotsLeftOnBoard`,
`pelletsLeftOnBoard`, `rope`, `fakeBusts`, `lastFakeBustDot`, `history`, `outcome`, the events
emitted by the step just taken, and `audit` = `{ serverSeedHashHex, clientSeedHex, serverSeedHex }`.

**`audit.serverSeedHex` is `null` for the whole of the round and is written only by settle.**

**MUST NOT contain, while `phase !== 'settled'`:**
- the server seed, in any encoding, whole or partial, in any field, header, cookie, or error text;
- the sealed death dot, or any bound on it;
- any un-consumed draw, tape value, or tape cursor position that leads to one;
- **any statement about a dot the player has not yet eaten.**

## 6 · THE RULE THAT IS EASIEST TO BREAK BY BEING HELPFUL — no look-ahead

**The server must never answer a question about a step the player has not taken.** Not "you are safe
for 10 more dots", not a batch of pre-resolved dots for latency, not an optimistic prefetch of dot
N+1 while dot N animates.

This is worth spelling out because the *reason* to break it is good: one round-trip per dot is slow,
and a player walks a dot roughly every 140 ms. It is still forbidden. If the browser learns that dot
N+1 is fatal while the player is still on dot N, **the player can simply steer away and never eat
it** — a strictly-better-than-house policy, which is the whole class of defect this document exists
to close.

The permitted latency treatment is **optimistic rendering, not optimistic resolution**: the browser
may animate the walk before the answer arrives, and must reconcile when it does. It may hold at most
**zero** unresolved dots ahead of the player's committed input.

## 7 · What the client may verify, and when

At settle the client receives `serverSeedHex`. It can then, entirely offline:

1. check `SHA-256(serverSeed) === serverSeedHashHex` it was given at `open`, **before** it sent its
   own seed;
2. rebuild all four tapes from `(serverSeed, clientSeed)` using the public `prfInput` /
   `drawFromDigest`, and confirm **every step the server reported** — the death dot, each climb, each
   cut, each Buster, the rope cell — falls out of that tape.

If (1) holds, the server was committed before it saw the client's half. If (2) holds, the server
reported the tape it was committed to. Together they are the fairness proof, and neither requires
trusting the operator.

## 8 · DEMO mode stays, and must say so

`boardxl.html` keeps the in-page module path so the game still opens by double-click with no server.
That path **is** the one finding 2 broke, so when it is active the page must say, visibly and
unambiguously, that it is a demo and not fair-play-verifiable. A silent local fallback is
non-conforming: it turns the fix into a setting.

## 9 · ACCEPTANCE — what `_qa-xl-rgs.mjs` must prove, each with a must-fail control

| id | assertion | the control that must turn it red |
|---|---|---|
| S1 | no response body, header or error text yields the server seed while the round is live — proven by a **depth-walk of every response of a whole round**, not a field check | a server that echoes the seed into any pre-settle field |
| S2 | `open` publishes a full 64-hex commitment **before** any client seed is accepted; a commit whose nonce was never opened is refused | a server that mints its seed inside `commit`, after seeing the client seed |
| S3 | the client's seed bytes are used **verbatim** | a server that substitutes its own client seed |
| S4 | a `roundNonce` seals at most one round | a server that lets one nonce commit twice |
| S5 | **THE ATTACK REPLAY.** The finding-2 attack, re-run against the RGS path: patch `crypto.getRandomValues` in the page to a constant, play real rounds, and try to predict the death dot from everything the page can see. Prediction accuracy must be **at chance**, and the attacker's realised RTP must sit at the house number — against the 227.27% the same attack scored on the local path | *n/a — this is the finding itself. It must be shown FAILING here and still SUCCEEDING on the local module path in the same run, or the comparison proves nothing* |
| S6 | no look-ahead: the server refuses to resolve a step the player has not taken, and no response describes an un-eaten dot | a server with a one-dot prefetch endpoint |
| S7 | at settle the seed is revealed and `SHA-256(seed)` matches the commitment published at `open` | a server that reveals a seed that does not hash to its commitment |
| S8 | the revealed seed **reproduces every step the server reported**, recomputed from the public PRF | a server that reports one tape and reveals a different seed |
| S9 | DEMO mode is labelled when the local path is active | a page that falls back to local silently |

**S5 is the assertion that matters.** The others describe the shape of the fix; S5 measures whether
the fix WORKS, against the same attack that measured the hole. A green S1–S4/S6–S9 with no S5 is a
gate that has verified an architecture, not a defence.

Note for whoever writes S5: the attack must be run in a **real browser**, because that is where the
adversary lives, and the local-path arm must be run in the same session so the two numbers are
comparable. HANDOFF SESSION 25 §7: *"a leak audit must ATTACK in a real browser, not read code."*

## 10 · Explicitly OUT of scope

Persistence, real accounts, TLS, rate-limiting, multi-node sessions, and the on-chain settlement
surface. Those are RGS-productisation, not the seed split. The on-chain rule from SESSION 25 §5
still stands and still governs whatever settlement layer arrives later: *before settle the only
outcome-related datum that may be public is the HASH.*
