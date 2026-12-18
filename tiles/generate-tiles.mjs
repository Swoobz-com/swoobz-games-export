#!/usr/bin/env node
// Casino lobby tiles via fal.ai — two images per game:
//   1. <slug>-no-name.png   : scene only, generated from prompts.json (text-to-image, or edit when refs are given)
//   2. <slug>-with-name.png : the SAME image, edited to add the title (same seed, same scene)
//
// Usage:
//   node tiles/generate-tiles.mjs --only abyss-line,standoff,swoob-keno
//   node tiles/generate-tiles.mjs --all [--concurrency 3] [--force] [--dry-run]
//   node tiles/generate-tiles.mjs --config prompts-platform.json --all   (another tile set: own format, out_dir, manifest)
//
// FAL_KEY comes from the environment or a .env file (tiles/.env, ./.env or ../.env). Never commit it.
// Re-runnable: existing tiles are skipped unless --force. Results land in tiles/manifest.json.

import { readFile, writeFile, mkdir, access } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const TILES_DIR = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(TILES_DIR, '..')

const MODEL_T2I = 'fal-ai/nano-banana-pro'
const MODEL_EDIT = 'fal-ai/nano-banana-pro/edit'
const PRICE_PER_IMAGE_USD = 0.15 // fal pricing for nano-banana-pro at 1K/2K (4K bills double)
const MAX_ATTEMPTS = 3
const POLL_MS = 2000
const JOB_TIMEOUT_MS = 6 * 60 * 1000

// ── args ────────────────────────────────────────────────────────────────────
const argv = process.argv.slice(2)
const flag = (name) => argv.includes(`--${name}`)
const opt = (name, dflt) => {
  const i = argv.indexOf(`--${name}`)
  return i >= 0 && argv[i + 1] ? argv[i + 1] : dflt
}
const ONLY = opt('only', '').split(',').map((s) => s.trim()).filter(Boolean)
const ALL = flag('all')
const FORCE = flag('force')
const DRY = flag('dry-run')
const CONCURRENCY = Math.max(1, Number(opt('concurrency', '3')) || 3)
const CONFIG = opt('config', 'prompts.json')

if (!ALL && ONLY.length === 0) {
  console.error('Pick games with --only slug1,slug2 or run everything with --all')
  process.exit(2)
}

// ── key ─────────────────────────────────────────────────────────────────────
async function loadKey() {
  if (process.env.FAL_KEY) return process.env.FAL_KEY.trim()
  for (const p of [path.join(TILES_DIR, '.env'), path.join(ROOT, '.env'), path.join(ROOT, '..', '.env')]) {
    try {
      const m = (await readFile(p, 'utf8')).match(/^\s*FAL_KEY\s*=\s*["']?([^"'\r\n]+)/m)
      if (m) return m[1].trim()
    } catch {}
  }
  return null
}

// ── helpers ─────────────────────────────────────────────────────────────────
const exists = (p) => access(p).then(() => true, () => false)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const seedFor = (slug) => createHash('sha256').update(`swoobz-tile:${slug}`).digest().readUInt32BE(0) % 2_000_000_000

// Reference paths in the configs are relative to this folder; older configs used paths relative to its parent.
async function toDataUri(relPath) {
  const own = path.resolve(TILES_DIR, relPath)
  const buf = await readFile((await exists(own)) ? own : path.resolve(ROOT, relPath))
  const ext = path.extname(relPath).toLowerCase()
  const mime = ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg'
  return `data:${mime};base64,${buf.toString('base64')}`
}

async function falRun(key, endpoint, input) {
  const headers = { Authorization: `Key ${key}`, 'Content-Type': 'application/json' }
  const submit = await fetch(`https://queue.fal.run/${endpoint}`, { method: 'POST', headers, body: JSON.stringify(input) })
  if (!submit.ok) throw new Error(`submit ${endpoint} -> HTTP ${submit.status}: ${(await submit.text()).slice(0, 300)}`)
  const { request_id, status_url, response_url } = await submit.json()
  const t0 = Date.now()
  for (;;) {
    await sleep(POLL_MS)
    const st = await fetch(status_url, { headers })
    if (!st.ok) throw new Error(`status ${request_id} -> HTTP ${st.status}`)
    const { status } = await st.json()
    if (status === 'COMPLETED') break
    if (Date.now() - t0 > JOB_TIMEOUT_MS) throw new Error(`timeout waiting for ${request_id}`)
  }
  const res = await fetch(response_url, { headers })
  const body = await res.json()
  if (!res.ok || !body?.images?.[0]?.url) throw new Error(`result ${request_id} -> HTTP ${res.status}: ${JSON.stringify(body).slice(0, 300)}`)
  return { request_id, url: body.images[0].url, description: body.description ?? null }
}

async function withRetry(label, fn) {
  let last
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    try {
      return { ...(await fn()), attempts: attempt }
    } catch (err) {
      last = err
      console.warn(`  ! ${label} attempt ${attempt}/${MAX_ATTEMPTS} failed: ${err.message}`)
      if (attempt < MAX_ATTEMPTS) await sleep(3000 * attempt)
    }
  }
  throw last
}

async function download(url, dest) {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`download ${url} -> HTTP ${res.status}`)
  await writeFile(dest, Buffer.from(await res.arrayBuffer()))
}

async function pool(items, n, worker) {
  const queue = [...items]
  await Promise.all(Array.from({ length: Math.min(n, queue.length) }, async () => {
    while (queue.length) await worker(queue.shift())
  }))
}

// ── main ────────────────────────────────────────────────────────────────────
const cfg = JSON.parse(await readFile(path.join(TILES_DIR, CONFIG), 'utf8'))
const OUT_DIR = path.join(TILES_DIR, cfg.out_dir ?? '.')
const MANIFEST_PATH = path.join(TILES_DIR, cfg.manifest ?? 'manifest.json')
const manifest = (await exists(MANIFEST_PATH)) ? JSON.parse(await readFile(MANIFEST_PATH, 'utf8')) : { tiles: {} }

const games = cfg.games.filter((g) => ALL || ONLY.includes(g.slug))
const unknown = ONLY.filter((s) => !cfg.games.some((g) => g.slug === s))
if (unknown.length) { console.error(`Unknown slug(s): ${unknown.join(', ')}`); process.exit(2) }

const key = DRY ? null : await loadKey()
if (!DRY && !key) { console.error('FAL_KEY not found in the environment or a .env file.'); process.exit(2) }

const { aspect_ratio, resolution } = cfg.format
let spentImages = 0
const failures = []

async function saveManifest() {
  manifest.updated_at = new Date().toISOString()
  await writeFile(MANIFEST_PATH, JSON.stringify(manifest, null, 2) + '\n')
}

async function doGame(g) {
  const dir = path.join(OUT_DIR, g.slug)
  const noNamePath = path.join(dir, `${g.slug}-no-name.png`)
  const withNamePath = path.join(dir, `${g.slug}-with-name.png`)
  const seed = g.seed ?? seedFor(g.slug) // optional override when a seed copies text or misbehaves
  const sceneModel = g.refs?.length ? MODEL_EDIT : MODEL_T2I
  const scenePrompt = `${g.prompt}\n\n${cfg.style_block}\n\n${cfg.negative_block}`
  const titlePrompt = cfg.title_edit_template.replaceAll('{NAME}', g.name).replace('{TITLE_STYLE}', g.title_style).replace('{PLACEMENT}', g.title_placement ?? cfg.title_placement_default ?? '')
  const entry = manifest.tiles[g.slug] ?? {}
  Object.assign(entry, { game: g.name, slug: g.slug, folder: g.folder, built: g.built, seed, aspect_ratio, resolution })

  const haveNoName = await exists(noNamePath)
  const haveWithName = await exists(withNamePath)
  if (haveNoName && haveWithName && !FORCE) { console.log(`= ${g.slug}: both tiles exist, skipped`); return }
  if (DRY) { console.log(`~ ${g.slug}: would generate (${sceneModel} then ${MODEL_EDIT}), seed ${seed}`); return }
  await mkdir(dir, { recursive: true })

  try {
    // 1) scene without name
    const sceneFresh = !haveNoName || FORCE
    if (sceneFresh) {
      console.log(`> ${g.slug}: generating scene (${sceneModel})`)
      const input = { prompt: scenePrompt, seed, aspect_ratio, resolution, num_images: 1, output_format: 'png' }
      if (g.refs?.length) input.image_urls = await Promise.all(g.refs.map(toDataUri))
      const r = await withRetry(`${g.slug} scene`, () => falRun(key, sceneModel, input))
      spentImages += r.attempts // failed attempts may still bill
      await download(r.url, noNamePath)
      entry.no_name = { file: path.relative(ROOT, noNamePath).replaceAll('\\', '/'), model: sceneModel, prompt: scenePrompt, refs: g.refs ?? [], request_id: r.request_id, source_url: r.url, created_at: new Date().toISOString() }
    }

    // 2) same image + title
    if (!haveWithName || sceneFresh) {
      console.log(`> ${g.slug}: adding title "${g.name}" (${MODEL_EDIT})`)
      const src = entry.no_name?.source_url ?? (await toDataUri(path.relative(ROOT, noNamePath)))
      const titleSeed = g.title_seed ?? seed // optional override when a seed refuses to render the title
      const titleRefs = await Promise.all((g.title_refs ?? []).map(toDataUri)) // e.g. the game's own logo
      const input = { prompt: titlePrompt, image_urls: [src, ...titleRefs], seed: titleSeed, aspect_ratio, resolution, num_images: 1, output_format: 'png' }
      const r = await withRetry(`${g.slug} title`, () => falRun(key, MODEL_EDIT, input))
      spentImages += r.attempts
      await download(r.url, withNamePath)
      entry.with_name = { file: path.relative(ROOT, withNamePath).replaceAll('\\', '/'), model: MODEL_EDIT, prompt: titlePrompt, seed: titleSeed, refs: g.title_refs ?? [], source: 'edit of no-name tile', request_id: r.request_id, source_url: r.url, created_at: new Date().toISOString() }
    }
    entry.status = 'ok'
    console.log(`✓ ${g.slug}`)
  } catch (err) {
    entry.status = 'failed'
    entry.error = err.message
    failures.push(g.slug)
    console.error(`✗ ${g.slug}: ${err.message}`)
  } finally {
    manifest.tiles[g.slug] = entry
    await saveManifest()
  }
}

await pool(games, CONCURRENCY, doGame)

if (!DRY) {
  console.log(`\nDone. games=${games.length} failed=${failures.length}${failures.length ? ` (${failures.join(', ')})` : ''}`)
  console.log(`Billed image calls this run (incl. retries): ${spentImages} ≈ $${(spentImages * PRICE_PER_IMAGE_USD).toFixed(2)}`)
}
