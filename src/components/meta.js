import { icon } from '../lib/icons.js'

/** Text colors per status. Unread is silent (muted), the accent means "doing now". */
export const STATUS_COLOR = {
  unread: 'text-muted',
  in_progress: 'text-accent',
  completed: 'text-pass',
  archived: 'text-muted opacity-60',
}

export const STATUS_ICON = {
  unread: 'unread',
  in_progress: 'doing',
  completed: 'done',
  archived: 'archived',
}

/** Format tag name -> icon name. */
export const FORMAT_ICON = {
  Video: 'play',
  Post: 'post',
  Article: 'article',
  Repo: 'repo',
}

export const statusIcon = (status, cls = 'h-3.5 w-3.5') =>
  icon(STATUS_ICON[status] ?? 'unread', cls)

/** Flag laid over a cover corner; legible on any image. */
export function overlayBadge(content, color = 'text-fg') {
  return `<span class="inline-flex items-center gap-1 rounded bg-bg/85 px-1.5 font-mono text-[11px] leading-[18px] backdrop-blur ${color}">${content}</span>`
}

/** Card corner status. Unread shows nothing so the wall stays calm. */
export function statusBadge(status, { label = false } = {}) {
  if (status === 'unread') return ''
  const meta = { in_progress: 'Doing', completed: 'Done', archived: 'Archived' }
  return overlayBadge(
    `${statusIcon(status, 'h-3 w-3')}${label ? meta[status] : ''}`,
    STATUS_COLOR[status],
  )
}
