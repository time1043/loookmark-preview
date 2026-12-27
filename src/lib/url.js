/** Puts a url into a canonical form (https, no hash). '' when unparseable. */
export function normalizeUrl(input) {
  let s = String(input ?? '').trim()
  if (!s) return ''
  if (!/^[a-z][a-z\d+.-]*:\/\//i.test(s)) s = `https://${s}`
  try {
    const u = new URL(s)
    u.hash = ''
    return u.href
  } catch {
    return ''
  }
}

export function hostnameOf(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return ''
  }
}

function truncateMiddle(s, max) {
  if (s.length <= max) return s
  const head = Math.ceil((max - 1) * 0.6)
  const tail = max - 1 - head
  return `${s.slice(0, head)}…${s.slice(-tail)}`
}

/**
 * "bilibili.com/BV1q1421b7YR": the mono breadcrumb shown instead of the full url.
 * Long urls keep their leading segments and lose the tail of the last one.
 */
export function crumbOf(url, max = 36) {
  try {
    const parts = [
      hostnameOf(url),
      ...new URL(url).pathname.split('/').filter(Boolean),
    ]
    const full = parts.join('/')
    if (full.length <= max) return full
    const head = parts.slice(0, -1).join('/')
    const room = max - 1 - head.length - 1
    return room >= 4
      ? `${head}/${parts.at(-1).slice(0, room)}…`
      : truncateMiddle(full, max)
  } catch {
    return url
  }
}

/** Smaller rendition of a bilibili cover for card thumbnails. */
export function thumbUrl(url, width = 672) {
  if (!url) return ''
  if (/\.hdslb\.com\//.test(url)) {
    const base = url.replace(/@.*$/, '')
    return `${base}@${width}w_${Math.round((width * 9) / 16)}h_1c.webp`
  }
  return url
}
