// WI-10 positive controls for the /audio-src/ ignore rule (AUDIO-SPEC r3.1 F): the raw generation output must be ignored,
// nothing under src/ or the tracked ledger may be, and the leading slash must be what anchors it.
//
//   node scripts/audio/ignore-controls.mjs      exit 0 = all controls hold, 1 = a control failed, 2 = could not run
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ROOT } from './lib/common.mjs';

const git = (args, extra = []) => spawnSync('git', [...extra, ...args], { cwd: ROOT, encoding: 'utf8' });
const ignored = (p, extra = []) => {
  const r = git(['check-ignore', '-q', '--', p], extra);
  if (r.status !== 0 && r.status !== 1) {
    console.error(`git check-ignore could not run: ${r.stderr}`);
    process.exit(2);
  }
  return r.status === 0;
};

let bad = 0;
const ck = (name, ok) => {
  console.log(`${ok ? '[ ok ]' : '[FAIL]'} ${name}`);
  if (!ok) bad++;
};
ck('audio-src/raw/x.wav IS ignored', ignored('audio-src/raw/x.wav'));
ck('audio-src/plan.json IS ignored', ignored('audio-src/plan.json'));
ck('src/audio/fighters/x.ts is NOT ignored', !ignored('src/audio/fighters/x.ts'));
ck('src/audio-src/x.wav (a nested directory of that name) is NOT ignored: the leading slash anchors the rule', !ignored('src/audio-src/x.wav'));
ck('scripts/audio/ledger/ledger.jsonl (the tracked ledger) is NOT ignored', !ignored('scripts/audio/ledger/ledger.jsonl'));
ck('public/assets/audio/x.opus (shipped assets) is NOT ignored', !ignored('public/assets/audio/x.opus'));
ck('scripts/audio/ledger/ledger.lock (the runtime lock) IS ignored', ignored('scripts/audio/ledger/ledger.lock'));

// the control is live: WITHOUT the leading slash the same nested path WOULD be swallowed
const tmp = path.join(os.tmpdir(), `audio-ignore-control-${process.pid}.txt`);
fs.writeFileSync(tmp, 'audio-src/\n');
const swallowed = ignored('src/audio-src/x.wav', ['-c', `core.excludesFile=${tmp}`]);
fs.unlinkSync(tmp);
ck('POSITIVE CONTROL: an UNANCHORED `audio-src/` rule WOULD ignore src/audio-src/x.wav (so the check above can fail)', swallowed);

console.log(bad ? `\n${bad} control(s) failed` : '\nall ignore controls hold');
process.exit(bad ? 1 : 0);
