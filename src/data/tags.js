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

/**
 * Guess source (from tagUrlRules table) + format tags from a URL, used by quick save.
 * @param {string} url
 * @param {import('./schema.js').TagUrlRule[]} [tagUrlRules]
 * @param {import('./schema.js').Tag[]} [allTags]
 */
export function guessTags(url, tagUrlRules = [], allTags = []) {
  let host = ''
  let path = ''
  try {
    const u = new URL(url)
    host = u.hostname.replace(/^www\./, '').toLowerCase()
    path = u.pathname
  } catch {
    return []
  }
  const tags = []
  const seen = new Set()
  const byId = new Map(allTags.map((t) => [t.id, t]))
  for (const rule of tagUrlRules) {
    const domain = rule.domain.toLowerCase()
    if (host === domain || host.endsWith('.' + domain)) {
      const tag = byId.get(rule.tagId)
      if (tag && !seen.has(tag.id)) {
        seen.add(tag.id)
        tags.push({ name: tag.name, tagTypeId: tag.tagTypeId })
      }
    }
  }

  const source = tags.find((t) => t.tagTypeId === 'source')?.name
  if (source === 'X' && /\/status\//.test(path)) {
    tags.push({ name: 'Post', tagTypeId: 'format' })
  } else if (
    source === 'GitHub' &&
    path.split('/').filter(Boolean).length >= 2
  ) {
    tags.push({ name: 'Repo', tagTypeId: 'format' })
  } else if (
    (source === 'Bilibili' && /\/video\//.test(path)) ||
    source === 'YouTube'
  ) {
    tags.push({ name: 'Video', tagTypeId: 'format' })
  } else {
    tags.push({ name: 'Article', tagTypeId: 'format' })
  }
  return tags
}
