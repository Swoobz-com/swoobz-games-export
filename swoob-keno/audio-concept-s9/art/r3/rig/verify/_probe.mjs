import { S, loadData, makeInstance, regionQuads } from './lib_rig.mjs';
const d = loadData('cannon_tl.json');
const { sk } = makeInstance(d);
console.log(Object.keys(sk.drawOrder), Array.isArray(sk.drawOrder));
console.log(sk.slots.map(s=>s.data.name+':'+s.data.blendMode));
try { console.log(regionQuads(sk).map(q=>[q.slot,q.name,q.verts.map(v=>v.toFixed(1)).join(','),q.uvs.map(v=>v.toFixed(4)).join(',')])); } catch(e) { console.log('ERR', e.message); }
