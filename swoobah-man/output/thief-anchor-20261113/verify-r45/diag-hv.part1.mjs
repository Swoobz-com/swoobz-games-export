// verify-r45 diagnostic: re-uses the gate's own SETUP (cut out of the shipped gate text) and adds probes.
//   node diag-hv.mjs [--env=new]        cwd = a scratch game root
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import puppeteer from 'puppeteer-core';
const GATE = process.env.HVGATE || 'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/_qa-hit-visible.mjs';
const src = readFileSync(GATE, 'utf8');
const a = src.indexOf('const SETUP = ' + String.fromCharCode(96)) + 'const SETUP = `'.length, b = src.indexOf('\n})();' + String.fromCharCode(96) + ';', a) + '\n})();'.length;
const BT = String.fromCharCode(96);
let SETUP = new Function('H2B_SAMPLE_AFTER_BLOW_MS', 'return ' + BT + src.slice(a, b) + BT)(240);
const ENV_NEW = process.argv.includes('--env=new');
