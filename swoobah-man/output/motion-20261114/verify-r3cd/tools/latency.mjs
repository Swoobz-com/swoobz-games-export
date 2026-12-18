// node latency.mjs <port> <desktop|phone> <def|env> <n>: synchronous click-to-commit cost (capture listener to after the handler)
import { launch, open } from './lib3.mjs';
import fs from 'node:fs';
const [, , port, dev, pg, N] = process.argv;
const phone = dev === 'phone';
const INIT = fs.readFileSync(new URL('./latinit.js', import.meta.url), 'utf8');
const b = await launch(); const res = [];
for (let r = 0; r < +N; r++) {
  const p = await open(b, phone ? { w: 390, h: 844, dpr: 2, mobile: true, manual: false, env: pg === 'env', port: +port } : { w: 1600, h: 900, dpr: 1, manual: false, env: pg === 'env', port: +port });
  await p.evaluate(INIT);
  await p.evaluate((s) => window.__seed(s), 8 + r);
  for (let i = 0; i < 60; i++) await p.evaluate(() => new Promise((q) => requestAnimationFrame(() => q())));
  const bb = await (await p.$('#go')).boundingBox();
  if (r % 2 === 0) { if (phone) await p.touchscreen.tap(bb.x + bb.width / 2, bb.y + bb.height / 2); else await p.mouse.click(bb.x + bb.width / 2, bb.y + bb.height / 2); }
  else await p.keyboard.press('Space');
  await new Promise((q) => setTimeout(q, 300));
  res.push(await p.evaluate(() => window.__L[window.__L.length - 1]));
  await p.close();
}
console.log(JSON.stringify({ port, dev, pg, res }));
await b.close();
