import { data } from '../store/store.js'
import { setLayout, ui } from '../store/ui.js'
import { navigate, route } from '../lib/router.js'
import { actions } from '../lib/dom.js'
import { icon } from '../lib/icons.js'
import { cardHTML, rowHTML } from '../components/card.js'
import { filterBarActions, filterBarHTML } from '../components/filter-bar.js'
import { countsByStatus, filterResources } from '../store/select.js'

export function mountLibrary(el) {
  let lastKey = null
  /** the enter animation only replays when the result set changes */
  const key = () => {
    const u = ui.get()
    return `${u.status}|${u.tagIds.join(',')}|${u.q}|${u.layout}`
  }

  const render = () => {
    const d = data.get()
    const u = ui.get()
    const animate = key() !== lastKey
    lastKey = key()

    const counts = countsByStatus(d)
    const list = filterResources(d, u)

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
      ${filterBarHTML(d, u)}
      ${!list.length ? emptyHTML(u) : u.layout === 'list' ? listHTML(d, list, animate) : gridHTML(d, list, animate)}
  `
  }

  actions(el, {
    ...filterBarActions,
    open: (ds) => navigate({ id: ds.id }, { replace: !!route.get().id }),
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
