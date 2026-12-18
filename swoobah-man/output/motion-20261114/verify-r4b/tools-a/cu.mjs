import fs from "node:fs";const D="data-a/",o={};let dec=0,n=0,len=new Set();
for(const f of fs.readdirSync(D).filter(x=>/^ca.*v2-\d+-\d+\.json$/.test(x))){
const R=JSON.parse(fs.readFileSync(D+f,"utf8")).rows;let p=null;n++;for(const r of R){
const c=r.cue.split(",").map(Number);len.add(c.length);if(p)c.forEach((v,k)=>{
if(v<p[k])dec++;if(v>p[k]){const q=k+":"+r.ph+(r.st?"/"+r.st:"");o[q]=(o[q]||0)+1}});p=c}}
console.log("files",n,"len",[...len],"decreases",dec,JSON.stringify(o));
