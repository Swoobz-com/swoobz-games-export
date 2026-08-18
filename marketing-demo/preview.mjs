// PREVIEW THE MARKETING DEMO LOCALLY, the way a static host will serve it.
//
//   node marketing-demo/build-demo.mjs      (first — this serves what that produced)
//   node marketing-demo/preview.mjs         -> http://localhost:5346
//
// Deliberately NO websocket relay. server.mjs (`npm start`) attaches one; Vercel cannot. Using the
// bare request handler instead of createStandoffServer is what makes this an honest rehearsal: if
// something in the demo secretly still needs the relay, it fails HERE rather than in front of an
// audience. It keeps the same Range/206 support Vercel's CDN provides, so video seeking behaves.
//
// The '.ts' extension is mandatory — node's type stripping does not resolve extensionless or
// rewritten specifiers. See the note at the top of server.mjs.
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { createStandoffRequestHandler } from '../src/server/staticServer.ts';

// Defaults to marketing-demo/out, but takes any folder — so a copy STAGED FOR HANDOFF can be
// rehearsed from where it will actually be zipped, rather than trusting that the copy matched.
//   node marketing-demo/preview.mjs
//   node marketing-demo/preview.mjs output/standoff-demo/DEPLOY-THIS
const arg = process.argv[2];
const OUT = arg ? resolve(process.cwd(), arg) : fileURLToPath(new URL('./out', import.meta.url));
if (!existsSync(join(OUT, 'index.html'))) {
  console.error(`[demo] no index.html in ${OUT}`);
  console.error('[demo] build it first:  node marketing-demo/build-demo.mjs');
  process.exit(1);
}

const port = Number(process.env.PORT ?? 5346);
const server = createServer(createStandoffRequestHandler(OUT));
server.on('error', (err) => {
  console.error('[demo] server error:', err);
  process.exit(1);
});
server.listen(port, '127.0.0.1', () => {
  console.log(`[demo] serving ${OUT}`);
  console.log(`[demo] open http://localhost:${port}   (no relay — exactly what Vercel gives you)`);
});
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => { server.close(); process.exit(0); });
}
