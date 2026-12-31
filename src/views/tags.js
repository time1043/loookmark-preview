import { data } from '../store/store.js'
import { patchUI } from '../store/ui.js'
import { navigate } from '../lib/router.js'
import { actions, esc } from '../lib/dom.js'
import { TAG_TYPES } from '../data/schema.js'
import { tagText } from '../components/card.js'
import { tagUsage } from '../store/select.js'

/** Every tag, flat, grouped by type. A click opens the library filtered by it. */
export function mountTags(el) {
  const render = () => {
    const d = data.get()
    const usage = tagUsage(d)
    const sections = TAG_TYPES.map((type) => {
      const tags = d.tags
        .filter((t) => t.type === type.id)
        .map((t) => ({ t, count: usage.get(t.id) ?? 0 }))
        .sort((a, b) => b.count - a.count || a.t.name.localeCompare(b.t.name))
      return `
        <section class="rounded-md border border-line">
          <header class="flex items-baseline gap-2 border-b border-line px-3 py-2">
            <h2 class="font-mono text-[11px] uppercase tracking-wider text-muted">${type.name}</h2>
            <span class="tnum font-mono text-[11px] text-muted opacity-60">${tags.length}</span>
            <span class="ml-auto font-mono text-[11px] text-muted opacity-70">${esc(type.prefix || '·')} ${esc(type.hint)}</span>
          </header>
          <div class="flex flex-wrap gap-1.5 p-3">
            ${tags
              .map(
                ({
                  t,
                  count,
                }) => `<button data-action="tag" data-tag="${t.id}" class="pill text-muted transition-colors hover:border-accent/40 hover:text-accent">
              <span class="text-fg">${esc(tagText(t))}</span>
              <span class="tnum font-mono text-[11px] opacity-60">${count}</span>
            </button>`,
              )
              .join('')}
          </div>
        </section>`
    }).join('')

    el.innerHTML = `
      <div class="mb-5">
        <h1 class="text-xl font-semibold tracking-tight">Tags</h1>
        <p class="mt-0.5 font-mono text-xs text-muted">${d.tags.length} tags · flat, no folders</p>
      </div>
      <div class="grid gap-4 md:grid-cols-2">${sections}</div>`
  }

  actions(el, {
    tag: (ds) => {
      patchUI({ tagIds: [ds.tag], status: 'all' })
      navigate({ view: 'library', id: null })
    },
  })

  render()
  const unsub = data.subscribe(render)
  return () => unsub()
}
