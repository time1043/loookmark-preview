#!/usr/bin/env node
// Zero-dependency static server for the prototype. No build step, no caching,
// so a refresh always picks up the edited modules.
//
//   node scripts/serve.mjs            # http://localhost:5173
//   node scripts/serve.mjs --host     # also reachable from a phone on the same wi-fi
//   node scripts/serve.mjs 8080       # another port
import { createServer } from 'node:http'
import { readFile, stat } from 'node:fs/promises'
import { extname, join, resolve, sep } from 'node:path'
import { networkInterfaces } from 'node:os'
import { fileURLToPath } from 'node:url'

const root = resolve(fileURLToPath(new URL('..', import.meta.url)))
const args = process.argv.slice(2)
const port = Number(args.find((a) => /^\d+$/.test(a)) ?? 5173)
const host = args.includes('--host') ? '0.0.0.0' : '127.0.0.1'

const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.webmanifest': 'application/manifest+json',
}

createServer(async (req, res) => {
  const headers = { 'cache-control': 'no-store' }
  try {
    let pathname = decodeURIComponent(
      new URL(req.url, 'http://localhost').pathname,
    )
    let file = resolve(join(root, pathname))
    if (file !== root && !file.startsWith(root + sep)) {
      res.writeHead(403, headers)
      return res.end('Forbidden')
    }
    if ((await stat(file)).isDirectory()) {
      if (!pathname.endsWith('/')) {
        res.writeHead(301, { location: pathname + '/' })
        return res.end()
      }
      pathname += 'index.html'
      file = join(file, 'index.html')
    }
    res.writeHead(200, {
      ...headers,
      'content-type': types[extname(file)] ?? 'application/octet-stream',
    })
    res.end(await readFile(file))
  } catch {
    res.writeHead(404, {
      ...headers,
      'content-type': 'text/plain; charset=utf-8',
    })
    res.end('Not found')
  }
}).listen(port, host, () => {
  console.log(`boookmark  →  http://localhost:${port}`)
  if (host === '0.0.0.0') {
    for (const nets of Object.values(networkInterfaces())) {
      for (const n of nets ?? []) {
        if (n.family === 'IPv4' && !n.internal) {
          console.log(`phone      →  http://${n.address}:${port}  (same wi-fi)`)
        }
      }
    }
  }
})
