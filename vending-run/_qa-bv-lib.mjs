// _qa-bv-lib.mjs — BLIND re-verify shared helpers (fresh probes, 2026-08-31).
// Real input only: page.touchscreen / page.mouse. Never el.click().
import puppeteer from 'puppeteer-core'
import fs from 'node:fs'

export const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
export const URL = 'http://localhost:5295/'
export const SHOTS = new globalThis.URL('./shots-bv-0831/', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')

export function ensureShots() {
  fs.mkdirSync(SHOTS, { recursive: true })
}

export async function launch() {
  return puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ['--force-device-scale-factor=2'] })
}

export function wirePage(page, log) {
  const errors = []
  const failed = []
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  page.on('pageerror', (e) => errors.push('PAGEERROR ' + e.message))
  page.on('requestfailed', (r) => {
    const f = r.failure()
    failed.push(r.url() + ' :: ' + (f ? f.errorText : '?'))
  })
  return { errors, failed }
}

// Control map: how to find every primary control INSIDE the page.
export const FIND_CONTROLS = `(() => {
  const byAria = (l) => document.querySelector('button[aria-label="' + l + '"], select[aria-label="' + l + '"]')
  const btnByText = (t) => [...document.querySelectorAll('button')].find((b) => (b.textContent || '').trim() === t)
  return {
    vend: document.querySelector('.vend-cta'),
    easy: btnByText('EASY'),
    medium: btnByText('MEDIUM'),
    hard: btnByText('HARD'),
    priceMinus: byAria('Lower pack price'),
    pricePlus: byAria('Raise pack price'),
    packsMinus: byAria('Fewer packs'),
    packsPlus: byAria('More packs'),
    priceSelect: document.querySelector('select[aria-label="Pack price"]'),
    packsSelect: document.querySelector('select[aria-label="Packs this vend"]'),
    cutscene: byAria('Toggle pack-rip cutscene'),
    help: byAria('How it works'),
    prevMachine: byAria('Previous machine'),
    nextMachine: byAria('Next machine'),
  }
})()`

// Measure one named control: rect, visibility, elementFromPoint hit, transform chain.
export async function measureControls(page) {
  return page.evaluate(`(() => {
    const found = ${FIND_CONTROLS}
    const iw = window.innerWidth, ih = window.innerHeight
    const out = {}
    for (const [name, el] of Object.entries(found)) {
      if (!el) { out[name] = { missing: true }; continue }
      const r = el.getBoundingClientRect()
      const cx = r.left + r.width / 2, cy = r.top + r.height / 2
      const hit = document.elementFromPoint(cx, cy)
      const hitOk = !!hit && (el === hit || el.contains(hit) || hit.contains(el))
      const transforms = []
      for (let a = el; a && a !== document.documentElement; a = a.parentElement) {
        const t = getComputedStyle(a).transform
        if (t && t !== 'none') transforms.push((a.className || a.tagName) + ' :: ' + t)
      }
      out[name] = {
        rect: { x: +r.x.toFixed(1), y: +r.y.toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1) },
        minDim: +Math.min(r.width, r.height).toFixed(1),
        inViewport: r.top >= -0.5 && r.left >= -0.5 && r.bottom <= ih + 0.5 && r.right <= iw + 0.5,
        visible: r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden',
        disabled: !!el.disabled,
        hit: hit ? (hit.getAttribute && (hit.getAttribute('aria-label') || hit.className || hit.tagName)) : null,
        hitOk,
        transforms,
      }
    }
    out.__page = {
      iw, ih,
      docH: document.documentElement.scrollHeight,
      docW: document.documentElement.scrollWidth,
      bodyH: document.body.scrollHeight,
      scrollY: window.scrollY,
    }
    const canvas = document.querySelector('.vend-turntable canvas')
    out.__canvas = canvas ? { w: +canvas.getBoundingClientRect().width.toFixed(1), h: +canvas.getBoundingClientRect().height.toFixed(1) } : null
    const cells = [...document.querySelectorAll('.vend-slot-cell')]
    out.__slots = {
      count: cells.length,
      minDim: cells.length ? +Math.min(...cells.map((c) => { const r = c.getBoundingClientRect(); return Math.min(r.width, r.height) })).toFixed(1) : null,
    }
    return out
  })()`)
}

// Real-touch tap on the CENTER of a control found by FIND_CONTROLS key.
// Verifies elementFromPoint first — refuses to tap through an eater.
export async function tapControl(page, key, { allowEater = false } = {}) {
  const pt = await page.evaluate(`(() => {
    const found = ${FIND_CONTROLS}
    const el = found['${key}']
    if (!el) return { missing: true }
    const r = el.getBoundingClientRect()
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2
    const hit = document.elementFromPoint(cx, cy)
    const ok = !!hit && (el === hit || el.contains(hit) || hit.contains(el))
    return { cx, cy, ok, hit: hit ? (hit.getAttribute('aria-label') || hit.className || hit.tagName) : null }
  })()`)
  if (pt.missing) throw new Error('tapControl: control missing: ' + key)
  if (!pt.ok && !allowEater) throw new Error('tapControl: POINT EATEN at ' + key + ' by ' + pt.hit)
  await page.touchscreen.tap(pt.cx, pt.cy)
  return pt
}

export async function tapText(page, text) {
  const pt = await page.evaluate((t) => {
    const el = [...document.querySelectorAll('button, [role="button"]')].find((b) => (b.textContent || '').trim().startsWith(t))
    if (!el) return { missing: true }
    const r = el.getBoundingClientRect()
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2
    const hit = document.elementFromPoint(cx, cy)
    const ok = !!hit && (el === hit || el.contains(hit) || hit.contains(el))
    return { cx, cy, ok, hit: hit ? (hit.getAttribute('aria-label') || hit.className || hit.tagName) : null }
  }, text)
  if (pt.missing) throw new Error('tapText: not found: ' + text)
  if (!pt.ok) throw new Error('tapText: POINT EATEN at "' + text + '" by ' + pt.hit)
  await page.touchscreen.tap(pt.cx, pt.cy)
  return pt
}

export async function waitFor(page, fnBody, label, timeout = 30000) {
  const t0 = Date.now()
  for (;;) {
    const v = await page.evaluate(`(() => { ${fnBody} })()`)
    if (v) return v
    if (Date.now() - t0 > timeout) throw new Error('waitFor timeout: ' + label)
    await new Promise((r) => setTimeout(r, 150))
  }
}

export function verdictLine(name, pass, detail) {
  console.log((pass ? 'PASS' : 'FAIL') + ' · ' + name + (detail ? ' · ' + detail : ''))
  return pass
}
