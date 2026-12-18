/* Swoobah Man — tiny static server. The game itself needs NO server (open
 * index.html directly and it runs); this exists only so headless/extension
 * browser tooling, which refuses file:// URLs, can reach it.
 *   node serve.mjs [port]      default 5188
 */
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname, join, normalize } from 'node:path'
import { fileURLToPath } from 'node:url'
import { dirname } from 'node:path'

const ROOT = dirname(fileURLToPath(import.meta.url))
const PORT = Number(process.argv[2] || 5188)

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
  /* js/xlplay.js loads Geist for the CASHOUT sign's word — the face itself, not
   * a base64 copy of it, so there is exactly one of them in the tree. A font is
   * sniffed rather than typed, so this line is politeness and not a fix; without
   * it the browser gets application/octet-stream and still renders. */
  '.woff2': 'font/woff2',
}

createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost')
    let rel = decodeURIComponent(url.pathname)
    if (rel === '/' || rel === '') rel = '/index.html'
    // contain the path inside ROOT
    const file = join(ROOT, normalize(rel).replace(/^([/\\])+/, ''))
    if (!file.startsWith(ROOT)) { res.writeHead(403).end('forbidden'); return }
    const body = await readFile(file)
    res.writeHead(200, {
      'content-type': TYPES[extname(file).toLowerCase()] || 'application/octet-stream',
      'cache-control': 'no-store',
    })
    res.end(body)
  } catch {
    res.writeHead(404, { 'content-type': 'text/plain' }).end('not found')
  }
}).listen(PORT, () => {
  console.log(`swoobah-man → http://localhost:${PORT}/  (pid ${process.pid})`)
})
