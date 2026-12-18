import fs from "node:fs";const [,,ca,ba,...ns]=process.argv,J=JSON.stringify;
const L=(t,n)=>JSON.parse(fs.readFileSync("data-a/"+t+"."+n+".json","utf8")).rows;
let F=0,HD=0,VO=0,RB=0;
for(const n of ns){const A=L(ca,n),B=L(ba,n);let hd=0,vd=0,vo=0,rb=0;
const m=Math.min(A.length,B.length);
for(let i=0;i<m;i++){const a=A[i],b=B[i];if(a.hs!==b.hs)hd++;
if(a.v.join()!==b.v.join()){vd++;if(a.imp[0]===1)vo++;
if(Math.abs(a.v[2]/b.v[2]-a.imp[0])>1e-9)rb++}}
const e=A.findLast(r=>r.op==4)||{},x=A.filter(r=>r.op>4);
console.log(ca,n,"frames",A.length,B.length,"hsDiff",hd,"viewDiff",vd,"outsidePunch",vo,
"ratioBad",rb,"end",e.ph,e.st,e.bn,"next",J(x[0]&&x[0].imp),
"maxDimNext",Math.max(...x.map(r=>r.imp[1])),"maxPunchNext",Math.max(...x.map(r=>r.imp[0])));
F+=m;HD+=hd+Math.abs(A.length-B.length);VO+=vo;RB+=rb}
console.log("TOTAL",ca,ba,"frames",F,"hsDiff",HD,"viewOutsidePunch",VO,"ratioBad",RB);
