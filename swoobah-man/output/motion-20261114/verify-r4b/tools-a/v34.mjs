import fs from "node:fs";const [,,n]=process.argv;
const R=JSON.parse(fs.readFileSync("data-a/"+n+".json","utf8")).rows.filter(r=>r.imp);
const c=R.findIndex(r=>r.st=="caught"),d=R.map(r=>r.imp[1]),p=R.map(r=>r.imp[0]);
const h=d.findIndex((x,i)=>i>c&&c>=0&&x<1),lz=d.findLastIndex(x=>x>0)+1;
console.log(n,"caughtRow",c,"t@caught",c<0?"":R[c].t,"dimMax",Math.max(...d),"dimBelow1Row",h,
"dimZeroRow",lz,"dimEnd",d.at(-1),"ldEnd",R.at(-1).ld,
"punch",c<0?"":p.slice(c,c+12).map(x=>x.toFixed(5)).join(" "),"punchMaxAll",Math.max(...p),
"punchEnd",p.at(-1),"view0",R[0].v.join(),"viewEnd",R.at(-1).v.join());
