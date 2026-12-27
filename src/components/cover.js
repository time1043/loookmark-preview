import { icon } from '../lib/icons.js'
import { esc } from '../lib/dom.js'
import { thumbUrl } from '../lib/url.js'
import { firstTagOf } from '../store/select.js'
import { FORMAT_ICON } from './meta.js'

/** Cover image, or a format icon on a plus-grid when there is none. */
export function coverHTML(d, r, { thumb = false, iconSize = 'h-6 w-6' } = {}) {
  const format = firstTagOf(d, r.id, 'format')?.name
  const placeholder = `<div class="plus-grid absolute inset-0 flex items-center justify-center text-muted">${icon(FORMAT_ICON[format] ?? 'article', `${iconSize} opacity-50`)}</div>`
  if (!r.coverUrl) return placeholder
  return `${placeholder}<img src="${esc(thumb ? thumbUrl(r.coverUrl) : r.coverUrl)}" alt="" loading="lazy" referrerpolicy="no-referrer" class="absolute inset-0 h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]" onerror="this.remove()" />`
}
