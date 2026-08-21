import { runControl } from './rvctrl.mjs';
const t0 = Date.now();
const R = runControl((s) => console.log(s));
console.log('\nelapsed', ((Date.now()-t0)/1000).toFixed(1), 's');
