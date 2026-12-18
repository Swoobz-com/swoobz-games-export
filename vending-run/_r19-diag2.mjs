import { launch, sleep } from './_orch-r16-lib.mjs'
const b = await launch(false)
const p = await b.newPage()
await p.setViewport({width:1920,height:1080,deviceScaleFactor:1})
await p.bringToFront()
await p.goto(process.env.URL||'http://localhost:5297/',{waitUntil:'networkidle2'})
await sleep(3500)
console.log(await p.evaluate(()=>{
  const row=document.querySelector('.vend-console-balrow')
  const w=row.querySelector('.vend-ledwell')
  const bal=document.querySelector('.vend-console-bal')
  const con=document.querySelector('.vend-console')
  const blk=document.querySelector('.vend-console-block')
  return {con:con.getBoundingClientRect().width, conCS:getComputedStyle(con).padding+' / '+getComputedStyle(con).borderWidth,
    bal:bal.getBoundingClientRect().width, row:row.getBoundingClientRect().width, well:w.getBoundingClientRect().width,
    blk:blk.getBoundingClientRect().width, rowDisp:getComputedStyle(row).display, wellDisp:getComputedStyle(w).display}
}))
await b.close()
