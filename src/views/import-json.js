import { data } from '../store/store.js'
import { patchUI, ui } from '../store/ui.js'
import { icon } from '../lib/icons.js'
import { $, actions } from '../lib/dom.js'
import { toast } from '../lib/toast.js'

export const openImport = () => patchUI({ dialog: 'import' })

/**
 * The url to fetch: an http(s) url, with the page of a github file swapped
 * for its raw json. '' when it is not one.
 * @param {string} input
 */
function fetchUrl(input) {
  let u
  try {
    u = new URL(String(input ?? '').trim())
  } catch {
    return ''
  }
  if (!/^https?:$/.test(u.protocol)) return ''
  const page = /^https:\/\/github\.com\/([^/]+)\/([^/]+)\/blob\/(.+)$/.exec(
    u.href,
  )
  return page
    ? `https://raw.githubusercontent.com/${page[1]}/${page[2]}/refs/heads/${page[3]}`
    : u.href
}

/** Import a JSON export, from a url or a file. Bottom sheet on phones. */
export function mountImport(root) {
  root.insertAdjacentHTML(
    'beforeend',
    `
    <div id="im-backdrop" class="fixed inset-0 z-[60] hidden bg-black/30 backdrop-blur-[2px] transition-opacity duration-200 dark:bg-black/60"></div>
    <div id="im" class="fixed inset-0 z-[61] hidden items-end justify-center sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label="Import JSON">
      <form id="im-form" class="animate-rise w-full max-w-md rounded-t-2xl border border-line bg-bg p-4 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-xl sm:rounded-xl sm:pb-4">
        <div class="mb-3 flex items-center justify-between">
          <h2 class="text-sm font-semibold">Import JSON</h2>
          <button type="button" class="icon-btn" data-action="close" aria-label="Close">${icon('x')}</button>
        </div>
        <div class="mb-1 flex items-center justify-between">
          <label for="im-url" class="font-mono text-[11px] uppercase tracking-wider text-muted">Url</label>
          <a href="https://github.com/time1043/loookmark-data" target="_blank" rel="noopener" class="inline-flex items-center gap-1 font-mono text-[11px] text-muted transition-colors hover:text-fg">loookmark-data ${icon('external', 'h-3 w-3')}</a>
        </div>
        <input id="im-url" type="text" inputmode="url" class="field h-9 w-full font-mono text-xs" placeholder="https://" autocomplete="off" spellcheck="false" />
        <p id="im-hint" class="mt-1 min-h-4 font-mono text-[11px] text-fail"></p>
        <div class="mt-4 flex items-center justify-end gap-2">
          <button type="button" class="btn mr-auto" data-action="file">${icon('upload')} File…</button>
          <button type="button" class="btn" data-action="close">Cancel</button>
          <button type="submit" class="btn border-accent/40 text-accent hover:bg-accent-soft">Import</button>
        </div>
      </form>
    </div>
    <input id="im-file" type="file" accept="application/json,.json" class="hidden" />`,
  )

  const backdrop = $('#im-backdrop', root)
  const panel = $('#im', root)
  const form = $('#im-form', root)
  const url = $('#im-url', root)
  const hint = $('#im-hint', root)
  const importBtn = $('[type="submit"]', form)
  const fileBtn = $('[data-action="file"]', form)
  const file = $('#im-file', root)
  /** the import in flight; closing the dialog aborts it */
  let controller = null
  let shown = false

  /**
   * Merge the text of an export into the library, the same way for a file
   * and a url.
   */
  function importText(text) {
    try {
      const result = data.importData(text)
      url.value = ''
      patchUI({ dialog: null })
      toast(
        `Imported: ${result.added} added, ${result.updated} updated`,
        'pass',
      )
    } catch (err) {
      toast(
        err instanceof Error && err.message.startsWith('Unsupported export')
          ? err.message
          : 'Not a loookmark export',
        'fail',
      )
    }
  }

  async function importFromUrl() {
    const target = fetchUrl(url.value)
    if (!target) {
      hint.textContent = 'Not an http(s) url'
      return
    }
    hint.textContent = ''
    const mine = new AbortController()
    controller = mine
    render()
    try {
      const res = await fetch(target, { signal: mine.signal })
      if (!res.ok) {
        toast(`Could not fetch the url (${res.status})`, 'fail')
        return
      }
      importText(await res.text())
    } catch (err) {
      // AbortError: the dialog was closed, which cancels the import
      if (err?.name !== 'AbortError') {
        toast(
          'Could not fetch the url (offline, or not allowed cross-origin)',
          'fail',
        )
      }
    } finally {
      if (controller === mine) controller = null
      render()
    }
  }

  function render() {
    const busy = controller !== null
    importBtn.disabled = fileBtn.disabled = busy
    importBtn.textContent = busy ? 'Importing…' : 'Import'
  }

  function sync() {
    const open = ui.get().dialog === 'import'
    panel.classList.toggle('hidden', !open)
    panel.classList.toggle('flex', open)
    backdrop.classList.toggle('hidden', !open)
    if (open) {
      document.body.style.overflow = 'hidden'
      if (!shown) setTimeout(() => url.focus(), 30)
    } else if (shown) {
      controller?.abort()
      document.body.style.overflow = ''
    }
    shown = open
  }

  form.addEventListener('submit', (e) => {
    e.preventDefault()
    if (!controller) importFromUrl()
  })
  url.addEventListener('input', () => (hint.textContent = ''))
  file.addEventListener('change', async () => {
    const f = file.files?.[0]
    file.value = ''
    if (f) importText(await f.text().catch(() => ''))
  })

  actions(panel, {
    close: () => patchUI({ dialog: null }),
    file: () => file.click(),
  })
  backdrop.addEventListener('click', () => patchUI({ dialog: null }))
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && ui.get().dialog === 'import')
      patchUI({ dialog: null })
  })

  ui.subscribe(sync)
  sync()
}
