import { createRequire } from 'node:module';
const req = createRequire(import.meta.url);
console.log('puppeteer-core at', req.resolve('puppeteer-core'));
for (const m of ['acorn', 'esbuild', 'terser', 'esprima', 'typescript']) { try { console.log(m, req.resolve(m)); } catch { console.log(m, 'no'); } }
