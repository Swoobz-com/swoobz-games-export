import fs from "node:fs";const [,,c,k,...rs]=process.argv,D="data-a/";
const L=x=>JSON.parse(fs.readFileSync(D+c+".v1-"+k+x+".json","utf8")).rows;
const X=["f","g","r","s"].map(L);for(const i of rs)for(const q of ["px","la","ln","pc","k"])
console.log(i,q,X.map(r=>r[i][q]).join(" "),X[0][i].st,X[2][i].st);
