// Shared paths and tiny helpers for the audio generation pipeline (AUDIO-SPEC r3.1 F).
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
export const AUDIO_SRC = path.join(ROOT, 'audio-src'); // gitignored with a LEADING slash (/audio-src/)
// AUDIO_LEDGER_DIR redirects the ledger + lock to another directory (the pilot-go tests use a temp dir; never set it in real runs).
const LEDGER_DIR = process.env.AUDIO_LEDGER_DIR ? path.resolve(process.env.AUDIO_LEDGER_DIR) : path.join(ROOT, 'scripts', 'audio', 'ledger');
export const LEDGER = path.join(LEDGER_DIR, 'ledger.jsonl');
export const LOCK = path.join(LEDGER_DIR, 'ledger.lock');
export const PLAN = path.join(AUDIO_SRC, 'plan.json');
export const PROMPTS = path.join(ROOT, 'scripts', 'audio', 'prompts');

export const ensureDir = (d) => fs.mkdirSync(d, { recursive: true });
export const nowIso = () => new Date().toISOString();
export const safeName = (s) => s.replace(/[^A-Za-z0-9._-]+/g, '_');

/** Strip anything that looks like a credential from text before it is logged or stored. */
export function redact(text) {
  let t = String(text);
  const k = process.env.FAL_KEY;
  if (k && k.length > 8) t = t.split(k).join('[REDACTED]');
  // fal keys look like "<uuid>:<hex>" or "fal_..." : scrub both shapes
  t = t.replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}:[0-9a-f]{16,}/gi, '[REDACTED]');
  t = t.replace(/\bfal_[A-Za-z0-9_-]{16,}/g, '[REDACTED]');
  return t;
}

export function die(code, msg) {
  console.error(redact(msg));
  process.exit(code);
}
