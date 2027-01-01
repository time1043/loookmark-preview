import { data } from '../store/store.js'
import { icon } from '../lib/icons.js'
import { $, actions } from '../lib/dom.js'
import { toast } from '../lib/toast.js'

const ITEM =
  'flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-[13px] text-muted transition-colors hover:bg-active hover:text-fg'

/** Import / export / reset / install, as a small menu anchored to a "more" button. */
export function mountMenu(root) {
  root.className = 'relative'
  root.innerHTML = `
    <button class="icon-btn" data-action="menu" aria-label="More" aria-haspopup="menu">${icon('more')}</button>
    <div id="menu" class="absolute right-0 top-full z-50 mt-1 hidden w-52 rounded-md border border-line bg-bg p-1 shadow-lg animate-fade-in" role="menu">
      <button class="${ITEM} hidden" data-action="install" role="menuitem">${icon('install')} Install app</button>
      <button class="${ITEM}" data-action="import" role="menuitem">${icon('upload')} Import JSON…</button>
      <button class="${ITEM}" data-action="export" role="menuitem">${icon('download')} Export JSON</button>
      <div class="my-1 h-px bg-line"></div>
      <button class="${ITEM} text-fail hover:text-fail" data-action="reset" role="menuitem">${icon('reset')} <span>Reset demo data</span></button>
      <button class="${ITEM} text-fail hover:text-fail" data-action="clear" role="menuitem">${icon('trash')} <span>Clear all data</span></button>
    </div>
    <input id="import-file" type="file" accept="application/json,.json" class="hidden" />`

  const menu = $('#menu', root)
  const file = $('#import-file', root)
  const installItem = $('[data-action="install"]', root)
  const close = () => menu.classList.add('hidden')
  const isOpen = () => !menu.classList.contains('hidden')

  // Chrome / Edge fire this once the app is installable; Safari on iOS never
  // does, there it is Share → Add to Home Screen.
  let installPrompt = null
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    installPrompt = e
    installItem.classList.remove('hidden')
  })
  window.addEventListener('appinstalled', () => {
    installPrompt = null
    installItem.classList.add('hidden')
  })

  const confirmTimers = new WeakMap()
  const withConfirm = async (btn, idleText, confirmText, fn) => {
    const label = $('span', btn)
    if (btn.dataset.confirm === '1') {
      clearTimeout(confirmTimers.get(btn))
      delete btn.dataset.confirm
      label.textContent = idleText
      await fn()
    } else {
      btn.dataset.confirm = '1'
      label.textContent = confirmText
      confirmTimers.set(
        btn,
        setTimeout(() => {
          delete btn.dataset.confirm
          label.textContent = idleText
        }, 3000),
      )
    }
  }

  actions(root, {
    menu: () => menu.classList.toggle('hidden'),
    install: async () => {
      close()
      if (!installPrompt) return
      installPrompt.prompt()
      await installPrompt.userChoice
      installPrompt = null
      installItem.classList.add('hidden')
    },
    export: () => {
      const now = new Date()
      const p = (n) => String(n).padStart(2, '0')
      const stamp = `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}-${p(now.getHours())}-${p(now.getMinutes())}-${p(now.getSeconds())}`
      const blob = new Blob([data.exportData()], { type: 'application/json' })
      const a = document.createElement('a')
      a.href = URL.createObjectURL(blob)
      a.download = `loookmark-${stamp}.json`
      a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 1000)
      close()
      toast('Exported')
    },
    import: () => file.click(),
    reset: (_, btn) =>
      withConfirm(btn, 'Reset demo data', 'Really reset demo data?', async () => {
        try {
          await data.reset()
          close()
          toast('Demo data restored')
        } catch {
          toast('Failed to load demo data', 'fail')
        }
      }),
    clear: (_, btn) =>
      withConfirm(btn, 'Clear all data', 'Really clear everything?', async () => {
        try {
          await data.clear()
          close()
          toast('All data cleared')
        } catch {
          toast('Failed to load empty data', 'fail')
        }
      }),
  })

  file.addEventListener('change', async () => {
    const f = file.files?.[0]
    file.value = ''
    if (!f) return
    try {
      const result = data.importData(await f.text())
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
  })

  document.addEventListener('click', (e) => {
    if (isOpen() && !root.contains(e.target)) close()
  })
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && isOpen()) close()
  })
}
