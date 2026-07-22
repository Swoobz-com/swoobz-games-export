// Jesse walk 7: robust play. Wait real START RUN; on my turn tap FAST; verify registration; build mult; find bank.
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'fs';
const CHROME='C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const OUT='shots'; mkdirSync(OUT,{recursive:true});
const URL='http://localhost:8304';
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const b=await puppeteer.launch({executablePath:CHROME,headless:'new',
  userDataDir:'C:\\Users\\Erstr\\AppData\\Local\\Temp\\claude-jesse-prof-'+Date.now(),
  args:['--no-sandbox','--autoplay-policy=no-user-gesture-required']});
const page=await b.newPage();
const errs=[]; page.on('pageerror',e=>errs.push(e.message)); page.on('console',m=>{if(m.type()==='error')errs.push(m.text());});
await page.setViewport({width:1180,height:780,deviceScaleFactor:1.5});
const txt=async(s)=>page.evaluate((x)=>{const e=document.querySelector(x);return e?(e.innerText||'').replace(/\n+/g,' ').trim():'<<absent>>';},s);
const shot=async(n)=>{await page.screenshot({path:`${OUT}/${n}.png`});};
const snap=async()=>({bal:await txt('#balance'),mult:await txt('#mult-val'),next:await txt('#mult-next'),status:await txt('#turn-status'),action:await txt('#btn-action'),banner:await txt('#banner')});
const TX=[265,372,480,589,696]; const TY=351;

await page.goto(URL,{waitUntil:'load'}); await sleep(2600);
await (await page.$('#entry-start')).click(); await sleep(900);
await page.evaluate(()=>{const s=document.querySelector('#intro-skip');if(s)s.click();}); await sleep(700);
// wait for real START RUN
for(let i=0;i<30;i++){ if(/start run/i.test(await txt('#btn-action'))) break; await sleep(400); }
console.log('action before start:', await txt('#btn-action'));
await (await page.$('#btn-action')).click();
console.log('clicked START RUN');

let banked=false;
for(let sec=0; sec<9 && !banked; sec++){
  // wait for MY turn (tap hint) or end
  let phase='';
  for(let i=0;i<60;i++){ await sleep(300); const a=await txt('#btn-action'),bn=await txt('#banner'); if(/tap a glow|your turn/i.test(a)){phase='turn';break;} if(/banked|play again/i.test(bn)){phase='end';break;} if(/bank|cash out|secure|descend|leave with/i.test(a)){phase='bank';break;} }
  if(phase==='end'){ console.log('sec',sec,'run ended (NPC phase)'); break; }
  if(phase===''){ console.log('sec',sec,'no turn detected (timeout)'); break; }
  const s0=await snap(); console.log(`\n== SEC ${sec} MY TURN == mult=${s0.mult} next="${s0.next}" action="${s0.action}"`);
  await shot(`50-sec${sec}-turn`);
  if(phase==='bank'){ // primary action offers banking
    if(sec>=2){ console.log('BANKING:',s0.action); await (await page.$('#btn-action')).click(); await sleep(1600); await shot('51-banked'); banked=true; break; }
  }
  // tap a pioneer tile FAST. Try tile positions; verify status/mult changes.
  let landed=false;
  for(const xi of [0,2,4,1,3]){
    await page.mouse.click(TX[xi],TY);
    await sleep(350);
    const st=await txt('#turn-status');
    if(/step|out onto|holds|safe|choos|crossing|sprung|caught|dead/i.test(st)){ landed=true; console.log(`tapped tile idx${xi} -> status="${st}"`); break; }
  }
  if(!landed) console.log('WARN tap did not visibly register at sec',sec);
  await sleep(1600);
  const s1=await snap();
  console.log(`  after: mult=${s1.mult} status="${s1.status}" action="${s1.action}" bal=${s1.bal}`);
  await shot(`50-sec${sec}-after`);
  if(/dead|caught|trap sprung|you lost|busted/i.test(s1.status+s1.banner)){ console.log('*** DIED sec',sec); await sleep(1500); await shot('52-death'); console.log('death banner:', await page.evaluate(()=>document.querySelector('#banner')?.innerText.replace(/\n+/g,' | ')||'')); banked=true; break; }
  if(/banked|play again/i.test(s1.banner)){ console.log('run ended after tap:', s1.banner.slice(0,100)); banked=true; break; }
}
await sleep(500); await shot('53-final');
const f=await snap();
console.log('\nFINAL mult=',f.mult,'bal=',f.bal);
console.log('FINAL banner:', await page.evaluate(()=>document.querySelector('#banner')?.innerText.replace(/\n+/g,' | ')||'<<none>>'));
console.log('ERRORS:', errs.length?errs.join(' | '):'NONE');
await b.close();
console.log('DONE7');
