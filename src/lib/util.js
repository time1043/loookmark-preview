/** Short random id, good enough for a local prototype. */
export function uid(size = 8) {
  const bytes = crypto.getRandomValues(new Uint8Array(size))
  return Array.from(bytes, (b) => b.toString(36).padStart(2, '0'))
    .join('')
    .slice(0, size)
}

export const nowISO = () => new Date().toISOString()

export const DAY = 86400000

/** Local midnight of the Monday of the week `date` falls into. */
export function monday(date) {
  const d = new Date(date)
  d.setHours(0, 0, 0, 0)
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7))
  return d
}

/** Whole weeks from Monday of `a`'s week to Monday of `b`'s week (b - a). */
export function weeksBetween(a, b) {
  return Math.round((monday(a).getTime() - monday(b).getTime()) / (7 * DAY))
}

export function clamp(n, min, max) {
  return Math.min(max, Math.max(min, n))
}

/** "3d ago" style relative time, day granularity is enough here. */
export function timeAgo(iso, now = Date.now()) {
  const ms = now - new Date(iso).getTime()
  const m = Math.floor(ms / 60000)
  if (m < 1) return 'now'
  if (m < 60) return `${m}m`
  const h = Math.floor(m / 60)
  if (h < 24) return `${h}h`
  const d = Math.floor(h / 24)
  if (d < 30) return `${d}d`
  const mo = Math.floor(d / 30)
  if (mo < 12) return `${mo}mo`
  return `${Math.floor(mo / 12)}y`
}

/** "Dec 22 – Dec 28" style label for a week starting on `start`. */
export function weekLabel(start) {
  const fmt = new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
  })
  const end = new Date(start)
  end.setDate(end.getDate() + 6)
  return `${fmt.format(start)} – ${fmt.format(end)}`
}

export function dateLong(iso) {
  return new Intl.DateTimeFormat(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(new Date(iso))
}

/** "25:47" or "9:30:11" style duration from seconds. */
export function formatDuration(seconds) {
  if (!Number.isFinite(seconds) || seconds <= 0) return ''
  const total = Math.floor(seconds)
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  const pad = (n) => String(n).padStart(2, '0')
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`
}

/** Calls `fn` once input has settled for `ms`; `cancel()` drops a pending call. */
export function debounce(fn, ms = 150) {
  let t
  const debounced = (...args) => {
    clearTimeout(t)
    t = setTimeout(() => fn(...args), ms)
  }
  debounced.cancel = () => clearTimeout(t)
  return debounced
}
