// The LISTENING PREVIEW (audio-preview.html, dev server: /audio-preview.html). For Tim's eyes and ears, not a gate.
//
// One page that puts it together: an arena on the stage with its music and ambience (the real BedDirector, so the game's crossfade and mix), a
// fighter standing on it with its idle clip, and that fighter's sounds landing on its moves (the game's own exchange plan, cue table, soundsets
// and scheduler, so the buses, the limiter and the ducking are the game's). Below: every sound of the fighter, the global sounds and the announcer
// lines, and a mixer on the real prefs store. No game value reaches the page: it knows ids, file names and slot names only (RG-C5).
import { getAudioEngine } from '../engine';
import { ARENAS } from '../../arenas/arenas';
import { FIGHTERS } from '../../characters';
import { ambienceFor, ambienceLoopFor, musicLoopFor, musicSceneFor } from '../director';
import type { AudioPhase } from '../gameAudio';
import { AUDIO_LEVEL_ROWS, getAudioPrefs, levelPatch, subscribeAudioPrefs, updateAudioPrefs } from '../prefsStore';
import { BASE, el, sleep } from './dom';
import { Stage } from './stage';
import { exchangeSpecs, runDefeat, runDemo, runExchange, runSelect, runVictory, playFlawless, type CueLine } from './moves';
import { fighterRows, fireVariant, globalRows, preload, readiness, voiceRows, whenReady, type SoundRow } from './sounds';

// Build the engine NOW: it arms the gesture-unlock listeners (pointerdown / keydown / touchend), and the first tap must already be heard by them.
getAudioEngine();

const app = document.getElementById('app') as HTMLElement;
const statusEl = document.getElementById('status') as HTMLElement;

// ---- state --------------------------------------------------------------------------------------------------------------------------------
interface Scene {
  readonly key: string;
  readonly label: string;
  readonly phase: AudioPhase;
  /** The arena this scene shows and plays (null: keeps the current picture). */
  readonly arena: string | null;
}
const SCENES: readonly Scene[] = [
  { key: 'menu', label: 'Menu', phase: 'mode', arena: null },
  { key: 'select', label: 'Select', phase: 'charSelect', arena: null },
  { key: 'map', label: 'Map', phase: 'campaignMap', arena: null },
  ...ARENAS.map((a): Scene => ({ key: a.id, label: a.name, phase: 'vsIntro', arena: a.id })),
];
const IDS = Object.keys(FIGHTERS);

let started = false;
let held = false;
let scene: Scene = SCENES[3];
let arenaId = ARENAS[0].id;
let p1Id = IDS.includes('gargoyle-spear') ? 'gargoyle-spear' : IDS[0];
let p2Id = IDS.find((id) => id !== p1Id) as string;
let busy = false;
let demoRunning = false;
let demoAbort = false;
let lastMsg = 'tap the stage to start the sound';

const say = (m: string): void => {
  lastMsg = m;
  refreshStatus();
};

// ---- layout -------------------------------------------------------------------------------------------------------------------------------
const main = el('div', 'pv-main');
const left = el('div', 'pv-left');
const side = el('div', 'pv-side');
main.append(left, side);
app.append(main);

const stage = new Stage(left);
const tap = el('div');
tap.id = 'tap';
tap.append(el('div', undefined, 'TAP TO START'), el('small', undefined, 'sound begins on your first tap'));
stage.root.append(tap);

// scenes
const sceneInfo = el('div');
sceneInfo.id = 'sceneInfo';
left.append(sceneInfo);
const sceneChips = el('div', 'chips');
const sceneButtons = new Map<string, HTMLButtonElement>();
for (const s of SCENES) {
  const b = el('button', undefined, s.label);
  b.dataset.scene = s.key;
  b.addEventListener('click', () => void goScene(s));
  sceneButtons.set(s.key, b);
  sceneChips.append(b);
}
left.append(sceneChips);

// ---- side: demo + mixer -------------------------------------------------------------------------------------------------------------------
side.append(el('h2', undefined, 'Auto demo'));
const demoRow = el('div', 'row2');
const demoBtn = el('button', undefined, 'Play demo (about 35 s)');
demoBtn.id = 'demoBtn';
const demoLog = el('span');
demoLog.id = 'demoLog';
demoRow.append(demoBtn, demoLog);
side.append(demoRow);

side.append(el('h2', undefined, 'Mixer'));
const mixer = el('div', 'mixer');
const sliders = new Map<string, { input: HTMLInputElement; value: HTMLElement }>();
for (const row of AUDIO_LEVEL_ROWS) {
  const input = el('input');
  input.type = 'range';
  input.min = '0';
  input.max = '100';
  input.step = '1';
  input.addEventListener('input', () => void updateAudioPrefs(levelPatch(row.key, Number(input.value))));
  const value = el('span', 'v', '');
  sliders.set(row.key, { input, value });
  mixer.append(el('span', undefined, row.label), input, value);
}
const muteBtn = el('button', undefined, 'Mute');
muteBtn.style.gridColumn = '1 / -1';
muteBtn.addEventListener('click', () => void updateAudioPrefs({ muted: !getAudioPrefs().muted }));
mixer.append(muteBtn);
side.append(mixer);
function syncMixer(): void {
  const p = getAudioPrefs();
  for (const row of AUDIO_LEVEL_ROWS) {
    const s = sliders.get(row.key);
    if (!s) continue;
    const pct = Math.round(p[row.key] * 100);
    s.input.value = String(pct);
    s.value.textContent = `${pct}%`;
  }
  muteBtn.textContent = p.muted ? 'Muted: tap to unmute' : 'Mute';
  muteBtn.classList.toggle('on', p.muted);
}
subscribeAudioPrefs(syncMixer);
syncMixer();

// ---- side: fighters -----------------------------------------------------------------------------------------------------------------------
const pickerRows: Array<{ row: HTMLElement; current: () => string }> = [];
function markPickers(): void {
  for (const { row, current } of pickerRows) for (const o of row.children) o.classList.toggle('on', (o as HTMLElement).dataset.fighter === current());
}

function pickerRow(title: string, small: boolean, current: () => string, onPick: (id: string) => void): HTMLElement {
  const wrap = el('div');
  wrap.append(el('h2', undefined, title));
  const row = el('div', small ? 'picks small' : 'picks');
  for (const id of IDS) {
    const b = el('button', 'pick');
    b.dataset.fighter = id;
    const img = el('img');
    img.src = `${BASE}assets/enemies/${id}-pfp.webp`;
    img.alt = '';
    img.loading = 'lazy';
    b.append(img, el('span', undefined, FIGHTERS[id].name));
    b.addEventListener('click', () => onPick(id));
    if (id === current()) b.classList.add('on');
    row.append(b);
  }
  pickerRows.push({ row, current });
  wrap.append(row);
  return wrap;
}
side.append(
  pickerRow('Your fighter (left)', false, () => p1Id, (id) => setP1(id)),
  pickerRow('Opponent (right, mirrored)', true, () => p2Id, (id) => setP2(id)),
);

// ---- side: moves + cue panel --------------------------------------------------------------------------------------------------------------
const movesTitle = el('h2', undefined, 'Moves');
const moves = el('div', 'moves');
side.append(movesTitle, moves);
left.append(el('h2', undefined, 'What fired (time from the clip start, side, slot, file)'));
const cuePanel = el('div');
cuePanel.id = 'cues';
cuePanel.textContent = 'press a move';
left.append(cuePanel);

function showCues(title: string, lines: readonly CueLine[]): void {
  cuePanel.replaceChildren();
  cuePanel.append(el('div', 'dim', title));
  for (const l of [...lines].sort((a, b) => a.atMs - b.atMs)) {
    const row = el('div', 'cue');
    const ok = /^(schedule|late-play)$/.test(l.result);
    const cls = l.file.startsWith('synth') ? 'synth' : ok || l.who === 'preview' ? undefined : 'bad';
    row.append(el('span', undefined, `+${l.atMs} ms`), el('span', undefined, l.who), el('span', cls, `${l.what}  ${l.file}${l.result === 'schedule' ? '' : `  [${l.result}]`}`));
    cuePanel.append(row);
  }
}

function buildMoves(): void {
  moves.replaceChildren();
  const def = FIGHTERS[p1Id];
  for (const spec of exchangeSpecs(def)) {
    const b = el('button', 'move');
    b.append(el('span', undefined, spec.label));
    if (spec.note) b.append(el('small', undefined, spec.note));
    b.addEventListener('click', () => void guarded(async () => {
      say(`${spec.label}: ${FIGHTERS[p1Id].name} vs ${FIGHTERS[p2Id].name}`);
      await whenReady([p1Id, p2Id], 6000);
      const lines = await runExchange(stage, p1Id, p2Id, spec, { onScheduled: (l) => showCues(spec.label, l) });
      showCues(spec.label, lines);
    }));
    moves.append(b);
  }
  const extra: Array<[string, string, () => Promise<void>]> = [
    ['Victory', 'clip + sting + announcer + foley', () => runVictory(stage, p1Id)],
    ['Defeat', 'KO clip + defeat sting', () => runDefeat(stage)],
    ['Select', 'tile highlight foley', async () => runSelect(p1Id, 'select')],
    ['Confirm', 'selection locks in', async () => runSelect(p1Id, 'confirm')],
    ['Flawless', 'sting + announcer', async () => playFlawless()],
  ];
  for (const [label, note, fn] of extra) {
    const b = el('button', 'move');
    b.append(el('span', undefined, label), el('small', undefined, note));
    b.addEventListener('click', () => void guarded(async () => {
      await whenReady([p1Id, p2Id], 6000);
      showCues(label, []);
      await fn();
    }));
    moves.append(b);
  }
}

async function guarded(fn: () => Promise<void>): Promise<void> {
  if (!started) await startAudio();
  if (busy || demoRunning) return;
  busy = true;
  moves.classList.add('busy');
  try {
    await fn();
  } finally {
    busy = false;
    moves.classList.remove('busy');
  }
}

// ---- scenes: music + ambience through the real bed director -------------------------------------------------------------------------------
function ensureBeds(): void {
  const beds = getAudioEngine().beds;
  if (beds && !held) {
    beds.acquire();
    held = true;
  }
}

function updateBeds(): void {
  const beds = getAudioEngine().beds;
  if (!beds) return;
  ensureBeds();
  beds.update({ phase: scene.phase, arenaId, p1Id, p2Id, selectableIds: IDS });
}

function describeScene(): void {
  const musicScene = musicSceneFor(scene.phase, arenaId);
  const music = musicLoopFor(musicScene);
  const bed = ambienceFor(scene.phase, arenaId);
  const amb = bed ? ambienceLoopFor(bed) : null;
  const short = (u: string): string => u.replace('assets/audio/', '');
  let m: string;
  if (music) m = `${short(music.url)} | ${music.bpm} bpm | ${music.loopEndS.toFixed(1)} s loop${musicScene === 'map' ? ' | the map has no track of its own: the MENU cue plays here' : ''}`;
  else m = 'none: this arena plays ambience only';
  sceneInfo.replaceChildren();
  const l1 = el('div');
  l1.append(el('b', undefined, `${scene.label}  `), document.createTextNode(`music: ${m}`));
  const l2 = el('div', undefined, `ambience: ${amb ? `${short(amb.url)} | ${amb.loopEndS.toFixed(1)} s loop` : 'none in this scene'}`);
  sceneInfo.append(l1, l2);
}

function applyScene(): void {
  stage.setArena(arenaId);
  for (const [k, b] of sceneButtons) b.classList.toggle('on', k === scene.key);
  describeScene();
  updateBeds();
  say(`scene: ${scene.label}`);
}

async function goScene(s: Scene): Promise<void> {
  scene = s;
  if (s.arena) arenaId = s.arena;
  if (!started) await startAudio();
  else applyScene();
}

// ---- fighters ---------------------------------------------------------------------------------------------------------------------------
function setP1(id: string): void {
  p1Id = id;
  markPickers();
  stage.p1.load(id);
  preload([p1Id, p2Id]);
  buildMoves();
  buildLists();
  if (started) updateBeds();
}
function setP2(id: string): void {
  p2Id = id;
  markPickers();
  stage.p2.load(id);
  preload([p1Id, p2Id]);
  if (started) updateBeds();
}

// ---- the sound lists ----------------------------------------------------------------------------------------------------------------------
const lists = el('div', 'lists');
app.append(lists);

function rowEl(row: SoundRow, label: string): HTMLElement {
  const r = el('div', 'srow');
  r.append(el('div', 'sname', row.name));
  const files = el('div', 'sfiles');
  for (const v of row.variants) {
    const cell = el('div', 'sfile');
    const b = el('button', undefined, row.variants.length > 1 || v.url ? v.label : 'synth');
    b.addEventListener('click', () => void guarded(async () => {
      b.classList.add('on');
      const res = await fireVariant(v, row.kind, `${label}/${row.name}`);
      say(`${label} ${row.name}: ${res}`);
      setTimeout(() => b.classList.remove('on'), 500);
    }));
    cell.append(b, el('small', undefined, v.url ? `${v.file} | sync ${v.syncMs} ms` : 'synth voice'));
    files.append(cell);
  }
  if (row.variants.length === 0) files.append(el('span', 'tag silent', 'silent'));
  r.append(files);
  const tags = el('div');
  if (row.status === 'synth') tags.append(el('span', 'tag synth', 'synth'));
  if (row.status === 'silent') tags.append(el('span', 'tag silent', 'no sound'));
  if (row.unhooked) tags.append(el('span', 'tag unhooked', 'not yet in the game'));
  if (row.note && !row.unhooked) tags.append(el('span', 'tag note', row.note));
  r.append(tags);
  return r;
}

function section(title: string, rows: readonly SoundRow[], label: string, open = true): HTMLElement {
  const d = el('details', 'card');
  d.open = open;
  d.append(el('summary', undefined, title));
  for (const r of rows) d.append(rowEl(r, label));
  return d;
}

function buildLists(): void {
  lists.replaceChildren();
  const def = FIGHTERS[p1Id];
  const rows = fighterRows(p1Id);
  const samples = rows.filter((r) => r.status === 'sample').length;
  lists.append(el('h2', undefined, `${def.name}: every sound (${samples} slots with chosen files)`));
  lists.append(section(def.name, rows, p1Id));
  lists.append(el('h2', undefined, 'Global sounds'));
  lists.append(section('Global sounds', globalRows(), 'global'));
  lists.append(el('h2', undefined, 'Announcer'));
  lists.append(section('Announcer lines', voiceRows(), 'voice'));
}

// ---- demo -------------------------------------------------------------------------------------------------------------------------------
demoBtn.addEventListener('click', () => {
  if (demoRunning) {
    demoAbort = true;
    demoBtn.textContent = 'stopping after this step...';
    return;
  }
  void (async () => {
    if (!started) await startAudio();
    if (busy) return;
    demoRunning = true;
    demoAbort = false;
    demoBtn.textContent = 'Stop demo';
    ensureBeds();
    await whenReady([p1Id, p2Id], 8000);
    await runDemo(stage, p1Id, p2Id, {
      aborted: () => demoAbort,
      ensureBeds,
      log: (line) => {
        demoLog.textContent = line;
      },
      onScheduled: (lines) => showCues('demo', lines),
    });
    demoRunning = false;
    demoBtn.textContent = 'Play demo (about 35 s)';
  })();
});

// ---- audio start + status -----------------------------------------------------------------------------------------------------------------
async function startAudio(): Promise<void> {
  if (started) return;
  started = true;
  tap.remove();
  preload([p1Id, p2Id]);
  applyScene();
  await sleep(0);
}

tap.addEventListener('click', () => {
  void startAudio();
});

function refreshStatus(): void {
  try {
    const s = (window as unknown as { __standoffAudio?: { stats(): { state?: string; decodedBytes?: number } | null } }).__standoffAudio?.stats();
    const r = readiness([p1Id, p2Id]);
    statusEl.textContent = `${lastMsg} | audio ${s?.state ?? '?'} | sounds ${r.have}/${r.total} | decoded ${((s?.decodedBytes ?? 0) / 1048576).toFixed(1)} MiB`;
  } catch {
    // display only
  }
}
setInterval(refreshStatus, 800);

// ---- boot ---------------------------------------------------------------------------------------------------------------------------------
stage.setArena(arenaId);
stage.p1.load(p1Id);
stage.p2.load(p2Id);
for (const [k, b] of sceneButtons) b.classList.toggle('on', k === scene.key);
describeScene();
buildMoves();
buildLists();
refreshStatus();

// A small read-only handle for the page's own checks (no game value: ids, state names, booleans).
(window as unknown as { __pv?: unknown }).__pv = Object.freeze({
  scenes: SCENES.map((s) => s.key),
  fighters: IDS,
  goScene: (key: string): Promise<void> => goScene(SCENES.find((s) => s.key === key) ?? SCENES[0]),
  setP1: (id: string): void => setP1(id),
  setP2: (id: string): void => setP2(id),
  visible: (side: 'p1' | 'p2'): string | null => stage.fighter(side).visibleKey(),
  idleRunning: (side: 'p1' | 'p2'): boolean => stage.fighter(side).idleRunning(),
  demoRunning: (): boolean => demoRunning,
});
