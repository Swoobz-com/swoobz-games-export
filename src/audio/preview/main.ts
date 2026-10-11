// The audio PREVIEW page (audio-preview.html, dev server: /audio-preview.html). For Tim's ears, not a gate.
//
// Everything plays through the game's own engine: the same scheduler, buses, limiter and bed director as a match. Samples are loaded with
// the backend's own loader and fired as cues of the kind the exchange plan uses for that slot; music and ambience are driven by the real
// BedDirector (phase 'vsIntro' for an arena, 'mode' for the menu cue, 'charSelect' for select, 'campaignMap' for the map). No game value
// reaches it: the page knows file names and slot names only.
import { getAudioEngine } from '../engine';
import { ARENAS } from '../../arenas/arenas';
import type { CueKind } from '../cues';
import { ambienceFor, ambienceLoopFor, musicLoopFor, musicSceneFor } from '../director';
import type { AudioPhase } from '../gameAudio';
import { FIGHTER_SAMPLES, GLOBAL_SAMPLES, VOICE_SAMPLES, type SampleSpec } from '../manifest';
import { FIGHTER_SAMPLE_KEY, sampleUrl } from '../sampleBank';

// Build the engine NOW: it arms the gesture-unlock listeners (pointerdown / keydown / touchend), and the first tap must already be heard by them.
getAudioEngine();

const app = document.getElementById('app') as HTMLElement;
const statusEl = document.getElementById('status') as HTMLElement;
const SCOPE_KEY: object = Object.freeze({ scope: 'audio-preview' });
let seq = 0;
let lastMsg = 'tap a button to start audio';
function say(msg: string): void {
  lastMsg = msg;
  refreshStatus();
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

function until(test: () => boolean, ms: number): Promise<boolean> {
  return new Promise((resolve) => {
    const t0 = performance.now();
    const tick = (): void => {
      if (test()) return resolve(true);
      if (performance.now() - t0 > ms) return resolve(false);
      setTimeout(tick, 40);
    };
    tick();
  });
}

// ---- one-shots ----------------------------------------------------------------------------------------------------------------------------
/** The cue kind the exchange plan (or the provider facade) uses for a slot: it picks the bus, the priority and the duck. */
function kindOf(group: 'sfx' | 'global' | 'voice', slotKey: string): CueKind {
  if (group === 'voice') return 'voice';
  if (group === 'global') {
    if (slotKey === 'koSweet') return 'koSweet';
    if (slotKey === 'clashSweet') return 'clash';
    if (slotKey === 'shieldAbsorb') return 'shieldAbsorb';
    if (['flawless', 'victory', 'defeat', 'bankNote'].includes(slotKey)) return 'fanfare';
    return 'ui';
  }
  const base = slotKey.split('/').pop() as string;
  if (slotKey.startsWith('special')) return base === 'charge' ? 'charge' : base === 'release' ? 'swing' : 'contact';
  switch (slotKey) {
    case 'exert':
    case 'hurtVocal':
    case 'koVocal':
      return 'exert';
    case 'strikeWhoosh':
    case 'throwGrab':
      return 'swing';
    case 'parry':
      return 'parry';
    case 'counterImpact':
      return 'counter';
    case 'clash':
      return 'clash';
    case 'select':
    case 'confirm':
      return 'ui';
    case 'victory':
      return 'fanfare';
    default:
      return 'contact';
  }
}

async function playSample(btn: HTMLButtonElement, url: string, syncMs: number, kind: CueKind, label: string): Promise<void> {
  const e = getAudioEngine();
  const web = e.web;
  if (!web) {
    say('no Web Audio backend in this browser');
    return;
  }
  btn.classList.add('on');
  web.loadSamples?.([url]);
  const ok = await until(() => web.hasSample(url), 8000);
  if (!ok) {
    btn.classList.remove('on');
    btn.title = 'did not decode';
    say(`NOT DECODED: ${url}`);
    return;
  }
  const scope = e.scheduler.openScope(SCOPE_KEY, { transient: true });
  seq += 1;
  const r = e.scheduler.scheduleCue(scope, `pv#${seq}`, e.backend.nowPerf() + 20, { url, syncMs, fallback: null }, kind, { slot: `pv:${label}:${seq % 2}` });
  say(`${r}: ${url}`);
  setTimeout(() => btn.classList.remove('on'), 600);
}

function fileCell(group: 'sfx' | 'global' | 'voice', owner: string | null, slotKey: string, spec: SampleSpec): HTMLElement {
  const wrap = el('div', 'files');
  spec.forEach(([syncMs, durMs], i) => {
    const url = sampleUrl(group, owner, slotKey, i + 1);
    const cell = el('div', 'file');
    const b = el('button', undefined, String(i + 1));
    b.addEventListener('click', () => void playSample(b, url, syncMs, kindOf(group, slotKey), `${owner ?? group}/${slotKey}`));
    cell.append(b, el('small', undefined, `${url.replace('assets/audio/', '')} | sync ${syncMs} ms | ${durMs} ms`));
    wrap.append(cell);
  });
  return wrap;
}

function slotRow(name: string, files: HTMLElement | null, note?: string): HTMLElement {
  const row = el('div', 'row');
  row.append(el('div', 'name', name));
  if (files) row.append(files);
  else row.append(el('div', 'none', note ?? 'none'));
  return row;
}

// ---- beds (music + ambience) --------------------------------------------------------------------------------------------------------------
const bedButtons: HTMLButtonElement[] = [];
let held = false;

function playBed(btn: HTMLButtonElement, phase: AudioPhase, arenaId: string): void {
  const e = getAudioEngine();
  const beds = e.beds;
  if (!beds) {
    say('no bed director in this browser');
    return;
  }
  if (!held) {
    beds.acquire();
    held = true;
  }
  beds.update({ phase, arenaId, p1Id: 'gargoyle-spear', p2Id: null, selectableIds: [] });
  for (const b of bedButtons) b.classList.remove('on');
  btn.classList.add('on');
  say(`playing: ${musicSceneFor(phase, arenaId)} + ${ambienceFor(phase, arenaId) ?? 'no ambience'}`);
}

function stopBeds(): void {
  const beds = getAudioEngine().beds;
  if (beds && held) {
    beds.release();
    held = false;
  }
  for (const b of bedButtons) b.classList.remove('on');
  say('music and ambience stopped');
}

function bedCard(title: string, phase: AudioPhase, arenaId: string, extra?: string): HTMLElement {
  const card = el('div', 'card arena');
  card.append(el('strong', undefined, title));
  const music = musicLoopFor(musicSceneFor(phase, arenaId));
  const amb = ambienceFor(phase, arenaId);
  const ambRef = amb ? ambienceLoopFor(amb) : null;
  const scene = musicSceneFor(phase, arenaId);
  const musicTxt = music ? `music: ${music.url.replace('assets/audio/', '')}${scene === 'map' ? ' (map has no track: the menu cue plays)' : ''} | ${music.bpm} bpm | ${music.loopEndS.toFixed(1)} s loop` : 'music: none (this arena plays ambience only)';
  card.append(el('div', 'info', `${musicTxt}${extra ? ` ${extra}` : ''}`));
  card.append(el('div', 'info', ambRef ? `ambience: ${ambRef.url.replace('assets/audio/', '')} | ${ambRef.loopEndS.toFixed(1)} s loop` : 'ambience: none'));
  const btns = el('div', 'btns');
  const play = el('button', undefined, 'Play');
  play.addEventListener('click', () => playBed(play, phase, arenaId));
  bedButtons.push(play);
  const stop = el('button', 'stop', 'Stop');
  stop.addEventListener('click', stopBeds);
  btns.append(play, stop);
  card.append(btns);
  return card;
}

// ---- the page -----------------------------------------------------------------------------------------------------------------------------
app.append(el('h2', undefined, 'Music + ambience'));
app.append(el('p', 'note', 'Each Play runs the real bed director: the arena track and its ambience start together. A new Play crossfades on the bar.'));
app.append(bedCard('Menu cue (title, mode, after a match)', 'mode', 'docks'));
app.append(bedCard('Character select', 'charSelect', 'docks'));
app.append(bedCard('Campaign map', 'campaignMap', 'docks'));
for (const a of ARENAS) app.append(bedCard(`${a.name} (${a.id})${a.id === 'sanctum' ? ' - final boss arrangement' : ''}`, 'vsIntro', a.id));

app.append(el('h2', undefined, 'Global sounds'));
const globals = el('div', 'card');
for (const [slot, spec] of Object.entries(GLOBAL_SAMPLES)) globals.append(slotRow(slot, fileCell('global', null, slot, spec)));
app.append(globals);

app.append(el('h2', undefined, 'Announcer'));
const voices = el('div', 'card');
for (const [line, spec] of Object.entries(VOICE_SAMPLES)) voices.append(slotRow(line, fileCell('voice', null, line, spec)));
app.append(voices);

app.append(el('h2', undefined, 'Characters'));
const ORDER = ['select', 'confirm', 'exert', 'strikeWhoosh', 'strikeImpact', 'throwGrab', 'throwSlam', 'parry', 'counterImpact', 'clash', 'hurtMaterial', 'hurtVocal', 'koVocal', 'koFall', 'victory'];
const SPECIALS = ['special', 'special-b', 'special-c'].flatMap((s) => ['charge', 'release', 'contact'].map((p) => `${s}/${p}`));
for (const id of Object.keys(FIGHTER_SAMPLES).sort()) {
  const slots = FIGHTER_SAMPLES[id];
  const d = el('details');
  d.append(el('summary', undefined, `${id} (${Object.keys(slots).length} slots)`));
  for (const key of [...ORDER, ...SPECIALS]) {
    const spec = slots[key];
    if (spec && spec.length > 0) d.append(slotRow(key, fileCell('sfx', id, key, spec)));
    else d.append(slotRow(key, null, 'not generated: the game keeps its synth for this slot'));
  }
  d.append(slotRow('quickWhoosh', null, 'no sample slot: the game plays its short synth flick'));
  app.append(d);
}
void FIGHTER_SAMPLE_KEY;

const stopAll = el('button', 'stop', 'Stop music + ambience');
stopAll.style.cssText = 'position:fixed;right:10px;bottom:10px;z-index:9';
stopAll.addEventListener('click', stopBeds);
document.body.append(stopAll);

function refreshStatus(): void {
  try {
    const s = (window as unknown as { __standoffAudio?: { stats(): { state?: string; decodedBytes?: number } | null } }).__standoffAudio?.stats();
    statusEl.textContent = `${lastMsg} | audio ${s?.state ?? '?'} | decoded ${((s?.decodedBytes ?? 0) / 1048576).toFixed(1)} MiB`;
  } catch {
    // display only
  }
}
setInterval(refreshStatus, 1000);
refreshStatus();
