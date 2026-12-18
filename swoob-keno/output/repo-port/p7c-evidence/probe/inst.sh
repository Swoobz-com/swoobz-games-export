#!/usr/bin/env bash
# inst.sh <TAG> <ROUNDS> <sizes>: Instant autoplay run through p5-instant.js, raw log ../logs/instant-<TAG>.log
export PATH="/c/Users/Erstr/tools/node-v24.22.1-win-x64:$PATH"
cd /c/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoob-keno/output/repo-port/p7c-evidence/probe
AUTOPLAY_AUDIO=1 TAG="$1" ROUNDS="$2" SZ="$3" timeout 1500 node run.mjs wt p5-instant.js > "../logs/instant-$1.log" 2>&1
echo "exit $?"
node -e '
const fs=require("fs");for(const l of fs.readFileSync(process.argv[1],"utf8").split("\n")){const m=/^(\d+x\d+) (.*)$/.exec(l);if(!m)continue;
let r;try{r=JSON.parse(m[2])}catch{console.log(l.slice(0,300));continue}
const pr=r.perRound;const won=pr.filter(x=>x.won);const flat=pr.filter(x=>x.payout!=null&&BigInt(x.payout)<=BigInt(x.wager));
console.log(m[1],r.tag,"played",r.played,"/",r.rounds,"| frames",r.frames,"covered",r.covered,"disabled",r.disabled,
"| gap ms min/p50/p90/max/mean",r.gaps.min,r.gaps.p50,r.gaps.p90,r.gaps.max,r.gaps.mean,
"| readable min",Math.min(...pr.filter(x=>x.readable!=null).map(x=>x.readable)),
"| won",won.length,"next after rearm min",Math.min(...pr.filter(x=>x.nextAfterRearm!=null).map(x=>x.nextAfterRearm)),
"| payout<stake",pr.filter(x=>x.payout!=null&&BigInt(x.payout)<BigInt(x.wager)).length,"celebrated",pr.filter(x=>x.payout!=null&&BigInt(x.payout)<BigInt(x.wager)&&x.coins>0).length,
"| payout==stake",pr.filter(x=>x.payout!=null&&BigInt(x.payout)===BigInt(x.wager)).length,"celebrated",pr.filter(x=>x.payout!=null&&BigInt(x.payout)===BigInt(x.wager)&&x.coins>0).length,
"| won without coins",won.filter(x=>!x.coins).length,
"| cue max per round",JSON.stringify(pr.reduce((a,x)=>{for(const k in x.cues)a[k]=Math.max(a[k]||0,x.cues[k]);return a},{})),
"| wheel flips",r.wheel.flips,"finished",r.wheel.finishedBeforeNextFlip,"restarted",r.wheel.restartedMidTurn,
"| samples",JSON.stringify(r.samples),"| status",r.status)}' "../logs/instant-$1.log"
