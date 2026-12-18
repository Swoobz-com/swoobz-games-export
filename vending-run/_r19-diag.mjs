import { launch, sleep } from './_orch-r16-lib.mjs'
const b = await launch(false)
const p = await b.newPage()
await p.setViewport({width:1920,height:1080,deviceScaleFactor:1})
await p.bringToFront()
await p.goto(process.env.URL||'http://localhost:5297/',{waitUntil:'networkidle2'})
await sleep(3500)
console.log(await p.evaluate(()=>{
  const st=[...document.querySelectorAll('style')].map(s=>s.textContent).join('\n')
  const i=st.indexOf('B2 - THE BALANCE WELL')
  const w=document.querySelector('.vend-console-balrow .vend-ledwell')
  const cs=getComputedStyle(w)
  return {found:i>=0, snippet: i>=0? st.slice(i-260,i+700):null, flex:cs.flex, basis:cs.flexBasis, w:w.getBoundingClientRect().width}
}))
await b.close()
