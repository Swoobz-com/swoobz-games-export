import fs from 'fs';
for (const e of ['def', 'env']) for (const v of ['d1280', 'p390']) for (const k of ['catch', 'cash']) {
  const j = JSON.parse(fs.readFileSync(`../data/d5_${e}_${v}_${k}.json`, 'utf8'));
  const bad = j.msgs.filter((m) => !/favicon/.test(m[2]) && !/favicon/.test(m[1]));
  console.log(e, v, k, 'ended', j.ended, 'secs', j.secs, 'banner', JSON.stringify(j.banner), 'plays', j.plays, 'contexts', j.made, j.ctx.join('+'), 'osc', j.osc, 'buf', j.buf, 'msgs', j.msgs.length, 'nonFav', bad.length, JSON.stringify(j.msgs.map((m) => m[1].slice(0, 50))), 'pe', j.pe.length, 'failed', JSON.stringify(j.failed), 'bot', j.bot);
}
