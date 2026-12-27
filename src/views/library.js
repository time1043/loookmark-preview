import { data } from '../store/store.js'
import { ui } from '../store/ui.js'
import { navigate, route } from '../lib/router.js'
import { actions } from '../lib/dom.js'
import { icon } from '../lib/icons.js'
import { cardHTML } from '../components/card.js'
import { countsByStatus, filterResources } from '../store/select.js'

export function mountLibrary(el) {
  let lastKey = null
  /** re-enter animation only plays when the result set changes */
  const key = () => {
    const u = ui.get()
    return `${u.status}|${u.tagId}|${u.q}|${u.layout}`
  }

  const render = () => {
    const d = data.get()
    const u = ui.get()
    const animate = key() !== lastKey
    lastKey = key()

    const counts = countsByStatus(d)
    const list = filterResources(d, u)

    el.innerHTML = `
      <div class="mb-5">
        <h1 class="text-xl font-semibold tracking-tight">Library</h1>
        <p class="mt-0.5 font-mono text-xs text-muted tnum">${counts.all} saved · ${counts.unread} unread · ${counts.in_progress} doing</p>
      </div>
      ${
        list.length
          ? `<div class="grid grid-cols-2 gap-x-3 gap-y-5 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">${list
              .map((r, i) => cardHTML(d, r, { delay: animate ? Math.min(i, 9) * 40 : null }))
              .join('')}</div>`
          : `<div class="flex flex-col items-center gap-2 py-24 text-center animate-fade-in">
              ${icon('inbox', 'h-8 w-8 text-muted opacity-50')}
              <p class="text-sm">Nothing here.</p>
            </div>`
      }`
  }

  actions(el, {
    open: (ds) => navigate({ id: ds.id }, { replace: !!route.get().id }),
  })

  render()
  const unsubs = [data.subscribe(render), ui.subscribe(render)]
  return () => unsubs.forEach((f) => f())
}
