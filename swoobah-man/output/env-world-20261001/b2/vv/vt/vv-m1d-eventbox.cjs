/* verotty M1d line 5: the event-box check (manifest box and derived box), zone-1 reach, and an independent bound on what the event really draws */
const { makeEnv, MAN1 } = require('./vv-m1d-env.cjs'); const clone = (o) => JSON.parse(JSON.stringify(o)); const out = [];
async function load(name, mut, expectReady) {
  const m = clone(MAN1); mut(m); const e = makeEnv({ zones: [{ id: 'zone1', man: m }] }); const r = await e.run(); const c = e.E.census(); const z = c.zones[0];
  const row = { name, zoneReady: z.ready, failed: z.failed && String(z.failed).slice(0, 110), box: z.box, reach: z.reachPx, buildMargin: z.buildMarginPx, expectReady, PASS: z.ready === expectReady }; out.push(row); console.log((row.PASS ? 'PASS ' : 'FAIL ') + JSON.stringify(row)); return row;
}
(async () => {
  const E = MAN1.events[0], B = MAN1.box; console.log('zone1 box', B, 'event', E.x, E.y, 'dx', E.dxMin, E.dxMax, 'rise', E.riseMin, E.riseMax);
  await load('zone 1 unchanged', () => {}, true);
  await load('manifest box: event on the left edge (x = box x0)', (m) => { m.events[0].x = B[0]; }, true);
  await load('manifest box: event 1 px left of the box', (m) => { m.events[0].x = B[0] - 1; }, false);
  await load('manifest box: event 1 px above the box', (m) => { m.events[0].y = B[1] - 1; }, false);
  await load('manifest box: event 1 px below the box', (m) => { m.events[0].y = B[3] + 1; }, false);
  await load('manifest box: event far right (x + 3000)', (m) => { m.events[0].x = Math.min(m.events[0].x + 3000, 9000); }, false);
  await load('NO manifest box: event unchanged', (m) => { delete m.box; }, true);
  await load('NO manifest box: event 3000 px away (derived box swallows it?)', (m) => { delete m.box; m.events[0].x = 100; m.events[0].flash = undefined; delete m.events[0].flash; }, null);
})();
