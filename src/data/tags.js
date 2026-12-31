/**
 * Tag vocabulary and the typing rules shared by seed data and quick save.
 *
 * `#vue`   -> topic
 * `@evan`  -> people
 * `Video`  -> format
 * `Bilibili`-> source
 * `vue`    -> topic (default)
 */

const FORMATS = new Map([
  ['video', 'Video'],
  ['post', 'Post'],
  ['article', 'Article'],
  ['repo', 'Repo'],
])
const SOURCES = new Map([
  ['bilibili', 'Bilibili'],
  ['youtube', 'YouTube'],
  ['x', 'X'],
  ['github', 'GitHub'],
  ['blog', 'Blog'],
])

/** @typedef {{ name: string, tagTypeId: 'topic' | 'people' | 'format' | 'source' }} TagInput */

/** @param {string} raw */
export function resolveTagType(raw) {
  const name = raw.replace(/^[#@]/, '').trim()
  if (raw.startsWith('#')) return { name, tagTypeId: 'topic' }
  if (raw.startsWith('@')) return { name, tagTypeId: 'people' }
  const format = FORMATS.get(name.toLowerCase())
  if (format) return { name: format, tagTypeId: 'format' }
  const source = SOURCES.get(name.toLowerCase())
  if (source) return { name: source, tagTypeId: 'source' }
  return { name, tagTypeId: 'topic' }
}

/**
 * "#vue @evan video, bilibili" -> [{ name, tagTypeId }]
 * Splits on commas and whitespace, drops empties.
 * @param {string} input
 * @returns {TagInput[]}
 */
export function parseTagInput(input) {
  return String(input || '')
    .split(/[,，\s]+/)
    .filter(Boolean)
    .map(resolveTagType)
}

/** Guess format + source tags from a URL, used by quick save as defaults. */
export function guessTags(url) {
  let host = ''
  let path = ''
  try {
    const u = new URL(url)
    host = u.hostname.replace(/^www\./, '')
    path = u.pathname
  } catch {
    return []
  }
  const tags = []
  const has = (...s) => s.some((x) => host === x || host.endsWith('.' + x))
  if (has('bilibili.com', 'b23.tv'))
    tags.push({ name: 'Bilibili', tagTypeId: 'source' })
  else if (has('youtube.com', 'youtu.be'))
    tags.push({ name: 'YouTube', tagTypeId: 'source' })
  else if (has('x.com', 'twitter.com'))
    tags.push({ name: 'X', tagTypeId: 'source' })
  else if (has('github.com')) tags.push({ name: 'GitHub', tagTypeId: 'source' })

  if (tags[0]?.name === 'X' && /\/status\//.test(path)) {
    tags.push({ name: 'Post', tagTypeId: 'format' })
  } else if (
    tags[0]?.name === 'GitHub' &&
    path.split('/').filter(Boolean).length >= 2
  ) {
    tags.push({ name: 'Repo', tagTypeId: 'format' })
  } else if (
    (tags[0]?.name === 'Bilibili' && /\/video\//.test(path)) ||
    tags[0]?.name === 'YouTube'
  ) {
    tags.push({ name: 'Video', tagTypeId: 'format' })
  } else {
    tags.push({ name: 'Article', tagTypeId: 'format' })
  }
  return tags
}
