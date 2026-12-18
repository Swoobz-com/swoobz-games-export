import fs from "node:fs";const [,,n]=process.argv,J=JSON.stringify;
const R=JSON.parse(fs.readFileSync("data-a/"+n+".json","utf8")).rows;
const c=R.findIndex(r=>r.st=="caught"),m=r=>r.lan?Math.min(...r.lan.split(",")):"";
for(const r of R.slice(c+3,c+12))console.log(r.diff?J(r):
[r.op,r.f,r.st,r.ph,J(r.imp),r.ld,r.pc,r.px,r.ln,r.bn,m(r)].join(" "));
