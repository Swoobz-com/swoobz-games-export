import fs from'node:fs';const[,,a,b]=process.argv,L=f=>JSON.parse(fs.readFileSync('C:/v4b/data-b/'+f+'.json')),A=L(a),B=L(b);
const sub=(s,t)=>s.split(',').map((v,i)=>v-t.split(',')[i]).join();
const d=(o,i,k)=>{const r=o.rows[i],r0=o.rows[0];return k=='sm'?r.sg.replace(/\d/g,'#'):k=='cu'||k=='ac'?sub(r[k],r0[k]):r[k]};
let rv=A.rows.length;
for(let i=0;i<rv;i++)if(A.rows[i].st!==B.rows[i].st){rv=i;break}
const fd=k=>{for(let i=0;i<A.rows.length;i++)if(d(A,i,k)!==d(B,i,k))return i;return '-'};
const pl=o=>o.pl.filter(e=>e[0]-o.rows[0].f<rv&&e[0]>=o.rows[0].f).map(e=>(e[0]-o.rows[0].f)+e[1].slice(4)).join(' ');
const o=['sm','th','cu','ac','an'].map(k=>k+':'+fd(k)).join(' ');
console.log(a,'vs',b,'reveal',rv,o,'plEq',pl(A)==pl(B),'|',pl(A),'|',pl(B));
const ch=(o,k)=>o.rows.map((r,i)=>i&&d(o,i,k)!==d(o,i-1,k)?i:-1).filter(i=>i>=0&&i<rv).join();
console.log(' chg sm',ch(A,'sm'),'|',ch(B,'sm'));
console.log(' chg th',ch(A,'th').slice(0,60),'|',ch(B,'th').slice(0,60));
