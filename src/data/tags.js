/**
 * Tag vocabulary and the typing rules shared by seed data and quick save.
 * A leading prefix picks the tag type (the `prefix` of the `tagTypes` rows):
 *
 * `@evan`     -> people
 * `#vue`      -> topic
 * `.video`    -> format
 * `:bilibili` -> source
 * `vue`       -> topic (default; a known format / source name keeps its type)
 */

import { TAG_TYPES } from './schema.js'

const FORMATS = new Map([
  ['video', 'Video'],
  ['post', 'Post'],
  ['article', 'Article'],
  ['repo', 'Repo'],
])
const SOURCES = new Map([
  ['bilibili', 'Bilibili'],
  ['up', 'UP'],
  ['youtube', 'YouTube'],
  ['youtuber', 'YouTuber'],
  ['x', 'X'],
  ['github', 'GitHub'],
  ['blog', 'Blog'],
])

/** Where a name without a prefix, outside the vocabulary, goes. */
const DEFAULT_TYPE = 'topic'

/** @typedef {{ name: string, tagTypeId: 'topic' | 'people' | 'format' | 'source' }} TagInput */

/** Tag types with a prefix, longest prefix first. The built-ins when there are none. */
const prefixedTypes = (tagTypes) =>
  (tagTypes.length ? tagTypes : TAG_TYPES)
    .filter((tt) => tt.prefix)
    .sort((a, b) => b.prefix.length - a.prefix.length)

/** Display casing of a well-known format / source name, `name` itself otherwise. */
function canonicalName(name, tagTypeId) {
  const key = name.toLowerCase()
  if (tagTypeId === 'format') return FORMATS.get(key) ?? name
  if (tagTypeId === 'source') return SOURCES.get(key) ?? name
  return name
}

/**
 * @param {string} raw
 * @param {import('./schema.js').TagType[]} [tagTypes] the user's tag types
 */
export function resolveTagType(raw, tagTypes = TAG_TYPES) {
  const text = String(raw ?? '').trim()
  const type = prefixedTypes(tagTypes).find((tt) => text.startsWith(tt.prefix))
  if (type) {
    return {
      name: canonicalName(text.slice(type.prefix.length).trim(), type.id),
      tagTypeId: type.id,
    }
  }
  const format = FORMATS.get(text.toLowerCase())
  if (format) return { name: format, tagTypeId: 'format' }
  const source = SOURCES.get(text.toLowerCase())
  if (source) return { name: source, tagTypeId: 'source' }
  return { name: text, tagTypeId: DEFAULT_TYPE }
}

/**
 * "@evan #vue .video, :bilibili" -> [{ name, tagTypeId }]
 * Splits on commas and whitespace, drops empties.
 * @param {string} input
 * @param {import('./schema.js').TagType[]} [tagTypes]
 * @returns {TagInput[]}
 */
export function parseTagInput(input, tagTypes = TAG_TYPES) {
  return String(input || '')
    .split(/[,，\s]+/)
    .filter(Boolean)
    .map((raw) => resolveTagType(raw, tagTypes))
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
  const isYouTubeChannel =
    source === 'YouTube' &&
    /^\/(@[^/]+|channel\/[^/]+|c\/[^/]+|user\/[^/]+)(\/|$)/i.test(path)
  const isBilibiliSpace =
    source === 'Bilibili' &&
    host === 'space.bilibili.com' &&
    /^\/\d+(\/|$)/.test(path)
  if (isYouTubeChannel) {
    tags.unshift({ name: 'YouTuber', tagTypeId: 'source' })
  } else if (isBilibiliSpace) {
    tags.unshift({ name: 'UP', tagTypeId: 'source' })
  }
  if (source === 'X' && /\/status\//.test(path)) {
    tags.push({ name: 'Post', tagTypeId: 'format' })
  } else if (
    source === 'GitHub' &&
    path.split('/').filter(Boolean).length >= 2
  ) {
    tags.push({ name: 'Repo', tagTypeId: 'format' })
  } else if (
    (source === 'Bilibili' && (/\/video\//.test(path) || isBilibiliSpace)) ||
    source === 'YouTube'
  ) {
    tags.push({ name: 'Video', tagTypeId: 'format' })
  } else {
    tags.push({ name: 'Article', tagTypeId: 'format' })
  }
  return tags
}
