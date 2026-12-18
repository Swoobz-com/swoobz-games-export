const H = require("./a4cases.cjs"); const { m2, ix, J, R2, RI, A, e404, garbage, Z1ONLY, FC, ANY2, renameId, z2, clone } = H;
function cases4() {
  const c = [];
  const ev = (i) => ({ id: "EV" + i, x: 1000, y: 100, firstMs: 1000, periodMs: 9000, sigs: [{ n: 3, lean: 0, swell: 800, stag: 60 }], riseMin: 50, riseMax: 60, dxMin: -10, dxMax: 10 });
  c.push({ name: "man-events-13", routes: m2((m) => { m.events = []; for (let i = 0; i < 13; i++) m.events.push(ev(i)); }), expect: Z1ONLY });
  const rootProto = JSON.stringify(z2).replace("{", "{\"__proto__\":{\"polluted\":1,\"toString\":7},");
  c.push({ name: "man-root-proto-key", routes: { [R2]: J(rootProto) }, expect: ANY2, poll: true });
  const gProto = JSON.stringify(clone(z2)).replace("\"groups\":{", "\"groups\":{\"__proto__\":{\"polluted\":2},");
  c.push({ name: "man-groups-proto", routes: { [R2]: J(gProto.indexOf("polluted") < 0 ? JSON.stringify(Object.assign(clone(z2), { groups: {} })).replace("\"groups\":{", "\"groups\":{\"__proto__\":{\"polluted\":2},") : gProto) }, expect: ANY2, poll: true });
  for (const k of ["__proto__", "constructor", "toString", "hasOwnProperty", "prototype"]) {
    c.push({ name: "man-layer-id-" + k, routes: m2((m) => { m.layers[0].id = k; m.layers[0].group = k; }), expect: ANY2, poll: true });
    c.push({ name: "man-pool-id-" + k, routes: m2((m) => renameId(m, "P04", k)), expect: ANY2, poll: true });
    c.push({ name: "man-flowmask-id-" + k, routes: m2((m) => renameId(m, "P02", k)), expect: ANY2, poll: true });
  }
  for (const f of ["clean/S01-under.png", "clean/ST1-wall.png", "masks/P04.png", "masks/P02.png", "masks/P05.png", "layers/S01.png"]) {
    const nm = f.split("/").join("_").split(".").join("_");
    c.push({ name: "asset-404-" + nm, routes: { [A + f]: e404() }, expect: Z1ONLY });
    c.push({ name: "asset-garbage-" + nm, routes: { [A + f]: garbage }, expect: Z1ONLY });
  }
  return c;
}
module.exports = { cases4 };
