import { esc } from '../lib/dom.js'
import { icon } from '../lib/icons.js'
import { STATUSES } from '../data/schema.js'
import { countsByStatus, tagById } from '../store/select.js'
import { patchUI, toggleTagFilter, ui } from '../store/ui.js'
import { tagText } from './card.js'
import { STATUS_COLOR, statusIcon } from './meta.js'

const FILTERS = ['all', ...STATUSES]
const FILTER_LABEL = {
  all: 'All',
  unread: 'Unread',
  in_progress: 'Doing',
  completed: 'Done',
  archived: 'Archived',
}

/** Shared status + multi-tag filter bar used by parallel views (Library, Graph). */
export function filterBarHTML(d, u) {
  const counts = countsByStatus(d)
  const selectedTags = u.tagIds.map((id) => tagById(d, id)).filter(Boolean)
  const pills = FILTERS.map((s) => {
    const active = s === u.status
    return `<button data-action="status" data-status="${s}" class="pill ${active ? 'border-fg/40 bg-fg/10 text-fg' : 'text-muted'}">
      ${s === 'all' ? '' : statusIcon(s, `h-3 w-3 ${STATUS_COLOR[s]}`)}
      <span>${FILTER_LABEL[s]}</span>
      <span class="tnum font-mono text-[11px] opacity-60">${counts[s]}</span>
    </button>`
  }).join('')

  return `
    <div class="-mx-4 ${selectedTags.length ? 'mb-2' : 'mb-4'} flex items-center gap-1 overflow-x-auto px-4 pb-1 md:mx-0 md:flex-wrap md:px-0 md:pb-0">
      ${pills}
    </div>
    ${
      selectedTags.length
        ? `<div class="mb-4 flex flex-wrap items-center gap-1.5">
            ${selectedTags.map((tag) => `<button data-action="remove-tag" data-tag="${tag.id}" class="pill border-accent/40 bg-accent-soft text-accent">${esc(tagText(tag, d.tagTypes))} ${icon('x', 'h-3 w-3')}</button>`).join('')}
            ${selectedTags.length > 1 ? `<button data-action="clear-tags" class="px-1.5 font-mono text-[11px] text-muted transition-colors hover:text-fg">Clear tags</button>` : ''}
          </div>`
        : ''
    }`
}

/** Action handlers matching the buttons rendered by `filterBarHTML`. */
export const filterBarActions = {
  status: (ds) => patchUI({ status: ds.status }),
  tag: (ds) => toggleTagFilter(ds.tag),
  'remove-tag': (ds) =>
    patchUI({ tagIds: ui.get().tagIds.filter((id) => id !== ds.tag) }),
  'clear-tags': () => patchUI({ tagIds: [] }),
  'reset-filters': () => patchUI({ status: 'all', tagIds: [], q: '' }),
}
