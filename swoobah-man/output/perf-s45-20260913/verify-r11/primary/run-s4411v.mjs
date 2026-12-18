import {spawn} from 'node:child_process';
const game='C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man';
const srv=spawn(process.execPath,[game+'/serve.mjs','5254'],{cwd:game,stdio:'ignore'});
try {
for(let i=0;i<50;i++){try{if((await fetch('http://127.0.0.1:5254/boardxl.html')).ok)break}catch{}await new Promise(r=>setTimeout(r,100))}
const p=spawn(process.execPath,[game+'/output/perf-s45-20260913/verify-r11/primary/s4411v.mjs'],{cwd:game,env:{...process.env,PORT_XL:'5254'},stdio:'inherit'});
process.exitCode=await new Promise(r=>p.on('exit',r));
}finally{srv.kill()}
