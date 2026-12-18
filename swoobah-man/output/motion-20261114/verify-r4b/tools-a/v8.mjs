import fs from "node:fs";const [,,k,...cs]=process.argv,D="data-a/";
const L=(c,x)=>JSON.parse(fs.readFileSync(D+c+".v1-"+k+x+".json","utf8")).rows;
const F=cs.flatMap(c=>[L(c,"f"),L(c,"g")]),R=cs.flatMap(c=>[L(c,"r"),L(c,"s")]);
const rv=F[0].findIndex((r,i)=>r.st!==R[0][i].st),bad=[];let nz=0;
for(let i=0;i<rv;i++){const a=new Set(F.map(x=>x[i].px)),b=R.map(x=>x[i].px);
if(new Set([...a,...b]).size>1)nz++;if(!b.some(x=>a.has(x)))bad.push(i)}
console.log(k,cs.join("+"),"reveal",rv,"noisyRows",nz,"disjointRows",bad.join(",")||"none");
