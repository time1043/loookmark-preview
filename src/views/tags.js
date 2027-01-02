import { data } from '../store/store.js'
import { ui } from '../store/ui.js'
import { navigate } from '../lib/router.js'
import { actions, esc } from '../lib/dom.js'
import { icon } from '../lib/icons.js'
import { TAG_TYPES } from '../data/schema.js'
import { tagText } from '../components/card.js'
import { activeTagFilter, filterBarActions } from '../components/filter-bar.js'
import {
  filterResources,
  resourceById,
  tagTypesInOrder,
  tagUsage,
} from '../store/select.js'

const TYPE_HINTS = new Map(TAG_TYPES.map((t) => [t.id, t.hint]))

/** Every tag, flat, grouped by type. Toggles the global tag filter. */
export function mountTags(el) {
  const render = () => {
    const d = data.get()
    const u = ui.get()
    const usage = tagUsage(d)
    // picked here or on a card, or typed into the search box
    const selectedTags = activeTagFilter(d, u)
    const selectedSet = new Set(selectedTags.map((tag) => tag.id))
    const focusRes = u.focusId ? resourceById(d, u.focusId) : null
    const hasFilter = Boolean(focusRes) || selectedTags.length > 0
    const matched = filterResources(d, u).length
    const matchLabel = `${matched} ${matched === 1 ? 'match' : 'matches'}`
    // the user's tag types (`tag_types_table`) in display order; the built-ins while there are none
    const types = tagTypesInOrder(d).map((tt) => ({
      ...tt,
      hint: TYPE_HINTS.get(tt.id) ?? '',
    }))
    const sections = types.map((type) => {
      const tags = d.tags
        .filter((t) => t.tagTypeId === type.id)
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
              .map(({ t, count }) => {
                const active = selectedSet.has(t.id)
                return `<button data-action="tag" data-tag="${t.id}" aria-pressed="${active}" class="pill transition-colors ${active ? 'border-accent/40 bg-accent-soft text-accent' : 'text-muted hover:border-accent/40 hover:text-accent'}">
              <span class="${active ? '' : 'text-fg'}">${esc(tagText(t, d.tagTypes))}</span>
              <span class="tnum font-mono text-[11px] opacity-60">${count}</span>
            </button>`
              })
              .join('')}
          </div>
        </section>`
    }).join('')

    el.innerHTML = `
      <div class="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 class="text-xl font-semibold tracking-tight">Tags</h1>
          <p class="mt-0.5 font-mono text-xs text-muted">${d.tags.length} tags · flat, no folders</p>
        </div>
        ${
          hasFilter
            ? `<button data-action="open-library" class="btn border-accent/40 text-accent hover:bg-accent-soft">View in Library <span class="tnum font-mono text-[11px] opacity-70">${matched}</span> ${icon('arrowRight', 'h-3.5 w-3.5')}</button>`
            : ''
        }
      </div>
      ${
        hasFilter
          ? `<div class="mb-5 flex flex-wrap items-center gap-1.5">
              ${focusRes ? `<button data-action="clear-focus" class="pill border-accent/40 bg-accent-soft text-accent" title="Clear focus">${icon('graph', 'h-3 w-3 shrink-0')}<span class="max-w-[14rem] truncate">${esc(focusRes.title)}</span>${icon('x', 'h-3 w-3 shrink-0')}</button>` : ''}
              ${selectedTags.map((tag) => `<button data-action="remove-tag" data-tag="${tag.id}" class="pill border-accent/40 bg-accent-soft text-accent">${esc(tagText(tag, d.tagTypes))} ${icon('x', 'h-3 w-3')}</button>`).join('')}
              ${selectedTags.length > 1 ? `<button data-action="clear-tags" class="px-1.5 font-mono text-[11px] text-muted transition-colors hover:text-fg">Clear tags</button>` : ''}
              <span class="tnum ml-1 font-mono text-[11px] text-muted">${matchLabel}</span>
            </div>`
          : ''
      }
      <div class="grid gap-4 md:grid-cols-2">${sections}</div>`
  }

  actions(el, {
    ...filterBarActions,
    'open-library': () => navigate({ view: 'library', id: null }),
  })

  render()
  const unsubs = [data.subscribe(render), ui.subscribe(render)]
  return () => unsubs.forEach((f) => f())
}
