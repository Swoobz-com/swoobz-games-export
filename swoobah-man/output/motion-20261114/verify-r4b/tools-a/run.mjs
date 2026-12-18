import puppeteer from "puppeteer-core";import fs from "node:fs";
import {INSTALL} from "../../alive/lib.mjs";
const [,,port,vp,env,tag,names,flags=""]=process.argv,U=new URL(".",import.meta.url);
const rd=f=>fs.readFileSync(new URL(f,U),"utf8");
const VP={desktop:{width:1280,height:720,deviceScaleFactor:1},
phone:{width:390,height:844,deviceScaleFactor:1,isMobile:true,hasTouch:true}};
const {SC}=await import("./sc.mjs"),X="C:/Program Files/Google/Chrome/Application/chrome.exe";
const b=await puppeteer.launch({executablePath:X,headless:true,protocolTimeout:3600000,
args:["--no-sandbox","--force-device-scale-factor=1"]});
for(const nm of names.split(",")){const p=await b.newPage(),errs=[];
p.on("pageerror",e=>errs.push(String(e)));
await p.evaluateOnNewDocument(rd("../../verify-r4/tools/my1page.js"));
await p.evaluateOnNewDocument(rd("pg.js"));await p.setViewport(VP[vp]);
if(flags.includes("rm"))
await p.emulateMediaFeatures([{name:"prefers-reduced-motion",value:"reduce"}]);
const w=(s,t)=>p.waitForFunction(s,{timeout:t||90000,polling:100});
await p.goto("http://127.0.0.1:"+port+"/boardxl.html"+(env=="1"?"?env=new":""),
{waitUntil:"networkidle0"});
await w("window.BOARD_XL_READY===true&&window.SwoobahXLPlay.__artReady().all===true");
if(env=="1")await w("window.__envReady&&window.__envReady()");
if(!flags.includes("nosfx"))await w("window.SwoobahXLSfx&&window.SwoobahXLSfx.poll");
await p.evaluate(INSTALL);const [ops,o]=SC(nm);
const r=await p.evaluate((a,c)=>window.__go(a,c),ops,o);r.errs=errs;r.ops=ops;r.o=o;
fs.writeFileSync(new URL("../data-a/"+tag+"."+nm+".json",U),JSON.stringify(r));
console.log(tag,nm,"rows",r.rows.length,"errs",errs.length,"amt",r.amt,
"end",JSON.stringify(r.rows.at(-1)).slice(0,330));await p.close()}
await b.close();
