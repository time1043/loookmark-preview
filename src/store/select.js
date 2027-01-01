import { TAG_TYPES } from '../data/schema.js'
import { monday, weeksBetween } from '../lib/util.js'

const TYPE_ORDER = TAG_TYPES.map((t) => t.id)

/** Tag type ids in display order: the built-ins (people first), then any others as the rows list them. */
const typeOrder = (d) => [
  ...TYPE_ORDER,
  ...d.tagTypes.map((tt) => tt.id).filter((id) => !TYPE_ORDER.includes(id)),
]

/** The `tagTypes` rows in display order; the built-ins while there are none. */
export const tagTypesInOrder = (d) => {
  if (!d.tagTypes.length) return TAG_TYPES
  const order = typeOrder(d)
  return [...d.tagTypes].sort(
    (a, b) => order.indexOf(a.id) - order.indexOf(b.id),
  )
}

export const resourceById = (d, id) => d.resources.find((r) => r.id === id)

export const tagById = (d, id) => d.tags.find((t) => t.id === id)

export const tagByType = (d, tagTypeId) =>
  d.tags.filter((t) => t.tagTypeId === tagTypeId)

/** Tags of a resource, ordered by tag type in display order, then by name. */
export function tagsOf(d, id) {
  const order = typeOrder(d)
  return d.resourceTags
    .filter((rt) => rt.resourceId === id)
    .map((rt) => tagById(d, rt.tagId))
    .filter(Boolean)
    .sort(
      (a, b) =>
        order.indexOf(a.tagTypeId) - order.indexOf(b.tagTypeId) ||
        a.name.localeCompare(b.name),
    )
}

export const firstTagOf = (d, id, tagTypeId) =>
  tagsOf(d, id).find((t) => t.tagTypeId === tagTypeId) ?? null

export const resourcesWithTag = (d, tagId) =>
  d.resources.filter((r) =>
    d.resourceTags.some((rt) => rt.tagId === tagId && rt.resourceId === r.id),
  )

/** Everything linked to `id` (undirected). */
export function linkedOf(d, id) {
  const out = []
  for (const rel of d.resourceRelations) {
    if (rel.resourceAId === id) {
      const r = resourceById(d, rel.resourceBId)
      if (r) out.push({ resource: r, createdAt: rel.createdAt })
    } else if (rel.resourceBId === id) {
      const r = resourceById(d, rel.resourceAId)
      if (r) out.push({ resource: r, createdAt: rel.createdAt })
    }
  }
  return out.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
}

export const areLinked = (d, a, b) => {
  const [resourceAId, resourceBId] = a < b ? [a, b] : [b, a]
  return d.resourceRelations.some(
    (rel) =>
      rel.resourceAId === resourceAId && rel.resourceBId === resourceBId,
  )
}

/** Number of live (non-archived) resources per tag. */
export function tagUsage(d) {
  /** @type {Map<string, number>} */
  const usage = new Map()
  const archived = new Set(
    d.resources.filter((r) => r.status === 'archived').map((r) => r.id),
  )
  for (const rt of d.resourceTags) {
    if (archived.has(rt.resourceId)) continue
    usage.set(rt.tagId, (usage.get(rt.tagId) ?? 0) + 1)
  }
  return usage
}

export function countsByStatus(d) {
  /** @type {Record<string, number>} */
  const counts = {
    all: 0,
    unread: 0,
    in_progress: 0,
    completed: 0,
    archived: 0,
  }
  for (const r of d.resources) {
    counts[r.status]++
    if (r.status !== 'archived') counts.all++
  }
  return counts
}

function matchesQuery(d, r, needle) {
  if (r.title.toLowerCase().includes(needle)) return true
  if (r.url.toLowerCase().includes(needle)) return true
  return tagsOf(d, r.id).some((t) => t.name.toLowerCase().includes(needle))
}

/**
 * The library list. "all" means everything except archived,
 * newest saved first.
 */
export function filterResources(
  d,
  { status = 'all', tagIds = [], q = '' } = {},
) {
  const needle = q.trim().toLowerCase()
  return d.resources
    .filter((r) => {
      if (status === 'all' ? r.status === 'archived' : r.status !== status)
        return false
      if (
        tagIds.length &&
        !tagIds.every((tagId) =>
          d.resourceTags.some(
            (rt) => rt.resourceId === r.id && rt.tagId === tagId,
          ),
        )
      )
        return false
      if (needle && !matchesQuery(d, r, needle)) return false
      return true
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
}

/**
 * Unlinked resources that share topic/people tags with `id`.
 * Format and source tags are too generic to count.
 */
export function suggestLinks(d, id, limit = 3) {
  const mine = new Set(
    tagsOf(d, id)
      .filter((t) => t.tagTypeId === 'topic' || t.tagTypeId === 'people')
      .map((t) => t.id),
  )
  if (!mine.size) return []
  const out = []
  for (const r of d.resources) {
    if (r.id === id || r.status === 'archived' || areLinked(d, id, r.id))
      continue
    const shared = tagsOf(d, r.id).filter((t) => mine.has(t.id))
    if (shared.length) out.push({ resource: r, shared })
  }
  return out.sort((a, b) => b.shared.length - a.shared.length).slice(0, limit)
}

export const notesOf = (d, resourceId) =>
  d.notes
    .filter((n) => n.resourceId === resourceId)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))

export const sessionsOf = (d, resourceId) =>
  d.resourceSessions
    .filter((s) => s.resourceId === resourceId)
    .sort(
      (a, b) =>
        a.startedAt.localeCompare(b.startedAt) ||
        a.createdAt.localeCompare(b.createdAt),
    )

export const activeSessionOf = (d, resourceId) =>
  d.resourceSessions.find(
    (s) => s.resourceId === resourceId && s.completedAt === null,
  ) ?? null

export const latestCompletedAt = (d, resourceId) => {
  let latest = null
  for (const s of d.resourceSessions) {
    if (s.resourceId === resourceId && s.completedAt) {
      if (!latest || s.completedAt > latest) latest = s.completedAt
    }
  }
  return latest
}

/** Saved / completed counts per week, oldest first, `weeks` including this one. */
export function weeklyActivity(d, weeks = 12) {
  const thisMonday = monday(new Date())
  const buckets = Array.from({ length: weeks }, (_, i) => {
    const start = new Date(thisMonday)
    start.setDate(start.getDate() - (weeks - 1 - i) * 7)
    return { start, saved: 0, completed: 0 }
  })
  const indexOf = (iso) => {
    const i = weeks - 1 - weeksBetween(thisMonday, iso)
    return i >= 0 && i < weeks ? i : -1
  }
  for (const r of d.resources) {
    const i = indexOf(r.createdAt)
    if (i >= 0) buckets[i].saved++
  }
  for (const s of d.resourceSessions) {
    if (s.completedAt) {
      const j = indexOf(s.completedAt)
      if (j >= 0) buckets[j].completed++
    }
  }
  return buckets
}

export const thisMonday = () => monday(new Date())

/** Tag usage sorted by count, optionally limited to one type. */
export function topTags(d, tagTypeId = null, limit = 8) {
  const usage = tagUsage(d)
  return d.tags
    .filter((t) => !tagTypeId || t.tagTypeId === tagTypeId)
    .map((t) => ({ tag: t, count: usage.get(t.id) ?? 0 }))
    .filter((x) => x.count > 0)
    .sort((a, b) => b.count - a.count || a.tag.name.localeCompare(b.tag.name))
    .slice(0, limit)
}
