import { data } from '../store/store.js'
import { patchUI, setLayout, toggleTagFilter, ui } from '../store/ui.js'
import { navigate, route } from '../lib/router.js'
import { actions, esc } from '../lib/dom.js'
import { icon } from '../lib/icons.js'
import { cardHTML, rowHTML, tagText } from '../components/card.js'
import { STATUS_COLOR, statusIcon } from '../components/meta.js'
import { STATUSES } from '../data/schema.js'
import { countsByStatus, filterResources, tagById } from '../store/select.js'

/** 'all' + the four statuses, rendered as pills */
const FILTERS = ['all', ...STATUSES]
const FILTER_LABEL = {
  all: 'All',
  unread: 'Unread',
  in_progress: 'Doing',
  completed: 'Done',
  archived: 'Archived',
}

export function mountLibrary(el) {
  let lastKey = null
  /** the enter animation only replays when the result set changes */
  const key = () => {
    const u = ui.get()
    return `${u.status}|${u.tagIds.join(',')}|${u.q}|${u.layout}`
  }

  const pills = (counts, status) =>
    FILTERS.map((s) => {
      const active = s === status
      return `<button data-action="status" data-status="${s}" class="pill ${active ? 'border-fg/40 bg-fg/10 text-fg' : 'text-muted'}">
        ${s === 'all' ? '' : statusIcon(s, `h-3 w-3 ${STATUS_COLOR[s]}`)}
        <span>${FILTER_LABEL[s]}</span>
        <span class="tnum font-mono text-[11px] opacity-60">${counts[s]}</span>
      </button>`
    }).join('')

  const render = () => {
    const d = data.get()
    const u = ui.get()
    const animate = key() !== lastKey
    lastKey = key()

    const counts = countsByStatus(d)
    const list = filterResources(d, u)
    const selectedTags = u.tagIds.map((id) => tagById(d, id)).filter(Boolean)

    el.innerHTML = `
      <div class="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 class="text-xl font-semibold tracking-tight">Library</h1>
          <p class="mt-0.5 font-mono text-xs text-muted tnum">${counts.all} saved · ${counts.unread} unread · ${counts.in_progress} doing</p>
        </div>
        <div class="flex items-center rounded-md border border-line" role="group" aria-label="Layout">
          ${['grid', 'list'].map((l) => `<button data-action="layout" data-layout="${l}" aria-label="${l}" aria-pressed="${u.layout === l}" class="icon-btn rounded-none first:rounded-l-md last:rounded-r-md${u.layout === l ? ' bg-active opacity-100' : ''}">${icon(l)}</button>`).join('')}
        </div>
      </div>
      <div class="-mx-4 ${selectedTags.length ? 'mb-2' : 'mb-5'} flex items-center gap-1 overflow-x-auto px-4 pb-1 md:mx-0 md:flex-wrap md:px-0 md:pb-0">
        ${pills(counts, u.status)}
      </div>
      ${
        selectedTags.length
          ? `<div class="mb-5 flex flex-wrap items-center gap-1.5">
              ${selectedTags.map((tag) => `<button data-action="remove-tag" data-tag="${tag.id}" class="pill border-accent/40 bg-accent-soft text-accent">${esc(tagText(tag))} ${icon('x', 'h-3 w-3')}</button>`).join('')}
              ${selectedTags.length > 1 ? `<button data-action="clear-tags" class="px-1.5 font-mono text-[11px] text-muted transition-colors hover:text-fg">Clear tags</button>` : ''}
            </div>`
          : ''
      }
      ${!list.length ? emptyHTML(u) : u.layout === 'list' ? listHTML(d, list, animate) : gridHTML(d, list, animate)}
  `
  }

  actions(el, {
    open: (ds) => navigate({ id: ds.id }, { replace: !!route.get().id }),
    status: (ds) => patchUI({ status: ds.status }),
    tag: (ds) => toggleTagFilter(ds.tag),
    'remove-tag': (ds) =>
      patchUI({ tagIds: ui.get().tagIds.filter((id) => id !== ds.tag) }),
    'clear-tags': () => patchUI({ tagIds: [] }),
    'reset-filters': () => patchUI({ status: 'all', tagIds: [], q: '' }),
    layout: (ds) => setLayout(ds.layout),
  })

  render()
  const unsubs = [data.subscribe(render), ui.subscribe(render)]
  return () => unsubs.forEach((f) => f())
}

const gridHTML = (d, list, animate) =>
  `<div class="grid grid-cols-2 gap-x-3 gap-y-5 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">${list
    .map((r, i) =>
      cardHTML(d, r, { delay: animate ? Math.min(i, 9) * 40 : null }),
    )
    .join('')}</div>`

const listHTML = (d, list, animate) =>
  `<div class="divide-y divide-line overflow-hidden rounded-md border border-line">${list
    .map((r, i) =>
      rowHTML(d, r, { delay: animate ? Math.min(i, 9) * 30 : null }),
    )
    .join('')}</div>`

function emptyHTML(u) {
  const filtered = u.status !== 'all' || u.tagIds.length > 0 || u.q
  return `
    <div class="flex flex-col items-center gap-2 py-24 text-center animate-fade-in">
      ${icon(filtered ? 'search' : 'inbox', 'h-8 w-8 text-muted opacity-50')}
      <p class="text-sm">${filtered ? 'Nothing matches.' : 'Nothing saved yet.'}</p>
      <p class="font-mono text-xs text-muted">${filtered ? 'Loosen the filters or search something else.' : 'Paste a link, it takes a few seconds.'}</p>
      ${filtered ? '<button data-action="reset-filters" class="btn mt-2">Clear filters</button>' : ''}
    </div>`
}
