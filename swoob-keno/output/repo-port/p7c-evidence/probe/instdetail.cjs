// instdetail.cjs <log>: per size, the won rounds (start-to-next, settle-to-next, rearm-to-next, ceremony sounds),
// the wheel animation events around three fires, and a sample of the ::after rotate per frame.
const fs = require("fs");
for (const l of fs.readFileSync(process.argv[2], "utf8").split("\n")) {
  const m = /^(\d+x\d+) (\{.*\})$/.exec(l);
  if (!m) continue;
  const r = JSON.parse(m[2]);
  console.log(`## ${m[1]} ${r.tag}`);
  const pr = r.perRound;
  const won = pr.filter((x) => x.won);
  const lost = pr.filter((x) => !x.won && x.startToNext != null);
  const avg = (a) => (a.length ? Math.round(a.reduce((s, x) => s + x, 0) / a.length) : null);
  console.log("won rounds (i, start->next ms, settle at, settle->next, rearm at, rearm->next, cues):");
  for (const x of won) console.log("  ", x.i, x.startToNext, x.settleAt, x.readable, x.rearm, x.nextAfterRearm, JSON.stringify(x.cues));
  console.log("mean start->next: won", avg(won.filter((x) => x.startToNext != null).map((x) => x.startToNext)), "lost", avg(lost.map((x) => x.startToNext)));
  console.log("mean settle->next (result on screen before the next round): won", avg(won.filter((x) => x.readable != null).map((x) => x.readable)), "lost", avg(lost.map((x) => x.readable)), "min all", Math.min(...pr.filter((x) => x.readable != null).map((x) => x.readable)));
  console.log("rounds with any cue more than once (other than the per-lid hinge):", pr.filter((x) => Object.entries(x.cues).some(([k, v]) => k !== "lid_hinge_turbo" && v > 1)).length);
  console.log("wheel:", JSON.stringify({ flips: r.wheel.flips, finishedBeforeNextFlip: r.wheel.finishedBeforeNextFlip, restartedMidTurn: r.wheel.restartedMidTurn }));
  console.log("::after rotate per frame from round 10 (ms, rotate):", r.wheel.rot.map(([t, v]) => `${t}:${v}`).join(" "));
}
