/* verotty M1d line 3 (static): per-function allocation syntax counts in the per-frame call tree, v7c vs v7d (function bodies cut by brace matching). */
const fs = require('fs'); const WT = 'C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man';
const ENV = 'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/env-world-20261001';
const V = { v6: fs.readFileSync(ENV + '/zone1/engine/source-snapshot/envworld.v6-9ddd9ab0.js', 'utf8'), v7c: fs.readFileSync(ENV + '/m1c/source-snapshot/envworld.v7c-2779e7d6.js', 'utf8'), v7d: fs.readFileSync(WT + '/js/envworld.js', 'utf8') };
function body(src, name) { let at = -1, from = 0; for (;;) { at = src.indexOf('function ' + name + '(', from); if (at < 0) return null; const cc = src.charCodeAt(at - 1); if (cc === 32 || cc === 9 || cc === 10 || isNaN(cc)) break; from = at + 1; } let i = src.indexOf('{', at), d = 0, j = i; for (; j < src.length; j++) { const ch = src[j]; if (ch === '{') d++; else if (ch === '}') { d--; if (!d) break; } } return src.slice(i, j + 1); }
const PAT = { closures: /function *[(]/g, arrows: /=>/g, forEach: /[.](forEach|map|filter|some|every|reduce)[(]/g, arrLit: /(=|[(]|,|return|:) *[[]/g, objLit: /(=|[(]|,|return|:) *[{]/g, join: /[.](join|slice|concat|split|sort)[(]/g, news: /new +[A-Z][A-Za-z]*/g, keys: /Object[.]keys[(]/g };
const names = ['drawBack', 'drawMid', 'drawFront', 'manageZones', 'frameFacts', 'zoneEvs', 'eachZone', 'drawFlash', 'drawE1Back', 'drawSparks', 'drawDome', 'drawRipple', 'laneClip', 'drawPlantGroups', 'drawLayers', 'drawSteams', 'drawSteam', 'drawPoolFlow', 'drawHalo', 'drawBubbles', 'drawStone', 'drawStoneRing', 'eventAt', 'blocked', 'twAt', 'ampNow', 'update', 'oldLavaBreath', 'oldLanterns', 'mapView', 'lanternGuard', 'sparkOf', 'sparkPos'];
const tot = {}; Object.keys(V).forEach((v) => { tot[v] = {}; });
const rows = [];
names.forEach((n) => { const row = { fn: n }; Object.keys(V).forEach((v) => { const b = body(V[v], n); row[v] = b ? Object.keys(PAT).map((k) => (b.match(PAT[k]) || []).length) : null; if (b) row[v + '_len'] = b.length; }); rows.push(row); });
console.log('columns: ' + Object.keys(PAT).join(' '));
rows.forEach((r) => { const same = JSON.stringify(r.v7c) === JSON.stringify(r.v7d); console.log((same ? '  same ' : '  DIFF ') + r.fn.padEnd(16) + ' v7c ' + JSON.stringify(r.v7c) + ' v7d ' + JSON.stringify(r.v7d) + (r.v6 ? ' v6 ' + JSON.stringify(r.v6) : '')); });
const sum = (v) => { const s = new Array(Object.keys(PAT).length).fill(0); rows.forEach((r) => { if (r[v]) r[v].forEach((x, i) => { s[i] += x; }); }); return s; };
console.log('TOTAL v6 ' + JSON.stringify(sum('v6')) + '\nTOTAL v7c ' + JSON.stringify(sum('v7c')) + '\nTOTAL v7d ' + JSON.stringify(sum('v7d')));
fs.writeFileSync(__dirname + '/../vv-allocscan.json', JSON.stringify({ columns: Object.keys(PAT), rows, totals: { v6: sum('v6'), v7c: sum('v7c'), v7d: sum('v7d') } }, null, 1));
