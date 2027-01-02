import { icon } from '../lib/icons.js'
import { esc } from '../lib/dom.js'
import { hostnameOf } from '../lib/url.js'
import { dateLong, formatDuration, timeAgo } from '../lib/util.js'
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
export function cardHTML(d, r, { delay = null, active = false } = {}) {
  const tags = tagsOf(d, r.id)
  const chips = tags.filter(
    (t) => t.tagTypeId === 'topic' || t.tagTypeId === 'people',
  )
  const isVideo = firstTagOf(d, r.id, 'format')?.name === 'Video'
  const duration = formatDuration(r.durationSeconds)
  const links = linkedOf(d, r.id).length
  const noteCount = notesOf(d, r.id).length
  const dim =
    r.status === 'archived'
      ? ' opacity-50 grayscale'
      : r.status === 'completed'
        ? ' opacity-75 saturate-[0.6]'
        : ''

  return `
    <article data-resource-id="${esc(r.id)}"${active ? ' data-active' : ''} class="group -m-[5px] flex min-w-0 scroll-mt-24 scroll-mb-8 flex-col gap-2 rounded-lg border border-transparent p-1 transition-colors duration-200${delay != null ? ' animate-slide-enter' : ''}"${delay != null ? ` style="animation-delay:${delay}ms"` : ''}>
      <div class="relative aspect-video w-full overflow-hidden rounded-md border border-line bg-active transition-colors duration-200 group-hover:border-fg/30">
        <button data-action="open" data-id="${r.id}" aria-label="${esc(r.title)}" class="absolute inset-0 h-full w-full text-left">
          <div class="absolute inset-0${dim}">${coverHTML(d, r, { thumb: true })}</div>
          ${isVideo || duration ? `<span class="absolute left-1.5 top-1.5">${overlayBadge(`${isVideo ? icon('play', 'h-3 w-3') : ''}${duration ? `<span class="tnum">${duration}</span>` : ''}`)}</span>` : ''}
          <span class="absolute right-1.5 top-1.5">${statusBadge(r.status)}</span>
        </button>
        <a href="${esc(r.url)}" target="_blank" rel="noopener" title="Open link" aria-label="Open ${esc(r.title)} in new tab" class="absolute bottom-1.5 right-1.5 inline-flex h-[22px] w-[22px] items-center justify-center rounded bg-bg/85 text-fg/80 backdrop-blur transition-all hover:bg-bg hover:text-accent md:opacity-0 md:group-hover:opacity-100 md:focus-visible:opacity-100">
          ${icon('external', 'h-3 w-3')}
        </a>
      </div>
      <h3 class="text-[13px] font-medium leading-snug">
        <button data-action="open" data-id="${r.id}" class="block max-w-full text-left transition-colors hover:text-accent"><span class="line-clamp-2">${esc(r.title)}</span></button>
      </h3>
      <p class="flex items-center gap-1.5 font-mono text-[11px] leading-4 text-muted">
        ${sourceHTML(r, tags)}
        <span>·</span>
        <span title="${esc(dateTitle(r))}">${timeAgo(r.createdAt)}</span>
        ${links ? `<button data-action="graph" data-id="${r.id}" class="inline-flex items-center gap-0.5 transition-colors hover:text-accent" title="View ${links} linked in Graph" aria-label="View ${esc(r.title)} in Graph">${icon('link', 'h-3 w-3')}${links}</button>` : ''}
        ${noteCount ? `<span class="inline-flex items-center gap-0.5" title="${noteCount} notes">${icon('note', 'h-3 w-3')}${noteCount}</span>` : ''}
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
export function rowHTML(d, r, { delay = null, active = false } = {}) {
  const tags = tagsOf(d, r.id)
  const chips = tags.filter(
    (t) => t.tagTypeId === 'topic' || t.tagTypeId === 'people',
  )
  const links = linkedOf(d, r.id).length
  const noteCount = notesOf(d, r.id).length
  const duration = formatDuration(r.durationSeconds)
  const dim = r.status === 'archived' ? ' opacity-50 grayscale' : ''

  return `
    <div data-resource-id="${esc(r.id)}"${active ? ' data-active' : ''} class="group flex scroll-mt-24 scroll-mb-8 items-center gap-2.5 px-3 py-2 transition-colors hover:bg-active sm:gap-3${delay != null ? ' animate-slide-enter' : ''}"${delay != null ? ` style="animation-delay:${delay}ms"` : ''}>
      <button data-action="open" data-id="${r.id}" aria-label="${esc(r.title)}" class="relative aspect-video w-24 shrink-0 overflow-hidden rounded border border-line bg-active sm:w-28">
        <div class="absolute inset-0${dim}">${coverHTML(d, r, { thumb: true, iconSize: 'h-4 w-4' })}</div>
        <span class="absolute right-1 top-1 sm:hidden">${statusBadge(r.status)}</span>
      </button>
      <div class="min-w-0 flex-1">
        <h3 class="text-[13px] font-medium leading-snug">
          <button data-action="open" data-id="${r.id}" class="block max-w-full text-left transition-colors hover:text-accent"><span class="line-clamp-2">${esc(r.title)}</span></button>
        </h3>
        <p class="mt-0.5 flex items-center gap-1.5 overflow-hidden whitespace-nowrap font-mono text-[11px] leading-4 text-muted">
          ${sourceHTML(r, tags)}
          <span>·</span>
          <span title="${esc(dateTitle(r))}">${timeAgo(r.createdAt)}</span>
          ${duration ? `<span class="hidden tnum sm:inline">${duration}</span>` : ''}
          ${links ? `<button data-action="graph" data-id="${r.id}" class="inline-flex shrink-0 items-center gap-0.5 transition-colors hover:text-accent" title="View ${links} linked in Graph" aria-label="View ${esc(r.title)} in Graph">${icon('link', 'h-3 w-3')}${links}</button>` : ''}
          ${noteCount ? `<span class="inline-flex shrink-0 items-center gap-0.5">${icon('note', 'h-3 w-3')}${noteCount}</span>` : ''}
        </p>
        <p class="mt-1 hidden flex-wrap gap-x-2 gap-y-0.5 text-xs leading-4 text-muted sm:flex">
          ${chips.map((t) => `<button data-action="tag" data-tag="${t.id}" class="transition-colors hover:text-accent${t.tagTypeId === 'people' ? ' text-fg/70' : ''}">${esc(tagText(t, d.tagTypes))}</button>`).join('')}
        </p>
      </div>
      <span class="hidden w-14 shrink-0 text-right sm:inline-block">${statusBadge(r.status, { label: true })}</span>
      <a href="${esc(r.url)}" target="_blank" rel="noopener" title="Open link" aria-label="Open ${esc(r.title)} in new tab" class="icon-btn shrink-0 transition-opacity hover:text-accent md:opacity-0 md:group-hover:opacity-100 md:focus-visible:opacity-100">${icon('external', 'h-3.5 w-3.5')}</a>
    </div>`
}
