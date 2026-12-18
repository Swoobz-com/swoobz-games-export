import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
const root=resolve('C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man');
const port=Number(process.env.PORT_XL||5620),control=process.env.S44_CONTROL||'';
const out=resolve(process.env.VOUT||root+'/output/perf-s45-20260913/round17/build/s44-main/');mkdirSync(out,{recursive:true});
const md5=createHash('md5').update(readFileSync(root+'/js/xlplay.js')).digest('hex');
const server=spawn(process.execPath,['serve.mjs',String(port)],{cwd:root,stdio:['ignore','pipe','pipe']});
let slog='';server.stdout.on('data',d=>slog+=d);server.stderr.on('data',d=>slog+=d);
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
try{
 let up=false;for(let i=0;i<80;i++){try{if((await fetch(`http://127.0.0.1:${port}/boardxl.html`)).ok){up=true;break}}catch{}await sleep(100)}if(!up)throw new Error('strict port server did not start');
 const args=[root+'/tools/s41/_probe-s44.mjs'];if(control)args.push('--control='+control);
 const child=spawn(process.execPath,args,{cwd:root,env:{...process.env,PORT_XL:String(port),VOUT:out.endsWith('/')?out:out+'/',VMD5:md5},stdio:['ignore','pipe','pipe']});
 let log='';child.stdout.on('data',d=>{log+=d;process.stdout.write(d)});child.stderr.on('data',d=>{log+=d;process.stderr.write(d)});
 const code=await new Promise(r=>child.on('exit',r));writeFileSync(out+'/run.log',log+`\nEXIT=${code} UTC=${new Date().toISOString()} MD5=${md5}\n`);process.exitCode=code;
}finally{server.kill();writeFileSync(out+'/server.log',slog);}
