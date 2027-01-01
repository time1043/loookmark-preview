import { icon } from '../lib/icons.js'
import { esc } from '../lib/dom.js'
import { hostnameOf } from '../lib/url.js'
import { dateLong, timeAgo } from '../lib/util.js'
import { firstTagOf, linkedOf, notesOf, tagsOf } from '../store/select.js'
import { FORMAT_ICON, overlayBadge, statusBadge } from './meta.js'
import { coverHTML } from './cover.js'

const DEFAULT_PREFIX = {
  topic: '#',
  people: '@',
  source: ':',
  format: '.',
}

/** Prefix from the `tagTypes` rows when provided; falls back to `#` / `@` / `:` / `.`. */
export const tagPrefix = (tagTypeId, tagTypes) => {
  if (Array.isArray(tagTypes)) {
    const found = tagTypes.find((tt) => tt.id === tagTypeId)
    if (found) return found.prefix ?? ''
  }
  return DEFAULT_PREFIX[tagTypeId] ?? ''
}

/** `#Vue` for topics, `@EvanYou` for people, `:Bilibili` for sources, `.Video` for formats. */
export const tagText = (tag, tagTypes) =>
  `${tagPrefix(tag.tagTypeId, tagTypes)}${tag.name}`

/** Where a resource comes from: its source tag as a filter button, else the hostname as plain text. */
const sourceHTML = (r, tags) => {
  const tag = tags.find((t) => t.tagTypeId === 'source')
  if (!tag) return `<span>${esc(hostnameOf(r.url))}</span>`
  return `<button data-action="tag" data-tag="${tag.id}" class="transition-colors hover:text-accent">${esc(tag.name)}</button>`
}

/** Tooltip text for the relative saved time on cards and rows. */
const dateTitle = (r) => {
  const parts = [`Saved ${dateLong(r.createdAt)}`]
  if (r.publishedAt) parts.push(`Published ${dateLong(r.publishedAt)}`)
  return parts.join(' · ')
}

/** Cover-on-top card for the grid. */
export function cardHTML(d, r, { delay = null } = {}) {
  const tags = tagsOf(d, r.id)
  const chips = tags.filter(
    (t) => t.tagTypeId === 'topic' || t.tagTypeId === 'people',
  )
  const isVideo = firstTagOf(d, r.id, 'format')?.name === 'Video'
  const links = linkedOf(d, r.id).length
  const noteCount = notesOf(d, r.id).length
  const dim =
    r.status === 'archived'
      ? ' opacity-50 grayscale'
      : r.status === 'completed'
        ? ' opacity-75 saturate-[0.6]'
        : ''

  return `
    <article class="group flex min-w-0 flex-col gap-2${delay != null ? ' animate-slide-enter' : ''}"${delay != null ? ` style="animation-delay:${delay}ms"` : ''}>
      <button data-action="open" data-id="${r.id}" aria-label="${esc(r.title)}" class="relative aspect-video w-full overflow-hidden rounded-md border border-line bg-active text-left transition-colors duration-200 group-hover:border-fg/30">
        <div class="absolute inset-0${dim}">${coverHTML(d, r, { thumb: true })}</div>
        ${isVideo ? `<span class="absolute left-1.5 top-1.5">${overlayBadge(icon('play', 'h-3 w-3'))}</span>` : ''}
        <span class="absolute right-1.5 top-1.5">${statusBadge(r.status)}</span>
      </button>
      <h3 class="line-clamp-2 text-[13px] font-medium leading-snug">
        <button data-action="open" data-id="${r.id}" class="text-left transition-colors hover:text-accent">${esc(r.title)}</button>
      </h3>
      <p class="flex items-center gap-1.5 font-mono text-[11px] leading-4 text-muted">
        ${sourceHTML(r, tags)}
        <span>·</span>
        <span title="${esc(dateTitle(r))}">${timeAgo(r.createdAt)}</span>
        ${links ? `<span class="inline-flex items-center gap-0.5" title="${links} linked">${icon('link', 'h-3 w-3')}${links}</span>` : ''}
        ${noteCount ? `<span class="inline-flex items-center gap-0.5" title="${noteCount} reflections">${icon('note', 'h-3 w-3')}${noteCount}</span>` : ''}
      </p>
      <p class="flex flex-wrap gap-x-2 gap-y-0.5 text-xs leading-4 text-muted">
        ${chips
          .slice(0, 3)
          .map(
            (t) =>
              `<button data-action="tag" data-tag="${t.id}" class="transition-colors hover:text-accent${t.tagTypeId === 'people' ? ' text-fg/70' : ''}">${esc(tagText(t, d.tagTypes))}</button>`,
          )
          .join('')}
        ${chips.length > 3 ? `<span>+${chips.length - 3}</span>` : ''}
      </p>
    </article>`
}

/** One-line row for the list layout: thumbnail, title, meta, every tag. */
export function rowHTML(d, r, { delay = null } = {}) {
  const tags = tagsOf(d, r.id)
  const chips = tags.filter(
    (t) => t.tagTypeId === 'topic' || t.tagTypeId === 'people',
  )
  const links = linkedOf(d, r.id).length
  const noteCount = notesOf(d, r.id).length
  const dim = r.status === 'archived' ? ' opacity-50 grayscale' : ''

  return `
    <div class="group flex items-center gap-3 px-3 py-2 transition-colors hover:bg-active${delay != null ? ' animate-slide-enter' : ''}"${delay != null ? ` style="animation-delay:${delay}ms"` : ''}>
      <button data-action="open" data-id="${r.id}" aria-label="${esc(r.title)}" class="relative aspect-video w-28 shrink-0 overflow-hidden rounded border border-line bg-active">
        <div class="absolute inset-0${dim}">${coverHTML(d, r, { thumb: true, iconSize: 'h-4 w-4' })}</div>
      </button>
      <div class="min-w-0 flex-1">
        <h3 class="truncate text-[13px] font-medium leading-snug">
          <button data-action="open" data-id="${r.id}" class="text-left transition-colors hover:text-accent">${esc(r.title)}</button>
        </h3>
        <p class="mt-0.5 flex items-center gap-1.5 font-mono text-[11px] leading-4 text-muted">
          ${sourceHTML(r, tags)}
          <span>·</span>
          <span title="${esc(dateTitle(r))}">${timeAgo(r.createdAt)}</span>
          ${links ? `<span class="inline-flex items-center gap-0.5">${icon('link', 'h-3 w-3')}${links}</span>` : ''}
          ${noteCount ? `<span class="inline-flex items-center gap-0.5">${icon('note', 'h-3 w-3')}${noteCount}</span>` : ''}
        </p>
        <p class="mt-1 hidden flex-wrap gap-x-2 gap-y-0.5 text-xs leading-4 text-muted sm:flex">
          ${chips.map((t) => `<button data-action="tag" data-tag="${t.id}" class="transition-colors hover:text-accent${t.tagTypeId === 'people' ? ' text-fg/70' : ''}">${esc(tagText(t, d.tagTypes))}</button>`).join('')}
        </p>
      </div>
      <span class="w-14 shrink-0 text-right">${statusBadge(r.status, { label: true })}</span>
      ${icon('chevronRight', 'h-4 w-4 shrink-0 text-muted opacity-0 transition-opacity group-hover:opacity-60')}
    </div>`
}
