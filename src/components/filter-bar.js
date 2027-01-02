import { esc } from '../lib/dom.js'
import { icon } from '../lib/icons.js'
import { STATUSES } from '../data/schema.js'
import {
  countsByStatus,
  matchResources,
  parseQuery,
  resourceById,
  tagById,
} from '../store/select.js'
import { data } from '../store/store.js'
import { patchUI, ui } from '../store/ui.js'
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

/** The tags the filter is limited to: picked in the UI, plus the ones named in the search box. */
export const activeTagFilter = (d, u) =>
  [
    ...u.tagIds.map((id) => tagById(d, id)),
    ...parseQuery(d, u.q).tags.map((x) => x.tag),
  ]
    .filter(Boolean)
    .filter((tag, i, all) => all.findIndex((t) => t.id === tag.id) === i)

/** `q` without `tokens`. */
const dropTokens = (q, tokens) =>
  String(q ?? '')
    .split(/[\s,，]+/)
    .filter((token) => token && !tokens.has(token))
    .join(' ')

/** Search box tokens that name one of `tagIds`. */
const tokensOf = (tagIds) =>
  new Set(
    parseQuery(data.get(), ui.get().q).tags
      .filter((x) => tagIds.includes(x.tag.id))
      .map((x) => x.token),
  )

/** Take `id` out of the tag filter, here and in the search box. */
export function removeTagFilter(id) {
  const u = ui.get()
  patchUI({
    tagIds: u.tagIds.filter((x) => x !== id),
    q: dropTokens(u.q, tokensOf([id])),
  })
}

/** Add `id` to the tag filter, or take it out if it is already in, picked or typed. */
export function toggleTagFilter(id) {
  const u = ui.get()
  if (u.tagIds.includes(id) || tokensOf([id]).size) removeTagFilter(id)
  else patchUI({ tagIds: [...u.tagIds, id] })
}

/** Take every tag out of the filter; words that are not tags stay in the search box. */
export function clearTagFilters() {
  const u = ui.get()
  const ids = activeTagFilter(data.get(), u).map((tag) => tag.id)
  patchUI({ tagIds: [], q: dropTokens(u.q, tokensOf(ids)) })
}

/** Shared status + multi-tag + focus filter bar used by parallel views (Library, Graph). */
export function filterBarHTML(d, u) {
  const matched = matchResources(d, u)
  const counts = countsByStatus(d, matched)
  const selectedTags = activeTagFilter(d, u)
  const focusRes = u.focusId ? resourceById(d, u.focusId) : null
  const hasText = Boolean(parseQuery(d, u.q).text)
  const showResultCount = Boolean(focusRes) || selectedTags.length > 0 || hasText
  const resultCount = counts[u.status]
  const matchLabel = `${resultCount} ${resultCount === 1 ? 'match' : 'matches'}`
  const pills = FILTERS.map((s) => {
    const active = s === u.status
    return `<button data-action="status" data-status="${s}" class="pill ${active ? 'border-fg/40 bg-fg/10 text-fg' : 'text-muted'}">
      ${s === 'all' ? '' : statusIcon(s, `h-3 w-3 ${STATUS_COLOR[s]}`)}
      <span>${FILTER_LABEL[s]}</span>
      <span class="tnum font-mono text-[11px] opacity-60">${counts[s]}</span>
    </button>`
  }).join('')

  return `
    <div class="scroll-none -mx-4 ${showResultCount ? 'mb-2' : 'mb-4'} flex items-center gap-1 overflow-x-auto px-4 pb-1 md:mx-0 md:flex-wrap md:px-0 md:pb-0">
      ${pills}
    </div>
    ${
      showResultCount
        ? `<div class="mb-4 flex flex-wrap items-center gap-1.5">
            ${focusRes ? `<button data-action="clear-focus" class="pill border-accent/40 bg-accent-soft text-accent" title="Clear focus">${icon('graph', 'h-3 w-3 shrink-0')}<span class="max-w-[14rem] truncate">${esc(focusRes.title)}</span>${icon('x', 'h-3 w-3 shrink-0')}</button>` : ''}
            ${selectedTags.map((tag) => `<button data-action="remove-tag" data-tag="${tag.id}" class="pill border-accent/40 bg-accent-soft text-accent">${esc(tagText(tag, d.tagTypes))} ${icon('x', 'h-3 w-3')}</button>`).join('')}
            ${selectedTags.length > 1 ? `<button data-action="clear-tags" class="px-1.5 font-mono text-[11px] text-muted transition-colors hover:text-fg">Clear tags</button>` : ''}
            <span class="tnum${selectedTags.length || focusRes ? ' ml-1' : ''} font-mono text-[11px] text-muted">${matchLabel}</span>
          </div>`
        : ''
    }`
}

/** Action handlers matching the buttons rendered by `filterBarHTML`. */
export const filterBarActions = {
  status: (ds) => patchUI({ status: ds.status }),
  tag: (ds) => toggleTagFilter(ds.tag),
  'remove-tag': (ds) => removeTagFilter(ds.tag),
  'clear-tags': clearTagFilters,
  'clear-focus': () => patchUI({ focusId: null }),
  'reset-filters': () =>
    patchUI({ status: 'all', tagIds: [], q: '', focusId: null }),
}
