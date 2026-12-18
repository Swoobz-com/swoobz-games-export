// Item 10: a ROUNDS-round Instant autoplay run (env ROUNDS, default 25; TAG names the run).
// Every frame: hit-test the middle of FIRE (is the topmost element FIRE or inside it, and is FIRE enabled),
// the wheel turn (its CSS animation and the ::after rotate). Every round: start, settle, ceremony, rearm, cues.
// Pile-up: pending timeouts, live animations, DOM nodes and the JS heap after a forced GC, sampled through the run.
const { p, f, w, h, sleep, pick, target } = c;
const ROUNDS = Number(process.env.ROUNDS || 25), TAG = process.env.TAG || "run";
const cdp = await p.createCDPSession();
const heap = async () => {
  await cdp.send("HeapProfiler.collectGarbage");
  const m = await cdp.send("Performance.getMetrics").catch(() => null);
  const u = await f.evaluate(() => performance.memory ? performance.memory.usedJSHeapSize : null);
  return { usedJS: u, nodes: m?.metrics?.find((x) => x.name === "Nodes")?.value, listeners: m?.metrics?.find((x) => x.name === "JSEventListeners")?.value };
};
await cdp.send("Performance.enable");
// one real tap first (a trusted gesture starts the sound), then the usual picks
await (await f.$$("#board .cell"))[39].click();
await pick(f);
// Instant: the speed pill twice (normal -> turbo -> instant)
for (let i = 0; i < 2; i++) { await f.evaluate(() => document.getElementById("v2Turbo").click()); await sleep(300); }
await f.evaluate((ROUNDS) => {
  const W = window, L = (W.__p5 = { frames: 0, bad: [], disabled: 0, covered: 0, ev: [], tr: [], rot: [], anim: [], timers: 0, samples: [] });
  // pending timeouts (created from now on)
  const pend = new Set(), st = W.setTimeout.bind(W), ct = W.clearTimeout.bind(W);
  W.setTimeout = (fn, ms, ...a) => { const id = st(() => { pend.delete(id); typeof fn === "function" ? fn(...a) : 0; }, ms); pend.add(id); return id; };
  W.clearTimeout = (id) => { pend.delete(id); ct(id); };
  L.pending = () => pend.size;
  // sounds: every one-shot buffer start (loops are the ambience), keyed by the buffer length
  const s0 = AudioBufferSourceNode.prototype.start;
  AudioBufferSourceNode.prototype.start = function (...a) { if (!this.loop && this.buffer && this.buffer.length > 1) L.snd.push({ t: performance.now(), k: this.buffer.length }); return s0.apply(this, a); };
  L.snd = [];
  L.ctx = [];
  // celebration: the ceremony's coin layers
  new MutationObserver((ms) => { for (const m of ms) for (const n of m.addedNodes) if (n.classList && n.classList.contains("coins")) L.coins.push(performance.now()); }).observe(document.body, { childList: true, subtree: true });
  L.coins = [];
  addEventListener("swoob:ui", (e) => L.ev.push({ t: performance.now(), type: e.detail.type, payout: e.detail.payout, wager: e.detail.wager, hits: e.detail.hits }));
  addEventListener("swoob:presentation-trace", (e) => { const d = e.detail; if (/^(ceremony-start|ceremony-end|lid|cue-handover|rearm|round-settled|settle|terminal-beat)$/.test(d.type)) L.tr.push({ t: d.at, type: d.type, cue: d.cue, nonce: d.nonce, won: d.won, mode: d.mode }); });
  const fire = document.getElementById("v2Fire");
  let lastSpin = fire.dataset.spin, lastAnim = null;
  const loop = () => {
    if (L.done) return;
    L.frames++;
    const r = fire.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
    const top = document.elementFromPoint(x, y);
    const inside = !!top && (top === fire || fire.contains(top));
    const dis = fire.disabled || fire.getAttribute("aria-disabled") === "true" || getComputedStyle(fire).pointerEvents === "none";
    if (!inside) { L.covered++; if (L.bad.length < 20) L.bad.push({ t: performance.now(), top: top ? (top.id || top.className || top.tagName) : null }); }
    if (dis) L.disabled++;
    const a = document.getAnimations().find((q) => q.animationName && q.animationName.startsWith("keno-wheel"));
    const key = a ? a.animationName + ":" + a.playState : "none";
    if (key !== lastAnim) { L.anim.push({ t: performance.now(), key, ct: a ? Math.round(a.currentTime) : null }); lastAnim = key; }
    if (fire.dataset.spin !== lastSpin) { L.anim.push({ t: performance.now(), key: "flip:" + fire.dataset.spin, ct: a ? Math.round(a.currentTime) : null }); lastSpin = fire.dataset.spin; }
    if (L.rot.length < 400 && L.ev.filter((q) => q.type === "round-start").length >= 10) L.rot.push([Math.round(performance.now()), getComputedStyle(fire, "::after").rotate]);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}, ROUNDS);
// rounds: the chip if there is one, else the typed field
await f.evaluate(() => document.getElementById("auto").click());
await sleep(400);
await f.evaluate((ROUNDS) => {
  const chip = [...document.querySelectorAll('.lkn-chips[data-for="autoRounds"] .lkn-chip')].find((x) => x.dataset.v === String(ROUNDS));
  chip.click();
}, ROUNDS);
await sleep(300);
const go = await f.evaluate(() => ({ go: document.getElementById("lknAutoGo").textContent, loss: document.getElementById("autoLoss").value, pace: document.documentElement.dataset.kenoPaceNext }));
const h0 = await heap();
const t0 = Date.now();
await f.evaluate(() => document.getElementById("lknAutoGo").click());
const samples = [{ round: 0, ...h0, pending: await f.evaluate(() => window.__p5.pending()) }];
let lastSampled = 0;
while (Date.now() - t0 < ROUNDS * 4000 + 20000) {
  await sleep(250);
  const s = await f.evaluate(() => ({ starts: window.__p5.ev.filter((q) => q.type === "round-start").length, auto: document.documentElement.hasAttribute("data-lkn-auto"), state: document.documentElement.dataset.roundState }));
  if (ROUNDS >= 100 && s.starts - lastSampled >= 25) { lastSampled = s.starts; samples.push({ round: s.starts, ...(process.env.HEAP ? await heap() : {}), pending: await f.evaluate(() => window.__p5.pending()), anims: await f.evaluate(() => document.getAnimations().length) }); }
  if (!s.auto && s.state !== "drawing" && s.starts >= 1 && Date.now() - t0 > 2000) break;
}
await sleep(1500);
const hEnd = await heap();
samples.push({ round: "end", ...hEnd, pending: await f.evaluate(() => window.__p5.pending()), anims: await f.evaluate(() => document.getAnimations().length) });
// AGAIN=1: a second run of the same length in the same page, to see whether the heap keeps climbing
if (process.env.AGAIN) {
  // the probe's own logs stop growing: the second run measures the game alone
  await f.evaluate(() => { const L = window.__p5, no = { push() {} }; L.keep = { ev: L.ev, snd: L.snd, coins: L.coins, anim: L.anim, rot: L.rot, bad: L.bad }; L.done = true; L.ev = no; L.snd = no; L.coins = no; L.anim = no; L.rot = no; L.bad = no; });
  samples.push({ round: "probe log frozen", ...(await heap()) });
  await f.evaluate(() => document.getElementById("auto").click());
  await sleep(400);
  await f.evaluate((ROUNDS) => [...document.querySelectorAll('.lkn-chips[data-for="autoRounds"] .lkn-chip')].find((x) => x.dataset.v === String(ROUNDS)).click(), ROUNDS);
  await sleep(300);
  const t1 = Date.now();
  await f.evaluate(() => document.getElementById("lknAutoGo").click());
  while (Date.now() - t1 < ROUNDS * 4000 + 20000) {
    await sleep(500);
    const s = await f.evaluate(() => ({ auto: document.documentElement.hasAttribute("data-lkn-auto"), state: document.documentElement.dataset.roundState }));
    if (!s.auto && s.state !== "drawing" && Date.now() - t1 > 2000) break;
  }
  await sleep(1500);
  samples.push({ round: "end of second run", ...(await heap()), pending: await f.evaluate(() => window.__p5.pending()), anims: await f.evaluate(() => document.getAnimations().length), status: await f.evaluate(() => document.getElementById("status")?.textContent) });
}
const L = await f.evaluate(() => { window.__p5.done = true; const L = { ...window.__p5, ...(window.__p5.keep || {}) }; return { frames: L.frames, covered: L.covered, disabled: L.disabled, bad: L.bad, ev: L.ev, tr: L.tr, anim: L.anim, rot: L.rot, snd: L.snd, coins: L.coins }; });
const status = await f.evaluate(() => document.getElementById("status")?.textContent);
// per round
const starts = L.ev.filter((q) => q.type === "round-start").map((q) => q.t);
const settles = L.ev.filter((q) => q.type === "settle");
const rearms = L.ev.filter((q) => q.type === "rearm").map((q) => q.t);
const gaps = starts.slice(1).map((t, i) => Math.round(t - starts[i]));
const rounds = starts.map((t, i) => {
  const next = starts[i + 1] ?? Infinity, inR = (q) => q.t >= t && q.t < next;
  const se = settles.find(inR), tr = L.tr.filter(inR);
  // buffer length -> sfx name (sndmap.cjs over the shipped wav files)
  const NAME = { 3600: "lid_hinge_turbo", 5760: "lid_hinge", 8880: "raft_press", 9600: "cannon", 14160: "boat_land", 16080: "raft_break", 16608: "boat_hit", 19248: "coin_jingle", 21600: "boat_sink", 26448: "chest_surface" };
  const cues = {}; for (const q of L.snd.filter(inR)) { const n = NAME[q.k] || String(q.k); cues[n] = (cues[n] || 0) + 1; }
  // the celebration = the win ceremony's sounds (a lid hinge or the coin jingle)
  const coins = (cues.coin_jingle || 0) + (cues.lid_hinge_turbo || 0) + (cues.lid_hinge || 0);
  const gameWon = se ? BigInt(se.payout) >= BigInt(se.wager) && BigInt(se.payout) > 0n : null;
  const ce = tr.find((q) => q.type === "ceremony-end"), cs = tr.find((q) => q.type === "ceremony-start"), re = rearms.find((x) => x >= t && x < next);
  return { i: i + 1, startToNext: next === Infinity ? null : Math.round(next - t), settleAt: se ? Math.round(se.t - t) : null,
    readable: se && next !== Infinity ? Math.round(next - se.t) : null, payout: se?.payout, wager: se?.wager, hits: se?.hits,
    won: gameWon, coins, lids: coins, ceremonyEnd: ce ? Math.round(ce.t - t) : null, rearm: re ? Math.round(re - t) : null,
    nextAfterRearm: re && next !== Infinity ? Math.round(next - re) : null, cues };
});
const sorted = [...gaps].sort((a, b) => a - b);
const q = (k) => sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor(k * sorted.length))] : null;
// wheel: per flip, did the previous turn finish first (a finished state between two flips)?
const flips = L.anim.filter((a) => a.key.startsWith("flip:"));
let finishedBeforeFlip = 0, restarted = 0;
for (let i = 1; i < flips.length; i++) {
  const between = L.anim.filter((a) => a.t > flips[i - 1].t && a.t <= flips[i].t);
  if (between.some((a) => a.key.endsWith(":finished"))) finishedBeforeFlip++; else restarted++;
}
await p.screenshot({ path: `../shots/instant-${TAG}-${w}x${h}-end.png` });
return { tag: TAG, go, rounds: ROUNDS, played: starts.length, status,
  frames: L.frames, covered: L.covered, disabled: L.disabled, bad: L.bad.slice(0, 5),
  gaps: { min: sorted[0], p50: q(0.5), p90: q(0.9), max: sorted[sorted.length - 1], mean: gaps.length ? Math.round(gaps.reduce((a, b) => a + b, 0) / gaps.length) : null, all: gaps },
  wheel: { flips: flips.length, finishedBeforeNextFlip: finishedBeforeFlip, restartedMidTurn: restarted, rot: L.rot.slice(0, 60) },
  perRound: rounds, samples };
