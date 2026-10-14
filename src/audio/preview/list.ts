// The "only the sounds" page (audio-list.html): every audio file of the game in one list, to listen through and mark the ones that do not fit.
// Preview-only: nothing in the game imports this. It plays the files through a plain Audio element (no game scheduler, no mixing). The element is routed
// through Web Audio: [gain for the row's gainDb] -> the game's tone stage (createToneStage, the same constants) -> out, for the rows that sit on the sfx / ui
// bus in the game (shared, global, universal hit); voice, announcer, music and ambience bypass it, as in the game. The bar toggle switches between
// "zoals in de game (gefilterd)" and "ruw bestand" (no gain, no filter). Marks live in localStorage; "kopieer lijst" copies the marked rows as plain text.
// Sections (Tim's ruling 2026-10-11, one shared set): Shared combat, Male voice, Female voice, Global, Announcer, Music, Ambience. Every shared / voice
// row carries its SOURCE: the fighter whose generated candidate the file is (sampleSources.ts), so a sound that does not fit can be traced to its origin.
import { ARENAS } from '../../arenas/arenas';
import { FIGHTERS } from '../../characters';
import { AMBIENCE_LOOPS, MUSIC_LOOPS, type LoopRef } from '../loops';
import { m4aOf } from '../sampleBank';
import { createToneStage } from '../webAudioBackend';
import { BASE, el, sleep } from './dom';
import { VOICE_MAP } from '../voiceMap';
import { REMOVED_ROWS, SAMPLE_SOURCES } from './sampleSources';
import { SFX_BAKEOFF_SLOTS, bakeoffTrack, globalCandidateRows, globalRows, hypeCandidateRows, sharedRows, universalHitRows, voiceRows, voiceSetRows, type SoundRow } from './sounds';

const MARKS_KEY = 'standoff-audio-list-marks-v2';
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
  hurtMaterial: 'the body layer when a fighter is hit',
  hurtVocal: 'the voice when a fighter is hit',
  koVocal: 'the voice when a fighter is knocked out',
  koFall: 'the knocked-out body falling',
  parry: 'the block / parry',
  counterImpact: 'a counter hit landing',
  clash: 'two moves clashing',
  specialCharge: 'special move: the build-up',
  specialRelease: 'special move: the release',
  specialContact: 'special move: it lands',
  select: 'a fighter is highlighted on the select screen',
  confirm: 'a fighter is confirmed on the select screen',
  victory: 'a fighter wins the match',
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
  readonly source: string; // which fighter's candidate the file is ('' for a file with no fighter source)
  readonly url: string; // relative to the site base
  readonly tone: boolean; // the game sends this row through the tone stage (sfx / ui bus)
  readonly gainDb: number; // the fixed per-file gain the game applies (the universal hit candidates); 0 for every other row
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
let gameMix = true; // true: "zoals in de game (gefilterd)", false: "ruw bestand"

// ---- web audio graph (built once, on the first click: the autoplay rule) ---------------------------------------------------------------------
interface Graph {
  readonly ctx: AudioContext;
  readonly gain: GainNode;
  readonly toneIn: AudioNode;
}
let graph: Graph | null = null;
let graphFailed = false;

function ensureGraph(): Graph | null {
  if (graph || graphFailed) return graph;
  try {
    const ctx = new AudioContext();
    const gain = ctx.createGain();
    const toneIn = createToneStage(ctx, ctx.destination);
    ctx.createMediaElementSource(player).connect(gain);
    gain.connect(ctx.destination);
    graph = { ctx, gain, toneIn };
  } catch {
    graphFailed = true; // no Web Audio: the page falls back to the plain element (raw file)
  }
  return graph;
}

/** Point the graph at one row: its gainDb and the tone stage or not, per the toggle. Works mid-clip too. */
function route(item: Item | null): void {
  const g = graph;
  if (!g) return;
  const filtered = gameMix && item !== null && item.tone;
  g.gain.gain.value = gameMix && item ? 10 ** (item.gainDb / 20) : 1;
  g.gain.disconnect();
  g.gain.connect(filtered ? g.toneIn : g.ctx.destination);
}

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
  const g = ensureGraph();
  if (g) {
    route(item);
    void g.ctx.resume().catch(() => undefined);
  }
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
  for (const sec of sections) for (const it of sec.items) if (marks.has(it.id)) lines.push(`${it.text}  ${it.file}${it.source ? `  from ${it.source}` : ''}`);
  return lines.join('\n');
}

function refreshMarks(): void {
  // pv13: a mark whose row is gone (a replaced or removed file) is not counted; only rows on the page are
  countEl.textContent = `${[...marks].filter((id) => itemById.has(id)).length} gemarkeerd`;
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

const describe = (name: string): string => SLOT_DOC[name] ?? '';

/** The source column text of one file: the fighter and candidate it was generated as (nothing for the globals, the announcer and the loops). */
function sourceOf(url: string): string {
  const r = SAMPLE_SOURCES[url];
  if (!r) return '';
  if (r.length === 4) return `${r[0]} · ${r[1]}`; // pv13: a recorded CC0 replacement (pack · file)
  const take = r[2].startsWith('special-') ? ` (special ${r[2].split('/')[0].slice(-1).toUpperCase()})` : '';
  return `${r[0]} · ${r[1]}${take}`;
}

function addItem(sec: Section, body: HTMLElement, c: { owner: string; ownerName: string; slot: string; variant: string; doc: string; file: string; url: string; durMs: number; source: string; tags: readonly [string, string][]; tone?: boolean; gainDb?: number }): void {
  // pv13: a replaced file carries its round in SAMPLE_SOURCES; the mark key takes it as a suffix, so the old file's "past niet" no longer applies
  const rev = SAMPLE_SOURCES[c.url]?.[3];
  const id = `${c.owner}/${slug(c.slot)}/${c.variant}${rev ? `~${rev}` : ''}`;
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
  const src = el('div', 'src mono', c.source || '—');
  const dur = el('div', 'dur mono', fmtDur(c.durMs));
  const markLabel = el('label', 'markbox');
  const mark = el('input');
  mark.type = 'checkbox';
  markLabel.append(mark, el('span', undefined, 'past niet'));
  rowEl.append(btn, label, src, file, dur, markLabel);
  rowEl.dataset.id = id;
  rowEl.dataset.url = c.url;
  const item: Item = { id, text: id, file: c.file, source: c.source, url: c.url, tone: c.tone ?? false, gainDb: c.gainDb ?? 0, rowEl, btn, mark };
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

function fillRows(sec: Section, body: HTMLElement, owner: string, ownerName: string, rows: readonly SoundRow[], tone = false): void {
  for (const row of rows) {
    row.variants.forEach((v, i) => {
      if (!v.url) return;
      const tags: [string, string][] = row.unhooked ? [['unhooked', 'not yet in the game']] : [];
      addItem(sec, body, { owner, ownerName, slot: row.name, variant: String(i + 1), doc: describe(row.name), file: v.file, url: v.url, durMs: v.durMs, source: sourceOf(v.url), tags, tone });
    });
  }
}

function loopRows(sec: Section, body: HTMLElement, owner: string, loops: Readonly<Record<string, LoopRef>>, kind: string): void {
  for (const [scene, ref] of Object.entries(loops)) {
    const arena = scene.startsWith('arena:') ? ARENAS.find((a) => a.id === scene.slice(6)) : undefined;
    const name = arena ? `${scene} (${arena.name})` : scene;
    const doc = `${kind} loop for ${arena ? `the ${arena.name} arena` : scene === 'map' ? 'the campaign map' : `the ${scene} screen`}`;
    addItem(sec, body, { owner, ownerName: owner, slot: name, variant: '1', doc, file: ref.url.split('/').pop() as string, url: ref.url, durMs: ref.loopEndS * 1000, source: '', tags: [['loop', `loop, ${ref.bpm ? `${ref.bpm} bpm` : 'ambience'}`]] });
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
  const mixLabel = el('label', 'mixtoggle');
  const mix = el('input');
  mix.type = 'checkbox';
  mix.checked = gameMix;
  const mixText = el('span', undefined, 'zoals in de game (gefilterd)');
  mix.addEventListener('change', () => {
    gameMix = mix.checked;
    mixText.textContent = gameMix ? 'zoals in de game (gefilterd)' : 'ruw bestand';
    route(currentItem);
  });
  mixLabel.title = 'aan: de tooncurve en de vaste gain van de game; uit: het ruwe bestand';
  mixLabel.append(mix, mixText);
  row1.append(stop, next, volLabel, mixLabel, countEl, copy, clear);
  nowEl = el('div', 'now mono');
  const nav = el('nav', 'nav');
  bar.append(row1, nowEl, nav);
  app.append(bar);

  const main = el('main');
  app.append(main);

  // the universal hit (Tim 2026-10-11): every candidate, numbered as Tim picks, the active one marked, each with its measurements
  const uh = newSection(nav, 'universal-hit', 'Universele hit — alle zes wisselen af', 'elke treffer, elke vechter: een van deze zes, nooit twee keer dezelfde achter elkaar. De lijst staat in src/audio/universalHit.ts', null);
  for (const { c, url, active } of universalHitRows()) {
    const tags: [string, string][] = [
      ...(active ? ([['active', 'ACTIEF']] as [string, string][]) : []),
      [c.eligible ? 'ok' : 'warn', c.eligible ? 'voldoet' : 'voldoet niet'],
      ['meas', `piek ${c.peakMs} ms`],
      ['meas', `HF>4k ${c.hfPct}%`],
      ['meas', `60-400 Hz ${c.lowMidPct}%`],
      [c.tone ? 'warn' : 'meas', c.tone ? 'toon: JA' : 'toon: nee'],
      ['meas', `${c.lufsM} LUFS-M`],
      ['meas', `rank ${c.rank}`],
    ];
    addItem(uh.sec, uh.body, { owner: 'universal', ownerName: 'Hit', slot: `#${c.n}`, variant: String(c.n), doc: `"${c.hint}", decay ${c.decayMs} ms, onset ${c.syncMs} ms`, file: url.split('/').pop() as string, url, durMs: c.durMs, source: c.hint, tags, tone: true, gainDb: c.gainDb });
  }
  finishSection(main, uh.sec);

  // the shared set, then the two voice sets
  const sh = newSection(nav, 'shared', 'Shared combat', 'one set for all 12 fighters: blows, whooshes, foley, specials, select, confirm, victory (3 variants each)', null);
  fillRows(sh.sec, sh.body, 'shared', 'Shared', sharedRows(), true);
  finishSection(main, sh.sec);

  for (const kind of ['male', 'female'] as const) {
    const who = Object.keys(VOICE_MAP)
      .filter((id) => VOICE_MAP[id].voice === kind)
      .map((id) => FIGHTERS[id]?.name ?? id)
      .join(', ');
    const vs = newSection(nav, `voice-${kind}`, kind === 'male' ? 'Male voice' : 'Female voice', `exert, hurt and KO voice (3 variants each), spoken by: ${who}`, null);
    fillRows(vs.sec, vs.body, kind, kind === 'male' ? 'Male voice' : 'Female voice', voiceSetRows(kind));
    finishSection(main, vs.sec);
  }

  // pv13: the rows Tim marked "past niet" that were removed (no replacement passed the gate) or whose action is muted; nothing to play
  if (REMOVED_ROWS.length) {
    const rm = newSection(nav, 'removed', 'Verwijderd', 'gemarkeerd als "past niet" en geen vervanger haalde de kwaliteitslat: uit de rotatie gehaald (removed) of de hele actie stil (muted)', null);
    for (const r of REMOVED_ROWS) {
      const row = el('div', 'item');
      const label = el('div', 'label');
      const title = el('div', 'title');
      title.append(el('b', undefined, r.id), el('span', 'tag warn', r.outcome === 'muted' ? 'stil (muted)' : 'verwijderd'));
      label.append(title, el('div', 'doc', r.reason));
      row.append(el('div', 'play'), label, el('div', 'src mono', r.was), el('div', 'file mono', r.file), el('div', 'dur mono', ''), el('div', 'markbox'));
      rm.body.append(row);
    }
    main.append(rm.sec.root);
  }

  // round d, the SFX bake-off (Tim 2026-10-12): every candidate of both tracks per slot, labelled by its source, so Tim can compare by ear
  const bo = newSection(nav, 'sfx-bakeoff', 'SFX bake-off', 'per slot: CC0 opnames (Kenney, gelaagd) tegen twee andere fal-modellen, allemaal door dezelfde kwaliteitslat; ACTIEF = speelt de game; afgekeurd = met reden', null);
  for (const slot of Object.keys(SFX_BAKEOFF_SLOTS)) {
    for (const { c, url, on } of hypeCandidateRows().filter((r) => r.c.slot === slot)) {
      const tags: [string, string][] = [
        ...(on ? ([['active', 'ACTIEF']] as [string, string][]) : c.chosen ? ([['meas', 'GEKOZEN (uit)']] as [string, string][]) : []),
        ['meas', bakeoffTrack(c.source)],
        [c.pass ? 'ok' : 'warn', c.pass ? 'voldoet' : 'afgekeurd'],
        ['meas', c.note],
        ...(c.gainDb ? ([['meas', `gain ${c.gainDb} dB`]] as [string, string][]) : []),
      ];
      addItem(bo.sec, bo.body, { owner: 'sfx-bakeoff', ownerName: SFX_BAKEOFF_SLOTS[slot], slot: c.slot, variant: String(c.n), doc: c.source, file: url.split('/').pop() as string, url, durMs: c.durMs, source: `hype/${c.slot}`, tags, tone: true, gainDb: c.gainDb });
    }
  }
  finishSection(main, bo.sec);

  // the hype pass (Tim 2026-10-12): every candidate, the one the game plays marked; rejected ones with the reason (the quality bar)
  const hy = newSection(nav, 'hype', 'Hype — alle kandidaten', 'cursor, pick-slam, VS-slam, KO-boom, hits en de geschreeuwde omroeper; ACTIEF = speelt de game; GEKOZEN = door de kwaliteitslat maar uitgezet in hypeEnabled.ts; afgekeurd = met reden', null);
  for (const { c, url, on } of hypeCandidateRows().filter((r) => !Object.prototype.hasOwnProperty.call(SFX_BAKEOFF_SLOTS, r.c.slot))) {
    const tags: [string, string][] = [
      ...(on ? ([['active', 'ACTIEF']] as [string, string][]) : c.chosen ? ([['meas', 'GEKOZEN (uit)']] as [string, string][]) : []),
      [c.pass ? 'ok' : 'warn', c.pass ? 'voldoet' : 'afgekeurd'],
      ['meas', c.note],
      ...(c.gainDb ? ([['meas', `gain ${c.gainDb} dB`]] as [string, string][]) : []),
    ];
    addItem(hy.sec, hy.body, { owner: 'hype', ownerName: 'hype', slot: c.slot, variant: String(c.n), doc: `candidate ${c.n}`, file: url.split('/').pop() as string, url, durMs: c.durMs, source: `hype/${c.slot}`, tags, tone: !c.slot.startsWith('name-') && !c.slot.startsWith('wins-') && !['round1', 'round2', 'round3', 'round4', 'final', 'fight', 'finish', 'flawless', 'ko'].includes(c.slot), gainDb: c.gainDb });
  }
  finishSection(main, hy.sec);

  // global, announcer
  const g = newSection(nav, 'global', 'Global sounds', 'UI, banners, stings and sweep layers shared by every fighter', null);
  fillRows(g.sec, g.body, 'global', 'global', globalRows(), true);
  finishSection(main, g.sec);

  // the warm, low global set (Tim 2026-10-12): all 3 candidates of every slot, the ones the game plays marked, with energy above 4 kHz before and after
  // Only candidates whose file the generator wrote are listed (emit-manifest.mjs PUBLISH_CANDIDATES): none by default, and then there is no section.
  const gcRows = globalCandidateRows();
  if (gcRows.length > 0) {
    const gc = newSection(nav, 'global-cand', 'Global sounds — warm set, alle kandidaten', 'drie per slot (1-3); ACTIEF = speelt de game; HF>4k = aandeel energie boven 4 kHz in dB (0 = alles hoog, -20 = dof); voorheen = het oude geluid van dit slot', null);
    for (const { c, url } of gcRows) {
      const tags: [string, string][] = [
        ...(c.variant > 0 ? ([['active', c.variant === 1 ? 'ACTIEF' : `ACTIEF v${c.variant}`]] as [string, string][]) : []),
        [c.pass ? 'ok' : 'warn', c.pass ? 'voldoet' : 'voldoet niet'],
        ['meas', `HF>4k ${c.hfDb} dB`],
        ['meas', `HF>2k ${c.hf2kDb} dB`],
        ...(c.hfBeforeDb === null ? [] : ([['meas', `voorheen ${c.hfBeforeDb} dB`]] as [string, string][])),
        ['meas', `${c.durMs} ms`],
      ];
      addItem(gc.sec, gc.body, { owner: 'global-cand', ownerName: c.slot, slot: c.slot, variant: String(c.k), doc: `candidate ${c.k} of 3`, file: url.split('/').pop() as string, url, durMs: c.durMs, source: `warm/${c.slot}`, tags, tone: true });
    }
    finishSection(main, gc.sec);
  }

  const v = newSection(nav, 'announcer', 'Announcer', 'the voice lines', null);
  fillRows(v.sec, v.body, 'announcer', 'announcer', voiceRows());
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
  foot.append(el('h2', undefined, 'Gemarkeerd (set/slot/variant  file  from source fighter)'));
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

build();
