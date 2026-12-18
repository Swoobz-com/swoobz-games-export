/* verotty M1c (h): validateManifest cost on the shipped zone-1 manifest, v7c vs v7b, 2000 runs each (load-time only). */
const fs = require('fs'); const WT = 'C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man';
const man = fs.readFileSync(WT + '/assets/env-world/zone1/manifest.json', 'utf8');
const V = require('./vv-vm.cjs').make(); const N = 2000; let t = process.hrtime.bigint(); for (let i = 0; i < N; i++) V.validateManifest(JSON.parse(man), 'zone1');
const ms = Number(process.hrtime.bigint() - t) / 1e6 / N; console.log(process.env.VVTAG || 'v7c', 'validateManifest ms/run', ms.toFixed(4));
