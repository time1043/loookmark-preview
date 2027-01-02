// Service worker: makes the prototype installable and keeps it usable offline.
//
//   app shell (same origin)   network first, cached copy as the fallback
//   cdn.jsdelivr.net          stale while revalidate (tailwind, fonts)
//   images                    cache first, the newest 150 are kept
//
// Bump VERSION to drop every cache.
const VERSION = 'v3'
const SHELL = `shell-${VERSION}`
const CDN = `cdn-${VERSION}`
const IMAGES = `images-${VERSION}`
const IMAGE_LIMIT = 150

// The markdown editor is vendored for offline use; Vditor loads these at runtime by
// appending the paths to its `cdn` option. Two of them carry a version query string
// that has to be part of the cached URL, see vendor/vditor/README.md.
const VDITOR = './vendor/vditor/dist'
const VDITOR_URLS = [
  `${VDITOR}/index.min.js`,
  `${VDITOR}/index.css`,
  `${VDITOR}/js/lute/lute.min.js`,
  `${VDITOR}/js/highlight.js/highlight.min.js?v=11.7.0`,
  `${VDITOR}/js/highlight.js/third-languages.js?v=1.0.1`,
  `${VDITOR}/js/highlight.js/styles/github.min.css`,
  `${VDITOR}/js/highlight.js/styles/github-dark.min.css`,
  `${VDITOR}/js/icons/ant.js`,
  `${VDITOR}/js/i18n/zh_CN.js`,
  `${VDITOR}/js/i18n/en_US.js`,
  `${VDITOR}/css/content-theme/light.css`,
  `${VDITOR}/css/content-theme/dark.css`,
]

// The app shell has to be reachable for the install; the CDN is best effort,
// jsDelivr can be slow.
const SHELL_URLS = [
  './',
  './data/loookmark-seed.json',
  './data/loookmark-empty.json',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-192.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png',
  './icons/favicon-32.png',
  ...VDITOR_URLS,
]
const CDN_URLS = [
  'https://cdn.jsdelivr.net/npm/@tailwindcss/browser@4',
  'https://cdn.jsdelivr.net/npm/@fontsource-variable/inter@5/index.css',
  'https://cdn.jsdelivr.net/npm/@fontsource-variable/inter@5/files/inter-latin-wght-normal.woff2',
  'https://cdn.jsdelivr.net/npm/@fontsource/dm-mono@5/index.css',
  'https://cdn.jsdelivr.net/npm/@fontsource/dm-mono@5/500.css',
  'https://cdn.jsdelivr.net/npm/@fontsource/dm-mono@5/files/dm-mono-latin-400-normal.woff2',
  'https://cdn.jsdelivr.net/npm/@fontsource/dm-mono@5/files/dm-mono-latin-500-normal.woff2',
]

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const shell = await caches.open(SHELL)
      await shell.addAll(SHELL_URLS)
      const cdn = await caches.open(CDN)
      await Promise.all(CDN_URLS.map((url) => cdn.add(url).catch(() => {})))
    })(),
  )
  self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  const keep = new Set([SHELL, CDN, IMAGES])
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) {
        if (!keep.has(key)) await caches.delete(key)
      }
      await self.clients.claim()
    })(),
  )
})

// The page reports the modules it already loaded, so one visit is enough
// to have the whole app available offline.
self.addEventListener('message', (event) => {
  if (event.data?.type !== 'warm') return
  event.waitUntil(
    (async () => {
      const cache = await caches.open(SHELL)
      await Promise.all(
        event.data.urls
          .filter((url) => url.startsWith(self.location.origin))
          .map(async (url) => {
            if (await cache.match(url)) return
            const res = await fetch(url)
            if (res.ok) await cache.put(url, res)
          }),
      )
    })(),
  )
})

self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)
  if (url.origin === self.location.origin) {
    if (req.mode === 'navigate') event.respondWith(networkFirst(req, './'))
    else event.respondWith(networkFirst(req))
    return
  }
  if (url.hostname === 'cdn.jsdelivr.net') {
    event.respondWith(staleWhileRevalidate(req, CDN))
    return
  }
  if (req.destination === 'image') event.respondWith(cacheFirst(req, IMAGES))
})

// How long the network gets when a cached copy already exists. Online the answer comes
// in tens of milliseconds; offline a request hangs until the browser gives up, which is
// seconds per file and made a cold start take 20 s. Past the timeout the cached copy is
// served and the network answer, if it ever comes, still refreshes the cache.
const NETWORK_TIMEOUT = 400

async function networkFirst(req, fallback) {
  const cache = await caches.open(SHELL)
  // The page is cached under one key whatever query string the tab was opened with, so a
  // tab opened with one is served the same (current) page offline.
  const key = fallback ?? req
  const cached = await cache.match(key)
  if (!cached) {
    // nothing to fall back on: wait for the network like before
    try {
      const res = await fetch(req)
      if (res.ok) cache.put(key, res.clone()).catch(() => {})
      return res
    } catch {
      return fallback ? cache.match(fallback) : Response.error()
    }
  }
  const network = fetch(req)
    .then((res) => {
      if (res.ok) cache.put(key, res.clone()).catch(() => {})
      return res
    })
    .catch(() => null)
  const timedOut = new Promise((resolve) =>
    setTimeout(() => resolve(null), NETWORK_TIMEOUT),
  )
  return (await Promise.race([network, timedOut])) || cached
}

async function staleWhileRevalidate(req, name) {
  const cache = await caches.open(name)
  const hit = await cache.match(req)
  const network = fetch(req)
    .then((res) => {
      if (res.ok || res.type === 'opaque') {
        cache.put(req, res.clone()).catch(() => {})
      }
      return res
    })
    .catch(() => hit)
  return hit || network
}

async function cacheFirst(req, name) {
  const cache = await caches.open(name)
  const hit = await cache.match(req)
  if (hit) return hit
  try {
    const res = await fetch(req)
    if (res.ok || res.type === 'opaque') {
      cache.put(req, res.clone()).catch(() => {})
      trim(cache)
    }
    return res
  } catch {
    return hit || Response.error()
  }
}

async function trim(cache) {
  const keys = await cache.keys()
  for (const key of keys.slice(0, Math.max(0, keys.length - IMAGE_LIMIT))) {
    await cache.delete(key)
  }
}
