import { icon } from '../lib/icons.js'
import { esc } from '../lib/dom.js'
import { hostnameOf } from '../lib/url.js'
import { timeAgo } from '../lib/util.js'
import { firstTagOf, linkedOf, tagsOf } from '../store/select.js'
import { FORMAT_ICON, overlayBadge, statusBadge } from './meta.js'
import { coverHTML } from './cover.js'

/** `#Vue` for topics, `@EvanYou` for people, plain name otherwise. */
export const tagText = (tag) =>
  tag.type === 'topic'
    ? `#${tag.name}`
    : tag.type === 'people'
      ? `@${tag.name}`
      : tag.name

/** Cover-on-top card for the grid. */
export function cardHTML(d, r, { delay = null } = {}) {
  const tags = tagsOf(d, r.id)
  const chips = tags.filter((t) => t.type === 'topic' || t.type === 'people')
  const source = tags.find((t) => t.type === 'source')?.name ?? hostnameOf(r.url)
  const isVideo = firstTagOf(d, r.id, 'format')?.name === 'Video'
  const links = linkedOf(d, r.id).length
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
        <span>${esc(source)}</span>
        <span>·</span>
        <span>${timeAgo(r.createdAt)}</span>
        ${links ? `<span class="inline-flex items-center gap-0.5" title="${links} linked">${icon('link', 'h-3 w-3')}${links}</span>` : ''}
        ${r.reflections.length ? `<span class="inline-flex items-center gap-0.5" title="${r.reflections.length} reflections">${icon('note', 'h-3 w-3')}${r.reflections.length}</span>` : ''}
      </p>
      <p class="flex flex-wrap gap-x-2 gap-y-0.5 text-xs leading-4 text-muted">
        ${chips
          .slice(0, 3)
          .map(
            (t) =>
              `<button data-action="tag" data-tag="${t.id}" class="transition-colors hover:text-accent${t.type === 'people' ? ' text-fg/70' : ''}">${esc(tagText(t))}</button>`,
          )
          .join('')}
        ${chips.length > 3 ? `<span>+${chips.length - 3}</span>` : ''}
      </p>
    </article>`
}
