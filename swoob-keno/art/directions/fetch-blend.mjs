import { readFileSync, writeFileSync } from 'node:fs';
const jobs = JSON.parse(readFileSync('jobs-blend.json','utf8'));
const H = { Authorization: `Key ${process.env.FAL_KEY}` };
const base = 'https://queue.fal.run/fal-ai/nano-banana-pro/requests/';
let pending = jobs.filter(j => j.n > 0);
const out = [];
for (let round = 0; round < 40 && pending.length; round++) {
  const next = [];
  for (const j of pending) {
    const s = await (await fetch(base + j.id + '/status', { headers: H })).json();
    if (s.status !== 'COMPLETED') { next.push(j); continue; }
    const r = await (await fetch(base + j.id, { headers: H })).json();
    const url = r.images?.[0]?.url;
    if (!url) { console.log('NO IMAGE', j.n, JSON.stringify(r).slice(0,300)); continue; }
    const buf = Buffer.from(await (await fetch(url)).arrayBuffer());
    const f = `d${String(j.n).padStart(2,'0')}.jpg`;
    writeFileSync(f, buf);
    out.push({ ...j, file: f, url, bytes: buf.length, w: r.images[0].width, h: r.images[0].height });
    console.log('saved', f, buf.length, r.images[0].width + 'x' + r.images[0].height);
  }
  pending = next;
  if (pending.length) await new Promise(r => setTimeout(r, 8000));
}
writeFileSync('results-blend.json', JSON.stringify(out, null, 1));
console.log('pending left:', pending.map(j => j.n));
