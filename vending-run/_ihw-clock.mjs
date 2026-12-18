// D2 — where is the canteen clock at rest on desktop, and where is the console?
// Measures the plate rect, derives the alcove rect from the module consts, and
// finds the clock by scanning the ORIGINAL plate PNG is not possible here, so
// instead it reports the plate mapping + the control-column rect so the nudge
// can be computed in plate fractions.
import puppeteer from 'puppeteer-core'
const EXE = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const ALCOVE = { left: 0.3201, right: 0.5999, top: 0.2572, floor: 0.7214 }
const browser = await puppeteer.launch({ executablePath: EXE, headless: 'new', args: ['--window-size=1500,1000'] })
try {
  for (const v of [{ n: '1440x900', w: 1440, h: 900 }, { n: '1280x800', w: 1280, h: 800 }]) {
    const page = await browser.newPage()
    await page.setViewport({ width: v.w, height: v.h, deviceScaleFactor: 1 })
    await page.goto('http://localhost:5294/', { waitUntil: 'networkidle2', timeout: 30000 })
    await new Promise((r) => setTimeout(r, 3600))
    const m = await page.evaluate(() => {
      const g = (s) => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return { l: +b.left.toFixed(1), r: +b.right.toFixed(1), t: +b.top.toFixed(1), b: +b.bottom.toFixed(1), w: +b.width.toFixed(1), h: +b.height.toFixed(1) } }
      const cam = document.querySelector('.vend-roomcam')
      const plate = cam?.firstElementChild
      const pb = plate?.getBoundingClientRect()
      return {
        plate: pb ? { l: +pb.left.toFixed(1), t: +pb.top.toFixed(1), w: +pb.width.toFixed(1), h: +pb.height.toFixed(1) } : null,
        controls: g('.vend-controls'),
        turntable: g('.vend-turntable'),
        vw: window.innerWidth,
      }
    })
    const p = m.plate
    const niche = { l: p.l + p.w * ALCOVE.left, r: p.l + p.w * ALCOVE.right }
    console.log(`\n=== ${v.n} ===`)
    console.log(' plate    ', JSON.stringify(p), ` (x${(p.w / m.vw).toFixed(2)} viewport width)`)
    console.log(' niche    ', `l=${niche.l.toFixed(1)} r=${niche.r.toFixed(1)} w=${(niche.r - niche.l).toFixed(1)}`)
    console.log(' turntable', JSON.stringify(m.turntable))
    console.log(' controls ', JSON.stringify(m.controls))
    // slack between the cabinet BODY (0.0808..0.9192 of the turntable) and the niche
    const tt = m.turntable
    const body = { l: tt.l + tt.w * (42 / 520), r: tt.l + tt.w * (478 / 520) }
    console.log(' body     ', `l=${body.l.toFixed(1)} r=${body.r.toFixed(1)}`)
    console.log(' slack    ', `left=${(body.l - niche.l).toFixed(1)} right=${(niche.r - body.r).toFixed(1)}`)
    await page.close()
  }
} finally { await browser.close() }
