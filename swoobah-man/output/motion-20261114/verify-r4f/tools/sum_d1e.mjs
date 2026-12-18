import fs from 'fs';
for (const f of process.argv.slice(2)) {
  const j = JSON.parse(fs.readFileSync('../data/' + f, 'utf8'));
  for (const [k, v] of Object.entries(j.v)) {
    const firstBack = v.plays.filter((p) => p[0] <= 0).length;
    console.log(f, k, 'preStage', v.pre.st, 'ctxHid', v.hid && v.hid.ctx.join(), 'plHid', v.hid && v.hid.pl, 'staleRises', JSON.stringify(v.staleFrameCueRises), 'staleVoices', v.staleFrameVoices, 'firstPlays<=0', firstBack, 'first6', JSON.stringify(v.plays.slice(0, 6)), 'ctxAfter', v.post.ctx.join(), 'made', v.post.made, 'msgs', v.msgs.length, 'pe', v.pe.length);
  }
}
