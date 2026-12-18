/**
 * The postMessage bridge between the host page and the keno frame, as text. It is always
 * inlined into the frame document (keno-document-resolved.ts), so the trust boundary is never
 * fetched from the static media directory.
 *
 * Out of the frame go intents only: "this card at this stake", "the round finished showing",
 * "open the fair check". Into the frame come the balance the host owns, the stake limits, the
 * host's Fair Check view and the round the host's transport returned. The frame never sends a
 * payout and the host never accepts one from it (keno-host-wire.ts has no such message).
 *
 * Every message in is checked for `source === parent` and the parent's own origin; every
 * message out is addressed to that origin only.
 */
export const KENO_HOST_BRIDGE_SOURCE = `(() => {
  "use strict";
  const hostOrigin = parent.location.origin;
  const RISKS = ["classic", "low", "medium", "high"];
  let serial = 0, readyTimer = null, balance = null, limits = null, loaded = false, announced = false, lastRoundId = null;
  const pending = new Map();
  const balanceListeners = new Set(), limitListeners = new Set();
  let firstBalance = null;
  const firstBalanceSeen = new Promise(resolve => { firstBalance = resolve; });
  const post = message => parent.postMessage(message, hostOrigin);
  const micro = value => {
    if (typeof value !== "string" || !/^(0|[1-9][0-9]{0,15})$/.test(value)) throw new Error("Invalid USDC micro amount");
    return BigInt(value);
  };
  const readLimits = value => {
    if (value === null) return null;
    if (typeof value !== "object" || Array.isArray(value)) throw new Error("Invalid stake limits");
    const table = Object.create(null);
    for (const risk of RISKS) {
      const row = value[risk];
      if (!Array.isArray(row) || row.length !== 10) throw new Error("Invalid stake limits");
      table[risk] = row.map(micro);
    }
    return table;
  };
  const engineReady = () => {
    if (announced || !loaded || balance === null) return;
    announced = true;
    requestAnimationFrame(() => requestAnimationFrame(() => post({ type: "keno:engine-ready" })));
  };
  addEventListener("load", () => { loaded = true; engineReady(); }, { once: true });
  const bridge = Object.freeze({
    ready() {
      if (readyTimer === null && balance === null) {
        post({ type: "keno:ready" });
        readyTimer = setInterval(() => post({ type: "keno:ready" }), 250);
      }
      return firstBalanceSeen;
    },
    onBalance(fn) { balanceListeners.add(fn); },
    onLimits(fn) { limitListeners.add(fn); },
    /* No limit table (practice) means every ladder rung is open; a money table fails closed. */
    wagerOpen(risk, picks, stakeMicro) {
      if (limits === null) return true;
      const row = limits[risk];
      if (!row || !Number.isInteger(picks) || picks < 1 || picks > 10 || typeof stakeMicro !== "bigint") return false;
      return stakeMicro > 0n && stakeMicro <= row[picks - 1];
    },
    row(risk, picks) {
      if (RISKS.includes(risk) && Number.isInteger(picks) && picks >= 0 && picks <= 10)
        post({ type: "keno:row", risk, picks: String(picks) });
    },
    requestRound(risk, picks, stakeMicro) {
      return new Promise((resolve, reject) => {
        const id = String(++serial);
        pending.set(id, { kind: "round", resolve, reject });
        post({ type: "keno:round", id, risk, picks: picks.join(","), stakeMicro: stakeMicro.toString() });
      });
    },
    revealed() {
      if (lastRoundId !== null) post({ type: "keno:revealed", id: lastRoundId });
      lastRoundId = null;
    },
    fairCheck() {
      return new Promise((resolve, reject) => {
        const id = String(++serial);
        pending.set(id, { kind: "fair", resolve, reject });
        post({ type: "keno:fair", id });
      });
    },
    diagnostic(message) { post({ type: "keno:diagnostic", message: String(message).slice(0, 300) }); },
  });
  Object.defineProperty(window, "kenoHost", { value: bridge, writable: false, configurable: false, enumerable: false });
  addEventListener("message", event => {
    if (event.source !== parent || event.origin !== hostOrigin) return;
    const data = event.data;
    if (!data || typeof data !== "object") return;
    if (data.type === "keno:balance") {
      let next;
      try { next = micro(data.balanceMicro); } catch { return; }
      balance = next;
      if (readyTimer !== null) { clearInterval(readyTimer); readyTimer = null; }
      firstBalance(next);
      for (const fn of balanceListeners) fn(next);
      engineReady();
      return;
    }
    if (data.type === "keno:stake-limits") {
      try { limits = readLimits(data.limits); } catch { limits = readLimits({ classic: Array(10).fill("0"), low: Array(10).fill("0"), medium: Array(10).fill("0"), high: Array(10).fill("0") }); }
      for (const fn of limitListeners) fn();
      return;
    }
    if (data.type === "keno:round-result" || data.type === "keno:fair-result") {
      const request = pending.get(data.id);
      if (!request || request.kind !== (data.type === "keno:round-result" ? "round" : "fair")) return;
      pending.delete(data.id);
      if (typeof data.error === "string") { request.reject(new Error(data.error)); return; }
      if (request.kind === "round") { lastRoundId = data.id; request.resolve(data.round); }
      else request.resolve(data.view);
    }
  });
})();
`;
