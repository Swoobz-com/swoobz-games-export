const fs=require('fs');
const g=fs.readFileSync('C:/Users/Erstr/swoobz-keno/app/platform/public/originals/keno/js/game.js','utf8');
const call=g.search(/(?<![\w$.])Cn\(/);
const start=g.lastIndexOf('async function ',call);
let end=g.indexOf('{',start);
for(let d=0;end<g.length;end++){if(g[end]==='{')d++;else if(g[end]==='}'&&--d===0)break;}
fs.writeFileSync(process.argv[2]+'/loop.js',g.slice(start,end+1));
console.log(g.slice(start,end+1));
for (const m of g.matchAll(/addEventListener\("keydown"[^]{0,400}/g)) console.log('---KEY---\n'+m[0].slice(0,420));
