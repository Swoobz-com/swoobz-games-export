import fs from 'fs';
const BS = String.fromCharCode(92);
function strip(src){
  let out='', i=0, n=src.length;
  while(i<n){
    const c=src[i], d=src[i+1];
    if(c==='/'&&d==='*'){ const j=src.indexOf('*/',i+2); i=j+2; out+=' '; continue; }
    if(c==='/'&&d==='/'){ while(i<n&&src[i]!=='\n')i++; continue; }
    if(c==='"'||c==="'"){ let q=c; out+=c; i++; while(i<n&&src[i]!==q){ if(src[i]===BS){out+=src[i++];} out+=src[i++]; } out+=src[i++]; continue; }
    if(c==='`'){ out+=c;i++; while(i<n&&src[i]!=='`'){ if(src[i]===BS){out+=src[i++];} out+=src[i++]; } out+=src[i++]; continue; }
    if(c==='/'){
      const p=out.replace(/\s+$/,'').slice(-1);
      if('(,=:[!&|?{};+-*%<>~^'.includes(p)||p===''){ out+=c;i++; let inCls=false; while(i<n){ const ch=src[i]; if(ch===BS){out+=ch+src[i+1];i+=2;continue;} if(ch==='[')inCls=true; if(ch===']')inCls=false; if(ch==='/'&&!inCls){out+=ch;i++;break;} out+=ch;i++; } continue; }
    }
    out+=c;i++;
  }
  return out.replace(/\r/g,'').split('\n').map(s=>s.replace(/\s+$/,'').trim()).filter(s=>s.length).join('\n');
}
const [a,b,oa,ob]=process.argv.slice(2);
fs.writeFileSync(oa,strip(fs.readFileSync(a,'utf8')));
fs.writeFileSync(ob,strip(fs.readFileSync(b,'utf8')));
