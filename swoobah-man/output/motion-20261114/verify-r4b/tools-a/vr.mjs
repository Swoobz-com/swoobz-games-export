import fs from "node:fs";const [,,a,b,...rs]=process.argv;
const L=f=>JSON.parse(fs.readFileSync("data-a/"+f+".json","utf8")).rows,A=L(a),B=L(b);
for(const i of rs)console.log(i,A[i].ph,A[i].v.join(),"|",B[i].v.join(),"|",A[i].imp.join(),A[i].ck,B[i].ck);
