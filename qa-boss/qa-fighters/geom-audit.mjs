// FIGHTER-INTEGRITY QA (phase 282) — OFFLINE geometry + matte audit of every DECLARED take of the
// three new free-roster fighters, plus gorvak + thorn-warden as reference.
//
// WHAT IT MEASURES (nothing is estimated):
//   * ffprobe: real coded WxH, fps, frame count of every clip file the manifest names.
//   * one decoded RGBA frame per sample point (f0 + the clip's own contact frame / midpoint),
//     decoded with `-c:v libvpx-vp9` BEFORE -i (without it this ffmpeg build drops the alpha plane).
//   * the alpha bbox of that frame -> then, THROUGH THE REAL CSS the game uses
//     (.fr-fighter is height 58% of stage, aspect-ratio 1/1 -> a SQUARE box;
//      .fr-state-video is height cal.h% of the box, width auto, translateX(-50%),
//      bottom cal.bottom% of the box, left cal.left% of the box)
//     the ON-SCREEN geometry of the SUBJECT in % of the fighter box:
//        subjH  = bboxH/vidH * cal.h                     (how tall the character renders)
//        feetY  = cal.bottom + (vidH-bboxBot)/vidH*cal.h  (how far its feet sit above the box floor)
//        cxPct  = cal.left + (bboxCx - vidW/2)/vidH*cal.h (its horizontal centre in the box)
//     Those three numbers are directly comparable ACROSS takes and ACROSS fighters: two takes of one
//     state that disagree = the fighter changes size / height / offset when a variant is picked.
//   * matte quality on the same frame: corner alpha (a black box would be opaque in the corners),
//     the semi-transparent edge band, and how much of that edge band is GREEN-DOMINANT
//     (g-max(r,b) > 18) = green-screen spill survival.
import { execFileSync } from 'child_process';
import { readFileSync, writeFileSync, mkdirSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..', '..');
const PUB = join(ROOT, 'public');
const OUT = HERE;
mkdirSync(OUT, { recursive: true });

// ---- manifests parsed straight out of the .ts source (no transpile): the clips block only.
function parseManifest(file) {
  const src = readFileSync(join(ROOT, 'src', 'characters', file), 'utf8');
  const noComment = src.replace(/\/\/[^\n]*/g, '');
  const faces = /faces:\s*'(left|right)'/.exec(noComment)?.[1] ?? null;
  const still = /still:\s*'([^']+)'/.exec(noComment)?.[1] ?? null;
  const pm = /portrait:\s*\{\s*headX:\s*([-\d.]+),\s*headY:\s*([-\d.]+),\s*zoom:\s*([-\d.]+)/.exec(noComment);
  const portrait = pm ? { headX: +pm[1], headY: +pm[2], zoom: +pm[3] } : null;
  // walk the clips: {  ... } block, collecting  state:  entries in order
  const ci = noComment.indexOf('clips:');
  const body = noComment.slice(ci);
  const STATES = ['idle', 'attack_strike', 'attack_throw', 'attack_block', 'hit', 'ko', 'victory', 'special'];
  const clips = {};
  for (const st of STATES) {
    const re = new RegExp('\\n\\s{4}' + st + ':\\s*(\\[|\\{)');
    const m = re.exec(body);
    if (!m) continue;
    // slice from the opener to its matching closer
    let i = body.indexOf(m[1], m.index);
    const open = m[1], close = m[1] === '[' ? ']' : '}';
    let depth = 0, end = i;
    for (let k = i; k < body.length; k++) {
      const c = body[k];
      if (c === open) depth++;
      else if (c === close) { depth--; if (depth === 0) { end = k; break; } }
    }
    const seg = body.slice(i, end + 1);
    const takes = [];
    const urlRe = /url:\s*'([^']+)'[\s\S]*?cal:\s*\{\s*h:\s*([-\d.]+),\s*bottom:\s*([-\d.]+),\s*left:\s*([-\d.]+)\s*\}([\s\S]*?)(?=url:|$)/g;
    let um;
    while ((um = urlRe.exec(seg))) {
      const tail = um[5] || '';
      const cs = /contacts:\s*\[([^\]]*)\]/.exec(tail);
      const cm = /contactMs:\s*([-\d.]+)/.exec(tail);
      takes.push({
        url: um[1],
        cal: { h: +um[2], bottom: +um[3], left: +um[4] },
        contacts: cs ? cs[1].split(',').map((s) => +s.trim()).filter((n) => Number.isFinite(n)) : cm ? [+cm[1]] : null,
      });
    }
    clips[st] = takes;
  }
  return { faces, still, portrait, clips };
}

function probe(abs) {
  const out = execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries',
    'stream=width,height,nb_frames,r_frame_rate,pix_fmt', '-show_entries', 'format=duration',
    '-of', 'json', abs], { encoding: 'utf8' });
  const j = JSON.parse(out);
  const s = j.streams[0];
  return { w: s.width, h: s.height, frames: +s.nb_frames || null, fps: s.r_frame_rate, pix: s.pix_fmt, dur: +j.format.duration };
}

function rgbaFrame(abs, tSec, w, h) {
  const buf = execFileSync('ffmpeg', ['-v', 'error', '-c:v', 'libvpx-vp9', '-ss', String(tSec), '-i', abs,
    '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-'],
    { maxBuffer: 1024 * 1024 * 256, encoding: 'buffer' });
  const need = w * h * 4;
  if (buf.length < need) throw new Error(`short frame: got ${buf.length} need ${need}`);
  return buf.subarray(0, need);
}

const A_ON = 40; // the manifests' own alpha threshold
function analyse(px, w, h) {
  let minX = w, maxX = -1, minY = h, maxY = -1, on = 0;
  let edge = 0, edgeGreen = 0, opaque = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const a = px[i + 3];
      if (a >= A_ON) {
        on++;
        if (x < minX) minX = x; if (x > maxX) maxX = x;
        if (y < minY) minY = y; if (y > maxY) maxY = y;
      }
      if (a >= 250) opaque++;
      if (a >= 8 && a <= 200) {
        edge++;
        const r = px[i], g = px[i + 1], b = px[i + 2];
        if (g - Math.max(r, b) > 18) edgeGreen++;
      }
    }
  }
  const corner = (x, y) => px[(y * w + x) * 4 + 3];
  const inset = Math.max(2, Math.round(Math.min(w, h) * 0.01));
  return {
    on, onPct: +(100 * on / (w * h)).toFixed(2),
    opaquePct: +(100 * opaque / (w * h)).toFixed(2),
    bbox: maxX < 0 ? null : { x0: minX, y0: minY, x1: maxX, y1: maxY, w: maxX - minX + 1, h: maxY - minY + 1, cx: (minX + maxX) / 2 },
    edge, edgeGreen, edgeGreenPct: edge ? +(100 * edgeGreen / edge).toFixed(2) : null,
    corners: [corner(inset, inset), corner(w - 1 - inset, inset), corner(inset, h - 1 - inset), corner(w - 1 - inset, h - 1 - inset)],
  };
}

// on-screen geometry, in % of the SQUARE fighter box
function onScreen(cal, a, vw, vh) {
  if (!a.bbox) return null;
  const s = cal.h / vh; // % of box height per source pixel (and per source px horizontally too: box is square, video width auto)
  return {
    subjH: +(a.bbox.h * s).toFixed(2),
    subjW: +(a.bbox.w * s).toFixed(2),
    feetY: +(cal.bottom + (vh - 1 - a.bbox.y1) * s).toFixed(2),
    headY: +(cal.bottom + (vh - a.bbox.y0) * s).toFixed(2),
    cxPct: +(cal.left + (a.bbox.cx - vw / 2) * s).toFixed(2),
  };
}

const SUBJECTS = [
  ['gargoyle-spear', 'gargoyle-spear.ts', 'full'],
  ['lich-scythe', 'lich-scythe.ts', 'full'],
  ['oni-tetsubo', 'oni-tetsubo.ts', 'full'],
  ['gorvak', 'gorvak.ts', 'ref'],
  ['thorn-warden', 'thorn-warden.ts', 'ref'],
];

const report = {};
for (const [id, file, depth] of SUBJECTS) {
  const man = parseManifest(file);
  const rows = [];
  for (const [state, takes] of Object.entries(man.clips)) {
    takes.forEach((t, idx) => {
      const abs = join(PUB, t.url);
      let p;
      try { p = probe(abs); } catch (e) { rows.push({ state, idx, url: t.url, error: 'PROBE FAIL ' + e.message }); return; }
      const points = [{ tag: 'f0', t: 0 }];
      if (depth === 'full') {
        const tc = t.contacts && t.contacts.length ? t.contacts[0] / 1000 : p.dur / 2;
        points.push({ tag: t.contacts ? 'contact' : 'mid', t: Math.min(tc, Math.max(0, p.dur - 0.05)) });
      }
      const row = { state, idx, url: t.url, cal: t.cal, contacts: t.contacts, vid: p, samples: {} };
      for (const pt of points) {
        try {
          const px = rgbaFrame(abs, pt.t, p.w, p.h);
          const a = analyse(px, p.w, p.h);
          row.samples[pt.tag] = { tSec: +pt.t.toFixed(3), ...a, screen: onScreen(t.cal, a, p.w, p.h) };
        } catch (e) { row.samples[pt.tag] = { error: e.message.split('\n')[0] }; }
      }
      rows.push(row);
    });
  }
  report[id] = { faces: man.faces, still: man.still, portrait: man.portrait, rows };
  console.log('done', id, rows.length, 'takes');
}
writeFileSync(join(OUT, 'geom-audit.json'), JSON.stringify(report, null, 1));
console.log('wrote', join(OUT, 'geom-audit.json'));
