/* S45 r2 unit replay for the item 7-9 instrument helpers. This invokes each tool's no-browser
 * self-test branch, then checks the visual-diff input/hash guards directly. It never starts a server. */
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const GAME = resolve(HERE, '..', '..', '..');
const tool = (name) => resolve(GAME, 'tools', 's45', name);

function run(file, args = []) {
  const r = spawnSync(process.execPath, [file, ...args], { cwd: GAME, encoding: 'utf8' });
  const text = (r.stdout || '') + (r.stderr || '');
  if (r.status !== 0) throw new Error(`${file} ${args.join(' ')} exited ${r.status}\n${text}`);
  return text;
}
function has(text, needle) {
  if (!text.includes(needle)) throw new Error(`missing proof text: ${needle}\n--- output ---\n${text}`);
}

const histogram = run(tool('histogram.mjs'), ['--self-test']);
has(histogram, '17.4 at 60 Hz -> PASS*');
has(histogram, '17.4 at 57 Hz -> PASS*');
has(histogram, '18.6 at 60 Hz -> FAIL');
has(histogram, 'missing cell -> INCOMPLETE');
has(histogram, 'unattributed gap > 250 ms -> FAIL');
has(histogram, 'page error + dropped sample -> INVALID');
has(histogram, 'absolute owned server -> accepted; same-basename different-dir pid -> refused');

const spike = run(tool('_spike-hunt.mjs'), ['--self-test']);
has(spike, 'absolute owned server -> accepted; same-basename different-dir pid -> refused');

const cache = run(tool('cache-breakdown.mjs'), ['--self-test']);
has(cache, 'cache 54 MB pre / 66 MB post → over budget');
has(cache, 'creation alone not counted');
has(cache, '0 samples → FAIL');

const visual = tool('_visual-diff.mjs');
const visualSelf = run(visual, ['--self-test']);
has(visualSelf, 'working-tree board hash != NEW -> refused');
const missingDirs = spawnSync(process.execPath, [visual], { cwd: GAME, encoding: 'utf8', env: { ...process.env, HEAD_DIR: '', NEW_DIR: '' } });
const missingText = (missingDirs.stdout || '') + (missingDirs.stderr || '');
if (missingDirs.status === 0 || !missingText.includes('HEAD_DIR and NEW_DIR are required')) {
  throw new Error(`visual-diff did not clearly refuse absent HEAD_DIR/NEW_DIR\n${missingText}`);
}
const visualSource = readFileSync(visual, 'utf8');
has(visualSource, 'process.env.HEAD_PORT || 5190');
has(visualSource, 'process.env.NEW_PORT || 5191');

console.log('17.4 @60 Hz → PASS*');
console.log('17.4 @57 Hz → PASS*');
console.log('18.6 @60 Hz → FAIL');
console.log('missing cell → INCOMPLETE');
console.log('page error → INVALID');
console.log('a >250 ms gap → FAIL');
console.log('same-basename different-dir pid → refused');
console.log('own absolute path → accepted');
console.log('cache 54 MB pre / 66 MB post → over budget');
console.log('0 samples → FAIL');
console.log('HEAD_DIR/NEW_DIR absent → refused');
console.log('working-tree board hash mismatch → refused');
console.log('HEAD_PORT/NEW_PORT env defaults → 5190/5191');
