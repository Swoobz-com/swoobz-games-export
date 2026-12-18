import fs from "node:fs";const [,,a,b,k="px"]=process.argv;
const L=f=>JSON.parse(fs.readFileSync("data-a/"+f+".json","utf8")).rows;
const A=L(a),B=L(b),o=[];A.forEach((r,i)=>{if(JSON.stringify(r[k])!==JSON.stringify(B[i][k]))o.push(i)});
console.log(a,b,k,o.length,o.join(","));
