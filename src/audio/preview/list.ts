// The "only the sounds" page (audio-list.html): every audio file of the game in one list, to listen through and mark the ones that do not fit.
// Preview-only: nothing in the game imports this. It plays the files through a plain Audio element (no game scheduler, no mixing) so what you
// hear is the raw file. Marks live in localStorage; "kopieer lijst" copies the marked rows as plain text.
import { ARENAS } from '../../arenas/arenas';
import { FIGHTERS } from '../../characters';
import { AMBIENCE_LOOPS, MUSIC_LOOPS, type LoopRef } from '../loops';
import { FIGHTER_SAMPLES, GLOBAL_SAMPLES, VOICE_SAMPLES } from '../manifest';
import { m4aOf } from '../sampleBank';
import { BASE, el, sleep } from './dom';
import { fighterRows, globalRows, voiceRows, type SoundRow } from './sounds';

const MARKS_KEY = 'standoff-audio-list-marks-v1';
const VOLUME_KEY = 'standoff-audio-list-volume-v1';
const GAP_MS = 400;

/** What each slot is in the game, in plain words. */
const SLOT_DOC: Readonly<Record<string, string>> = Object.freeze({
  exert: 'the effort grunt as a move starts',
  strikeWhoosh: 'the strike swinging through the air',
  throwGrab: 'the throw grab',
  quickWhoosh: 'a short flick for a very fast move',
  strikeImpact: 'the strike landing',
  throwSlam: 'the throw slamming down',
  hurtMaterial: 'the body layer when this fighter is hit',
  hurtVocal: 'the voice when this fighter is hit',
  koVocal: 'the voice when this fighter is knocked out',
  koFall: 'the knocked-out body falling',
  parry: 'the block / parry',
  counterImpact: 'a counter hit landing',
  clash: 'two moves clashing',
  specialCharge: 'special move: the build-up',
  specialRelease: 'special move: the release',
  specialContact: 'special move: it lands',
  select: 'this fighter is highlighted on the select screen',
  confirm: 'this fighter is confirmed on the select screen',
  victory: 'this fighter wins the match',
  koSweet: 'the KO sweep layer (every fighter)',
  clashSweet: 'the clash sweep layer (every fighter)',
  shieldAbsorb: 'a shield soaking a hit',
  flawless: 'a flawless win sting',
  defeat: 'the defeat sting',
  bankNote: 'the result-screen note chime',
  pickTick: 'a tick on a pick button',
  lockIn: 'the pick locks in',
  clockTick: 'the shot clock ticking',
  roundBanner: 'the round banner',
  fightBanner: 'the FIGHT banner',
  commitChime: 'the chime when a pick is confirmed',
  uiBack: 'UI click: back',
  uiConfirm: 'UI click: confirm',
  fight: 'the announcer says FIGHT',
  ko: 'the announcer says K.O.',
  round: 'the announcer says ROUND',
});

/** One playable file (one row of the page). */
interface Item {
  readonly id: string; // stable mark key: owner/slot/variant
  readonly text: string; // the line "kopieer lijst" writes (without the file)
  readonly file: string;
  readonly url: string; // relative to the site base
  readonly rowEl: HTMLElement;
  readonly btn: HTMLButtonElement;
  readonly mark: HTMLInputElement;
}

interface Section {
  readonly key: string;
  readonly title: string;
  readonly items: Item[];
  readonly root: HTMLElement;
  readonly allBtn: HTMLButtonElement;
}

// ---- state ----------------------------------------------------------------------------------------------------------------------------------
const marks = new Set<string>();
const sections: Section[] = [];
const itemById = new Map<string, Item>();
const player = new Audio();
player.preload = 'auto';
let volume = 0.8;
let runId = 0;
let finishClip: ((r: ClipResult) => void) | null = null;
let currentItem: Item | null = null;

type ClipResult = 'ended' | 'error' | 'skipped' | 'stopped';

function loadMarks(): void {
  try {
    const raw = localStorage.getItem(MARKS_KEY);
    const list: unknown = raw ? JSON.parse(raw) : [];
    if (Array.isArray(list)) for (const v of list) if (typeof v === 'string') marks.add(v);
  } catch {
    /* storage blocked or corrupt: start empty */
  }
  try {
    const v = Number(localStorage.getItem(VOLUME_KEY));
    if (v > 0 && v <= 1) volume = v;
  } catch {
    /* ignore */
  }
}

function saveMarks(): void {
  try {
    localStorage.setItem(MARKS_KEY, JSON.stringify([...marks]));
  } catch {
    /* storage blocked: the marks live for this page only */
  }
}

// ---- playback -------------------------------------------------------------------------------------------------------------------------------
function setPlayingUi(item: Item, on: boolean): void {
  item.btn.textContent = on ? '■' : '▶';
  item.btn.classList.toggle('on', on);
  item.rowEl.classList.toggle('playing', on);
}

/** Play one file; resolves when it ended, failed, was skipped or was stopped. Starting a clip ends the one before it. */
function startClip(item: Item): Promise<ClipResult> {
  finishClip?.('stopped');
  return new Promise<ClipResult>((resolve) => {
    let triedM4a = false;
    const done = (r: ClipResult): void => {
      if (finishClip !== done) return;
      finishClip = null;
      currentItem = null;
      player.onended = null;
      player.onerror = null;
      player.pause();
      setPlayingUi(item, false);
      updateNow();
      resolve(r);
    };
    finishClip = done;
    currentItem = item;
    player.onended = () => done('ended');
    player.onerror = () => {
      if (!triedM4a) {
        triedM4a = true;
        player.src = BASE + m4aOf(item.url);
        player.play().catch(() => undefined);
        return;
      }
      item.rowEl.classList.add('err');
      done('error');
    };
    player.src = BASE + item.url;
    player.volume = volume;
    setPlayingUi(item, true);
    updateNow();
    player.play().catch((e: unknown) => {
      if ((e as { name?: string } | null)?.name === 'NotAllowedError') done('error');
    });
  });
}

/** End any "speel alles" run (buttons back to idle at once) without touching the clip that is playing. */
function endRun(): void {
  runId += 1;
  for (const sec of sections) {
    sec.allBtn.textContent = '▶ speel alles';
    sec.allBtn.classList.remove('on');
  }
}

function stopAll(): void {
  endRun();
  finishClip?.('stopped');
}

async function playSection(sec: Section): Promise<void> {
  stopAll();
  const mine = runId;
  sec.allBtn.textContent = '■ stop';
  sec.allBtn.classList.add('on');
  for (const item of sec.items) {
    if (mine !== runId) break;
    item.rowEl.scrollIntoView({ block: 'center', behavior: 'smooth' });
    const r = await startClip(item);
    if (mine !== runId || r === 'stopped') break;
    await sleep(GAP_MS);
  }
  if (mine === runId) endRun();
}

let nowEl: HTMLElement;
function updateNow(): void {
  nowEl.textContent = currentItem ? `${currentItem.text}  (${currentItem.file})` : '';
}

// ---- marks + copy ---------------------------------------------------------------------------------------------------------------------------
let countEl: HTMLElement;
let outEl: HTMLTextAreaElement;

function markedText(): string {
  const lines: string[] = [];
  for (const sec of sections) for (const it of sec.items) if (marks.has(it.id)) lines.push(`${it.text}  ${it.file}`);
  return lines.join('\n');
}

function refreshMarks(): void {
  countEl.textContent = `${marks.size} gemarkeerd`;
  outEl.value = markedText();
}

function setMark(item: Item, on: boolean): void {
  if (on) marks.add(item.id);
  else marks.delete(item.id);
  item.rowEl.classList.toggle('bad', on);
  item.mark.checked = on;
  saveMarks();
  refreshMarks();
}

async function copyList(btn: HTMLButtonElement): Promise<void> {
  const text = markedText();
  outEl.value = text;
  let ok = false;
  try {
    await navigator.clipboard.writeText(text);
    ok = true;
  } catch {
    outEl.focus();
    outEl.select();
    try {
      ok = document.execCommand('copy');
    } catch {
      ok = false;
    }
  }
  const was = btn.textContent;
  btn.textContent = ok ? 'gekopieerd' : 'selecteer onderaan en kopieer';
  setTimeout(() => {
    btn.textContent = was;
  }, 1600);
}

// ---- building the rows ----------------------------------------------------------------------------------------------------------------------
const fmtDur = (ms: number): string => `${(ms / 1000).toFixed(2)} s`;
const slug = (s: string): string => s.replace(/\s+/g, '-').replace(/[^A-Za-z0-9:_-]/g, '');

function describe(name: string): string {
  const key = name.startsWith('special ') ? `special${name.endsWith('charge') ? 'Charge' : name.endsWith('release') ? 'Release' : 'Contact'}` : name;
  const base = SLOT_DOC[key] ?? '';
  return name.startsWith('special ') && base ? `${base} (extra take ${name.split(' ')[1]}, not yet in the game)` : base;
}

function addItem(sec: Section, body: HTMLElement, c: { owner: string; ownerName: string; slot: string; variant: string; doc: string; file: string; url: string; durMs: number; tags: readonly [string, string][] }): void {
  const id = `${c.owner}/${slug(c.slot)}/${c.variant}`;
  const rowEl = el('div', 'item');
  const btn = el('button', 'play', '▶');
  btn.type = 'button';
  btn.title = 'play / stop';
  const label = el('div', 'label');
  const title = el('div', 'title');
  title.append(el('b', undefined, `${c.ownerName} · ${c.slot} · ${c.variant}`));
  for (const [cls, txt] of c.tags) title.append(el('span', `tag ${cls}`, txt));
  label.append(title);
  if (c.doc) label.append(el('div', 'doc', `${c.slot} = ${c.doc}`));
  const file = el('div', 'file mono', c.file);
  const dur = el('div', 'dur mono', fmtDur(c.durMs));
  const markLabel = el('label', 'markbox');
  const mark = el('input');
  mark.type = 'checkbox';
  markLabel.append(mark, el('span', undefined, 'past niet'));
  rowEl.append(btn, label, file, dur, markLabel);
  rowEl.dataset.id = id;
  rowEl.dataset.url = c.url;
  const item: Item = { id, text: id, file: c.file, url: c.url, rowEl, btn, mark };
  btn.addEventListener('click', () => {
    if (currentItem === item) {
      stopAll();
      return;
    }
    endRun(); // a manual play ends any "speel alles" run
    void startClip(item);
  });
  mark.addEventListener('change', () => setMark(item, mark.checked));
  if (marks.has(id)) {
    rowEl.classList.add('bad');
    mark.checked = true;
  }
  sec.items.push(item);
  itemById.set(id, item);
  body.append(rowEl);
}

function addMutedRow(body: HTMLElement, ownerName: string, row: SoundRow): void {
  const r = el('div', 'item muted');
  const label = el('div', 'label');
  const title = el('div', 'title');
  title.append(el('b', undefined, `${ownerName} · ${row.name}`));
  title.append(el('span', `tag ${row.status}`, row.status === 'synth' ? 'synth' : 'silent'));
  label.append(title);
  const doc = describe(row.name);
  label.append(el('div', 'doc', `${doc ? `${row.name} = ${doc}. ` : ''}${row.note}`));
  r.append(el('div', 'play ghost', '–'), label, el('div', 'file mono', row.status === 'synth' ? 'synth (no file)' : 'no file'));
  body.append(r);
}

function newSection(nav: HTMLElement, key: string, title: string, sub: string, portrait: string | null): { sec: Section; body: HTMLElement } {
  const root = el('section', 'sec');
  root.id = `sec-${key}`;
  const head = el('div', 'sechead');
  if (portrait) {
    const img = el('img', 'pfp');
    img.src = portrait;
    img.alt = '';
    img.loading = 'lazy';
    head.append(img);
  }
  const t = el('div', 'sectitle');
  t.append(el('h2', undefined, title), el('small', 'dim', sub));
  const allBtn = el('button', 'all', '▶ speel alles');
  allBtn.type = 'button';
  head.append(t, allBtn);
  const body = el('div', 'secbody');
  root.append(head, body);
  const sec: Section = { key, title, items: [], root, allBtn };
  allBtn.addEventListener('click', () => {
    if (allBtn.classList.contains('on')) stopAll();
    else void playSection(sec);
  });
  sections.push(sec);
  const a = el('a', undefined, title);
  a.href = `#sec-${key}`;
  nav.append(a);
  return { sec, body };
}

function fillRows(sec: Section, body: HTMLElement, owner: string, ownerName: string, rows: readonly SoundRow[]): void {
  for (const row of rows) {
    if (row.status !== 'sample') {
      addMutedRow(body, ownerName, row);
      continue;
    }
    row.variants.forEach((v, i) => {
      if (!v.url) return;
      const tags: [string, string][] = row.unhooked ? [['unhooked', 'not yet in the game']] : [];
      addItem(sec, body, { owner, ownerName, slot: row.name, variant: String(i + 1), doc: describe(row.name), file: v.file, url: v.url, durMs: manifestDur(row, i), tags });
    });
  }
}

/** Duration of variant i of a row, from the manifest (the row's variants carry only the sync point, so read it back from the spec). */
const durCache = new WeakMap<SoundRow, readonly number[]>();
function manifestDur(row: SoundRow, i: number): number {
  let d = durCache.get(row);
  if (!d) {
    d = row.variants.map(() => 0);
    durCache.set(row, d);
  }
  return d[i];
}

function loopRows(sec: Section, body: HTMLElement, owner: string, loops: Readonly<Record<string, LoopRef>>, kind: string): void {
  for (const [scene, ref] of Object.entries(loops)) {
    const arena = scene.startsWith('arena:') ? ARENAS.find((a) => a.id === scene.slice(6)) : undefined;
    const name = arena ? `${scene} (${arena.name})` : scene;
    const doc = `${kind} loop for ${arena ? `the ${arena.name} arena` : scene === 'map' ? 'the campaign map' : `the ${scene} screen`}`;
    addItem(sec, body, { owner, ownerName: owner, slot: name, variant: '1', doc, file: ref.url.split('/').pop() as string, url: ref.url, durMs: ref.loopEndS * 1000, tags: [['loop', `loop, ${ref.bpm ? `${ref.bpm} bpm` : 'ambience'}`]] });
  }
}

// ---- page -----------------------------------------------------------------------------------------------------------------------------------
function build(): void {
  const app = document.getElementById('app') as HTMLElement;
  loadMarks();

  // sticky bar
  const bar = el('div', 'topbar');
  const row1 = el('div', 'barrow');
  const stop = el('button', 'stopbtn', '■ stop');
  stop.type = 'button';
  stop.addEventListener('click', stopAll);
  const next = el('button', undefined, '⏭ volgende');
  next.type = 'button';
  next.title = 'skip to the next sound while "speel alles" runs';
  next.addEventListener('click', () => finishClip?.('skipped'));
  const volLabel = el('label', 'vol');
  const vol = el('input');
  vol.type = 'range';
  vol.min = '0';
  vol.max = '1';
  vol.step = '0.01';
  vol.value = String(volume);
  vol.addEventListener('input', () => {
    volume = Number(vol.value);
    player.volume = volume;
    try {
      localStorage.setItem(VOLUME_KEY, String(volume));
    } catch {
      /* ignore */
    }
  });
  volLabel.append(el('span', undefined, 'volume'), vol);
  countEl = el('span', 'count', '0 gemarkeerd');
  const copy = el('button', 'copybtn', 'kopieer lijst');
  copy.type = 'button';
  copy.addEventListener('click', () => void copyList(copy));
  const clear = el('button', undefined, 'wis marks');
  clear.type = 'button';
  clear.addEventListener('click', () => {
    if (marks.size === 0 || !confirm('Alle marks wissen?')) return;
    for (const id of [...marks]) {
      const it = itemById.get(id);
      if (it) setMark(it, false);
    }
    marks.clear();
    saveMarks();
    refreshMarks();
  });
  row1.append(stop, next, volLabel, countEl, copy, clear);
  nowEl = el('div', 'now mono');
  const nav = el('nav', 'nav');
  bar.append(row1, nowEl, nav);
  app.append(bar);

  const main = el('main');
  app.append(main);

  // fighters
  for (const id of Object.keys(FIGHTER_SAMPLES)) {
    const name = FIGHTERS[id]?.name ?? id;
    const rows = fighterRows(id);
    fillDurations(rows, FIGHTER_SAMPLES[id]);
    const { sec, body } = newSection(nav, id, name, id, `${BASE}assets/enemies/${id}-pfp.webp`);
    fillRows(sec, body, id, name, rows);
    finishSection(main, sec);
  }

  // global, announcer
  const g = newSection(nav, 'global', 'Global sounds', 'UI, banners, stings and sweep layers shared by every fighter', null);
  const gRows = globalRows();
  fillDurations(gRows, undefined, 'global');
  fillRows(g.sec, g.body, 'global', 'global', gRows);
  finishSection(main, g.sec);

  const v = newSection(nav, 'announcer', 'Announcer', 'the voice lines', null);
  const vRows = voiceRows();
  fillDurations(vRows, undefined, 'voice');
  fillRows(v.sec, v.body, 'announcer', 'announcer', vRows);
  finishSection(main, v.sec);

  // music + ambience
  const m = newSection(nav, 'music', 'Music (all scenes)', 'one loop per scene, about 40 s each', null);
  loopRows(m.sec, m.body, 'music', MUSIC_LOOPS, 'music');
  finishSection(main, m.sec);
  const a = newSection(nav, 'ambience', 'Ambience (all arenas)', 'one loop per arena plus the map, about 18 s each', null);
  loopRows(a.sec, a.body, 'ambience', AMBIENCE_LOOPS, 'ambience');
  finishSection(main, a.sec);

  // the text box
  const foot = el('section', 'foot');
  foot.append(el('h2', undefined, 'Gemarkeerd (fighter/slot/variant  file)'));
  outEl = el('textarea', 'out mono');
  outEl.readOnly = true;
  outEl.rows = 8;
  outEl.placeholder = 'nothing marked yet';
  foot.append(outEl);
  app.append(foot);

  refreshMarks();
  const total = sections.reduce((n, s) => n + s.items.length, 0);
  const status = document.getElementById('status');
  if (status) status.textContent = `${total} files`;
  document.body.dataset.rows = String(total);
}

function finishSection(main: HTMLElement, sec: Section): void {
  const n = sec.items.length;
  const sub = sec.root.querySelector('.sectitle small');
  if (sub) sub.textContent = `${sub.textContent} · ${n} files`;
  main.append(sec.root);
}

/** The rows carry no durations (Variant has only the sync point), so read each variant's length out of the manifest spec by the same keys. */
function fillDurations(rows: readonly SoundRow[], fighterSpec: Readonly<Record<string, readonly (readonly [number, number])[]>> | undefined, group?: 'global' | 'voice'): void {
  for (const row of rows) {
    const durs: number[] = [];
    row.variants.forEach((v, i) => {
      const stem = v.file.replace(/-\d+\.opus$/, '');
      let spec: readonly (readonly [number, number])[] | undefined;
      if (fighterSpec) spec = fighterSpec[stem.replace(/-(?=charge$|release$|contact$)/, '/')] ?? fighterSpec[stem];
      else spec = (group === 'global' ? GLOBAL_SAMPLES : VOICE_SAMPLES)[stem];
      durs.push(spec?.[i]?.[1] ?? 0);
    });
    durCache.set(row, durs);
  }
}

build();
