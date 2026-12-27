import { data } from '../store/store.js'
import { navigate, route } from '../lib/router.js'
import { $, actions, esc } from '../lib/dom.js'
import { icon } from '../lib/icons.js'
import { toast } from '../lib/toast.js'
import { copyText } from '../lib/clipboard.js'
import { crumbOf } from '../lib/url.js'
import { dateLong, timeAgo } from '../lib/util.js'
import { STATUSES } from '../data/schema.js'
import { statusIcon } from '../components/meta.js'
import { coverHTML } from '../components/cover.js'

/** icon button as plain classes, so responsive display variants work on it */
const IB = 'inline-flex items-center justify-center rounded-md transition-colors hover:bg-active w-[30px] h-[30px] opacity-60 hover:opacity-100'
const STATUS_ON = {
  unread: 'bg-active text-fg',
  in_progress: 'bg-accent-soft text-accent',
  completed: 'bg-pass-soft text-pass',
  archived: 'bg-active text-muted',
}
const LABEL = { in_progress: 'Doing' }

/** Right-hand panel on desktop, full screen sheet on phones. Lives in the url (route.id). */
export function mountDrawer(root) {
  root.innerHTML = `
    <div id="drawer-backdrop" class="fixed inset-0 z-40 hidden bg-black/60 transition-opacity duration-200 md:bg-transparent"></div>
    <aside id="drawer" class="fixed inset-y-0 right-0 z-50 hidden w-full translate-x-full flex-col border-l border-line bg-bg transition-transform duration-200 ease-out md:w-[26rem]" aria-label="Resource">
      <div id="drawer-content" class="flex min-h-0 flex-1 flex-col"></div>
    </aside>`

  const backdrop = root.querySelector('#drawer-backdrop')
  const panel = root.querySelector('#drawer')
  const content = root.querySelector('#drawer-content')
  const mq = window.matchMedia('(min-width: 768px)')

  let shownId = null
  const r = () => data.get().resources.find((x) => x.id === shownId)
  const close = () => navigate({ id: null })

  const statusHTML = (res) => `
    <div class="flex items-center gap-0.5 rounded-md border border-line p-0.5" role="radiogroup" aria-label="Status">
      ${STATUSES.map((s) => {
        const active = res.status === s
        return `<button role="radio" aria-checked="${active}" data-action="status" data-status="${s}" class="flex h-7 flex-1 items-center justify-center gap-1.5 rounded px-1 text-xs transition-colors${active ? ` ${STATUS_ON[s]}` : ' text-muted hover:bg-active'}">
          ${statusIcon(s, 'h-3.5 w-3.5')}
          <span class="hidden sm:inline">${LABEL[s] ?? s[0].toUpperCase() + s.slice(1)}</span>
        </button>`
      }).join('')}
    </div>`

  const bodyHTML = (d, res) => `
    <div class="flex h-11 shrink-0 items-center gap-1 border-b border-line px-2">
      <button class="${IB} md:hidden" data-action="close" aria-label="Back">${icon('arrowLeft')}</button>
      <span class="min-w-0 flex-1 truncate px-1 font-mono text-xs text-muted">${esc(crumbOf(res.url))}</span>
      <a class="${IB}" href="${esc(res.url)}" target="_blank" rel="noopener" aria-label="Open in new tab">${icon('external')}</a>
      <button class="${IB} hidden md:inline-flex" data-action="close" aria-label="Close">${icon('x')}</button>
    </div>
    <div id="drawer-body" class="scroll-thin flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto p-4 md:p-5">
      <a href="${esc(res.url)}" target="_blank" rel="noopener" class="group relative block aspect-video overflow-hidden rounded-md border border-line bg-active transition-colors hover:border-fg/30">
        ${coverHTML(d, res, { iconSize: 'h-8 w-8' })}
      </a>
      <div>
        <div class="flex items-start gap-2">
          <h2 data-role="title" class="min-w-0 flex-1 text-lg font-semibold leading-snug tracking-tight">${esc(res.title)}</h2>
          <button class="${IB} -mt-1 shrink-0" data-action="edit-title" aria-label="Edit title">${icon('pencil')}</button>
        </div>
        <p class="mt-1 font-mono text-xs text-muted">saved ${dateLong(res.createdAt)} · updated ${timeAgo(res.updatedAt)}</p>
      </div>
      ${statusHTML(res)}
      <div class="flex items-center gap-1">
        <span class="min-w-0 flex-1 truncate rounded-md border border-line px-2 py-1.5 font-mono text-xs text-muted" title="${esc(res.url)}">${esc(res.url)}</span>
        <button class="${IB}" data-action="copy" aria-label="Copy url">${icon('copy')}</button>
      </div>
      <footer class="mt-auto flex items-center justify-between border-t border-line pt-3 text-xs text-muted">
        <span class="font-mono">${esc(res.id)}</span>
        <button data-action="delete" class="text-fail opacity-70 transition-opacity hover:opacity-100">Delete</button>
      </footer>
    </div>`

  /** Full re-render that keeps whatever the user was typing. */
  function render() {
    const res = r()
    if (!res) {
      close()
      return
    }
    const active = document.activeElement
    const keep = {}
    content.querySelectorAll('[data-keep]').forEach((i) => (keep[i.dataset.keep] = i.value))
    const focused = active?.dataset?.keep
    const range = active && focused ? [active.selectionStart, active.selectionEnd] : null
    content.innerHTML = bodyHTML(data.get(), res)
    for (const [k, v] of Object.entries(keep)) {
      const input = content.querySelector(`[data-keep="${k}"]`)
      if (input) input.value = v
    }
    if (focused) {
      const input = content.querySelector(`[data-keep="${focused}"]`)
      input?.focus()
      if (input && range) input.setSelectionRange(...range)
    }
    wire(res)
  }

  function wire() {}

  function editTitle(res) {
    const h = $('[data-role="title"]', content)
    if (!h) return
    h.outerHTML = `<input data-role="title-input" value="${esc(res.title)}" aria-label="Title" class="min-w-0 flex-1 rounded-md border border-accent bg-transparent px-2 py-0.5 text-lg font-semibold leading-snug tracking-tight outline-none ring-2 ring-accent-soft" />`
    const input = $('[data-role="title-input"]', content)
    let done = false
    const save = () => {
      if (done) return
      done = true
      const v = input.value.trim()
      if (v && v !== res.title) data.updateResource(res.id, { title: v })
      else render()
    }
    input.focus()
    input.setSelectionRange(input.value.length, input.value.length)
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') save()
      if (e.key === 'Escape') {
        done = true
        render()
      }
    })
    input.addEventListener('blur', save)
  }

  actions(content, {
    close,
    'edit-title': () => editTitle(r()),
    status: (ds) => data.setStatus(r().id, ds.status),
    copy: async () => toast((await copyText(r().url)) ? 'Url copied' : 'Could not copy'),
    delete: (_, btn) => {
      if (content.dataset.confirm === '1') {
        data.deleteResource(r().id)
        close()
        toast('Deleted')
      } else {
        content.dataset.confirm = '1'
        btn.textContent = 'Really delete?'
        btn.classList.remove('opacity-70')
        setTimeout(() => {
          if (content.dataset.confirm === '1') {
            delete content.dataset.confirm
            render()
          }
        }, 3000)
      }
    },
  })

  function sync() {
    const id = route.get().id
    if (id && data.get().resources.some((x) => x.id === id)) {
      const opening = !shownId
      const switching = shownId && shownId !== id
      shownId = id
      render()
      if (opening) {
        backdrop.classList.remove('hidden')
        panel.classList.remove('hidden')
        void panel.offsetWidth // commit the translated state before animating in
        panel.classList.remove('translate-x-full')
        backdrop.classList.remove('opacity-0')
        document.body.style.overflow = mq.matches ? '' : 'hidden'
      }
      if (switching) $('#drawer-body', content)?.scrollTo(0, 0)
    } else if (shownId) {
      shownId = null
      panel.classList.add('translate-x-full')
      backdrop.classList.add('opacity-0')
      document.body.style.overflow = ''
      setTimeout(() => {
        if (shownId) return
        panel.classList.add('hidden')
        backdrop.classList.add('hidden')
      }, 220)
    }
  }

  backdrop.addEventListener('click', close)
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && shownId) close()
  })
  mq.addEventListener('change', () => {
    document.body.style.overflow = shownId && !mq.matches ? 'hidden' : ''
  })

  data.subscribe(() => {
    if (shownId) render()
  })
  route.subscribe(sync)
  sync()
}
