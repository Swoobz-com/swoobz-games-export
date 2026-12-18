// Where exactly do two tiers differ on a console surface? Writes a red mask.
import { PNG } from 'pngjs'
import fs from 'node:fs'
const OUT = 'shots-inkhw/tierdiff'
for (const key of ['id', 'machine', 'cta', 'cutscene']) {
  const A = PNG.sync.read(fs.readFileSync(`${OUT}/${key}-TIDE.png`))
  const B = PNG.sync.read(fs.readFileSync(`${OUT}/${key}-OBSIDIAN.png`))
  const M = new PNG({ width: A.width, height: A.height })
  const rows = []
  for (let y = 0; y < A.height; y++) {
    let n = 0
    for (let x = 0; x < A.width; x++) {
      const i = (y * A.width + x) * 4
      const d = Math.max(Math.abs(A.data[i] - B.data[i]), Math.abs(A.data[i + 1] - B.data[i + 1]), Math.abs(A.data[i + 2] - B.data[i + 2]))
      const hit = d > 8
      if (hit) n++
      M.data[i] = hit ? 255 : A.data[i] >> 2
      M.data[i + 1] = hit ? 0 : A.data[i + 1] >> 2
      M.data[i + 2] = hit ? 0 : A.data[i + 2] >> 2
      M.data[i + 3] = 255
    }
    if (n > 0) rows.push(`y${y}:${n}`)
  }
  fs.writeFileSync(`${OUT}/mask-${key}.png`, PNG.sync.write(M))
  console.log(`${key}: changed rows -> ${rows.slice(0, 40).join(' ')}${rows.length > 40 ? ` … (+${rows.length - 40} rows)` : ''}`)
}
