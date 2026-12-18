import fs from "node:fs";const [,,c,k]=process.argv;
const L=x=>JSON.parse(fs.readFileSync("data-a/"+c+".v1-"+k+x+".json","utf8")).rows;
const F=L("f"),G=L("g"),R=L("r"),S=L("s"),rv=F.findIndex((r,i)=>r.st!==R[i].st);
let fg=0,rOut=0,sOut=0,both=[];
for(let i=0;i<rv;i++){const f=F[i].px,g=G[i].px,r=R[i].px,s=S[i].px;if(f!==g)fg++;
const ro=r!==f&&r!==g,so=s!==f&&s!==g;if(ro)rOut++;if(so)sOut++;if(ro&&so)both.push(i)}
console.log(c,k,"reveal",rv,"preReveal F!=G",fg,"R not in{F,G}",rOut,"S not in{F,G}",sOut,
"both real runs outside",both.join(",")||"none");
