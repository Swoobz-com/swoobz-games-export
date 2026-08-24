/** MY OWN probe, boiled down, run against one mutant. Returns the ids of the
 *  checks that went red. Every expectation here is a SPEC literal or a
 *  re-derivation, never a value read back off the module under test. */
async function veroCatch(src) {
  const red = [];
  let mod;
  try { mod = loadRound(src); } catch (e) { return ['LOAD/selfCheck']; }
  try { mod.__installSyncDigest(SHA); } catch (e) { return ['SEAM']; }
  const T = (id, fn) => { try { if (!fn()) red.push(id); } catch (e) { red.push(id + '!'); } };

  /* V1 the sealed tape: one money record per seed across 5 walking styles */
  T('V1-seal', () => {
    const rng = pcg32(0x5EA1, 0xC0DE);
    for (let i = 0; i < 25; i++) {
      const seed = seedFrom(rng);
      const base = drive(mod, seed, 'plain', { fakeBusts: true });
      for (const s of ['burst', 'queryall', 'grabevery', 'pellets']) {
        if (drive(mod, seed, s, { fakeBusts: true }).rec !== base.rec) return false;
      }
    }
    return true;
  });
  /* V2 fakes on == fakes off */
  T('V2-fake', () => {
    const rng = pcg32(0xFA4E, 0xB057);
    for (let i = 0; i < 40; i++) {
      const seed = seedFrom(rng);
      if (drive(mod, seed, 'plain', { fakeBusts: false, grabAtRung: 200 }).rec !==
          drive(mod, seed, 'plain', { fakeBusts: true, grabAtRung: 200 }).rec) return false;
    }
    return true;
  });
  /* V3 counters: dot cursor == dotsEaten (minus the sealed-death dot) + board invariant */
  T('V3-count', () => {
    const rng = pcg32(0xD07, 0xC0);
    for (let i = 0; i < 400; i++) {
      const st = mod.makeState(); st.fakeBusts = true;
      mod.commitSyncWithSeed(st, seedFrom(rng), new Uint8Array(8));
      let g = 0;
      while (st.phase.kind !== 'settled' && g++ < 5000) {
        const v = mod.eatDot(st); if (v === 'ignored' || v === 'stall') break;
        if (st.phase.kind === 'game' && st.rung >= 60) { mod.grabRope(st); break; }
      }
      if (st.phase.kind !== 'settled') continue;
      const o = st.outcome, sd = !o.survivedRunup && o.phaseAtSettle === 'runup';
      if (mod.tapeCursor(st, mod.TAG_DOT) !== o.dotsEaten - (sd ? 1 : 0)) return false;
      if (mod.tapeCursor(st, mod.TAG_SEAL) !== 2 || mod.tapeCursor(st, mod.TAG_ROPE) !== 1) return false;
      if (o.dotsEaten + st.dotsLeftOnBoard !== SPEC.boardDots * (o.boardsCleared + 1)) return false;
    }
    return true;
  });
  /* V4 the rope: never accepted outside the game phase, never under the stake,
   * earliest success is dot 40 */
  T('V4-rope', () => {
    const rng = pcg32(0x60DE, 0x11FE);
    let firstAccept = 0, accepted = 0;
    for (let i = 0; i < 20; i++) {
      const seed = seedFrom(rng);
      for (let d = 1; d <= 60; d++) {
        const st = mod.makeState(); st.fakeBusts = false;
        mod.commitSyncWithSeed(st, seed, new Uint8Array(8));
        let alive = true;
        for (let q = 0; q < d; q++) { const v = mod.eatDot(st); if (v === 'bust' || v === 'cap' || v === 'ignored') { alive = false; break; } }
        if (!alive) continue;
        const inGame = st.phase.kind === 'game';
        if (mod.grabRope(st)) {
          accepted++;
          if (!inGame) return false;
          if (st.outcome.payoutLamports < st.outcome.wagerLamports) return false;
          if (st.outcome.multiplierBps < SPEC.oneXBps) return false;
          if (!firstAccept) firstAccept = d;
        }
      }
    }
    return accepted > 0 && firstAccept === SPEC.runupRungs;
  });
  /* V5 no double settle */
  T('V5-double', () => {
    const rng = pcg32(0xD0B1, 0x5E77);
    for (let i = 0; i < 400; i++) {
      const st = mod.makeState(); st.fakeBusts = true;
      mod.commitSyncWithSeed(st, seedFrom(rng), new Uint8Array(8));
      let g = 0;
      while (st.phase.kind !== 'settled' && g++ < 5000) {
        const v = mod.eatDot(st); if (v === 'ignored' || v === 'stall') break;
        if (st.phase.kind === 'game' && st.rung >= 20) { mod.grabRope(st); break; }
      }
      if (st.phase.kind !== 'settled') continue;
      const bal = st.balanceLamports, out = st.outcome, h = st.history.length;
      for (let q = 0; q < 20; q++) { mod.grabRope(st); mod.eatDot(st); mod.eatPowerPellet(st); }
      if (st.balanceLamports !== bal || st.outcome !== out || st.history.length > h) return false;
    }
    return true;
  });
  /* V6 the rope falls on dot 10, stays, on one of the 154, uniformly */
  T('V6-drop', () => {
    const rng = pcg32(0x120D, 0xE), obs = new Float64Array(SPEC.ropeCells);
    const idx = new Map(); M.LEGAL_ROPE.forEach((c, i) => idx.set(c[0] + ':' + c[1], i));
    let reached = 0;
    for (let i = 0; i < 12000; i++) {
      const st = mod.makeState(); st.fakeBusts = false;
      mod.commitSyncWithSeed(st, seedFrom(rng), new Uint8Array(8));
      let g = 0, dropDot = 0, cell = null;
      while (st.phase.kind !== 'settled' && g++ < 200) {
        const before = st.rope.dropped;
        const v = mod.eatDot(st); if (v === 'ignored' || v === 'stall' || v === 'bust' || v === 'cap') break;
        if (!before && st.rope.dropped) { dropDot = st.dotsEaten; cell = st.rope.cell.slice(); }
        else if (before && (st.rope.cell[0] !== cell[0] || st.rope.cell[1] !== cell[1])) return false;
        if (st.dotsEaten > 60) break;
      }
      if (!dropDot) continue;
      if (dropDot !== SPEC.ropeDropDot) return false;
      const k2 = idx.get(cell[0] + ':' + cell[1]);
      if (k2 === undefined) return false;
      if (SPEC.tunnelMouths.some((t) => t[0] === cell[0] && t[1] === cell[1])) return false;
      obs[k2]++; reached++;
    }
    if (reached < 1000) return false;
    let chi = 0; const e = reached / SPEC.ropeCells;
    for (let k2 = 0; k2 < obs.length; k2++) chi += (obs[k2] - e) * (obs[k2] - e) / e;
    return chi2pv(chi, SPEC.ropeCells - 1) > 0.0001;
  });
  /* V7 the sealed death fires on its dot, never later, and never pays */
  T('V7-death', () => {
    const rng = pcg32(0xDEAD, 0x5EA1);
    let dead = 0;
    for (let i = 0; i < 6000; i++) {
      const st = mod.makeState(); st.fakeBusts = false;
      mod.commitSyncWithSeed(st, seedFrom(rng), new Uint8Array(8));
      const alive = st.sealed.survivesRunup, dd = st.sealed.deathDot;
      let g = 0;
      while (st.phase.kind !== 'settled' && g++ < 3000) {
        if (mod.eatDot(st) === 'ignored') break;
        if (st.phase.kind === 'game') { mod.grabRope(st); break; }
      }
      if (st.phase.kind !== 'settled') return false;
      if (!alive) {
        dead++;
        if (st.outcome.phaseAtSettle !== 'runup') return false;
        if (st.outcome.dotsEaten !== dd) return false;
        if (st.outcome.payoutLamports !== 0n) return false;
      } else if (st.outcome.phaseAtSettle === 'runup') return false;
    }
    return dead > 100;
  });
  /* V8 the relight keeps the rung and refills to exactly 466 */
  T('V8-relight', () => {
    const rng = pcg32(0x4E11, 0x6471);
    let relights = 0;
    for (let i = 0; i < 1200; i++) {
      const st = mod.makeState(); st.fakeBusts = false;
      mod.commitSyncWithSeed(st, seedFrom(rng), new Uint8Array(8));
      let g = 0, cleared = 0;
      while (st.phase.kind !== 'settled' && g++ < 20000) {
        const rB = st.rung, bB = st.boardsCleared, lB = st.dotsLeftOnBoard, inG = st.phase.kind === 'game';
        const v = mod.eatDot(st); if (v === 'ignored' || v === 'stall') break;
        if (st.boardsCleared === bB) continue;
        relights++;
        if (lB !== 1 || st.dotsLeftOnBoard !== SPEC.boardDots) return false;
        if (st.boardsCleared !== bB + 1) return false;
        if (inG) {
          const want = v === 'climb' ? X.rungAfter(rB, X.CLIMB) : v === 'tik' ? X.rungAfter(rB, X.CUT) : rB;
          if (st.rung !== want) return false;
        }
        if (++cleared >= 2) { mod.grabRope(st); break; }
      }
    }
    return relights > 50;
  });
  /* V9 a forced climb reaches the cap, pays exactly 5000.00x, and is terminal */
  T('V9-cap', () => {
    const forced = (buf) => {
      const out = new Uint8Array(32);
      if (buf.length !== SPEC.prfInputBytes) return out;
      const off = SPEC.seedBytes + SPEC.tagFieldBytes;
      const i = ((buf[off] << 24) | (buf[off+1] << 16) | (buf[off+2] << 8) | buf[off+3]) >>> 0;
      const tag = String.fromCharCode(buf[32], buf[33], buf[34], buf[35]).replace(/\0/g, '');
      let v = 0;
      if (tag === 'seal') v = 0xffffffff;
      else if (tag === 'dot') v = i <= SPEC.runupRungs ? 0x80000000 : 0x00000000;
      out[0] = v >>> 24 & 255; out[1] = v >>> 16 & 255; out[2] = v >>> 8 & 255; out[3] = v & 255;
      return out;
    };
    const fm = loadRound(src); fm.__installSyncDigest(forced);
    const st = fm.makeState(); st.fakeBusts = false;
    const wager = st.wagerLamports, bal0 = st.balanceLamports;
    fm.commitSyncWithSeed(st, new Uint8Array(32), new Uint8Array(8));
    let g = 0, v = '';
    while (st.phase.kind !== 'settled' && g++ < 40000) v = fm.eatDot(st);
    if (!st.outcome) return false;
    const o = st.outcome;
    if (v !== 'cap' || o.multiplierBps !== SPEC.maxWinBps || !o.cappedOut) return false;
    if (o.payoutLamports !== (wager * SPEC.maxWinBps) / SPEC.oneXBps) return false;
    if (st.balanceLamports !== bal0 - wager + o.payoutLamports) return false;
    const bal = st.balanceLamports, out = st.outcome;
    for (let q = 0; q < 25; q++) if (fm.eatDot(st) !== 'ignored') return false;
    if (fm.grabRope(st) !== false) return false;
    return st.balanceLamports === bal && st.outcome === out;
  });
  /* V10 RTP on a 2.85x stopping rule, sized to its own variance */
  T('V10-rtp', () => {
    const rng = pcg32(0x2851, 0x0), N = 60000;
    let sum = 0, sq = 0;
    for (let i = 0; i < N; i++) {
      const st = mod.makeState(); st.fakeBusts = false;
      mod.commitSyncWithSeed(st, seedFrom(rng), new Uint8Array(8));
      let g = 0;
      while (st.phase.kind !== 'settled' && g++ < 200000) {
        if (st.phase.kind === 'game' && st.rung >= 300) { mod.grabRope(st); break; }
        const v = mod.eatDot(st); if (v === 'ignored' || v === 'stall') break;
      }
      const p = st.phase.kind === 'settled' ? Number(st.outcome.payoutLamports) / Number(st.outcome.wagerLamports) : 0;
      sum += p; sq += p * p;
    }
    const m = sum / N, sd = Math.sqrt(Math.max(0, sq / N - m * m)), ci = 3.29 * sd / Math.sqrt(N);
    return Math.abs(m - 0.96) <= ci;
  });
  /* V11 the async production path equals the sync seam — the STALL test */
  {
    let bad = 0;
    try {
      const A = loadRound(src);
      const rng = pcg32(0x57A1, 0x1BEE);
      for (let i = 0; i < 14; i++) {
        const seed = seedFrom(rng);
        const ref = drive(mod, seed, 'plain', { fakeBusts: true, grabAtRung: 1500 });
        const st = A.makeState(); st.fakeBusts = true;
        await A.commitWithSeed(st, seed, new Uint8Array(8));
        const path = []; let g = 0;
        while (st.phase.kind !== 'settled' && g++ < 400000) {
          const v = A.eatDot(st);
          if (v === 'stall') { await A.pumpTapes(st); continue; }
          if (v === 'ignored') break;
          path.push(step(A, st, v));
          if (st.phase.kind === 'game' && st.rung >= 1500) { A.grabRope(st); break; }
        }
        if (moneyRec(A, st, path) !== ref.rec) bad++;
      }
    } catch (e) { bad = -1; }
    if (bad !== 0) red.push('V11-async');
  }
  return red;
}

/* a chi-square p-value of my own — Wilson-Hilferty, deliberately NOT the gate's
 * incomplete gamma, so a bug in one cannot excuse the other */
function chi2pv(chi, df) {
  const z = (Math.cbrt(chi / df) - (1 - 2 / (9 * df))) / Math.sqrt(2 / (9 * df));
  return 0.5 * erfc(z / Math.SQRT2);
}
function erfc(x) {
  const t = 1 / (1 + 0.5 * Math.abs(x));
  const y = t * Math.exp(-x * x - 1.26551223 + t * (1.00002368 + t * (0.37409196 + t * (0.09678418 +
    t * (-0.18628806 + t * (0.27886807 + t * (-1.13520398 + t * (1.48851587 +
    t * (-0.82215223 + t * 0.17087277)))))))));
  return x >= 0 ? y : 2 - y;
}
