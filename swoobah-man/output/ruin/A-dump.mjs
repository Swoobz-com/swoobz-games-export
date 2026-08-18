import { pathToFileURL } from 'node:url';
const src = process.argv[2];
const mod = await import(pathToFileURL(src).href);
const { LAYOUT } = mod.default;
LAYOUT.forEach((row, i) => console.log(String(i).padStart(2, '0') + ' ' + row));
