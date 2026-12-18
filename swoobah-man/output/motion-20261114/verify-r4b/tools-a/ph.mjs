import fs from "node:fs";const [,,n,w=26]=process.argv,D="data-a/";
const R=JSON.parse(fs.readFileSync(D+n+".json","utf8")).rows,q=r=>+r.cue.split(",")[5];
const i=R.findIndex(r=>r.ph==process.argv[4]);console.log(n,"cashRow",i,R.length);
for(const r of R.slice(i-2,i- -w))console.log(r.f,r.ph,r.bn,r.imp.join(" "),r.cue,r.e,r.st,r.fk);
