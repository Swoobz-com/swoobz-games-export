import fs from 'node:fs';
import {resolve, relative} from 'node:path';
import {syncBuiltinESMExports} from 'node:module';
import puppeteer from 'puppeteer-core';
import {spawnSync} from 'node:child_process';
const GAME=process.env.ASTRA_GAME, E=process.env.ASTRA_EVIDENCE;
const write=fs.writeFileSync.bind(fs), mkdir=fs.mkdirSync.bind(fs);
fs.writeFileSync=function(p,...args){
 if(typeof p==='string'||p instanceof URL){let abs=resolve(p instanceof URL?p.pathname:p), rel=relative(resolve(GAME,'output'),abs);
 if(!rel.startsWith('..')&&!abs.startsWith(resolve(E))){const dest=resolve(E,'artifacts',rel);mkdir(resolve(dest,'..'),{recursive:true});return write(dest,...args);}}
 return write(p,...args);
};
syncBuiltinESMExports();
const launch=puppeteer.launch.bind(puppeteer), children=[];
puppeteer.launch=async function(opts){const b=await launch(opts);children.push(b.process());return b;};
process.on('exit',()=>{for(const p of children)if(p&&p.exitCode===null&&!p.killed)spawnSync('taskkill.exe',['/PID',String(p.pid),'/T','/F'],{stdio:'ignore'});});
