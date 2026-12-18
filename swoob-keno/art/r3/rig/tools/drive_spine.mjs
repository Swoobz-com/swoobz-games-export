/**
 * Drive the spine-mcp server over stdio.
 *
 * My hand-written animation JSON parsed to zero timelines, and reverse-engineering the
 * difference is not worth it — use the writer that is known to work, and script it so a
 * whole animation is one command instead of fifteen round trips.
 *
 * usage: node drive_spine.mjs <recipe.json>
 */
import { spawn } from 'child_process';
import fs from 'fs';

const SERVER = process.env.SPINE_MCP_PATH
  || ['C:', 'Users', 'Erstr', 'projects', 'yokai-reels-spine', 'spine-mcp', 'spine-mcp.mjs'].join('\\');
const recipe = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));

const proc = spawn('node', [SERVER], {
  env: { ...process.env, SPINE_EXE: ['C:', 'Program Files', 'Spine Trial', 'SpineTrial.com'].join('\\') },
  stdio: ['pipe', 'pipe', 'inherit'],
});
let buf = '', id = 0;
const pending = new Map();
proc.stdout.on('data', d => {
  buf += d;
  let i;
  while ((i = buf.indexOf('\n')) >= 0) {
    const line = buf.slice(0, i); buf = buf.slice(i + 1);
    if (!line.trim()) continue;
    try {
      const m = JSON.parse(line);
      if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
    } catch { /* server chatter */ }
  }
});
const rpc = (method, params) => new Promise(res => {
  const myId = ++id;
  pending.set(myId, res);
  proc.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: myId, method, params }) + '\n');
});
const call = async (name, args) => {
  const r = await rpc('tools/call', { name, arguments: args });
  if (r.error) throw new Error(name + ': ' + JSON.stringify(r.error));
  const t = r.result?.content?.[0]?.text;
  if (r.result?.isError) throw new Error(name + ': ' + t);
  return t;
};

await rpc('initialize', {
  protocolVersion: '2024-11-05', capabilities: {},
  clientInfo: { name: 'drive-spine', version: '1' },
});
proc.stdin.write(JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }) + '\n');

for (const step of recipe.steps) {
  const { tool, ...args } = step;
  const out = await call(tool, { file: recipe.file, ...args });
  if (recipe.verbose) console.log(tool, (out || '').slice(0, 200));
}
const s = await call('spine_summary', { file: recipe.file });
const j = JSON.parse(s);
console.log('bones', j.counts.bones, '· slots', j.counts.slots,
            '· animations', JSON.stringify(j.animations));
proc.kill();
