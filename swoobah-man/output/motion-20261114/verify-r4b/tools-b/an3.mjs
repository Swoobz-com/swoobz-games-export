import fs from'node:fs';const[,,a,b,k]=process.argv,L=f=>JSON.parse(fs.readFileSync('C:/v4b/data-b/'+f+'.json'));
const A=L(a),B=L(b),g=r=>(r.sg.match(new RegExp('<[a-z]+ id="'+k+'"([^>]*)>([^<]*)<'))||[]).slice(1).join('~');
let rv=A.rows.length;for(let i=0;i<rv;i++)if(A.rows[i].st!==B.rows[i].st){rv=i;break}
const U=o=>[...new Set(o.rows.slice(0,rv).map(g))];console.log(k,'rv',rv,JSON.stringify(U(A)).slice(0,150),'|',JSON.stringify(U(B)).slice(0,150));
