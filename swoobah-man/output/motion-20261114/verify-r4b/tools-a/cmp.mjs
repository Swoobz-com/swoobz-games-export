import fs from "node:fs";const [,,a,b]=process.argv,D="data-a/";
const L=f=>JSON.parse(fs.readFileSync(D+f+".json","utf8"));
const A=L(a).rows,B=L(b).rows,n=Math.min(A.length,B.length),o=[],J=JSON.stringify;
for(const k of "st t px ln la lan imp ld cue v hs e ph bn ck pc".split(" ")){let f=-1,c=0;
for(let i=0;i<n;i++)if(J(A[i][k])!==J(B[i][k])){c++;if(f<0)f=i}
o.push(k+":"+f+"/"+c)}
console.log(a,b,"rows",A.length,B.length,o.join(" "),
"plays",J(L(a).plays)===J(L(b).plays)?"eq":"DIFF");
