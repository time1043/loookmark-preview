import { icon } from '../lib/icons.js'
import { navigate, route } from '../lib/router.js'
import { toggleTheme } from '../lib/theme.js'
import { debounce } from '../lib/util.js'
import { actions } from '../lib/dom.js'
import { patchUI, ui } from '../store/ui.js'
import { mountDrawer } from './drawer.js'
import { mountGraph } from './graph.js'
import { mountImport } from './import-json.js'
import { mountLibrary } from './library.js'
import { mountMenu } from './menu.js'
import { mountNotes } from './notes.js'
import { mountQuickSave, openQuickSave } from './quick-save.js'
import { mountReview } from './review.js'
import { mountTags } from './tags.js'

/** label + mount function per view; nav and tab bar list whatever is registered here */
const VIEWS = {
  library: ['Library', mountLibrary],
  graph: ['Graph', mountGraph],
  tags: ['Tags', mountTags],
  notes: ['Notes', mountNotes],
  review: ['Review', mountReview],
}

/** icon name per view, where it differs from the view name */
const VIEW_ICON = { tags: 'tag', notes: 'note' }

const SEARCH_CLOSED = 'hidden md:flex md:ml-auto md:w-44 md:focus-within:w-64'
const SEARCH_OPEN =
  'flex order-last basis-full md:order-none md:ml-auto md:basis-auto md:w-44 md:focus-within:w-64'

export function mountShell(root) {
  const navButtons = Object.entries(VIEWS)
    .map(
      ([view, [label]]) =>
        `<button data-action="nav" data-view="${view}" data-nav="${view}" class="text-sm opacity-60 transition-opacity duration-200 hover:opacity-100">${label}</button>`,
    )
    .join('')

  const tabButtons = Object.entries(VIEWS)
    .map(
      ([view, [label]]) => `
        <button data-action="nav" data-view="${view}" data-nav="${view}" data-tab class="flex flex-1 flex-col items-center gap-0.5 py-2 text-muted transition-colors">
          ${icon(VIEW_ICON[view] ?? view, 'h-5 w-5')}
          <span class="font-mono text-[10px] leading-3">${label}</span>
        </button>`,
    )
    .join('')

  root.innerHTML = `
    <header class="sticky top-0 z-40 border-b border-line bg-bg/85 pt-[env(safe-area-inset-top)] backdrop-blur-md">
      <div class="mx-auto flex max-w-6xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2.5 md:px-6">
        <a href="#/" data-action="nav" data-view="library" class="shrink-0 text-sm font-semibold tracking-tight">l<span class="text-accent">ooo</span>kmark</a>
        <nav class="hidden items-center gap-4 md:flex">${navButtons}</nav>
        <div id="search-wrap" class="${SEARCH_CLOSED}">
          <label class="flex h-8 w-full items-center gap-2 rounded-md border border-line px-2 transition-colors focus-within:border-accent">
            ${icon('search', 'h-3.5 w-3.5 shrink-0 text-muted')}
            <input id="search" type="text" autocomplete="off" spellcheck="false" placeholder="Search title, url, #tag" class="w-full bg-transparent font-mono text-xs outline-none placeholder:text-muted/60" />
            <kbd class="kbd hidden md:inline-block">/</kbd>
          </label>
        </div>
        <div class="ml-auto flex items-center gap-1 md:ml-0">
          <button class="icon-btn md:hidden" data-action="toggle-search" aria-label="Search">${icon('search')}</button>
          <button class="btn hidden md:inline-flex" data-action="save">${icon('plus')} Save</button>
          <button class="icon-btn md:hidden" data-action="save" aria-label="Save a link">${icon('plus')}</button>
          <span id="menu-root"></span>
          <button class="icon-btn" data-action="theme" aria-label="Toggle theme">
            ${icon('moon', 'h-4 w-4 dark:hidden')}${icon('sun', 'h-4 w-4 hidden dark:block')}
          </button>
        </div>
      </div>
    </header>
    <main id="view" class="mx-auto w-full max-w-6xl px-4 pb-24 md:px-6 md:pb-12"></main>
    <nav class="fixed inset-x-0 bottom-0 z-40 flex border-t border-line bg-bg/90 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden">${tabButtons}</nav>
    <div id="overlay-root"></div>
  `

  const search = root.querySelector('#search')
  const searchWrap = root.querySelector('#search-wrap')
  const viewEl = root.querySelector('#view')

  let currentView = null
  let cleanup = null
  const renderView = () => {
    const { view } = route.get()
    if (view === currentView) return
    currentView = view
    cleanup?.()
    const host = document.createElement('div')
    viewEl.replaceChildren(host)
    cleanup = VIEWS[view][1](host)
    root.querySelectorAll('[data-nav]').forEach((el) => {
      const active = el.dataset.nav === view
      el.classList.toggle('opacity-100', active)
      el.classList.toggle('text-accent', active)
      if (el.hasAttribute('data-tab')) el.classList.toggle('text-muted', !active)
    })
  }

  /** what the search box last reported; a `q` changed elsewhere is followed back into it */
  let reported = ui.get().q
  const onSearch = debounce(() => {
    reported = search.value
    patchUI({ q: reported })
    if (route.get().view !== 'library') navigate({ view: 'library', id: null })
  }, 120)

  const onKey = (e) => {
    const active = document.activeElement
    const typing =
      /^(INPUT|TEXTAREA|SELECT)$/.test(active?.tagName) ||
      Boolean(active?.isContentEditable)
    if (e.key === '/' && !typing) {
      e.preventDefault()
      patchUI({ searchOpen: true })
      requestAnimationFrame(() => search.focus())
    }
    if (e.key === 'n' && !typing && !ui.get().dialog) {
      e.preventDefault()
      openQuickSave()
    }
  }

  search.addEventListener('input', onSearch)
  search.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return
    // the first Esc clears the box, a second one on an empty box gives up focus
    if (search.value) {
      search.value = ''
      patchUI({ q: '', searchOpen: false })
    } else {
      search.blur()
      patchUI({ searchOpen: false })
    }
  })
  document.addEventListener('keydown', onKey)

  actions(root, {
    nav: (ds) => navigate({ view: ds.view, id: null, focus: null }),
    theme: toggleTheme,
    save: openQuickSave,
    'toggle-search': () => {
      patchUI({ searchOpen: !ui.get().searchOpen })
      if (ui.get().searchOpen) requestAnimationFrame(() => search.focus())
    },
  })

  ui.subscribe(() => {
    const u = ui.get()
    searchWrap.className = u.searchOpen ? SEARCH_OPEN : SEARCH_CLOSED
    // the filter bar edits the query too (removing a typed tag chip): follow
    // it, but never undo what the user is typing before the debounce reports it
    if (u.q !== reported) {
      reported = u.q
      search.value = u.q
    }
  })
  const overlay = root.querySelector('#overlay-root')
  mountDrawer(overlay)
  mountQuickSave(overlay)
  mountImport(overlay)
  mountMenu(root.querySelector('#menu-root'))
  route.subscribe(renderView)
  renderView()

  return () => {
    cleanup?.()
    document.removeEventListener('keydown', onKey)
  }
}
