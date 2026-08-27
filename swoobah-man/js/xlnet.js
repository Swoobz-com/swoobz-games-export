/* Swoobah Man XL — THE NET ROUND. window.SwoobahXLNet
 *
 * The browser half of the seed split. docs/SPEC-XL-RGS.md is the contract; this
 * file is the client side of §4, and it owns §7 — the verification a player can
 * run entirely offline once the round is over.
 *
 * ── WHAT THIS FILE MAY KNOW, AND WHAT IT MUST NOT ───────────────────────────
 *
 * This code runs where the adversary lives. Every byte of it is patchable by an
 * extension, a userscript or a devtools paste, so nothing here is trusted with
 * anything. It mints the CLIENT seed — that is correct and required (§3) — and
 * it never mints, receives, guesses or expects a SERVER seed until the round is
 * settled and the server reveals one. There is no code path in this file that
 * produces 32 random bytes for the server's half, and there is no field it will
 * read one out of before settle.
 *
 * The comparison worth keeping in view: the defect this replaces was
 * `js/xlround.js` calling `crypto.getRandomValues` for the SERVER seed inside
 * the page. Patch that one function and the whole tape inverts — 120/120 run-up
 * survivals predicted, attacker RTP 227.27%. Patch `mintClientSeed()` below to
 * a constant and you learn nothing, because the other half of every draw is on
 * a machine you do not own. That is the entire fix, and it is why the client
 * seed being minted here is a feature rather than the same bug twice.
 *
 * ── §3 · THE ORDER OF THE TWO SEEDS IS NOT NEGOTIABLE ───────────────────────
 *
 *   open()    the server mints and publishes SHA-256(serverSeed). The client
 *             seed does not exist yet.
 *   commit()  the client mints its seed AND ONLY THEN sends it, with the wager.
 *
 * `commit()` refuses to run without a commitment in hand, and `mintClientSeed()`
 * is called inside `commit()` rather than at load or at `open()`, so the bytes
 * cannot exist before the server is committed even by accident. A single
 * request carrying both halves would behave identically today and would delete
 * the property, so it is non-conforming even then.
 *
 * ── §6 · NO LOOK-AHEAD, ON THIS SIDE TOO ────────────────────────────────────
 *
 * One step per request, and the client asks for a step only when the player has
 * already committed to it. There is no prefetch of dot N+1 while dot N
 * animates, no speculative eat, no queue. The permitted latency treatment is
 * optimistic RENDERING — the page may animate the walk before the answer lands
 * and reconcile when it does — which is a decision for the render layer and not
 * something this file can do on its behalf.
 *
 * ── §7 · WHAT A PLAYER CAN PROVE, AND WHEN ──────────────────────────────────
 *
 * At settle the server reveals the seed. `verify()` then checks, with no
 * network beyond fetching the round record and no trust in the operator at all:
 *
 *   1 SHA-256(revealedSeed) === the commitment received at OPEN — the copy this
 *     file kept, not the copy the server sends back with the reveal. A server
 *     that changes its story is caught by `commitment-matches-open`.
 *   2 the client seed came back verbatim.
 *   3 all four tapes rebuild from (serverSeed, clientSeed) through the PUBLIC
 *     `prfInput` / `drawFromDigest`, and every step the server reported — the
 *     death dot, each climb, each cut, each Buster, the rope cell, the payout —
 *     falls out of them.
 *
 * (3) is a REIMPLEMENTATION of the round's rules, on purpose. A verifier that
 * called the operator's own state machine to check the operator's own report
 * would be the module reporting on itself — the exact defect shape this repo
 * has shipped before (a gate reading the outcome record instead of the ledger).
 * The rules below are re-derived from the published constants on
 * `window.SwoobahXL` and `window.SwoobahXLRound`, so a drift between them and
 * `js/xlround.js` shows up as a FAILED verification rather than a silent pass.
 */
(function (root) {
  'use strict';

  var CFG = {
    base: '',                 // '' means same origin
    fetch: null,              // injectable, for a gate
    crypto: null,             // injectable, for a gate
  };

  function theFetch() {
    var f = CFG.fetch || (root && root.fetch) || (typeof fetch !== 'undefined' ? fetch : null);
    if (!f) throw new Error('swoobah-xlnet: no fetch available');
    return f;
  }
  function theCrypto() {
    var c = CFG.crypto || (root && root.crypto) || (typeof crypto !== 'undefined' ? crypto : null);
    if (!c || !c.subtle || !c.getRandomValues) throw new Error('swoobah-xlnet: no WebCrypto available');
    return c;
  }
  /* The round module is loaded beside this one and its PUBLIC surface is all a
   * verifier needs: prfInput, drawFromDigest, ropeCellForDraw, the tags, the
   * board constants. Nothing private is reached for, and nothing would be
   * reachable if it were — the browser guards are exactly what stop that. */
  function theRound() {
    var R = (root && root.SwoobahXLRound) || null;
    if (!R) throw new Error('swoobah-xlnet: js/xlround.js must load first');
    return R;
  }
  function theMath() {
    var X = (root && root.SwoobahXL) || null;
    if (!X) throw new Error('swoobah-xlnet: js/xlmath.js must load first');
    return X;
  }

  var CLIENT_SEED_BYTES = 8;    // fixed-width, always present — js/xlround.js:227

  /* ── THE LIVE ROUND, AS THIS SIDE SAW IT ─────────────────────────────────
   *
   * `commitmentHex` is kept SEPARATELY from anything the server later sends,
   * because §7.1's whole point is comparing the reveal against what was
   * published BEFORE the client seed existed. Reading the commitment back out
   * of the settle response would make the check circular. */
  var NET = {
    sessionId: null,
    balanceLamports: null,
    roundNonce: null,
    commitmentHex: null,       // SHA-256(serverSeed), as received at OPEN
    clientSeedHex: null,       // what THIS file minted and sent
    wagerLamports: null,
    lastView: null,
    liveSteps: [],             // this side's own log of every step it asked for
  };

  /* ── bytes ─────────────────────────────────────────────────────────────── */

  function toHex(bytes) {
    var s = '';
    for (var i = 0; i < bytes.length; i++) s += bytes[i].toString(16).padStart(2, '0');
    return s;
  }
  function fromHex(s, wantBytes) {
    if (typeof s !== 'string' || !/^[0-9a-fA-F]*$/.test(s) || (s.length % 2) !== 0) {
      throw new Error('swoobah-xlnet: not hex');
    }
    if (wantBytes !== undefined && s.length !== wantBytes * 2) {
      throw new Error('swoobah-xlnet: expected ' + wantBytes + ' bytes of hex, got ' + (s.length / 2));
    }
    var out = new Uint8Array(s.length / 2);
    for (var i = 0; i < out.length; i++) out[i] = parseInt(s.substr(i * 2, 2), 16);
    return out;
  }

  async function sha256(bytes) {
    var d = await theCrypto().subtle.digest('SHA-256', bytes);
    return new Uint8Array(d);
  }

  /** THE CLIENT SEED. Minted here, in the browser, on purpose — §3. It is the
   *  half the operator must not know when it publishes its commitment. */
  function mintClientSeed() {
    return theCrypto().getRandomValues(new Uint8Array(CLIENT_SEED_BYTES));
  }

  /* ── transport ─────────────────────────────────────────────────────────── */

  async function call(method, path, body, needSession) {
    var headers = {};
    if (needSession) {
      if (!NET.sessionId) throw new Error('swoobah-xlnet: no session — call session() first');
      headers['X-Swoobah-Session'] = NET.sessionId;
    }
    var init = { method: method, headers: headers };
    if (body !== undefined && body !== null) {
      headers['Content-Type'] = 'application/json';
      init.body = JSON.stringify(body);
    }
    var res = await theFetch()(CFG.base + path, init);
    var text = await res.text();
    var json = null;
    try { json = text ? JSON.parse(text) : null; } catch (e) { json = null; }
    if (!res.ok) {
      var err = new Error('swoobah-xlnet: ' + method + ' ' + path + ' -> ' + res.status +
                          ((json && json.error) ? ' (' + json.error + ')' : ''));
      err.status = res.status;
      err.body = json;
      throw err;
    }
    return json;
  }

  /* ── §4 · THE ROUND API, ASYNC ─────────────────────────────────────────── */

  /** POST /rgs/session. Opens a session at the module's INITIAL_BALANCE. */
  async function session() {
    var r = await call('POST', '/rgs/session', null, false);
    NET.sessionId = r.sessionId;
    NET.balanceLamports = r.balanceLamports;
    NET.roundNonce = null; NET.commitmentHex = null; NET.clientSeedHex = null;
    NET.lastView = null; NET.liveSteps = [];
    return r;
  }

  /**
   * POST /rgs/open. The server mints its seed and publishes ONLY the hash.
   * 409 if a round is already live on this session — that refusal is part of
   * the contract and is left to the caller to see, not swallowed.
   */
  async function open() {
    var r = await call('POST', '/rgs/open', null, true);
    if (typeof r.serverSeedHashHex !== 'string' || !/^[0-9a-f]{64}$/.test(r.serverSeedHashHex)) {
      /* A TRUNCATED COMMITMENT IS NOT A COMMITMENT. `legacy-warden.html` cut it
       * to 128 bits; 64 hex or the client does not play. */
      throw new Error('swoobah-xlnet: the commitment is not a full 64-hex SHA-256');
    }
    NET.roundNonce = r.roundNonce;
    NET.commitmentHex = r.serverSeedHashHex;
    NET.clientSeedHex = null;
    NET.liveSteps = [];
    NET.lastView = null;
    return r;
  }

  /**
   * POST /rgs/commit. THE CLIENT SEED IS MINTED HERE — after the commitment is
   * in hand, never before. `clientSeedHex` may be supplied to override it (a
   * gate needs to pin it; an all-zero seed is a legal player choice and the
   * server must take it verbatim).
   */
  async function commit(opts) {
    opts = opts || {};
    if (!NET.roundNonce || !NET.commitmentHex) throw new Error('swoobah-xlnet: call open() first');
    var csHex = opts.clientSeedHex
      ? toHex(fromHex(String(opts.clientSeedHex), CLIENT_SEED_BYTES))
      : toHex(mintClientSeed());
    var wager = opts.wagerLamports === undefined || opts.wagerLamports === null
      ? null : String(opts.wagerLamports);
    if (wager === null || !/^[0-9]{1,20}$/.test(wager)) {
      throw new Error('swoobah-xlnet: wagerLamports must be a decimal integer string');
    }
    var view = await call('POST', '/rgs/commit', {
      roundNonce: NET.roundNonce, wagerLamports: wager, clientSeedHex: csHex,
    }, true);
    NET.clientSeedHex = csHex;
    NET.wagerLamports = wager;
    return record('commit', view);
  }

  /* ONE STEP PER CALL — §6. Nothing below batches, queues or speculates. */
  async function eat() { return record('eat', await call('POST', '/rgs/eat', null, true)); }
  async function pellet() { return record('pellet', await call('POST', '/rgs/pellet', null, true)); }
  async function grab() { return record('grab', await call('POST', '/rgs/grab', null, true)); }
  async function forfeit() { return record('forfeit', await call('POST', '/rgs/forfeit', null, true)); }

  /** This side's own log of what it was told, step by step. `verify()` compares
   *  it against the server's verify record, so a server that reports one tape
   *  live and a different one afterwards is caught by the difference. */
  function record(action, view) {
    NET.lastView = view;
    NET.liveSteps.push({
      action: action,
      phase: view.phase,
      dotsEaten: view.dotsEaten,
      runupRung: view.runupRung,
      rung: view.rung,
      boardsCleared: view.boardsCleared,
      dotsLeftOnBoard: view.dotsLeftOnBoard,
      events: (view.events || []).map(function (e) { return e.type; }),
      auditServerSeedHex: view.audit ? view.audit.serverSeedHex : null,
    });
    return view;
  }

  /* ── §7 · THE VERIFICATION ─────────────────────────────────────────────── */

  /** Derive `count` draws of one stream, through the PUBLIC PRF. */
  async function drawsOf(seed, cs, tag, count) {
    var R = theRound();
    var out = new Array(count);
    var CHUNK = 256;
    for (var base = 0; base < count; base += CHUNK) {
      var n = Math.min(CHUNK, count - base);
      var jobs = [];
      for (var k = 1; k <= n; k++) {
        jobs.push(theCrypto().subtle.digest('SHA-256', R.prfInput(seed, cs, tag, base + k)));
      }
      var ds = await Promise.all(jobs);
      for (var j = 0; j < n; j++) out[base + j] = R.drawFromDigest(new Uint8Array(ds[j]));
    }
    return out;
  }

  function busterSig(step) {
    var out = [];
    var evts = step.events || [];
    for (var i = 0; i < evts.length; i++) {
      if (evts[i].type === 'buster') out.push([evts[i].dot, !!evts[i].fake]);
    }
    return out;
  }
  function ropeDropSig(step) {
    var evts = step.events || [];
    for (var i = 0; i < evts.length; i++) {
      if (evts[i].type === 'rope-drop') return evts[i].cell;
    }
    return null;
  }
  function same(a, b) { return JSON.stringify(a) === JSON.stringify(b); }

  /**
   * REBUILD THE ROUND FROM THE TWO SEEDS AND CHECK IT AGAINST WHAT THE SERVER
   * SAID. The rules below mirror `js/xlround.js`'s `eatDotRunup` / `eatDotGame`
   * / `settle` in order, including the two places that decide a counter:
   *
   *   · a sealed run-up death consumes NO dot draw — it fires before the draw,
   *     which is why the death dot has to be checked against the seal and not
   *     against the dot stream;
   *   · a bust and a cap consume NO fake draw — both return before the scare.
   *
   * Get either wrong and every subsequent draw is off by one, which is exactly
   * the kind of silent drift this check is for.
   */
  async function replay(serverSeedHex, clientSeedHex, steps) {
    var R = theRound(), X = theMath();
    var seed = fromHex(serverSeedHex, R.SEED_BYTES);
    var cs = fromHex(clientSeedHex, CLIENT_SEED_BYTES);
    var U = X.U_DEN;

    var sealD = await drawsOf(seed, cs, R.TAG_SEAL, 2);
    var ropeD = await drawsOf(seed, cs, R.TAG_ROPE, 1);
    var survives = X.runupSurvives(BigInt(sealD[0]));
    var deathDot = X.runupDeathDot(BigInt(sealD[1]));
    var ropeCell = R.ropeCellForDraw(BigInt(ropeD[0]));

    var eats = 0, fakesOn = true, wager = 0n;
    for (var q = 0; q < steps.length; q++) {
      if (steps[q].action === 'eat') eats++;
      if (steps[q].fakeBusts === false) fakesOn = false;
      if (steps[q].wagerLamports !== undefined) wager = BigInt(steps[q].wagerLamports);
    }
    var dotD = eats ? await drawsOf(seed, cs, R.TAG_DOT, eats) : [];
    var fakeD = (eats && fakesOn) ? await drawsOf(seed, cs, R.TAG_FAKE, eats) : [];

    var st = {
      phase: 'runup', dotsEaten: 0, runupRung: 0, rung: 0, boardsCleared: 0,
      dotsLeftOnBoard: R.BOARD_DOTS, pelletsLeftOnBoard: R.BOARD_POWER,
      pelletsEaten: 0, ropeDropped: false,
    };
    var dotI = 0, fakeI = 0;
    var settled = null;
    var mine = [];

    function settle(won, capped, forfeited) {
      var mul = won ? X.multiplierBps(st.rung) : 0n;
      settled = {
        won: won, rung: st.rung, runupRung: st.runupRung, dotsEaten: st.dotsEaten,
        boardsCleared: st.boardsCleared, cappedOut: !!capped, forfeited: !!forfeited,
        multiplierBps: mul.toString(),
        payoutLamports: X.settleLamports(wager, mul).toString(),
      };
      st.phase = 'settled';
    }
    function refillIfCleared() {
      if (st.dotsLeftOnBoard > 0) return;
      st.boardsCleared += 1;
      st.dotsLeftOnBoard = R.BOARD_DOTS;
      st.pelletsLeftOnBoard = R.BOARD_POWER;
    }
    function maybeFake(busters) {
      if (!fakesOn) return;
      var u = BigInt(fakeD[fakeI++]);
      if (u * R.FAKE_BUST_DEN < R.FAKE_BUST_NUM * U) busters.push([st.dotsEaten, true]);
    }

    for (var i = 0; i < steps.length; i++) {
      var s = steps[i];
      var verb = null, busters = [], ropeDrop = null;

      if (s.action === 'commit') {
        verb = 'commit';
      } else if (s.verb === 'stall') {
        /* Nothing was consumed and no counter moved — js/xlround.js fails
         * closed before it touches the dot. A stall is a no-op to replay. */
        verb = 'stall';
      } else if (s.action === 'eat') {
        if (st.phase !== 'runup' && st.phase !== 'game') {
          verb = 'ignored';
        } else {
          st.dotsEaten += 1;
          st.dotsLeftOnBoard -= 1;
          if (st.phase === 'runup') {
            if (!survives && st.dotsEaten === deathDot) {
              settle(false, false, false);
              busters.push([st.dotsEaten, false]);
              verb = 'bust';
            } else {
              var u = BigInt(dotD[dotI++]);
              if (u * X.RUNUP_GHOST_DEN < X.RUNUP_GHOST_NUM * U) {
                st.runupRung = X.runupCutTarget(st.runupRung);
                verb = 'runup-tik';
              } else {
                st.runupRung = Math.min(st.runupRung + 1, X.RUNUP_RUNGS);
                verb = 'runup-climb';
              }
              if (st.dotsEaten === X.ROPE_DROP_DOT) {
                st.ropeDropped = true;
                ropeDrop = [ropeCell[0], ropeCell[1]];
              }
              if (st.runupRung === X.RUNUP_RUNGS) {
                st.phase = 'game';
                st.rung = 0;
                verb = 'whole';
              }
              maybeFake(busters);
              refillIfCleared();
            }
          } else {
            var ug = BigInt(dotD[dotI++]);
            var o = X.outcomeFor(ug, st.rung);
            if (o === X.BUST) {
              settle(false, false, false);
              busters.push([st.dotsEaten, false]);
              verb = 'bust';
            } else {
              st.rung = X.rungAfter(st.rung, o);
              verb = (o === X.CLIMB) ? 'climb' : 'tik';
              if (st.rung >= X.capRung()) {
                settle(true, true, false);
                verb = 'cap';
              } else {
                maybeFake(busters);
                refillIfCleared();
              }
            }
          }
        }
      } else if (s.action === 'pellet') {
        if (st.phase !== 'runup' && st.phase !== 'game') {
          verb = 'ignored';
        } else {
          st.pelletsEaten += 1;
          if (st.pelletsLeftOnBoard > 0) st.pelletsLeftOnBoard -= 1;
          verb = 'power-pellet';
        }
      } else if (s.action === 'grab') {
        if (st.ropeDropped && st.phase === 'game') { settle(true, false, false); verb = 'cashout'; }
        else verb = 'rope-not-live';
      } else if (s.action === 'forfeit') {
        if (st.phase === 'runup' || st.phase === 'game') { settle(false, false, true); verb = 'forfeit'; }
        else verb = 'refused';
      } else {
        verb = 'unknown-action';
      }

      mine.push({
        n: i + 1, action: s.action, verb: verb, phase: st.phase,
        dotsEaten: st.dotsEaten, runupRung: st.runupRung, rung: st.rung,
        boardsCleared: st.boardsCleared, dotsLeftOnBoard: st.dotsLeftOnBoard,
        busters: busters, ropeDrop: ropeDrop,
      });
    }

    return {
      seal: { survivesRunup: survives, deathDot: deathDot, ropeCell: ropeCell },
      steps: mine, settled: settled,
      dotDrawsUsed: dotI, fakeDrawsUsed: fakeI,
    };
  }

  /**
   * THE WHOLE OF §7, on a record. Pure — no network. A gate drives this
   * directly; `verify()` below is the same thing with the fetch in front.
   *
   * `expect` carries what THIS side saw and must be believed over anything the
   * record says about itself: the commitment received at open, the client seed
   * sent at commit, and the live step log.
   */
  async function verifyRecord(rec, expect) {
    expect = expect || {};
    var checks = [];
    function put(id, ok, detail) { checks.push({ id: id, ok: !!ok, detail: detail }); }

    if (!rec || typeof rec !== 'object') {
      put('record-present', false, 'no round record');
      return { ok: false, checks: checks, failures: checks.slice(), roundId: null };
    }

    var openHash = expect.serverSeedHashHex || null;
    var sentCs = expect.clientSeedHex || null;
    var liveSteps = expect.liveSteps || null;

    /* 1 · the server did not change its story between open and reveal */
    if (openHash) {
      put('commitment-matches-open', rec.serverSeedHashHex === openHash,
          'open ' + openHash + ' · record ' + rec.serverSeedHashHex);
    } else {
      put('commitment-matches-open', false, 'no commitment was kept from open()');
    }

    /* 2 · §7.1 — SHA-256(revealedSeed) === the commitment published at open */
    var seedOk = false, gotHash = null;
    try {
      gotHash = toHex(await sha256(fromHex(rec.serverSeedHex, theRound().SEED_BYTES)));
      seedOk = !!openHash && gotHash === openHash;
    } catch (e) { gotHash = 'unhashable: ' + e.message; }
    put('hash-of-revealed-seed', seedOk, 'sha256(seed) ' + gotHash + ' · commitment ' + openHash);

    /* 3 · §4 — the client's bytes were used verbatim */
    if (sentCs) {
      put('client-seed-verbatim', rec.clientSeedHex === sentCs,
          'sent ' + sentCs + ' · record ' + rec.clientSeedHex);
    } else {
      put('client-seed-verbatim', false, 'no client seed was kept from commit()');
    }

    /* 4 · the record agrees with what this side was told, step by step */
    if (liveSteps) {
      var lo = liveSteps, ro = rec.steps || [];
      var mism = [];
      if (lo.length !== ro.length) mism.push('step count live ' + lo.length + ' vs record ' + ro.length);
      for (var i = 0; i < Math.min(lo.length, ro.length); i++) {
        var a = lo[i], b = ro[i];
        if (a.action !== b.action || a.phase !== b.phase || a.dotsEaten !== b.dotsEaten ||
            a.runupRung !== b.runupRung || a.rung !== b.rung ||
            a.boardsCleared !== b.boardsCleared || a.dotsLeftOnBoard !== b.dotsLeftOnBoard) {
          mism.push('step ' + (i + 1) + ' live ' + JSON.stringify(a) + ' vs record ' + JSON.stringify(b));
          if (mism.length > 4) break;
        }
      }
      put('live-log-matches-record', mism.length === 0, mism.length ? mism.join(' | ') : 'all steps agree');
    }

    /* 5 · §7.2 — the tape reproduces every step the server reported */
    var rp = null, tapeFails = [];
    try {
      rp = await replay(rec.serverSeedHex, rec.clientSeedHex, rec.steps || []);
      var rs = rec.steps || [];
      for (var k = 0; k < rs.length; k++) {
        var srv = rs[k], own = rp.steps[k];
        var bad = [];
        if (srv.verb !== own.verb) bad.push('verb ' + srv.verb + ' vs ' + own.verb);
        if (srv.phase !== own.phase) bad.push('phase ' + srv.phase + ' vs ' + own.phase);
        if (srv.dotsEaten !== own.dotsEaten) bad.push('dotsEaten ' + srv.dotsEaten + ' vs ' + own.dotsEaten);
        if (srv.runupRung !== own.runupRung) bad.push('runupRung ' + srv.runupRung + ' vs ' + own.runupRung);
        if (srv.rung !== own.rung) bad.push('rung ' + srv.rung + ' vs ' + own.rung);
        if (srv.boardsCleared !== own.boardsCleared) bad.push('boardsCleared ' + srv.boardsCleared + ' vs ' + own.boardsCleared);
        if (srv.dotsLeftOnBoard !== own.dotsLeftOnBoard) bad.push('dotsLeft ' + srv.dotsLeftOnBoard + ' vs ' + own.dotsLeftOnBoard);
        if (!same(busterSig(srv), own.busters)) {
          bad.push('busters ' + JSON.stringify(busterSig(srv)) + ' vs ' + JSON.stringify(own.busters));
        }
        if (!same(ropeDropSig(srv), own.ropeDrop)) {
          bad.push('rope-drop ' + JSON.stringify(ropeDropSig(srv)) + ' vs ' + JSON.stringify(own.ropeDrop));
        }
        if (bad.length) {
          tapeFails.push('step ' + srv.n + ' (' + srv.action + '): ' + bad.join(', '));
          if (tapeFails.length > 6) break;
        }
      }
      put('tape-reproduces-steps', tapeFails.length === 0,
          tapeFails.length ? tapeFails.join(' | ')
            : (rs.length + ' steps, ' + rp.dotDrawsUsed + ' dot draws, ' +
               rp.fakeDrawsUsed + ' fake draws, all reproduced'));
    } catch (e) {
      put('tape-reproduces-steps', false, 'replay threw: ' + e.message);
    }

    /* 6 · the three sealed decisions, against the outcome the server published */
    var last = (rec.steps || []).length ? rec.steps[rec.steps.length - 1] : null;
    var oc = last && last.outcome ? last.outcome : null;
    if (rp && oc) {
      put('seal-death-dot', oc.deathDot === rp.seal.deathDot && oc.survivedRunup === rp.seal.survivesRunup,
          'reported deathDot ' + oc.deathDot + '/survived ' + oc.survivedRunup +
          ' · tape ' + rp.seal.deathDot + '/' + rp.seal.survivesRunup);
      put('seal-rope-cell', same(oc.ropeCell, rp.seal.ropeCell),
          'reported ' + JSON.stringify(oc.ropeCell) + ' · tape ' + JSON.stringify(rp.seal.ropeCell));
      /* THE DEATH DOT ON A ROUND THAT DIED IN THE RUN-UP. The dot the Buster
       * fired on has to BE the sealed dot, not merely be consistent with it. */
      if (!rp.seal.survivesRunup && oc.phaseAtSettle === 'runup' && !oc.won) {
        put('runup-death-fired-on-sealed-dot', oc.dotsEaten === rp.seal.deathDot,
            'died on dot ' + oc.dotsEaten + ' · sealed death dot ' + rp.seal.deathDot);
      }
      put('outcome-payout', rp.settled !== null &&
            oc.won === rp.settled.won &&
            oc.rung === rp.settled.rung &&
            oc.multiplierBps === rp.settled.multiplierBps &&
            oc.payoutLamports === rp.settled.payoutLamports,
          'reported won ' + oc.won + ' rung ' + oc.rung + ' x' + oc.multiplierBps +
          ' pay ' + oc.payoutLamports + ' · tape ' +
          (rp.settled ? (rp.settled.won + ' rung ' + rp.settled.rung + ' x' +
                         rp.settled.multiplierBps + ' pay ' + rp.settled.payoutLamports) : 'never settled'));
    } else if (rp) {
      put('outcome-present', false, 'the record has no settled outcome on its last step');
    }

    var failures = checks.filter(function (c) { return !c.ok; });
    return {
      ok: failures.length === 0,
      roundId: rec.roundId || null,
      checks: checks,
      failures: failures,
      seal: rp ? rp.seal : null,
      stepsChecked: (rec.steps || []).length,
    };
  }

  /** GET /rgs/verify/:roundId, then all of §7 on what comes back. */
  async function verify(roundId, expect) {
    /* The roundId IS the roundNonce received at open — the spec names
     * `/rgs/verify/:roundId` without saying where the id comes from, and the
     * nonce is the only round-scoped identifier the client is ever given. */
    var id = roundId || NET.roundNonce;
    if (!id) throw new Error('swoobah-xlnet: no roundId to verify');
    var rec = await call('GET', '/rgs/verify/' + encodeURIComponent(id), null, false);
    return verifyRecord(rec, expect || {
      serverSeedHashHex: NET.commitmentHex,
      clientSeedHex: NET.clientSeedHex,
      liveSteps: NET.liveSteps,
    });
  }

  /* ── the surface ───────────────────────────────────────────────────────── */

  function configure(opts) {
    opts = opts || {};
    if (typeof opts.base === 'string') CFG.base = opts.base.replace(/\/+$/, '');
    if (typeof opts.fetch === 'function') CFG.fetch = opts.fetch;
    if (opts.crypto) CFG.crypto = opts.crypto;
    return { base: CFG.base };
  }
  function reset() {
    NET.roundNonce = null; NET.commitmentHex = null; NET.clientSeedHex = null;
    NET.lastView = null; NET.liveSteps = [];
  }

  root.SwoobahXLNet = Object.freeze({
    /* the round, async, one step per call */
    session: session, open: open, commit: commit,
    eat: eat, pellet: pellet, grab: grab, forfeit: forfeit, verify: verify,

    /* §7, callable without the network so a gate can drive it */
    verifyRecord: verifyRecord, replay: replay, sha256: sha256,

    /* what this side kept */
    sessionId: function () { return NET.sessionId; },
    roundNonce: function () { return NET.roundNonce; },
    commitmentHex: function () { return NET.commitmentHex; },
    clientSeedHex: function () { return NET.clientSeedHex; },
    lastView: function () { return NET.lastView; },
    liveSteps: function () { return NET.liveSteps.slice(); },

    configure: configure, reset: reset,
    toHex: toHex, fromHex: fromHex,
    CLIENT_SEED_BYTES: CLIENT_SEED_BYTES,
  });
})(typeof window !== 'undefined' ? window : globalThis);
