/* _qa-stick7.mjs — DIAGNOSTIC ONLY. Tunnel rows + GATE, specifically. */
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
const here = dirname(fileURLToPath(import.meta.url))
const load = (f) => { new Function(readFileSync(join(here, 'js', f), 'utf8')).call(globalThis) }
for (const f of ['tables.js','maze.js','entities.js','math.js','round.js','game.js']) load(f)
const M = globalThis.SwoobahMaze, E = globalThis.SwoobahEntities, G = globalThis.SwoobahGame
const D = { up:[0,-1], down:[0,1], left:[-1,0], right:[1,0] }
const L = console.log
function fresh(){ const s=G.newGame(); s.hunters=[]; s.round.phase={kind:'none'}; s.phase='play'
  for(let i=0;i<s.grid.orbs.length;i++){s.grid.orbs[i]=false;s.grid.power[i]=false}; return s }
L(''); L('TUNNEL-ROW + GATE STICK CHECK'); L('='.repeat(70))
for (const [col,row,run,from] of [[9,9,'up',12],[18,9,'up',12],[9,21,'down',18],[18,21,'down',18]]) {
  const s=fresh(), p=s.player
  p.x=E.centreOf(col); p.y=E.centreOf(from); p.col=col; p.row=from; p.dir=run; p.wantDir=run; p.acc=0
  for(let f=0;f<400;f++) G.tick(s)
  const nb={}; for(const k of ['up','left','down','right']){
    const nc=M.wrapCol(p.col+D[k][0],p.row), nr=p.row+D[k][1]
    nb[k]=(nr>=0&&nr<M.H&&!M.isWall(s.grid,nc,nr))?'open':'wall' }
  L('')
  L(`  run ${run} column ${col} into TUNNEL row ${row}`)
  L(`    rest tile (${p.col},${p.row}) px(${p.x},${p.y}) offCentre(${p.x%8-4},${p.y%8-4}) dir=${p.dir}`)
  L(`    neighbours ${JSON.stringify(nb)}`)
  for (const k of ['up','left','down','right']) {
    const s2=fresh(), q=s2.player
    q.x=p.x;q.y=p.y;q.col=p.col;q.row=p.row;q.dir=p.dir;q.wantDir=k;q.acc=0
    let moved=false
    for(let f=0;f<300;f++){const bx=q.x,by=q.y;G.tick(s2);if(q.x!==bx||q.y!==by){moved=true;break}}
    L(`      press ${k.padEnd(6)} (${nb[k].padEnd(4)}) -> ${moved?'moves':'*** NOTHING ***'}`)
  }
}
// GATE
{
  const s=fresh(), g=M.GATE
  const nb={}; for(const k of ['up','left','down','right']){
    const nc=M.wrapCol(g.col+D[k][0],g.row), nr=g.row+D[k][1]
    nb[k]=(nr>=0&&nr<M.H&&!M.isWall(s.grid,nc,nr))?'open':'wall' }
  L(''); L(`  GATE (${g.col},${g.row}) neighbours ${JSON.stringify(nb)} — reachable only along row 1;`)
  L('  a freeze ON the gate tile is moot: touching it banks the run on the same frame.')
}
L(''); L('='.repeat(70))
