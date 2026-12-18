// instsum.cjs <log>...: one markdown row per Instant run (round-to-round, readable, FIRE hit-test, wheel, cues, pile-up)
const fs = require("fs");
console.log("| run | size | rounds | round to round ms min/p50/p90/max/mean | settle to next round ms (min) | won rounds: start to next (mean) | frames | FIRE covered | FIRE disabled | wheel flips / turn finished first / restarted | payout < stake celebrated | max of one cue per round | heap after GC (MB) | DOM nodes | pending timeouts | live animations |");
console.log("|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|");
for (const file of process.argv.slice(2)) {
  for (const l of fs.readFileSync(file, "utf8").split("\n")) {
    const m = /^(\d+x\d+) (\{.*\})$/.exec(l);
    if (!m) continue;
    const r = JSON.parse(m[2]);
    const pr = r.perRound;
    const won = pr.filter((x) => x.won && x.startToNext != null);
    const g = r.gaps;
    const cueMax = {};
    for (const x of pr) for (const [k, v] of Object.entries(x.cues)) cueMax[k] = Math.max(cueMax[k] || 0, v);
    const one = Object.entries(cueMax).filter(([k]) => k !== "lid_hinge_turbo").every(([, v]) => v === 1);
    const under = pr.filter((x) => x.payout != null && BigInt(x.payout) < BigInt(x.wager));
    const s = r.samples.filter((x) => x.usedJS);
    const heap = s.map((x) => `${x.round}: ${(x.usedJS / 1e6).toFixed(2)}`).join(", ");
    const nodes = s.map((x) => x.nodes).join(", ");
    const pend = r.samples.map((x) => x.pending).filter((x) => x != null).join(", ");
    const anims = r.samples.map((x) => x.anims).filter((x) => x != null).join(", ");
    console.log(`| ${r.tag} | ${m[1]} | ${r.played} | ${g.min}/${g.p50}/${g.p90}/${g.max}/${g.mean} | ${Math.min(...pr.filter((x) => x.readable != null).map((x) => x.readable))} | ${won.length ? Math.round(won.reduce((a, x) => a + x.startToNext, 0) / won.length) : "-"} (${won.length}) | ${r.frames} | ${r.covered} | ${r.disabled} | ${r.wheel.flips} / ${r.wheel.finishedBeforeNextFlip} / ${r.wheel.restartedMidTurn} | ${under.filter((x) => x.coins > 0).length} of ${under.length} | ${one ? "1 (hinge: one per opened lid, max " + (cueMax.lid_hinge_turbo || 0) + ")" : JSON.stringify(cueMax)} | ${heap} | ${nodes} | ${pend} | ${anims} |`);
  }
}
