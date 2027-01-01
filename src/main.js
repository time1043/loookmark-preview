import { initData } from './store/store.js'
import { mountShell } from './views/shell.js'

async function boot() {
  await initData()
  mountShell(document.getElementById('app'))
}

boot().catch((err) => {
  console.error(err)
  const app = document.getElementById('app')
  if (app) {
    app.innerHTML =
      '<div class="flex min-h-screen items-center justify-center p-6 text-sm text-muted">Failed to load demo data from <code>data/loookmark-seed.json</code>.</div>'
  }
})

// Installable and offline. Needs a secure origin (https or localhost),
// so this is a no-op when the phone opens a lan ip over http.
if ('serviceWorker' in navigator && window.isSecureContext) {
  window.addEventListener('load', async () => {
    try {
      await navigator.serviceWorker.register('./sw.js')
      // hand over the modules this page already loaded, so the first visit is enough offline
      const loaded = performance
        .getEntriesByType('resource')
        .map((entry) => entry.name)
        .filter((name) => /\.(js|css)$/.test(name))
      ;(await navigator.serviceWorker.ready).active?.postMessage({
        type: 'warm',
        urls: loaded,
      })
    } catch {
      // offline support only, the app keeps working online
    }
  })
}
