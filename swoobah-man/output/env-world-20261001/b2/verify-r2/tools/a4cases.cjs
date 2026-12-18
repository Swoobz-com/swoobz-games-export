/* verify-r1 A4/Security: the fault cases (all by request interception, nothing in the worktree is touched). exports cases(): list of name, routes, expect, pix */
const fs = require('fs'), path = require('path'); const L = require('./vlib.cjs');
const rd = (p) => fs.readFileSync(path.join(L.WT, p), 'utf8');
const z2 = JSON.parse(rd('assets/env-world/zone2/manifest.json')), idx = JSON.parse(rd('assets/env-world/zones.json'));
const J = (o) => ({ body: typeof o === 'string' ? o : JSON.stringify(o), type: 'application/json' });
const R2 = 'assets/env-world/zone2/manifest.json', RI = 'assets/env-world/zones.json', A = 'assets/env-world/zone2/';
const clone = (o) => JSON.parse(JSON.stringify(o));
const m2 = (f) => { const m = clone(z2); f(m); return { [R2]: J(m) }; };
const ix = (f) => { const x = clone(idx); f(x); return { [RI]: J(x) }; };
const e404 = () => ({ status: 404, body: '', type: 'text/plain' });
const garbage = { body: 'not a png at all', type: 'image/png' };
const Z1ONLY = { z1: 'ready', z2: 'dropped' }, FC = { env: 'failclosed' }, ANY2 = { z1: 'ready', z2: 'any' };
const renameId = (m, from, to) => { const s = JSON.stringify(m).split('"' + from + '"').join('"' + to + '"'); Object.keys(m).forEach((k) => delete m[k]); Object.assign(m, JSON.parse(s)); };
module.exports = { L, z2, idx, J, R2, RI, A, clone, m2, ix, e404, garbage, Z1ONLY, FC, ANY2, renameId };
