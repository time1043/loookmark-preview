import { STATUSES } from '../data/schema.js'
import { resolveTagType } from '../data/tags.js'
import { createStore } from '../lib/emitter.js'
import { nowISO, uid } from '../lib/util.js'
import { normalizeUrl } from '../lib/url.js'

const DATA_VERSION = '0.0.6'
const KEY = 'loookmark:data'
const SEED_DATA_URL = new URL('../../data/loookmark-seed.json', import.meta.url)
const EMPTY_DATA_URL = new URL('../../data/loookmark-empty.json', import.meta.url)

const orderPair = (a, b) => (a < b ? [a, b] : [b, a])

/** @type {{ seed: import('../data/schema.js').Data | null, empty: import('../data/schema.js').Data | null }} */
const cachedData = { seed: null, empty: null }

const isTables = (tables) =>
  Boolean(
    tables &&
      Array.isArray(tables.users) &&
      Array.isArray(tables.resources) &&
      Array.isArray(tables.tags),
  )

/**
 * The rows of the first user in `tables`, the way the backend would return
 * them: that one `users` row and only the rows carrying its id.
 * @param {import('../data/schema.js').Data} tables
 * @returns {import('../data/schema.js').Data}
 */
function forCurrentUser(tables) {
  const [user] = tables.users
  if (!user) throw new Error('Data file has no user')
  const owned = (rows) => rows.filter((row) => row.userId === user.id)
  return {
    users: [user],
    resources: owned(tables.resources),
    resourceRelations: owned(tables.resourceRelations ?? []),
    tagTypes: owned(tables.tagTypes ?? []),
    tags: owned(tables.tags),
    resourceTags: owned(tables.resourceTags ?? []),
    tagUrlRules: owned(tables.tagUrlRules ?? []),
    notes: owned(tables.notes ?? []),
    resourceSessions: owned(tables.resourceSessions ?? []),
  }
}

/**
 * @param {'seed' | 'empty'} kind
 * @param {URL} url
 * @returns {Promise<import('../data/schema.js').Data>}
 */
async function loadDataFile(kind, url) {
  if (!cachedData[kind]) {
    const res = await fetch(url)
    if (!res.ok) throw new Error(`Failed to load ${kind} data (${res.status})`)
    const file = await res.json()
    if (file?.version !== DATA_VERSION || !isTables(file?.tables)) {
      throw new Error(`Invalid ${kind} data format or version`)
    }
    cachedData[kind] = forCurrentUser(file.tables)
  }
  return structuredClone(cachedData[kind])
}

const loadSeedData = () => loadDataFile('seed', SEED_DATA_URL)
const loadEmptyData = () => loadDataFile('empty', EMPTY_DATA_URL)

/** @returns {import('../data/schema.js').Data} */
function emptyPlaceholder() {
  return {
    users: [],
    resources: [],
    resourceRelations: [],
    tagTypes: [],
    tags: [],
    resourceTags: [],
    tagUrlRules: [],
    notes: [],
    resourceSessions: [],
  }
}

/** @returns {import('../data/schema.js').Data | null} */
function load() {
  try {
    const raw = globalThis.localStorage?.getItem(KEY)
    if (!raw) return null
    const file = JSON.parse(raw)
    return file?.version === DATA_VERSION && isTables(file.tables)
      ? forCurrentUser(file.tables)
      : null
  } catch {
    return null
  }
}

/** @param {import('../data/schema.js').Data} tables */
function save(tables) {
  try {
    /** @type {import('../data/schema.js').DataFile} */
    const file = { version: DATA_VERSION, tables }
    globalThis.localStorage?.setItem(KEY, JSON.stringify(file))
  } catch {
    // private mode or quota: keep working from memory
  }
}

const store = createStore(load() ?? emptyPlaceholder())

/** Populate the store from localStorage or, on first load, data/loookmark-seed.json. */
export async function initData() {
  const saved = load()
  if (saved) {
    store.set(saved)
    return
  }
  store.set(await loadSeedData())
}

/**
 * @param {(d: import('../data/schema.js').Data) => void} fn
 */
function mutate(fn) {
  const d = store.get()
  fn(d)
  save(d)
  store.notify()
}

const byId = (d, id) => d.resources.find((r) => r.id === id)

/** Id of the one user in the store; every row written must carry it. */
const owner = (d) => {
  const id = d.users[0]?.id
  if (!id) throw new Error('No current user')
  return id
}

function touch(r) {
  r.updatedAt = nowISO()
  return r
}

/**
 * Find the user's tag of this type by name, or create it. A tag is identified
 * by (tag type, name) like the unique key of `tags_table`; names are matched
 * case-insensitively.
 */
function ensureTag(d, raw) {
  const { name, tagTypeId } = resolveTagType(raw, d.tagTypes)
  if (!name) return null
  const k = name.toLowerCase()
  let tag = d.tags.find(
    (t) => t.tagTypeId === tagTypeId && t.name.toLowerCase() === k,
  )
  if (!tag) {
    const now = nowISO()
    tag = {
      id: `t_${uid()}`,
      name,
      tagTypeId,
      createdAt: now,
      updatedAt: now,
      userId: owner(d),
    }
    d.tags.push(tag)
  }
  return tag
}

/** Drop tags no resource or URL rule uses anymore. */
function pruneTags(d) {
  const used = new Set([
    ...d.resourceTags.map((rt) => rt.tagId),
    ...d.tagUrlRules.map((rule) => rule.tagId),
  ])
  d.tags = d.tags.filter((t) => used.has(t.id))
}

export const data = {
  get: store.get,
  subscribe: store.subscribe,

  /**
   * @param {{ url: string, title: string, tags?: string, coverUrl?: string | null }} input
   * @returns {import('../data/schema.js').Resource}
   * @throws {Error & { resource?: import('../data/schema.js').Resource }} on duplicate url
   */
  addResource({ url, title, tags = '', coverUrl = null }) {
    const normalized = normalizeUrl(url)
    if (!normalized) throw new Error('That does not look like a url')
    const dup = store.get().resources.find((r) => r.url === normalized)
    if (dup) {
      throw Object.assign(new Error('Already saved'), { resource: dup })
    }
    /** @type {import('../data/schema.js').Resource} */
    let created
    mutate((d) => {
      const now = nowISO()
      const userId = owner(d)
      created = {
        id: `r_${uid()}`,
        url: normalized,
        title: title.trim() || normalized,
        coverUrl,
        durationSeconds: null,
        publishedAt: null,
        status: 'unread',
        createdAt: now,
        updatedAt: now,
        userId,
      }
      d.resources.push(created)
      const seen = new Set()
      for (const raw of tags.split(/[,，\s]+/).filter(Boolean)) {
        const tag = ensureTag(d, raw)
        if (tag && !seen.has(tag.id)) {
          seen.add(tag.id)
          d.resourceTags.push({
            resourceId: created.id,
            tagId: tag.id,
            createdAt: now,
            userId,
          })
        }
      }
    })
    return created
  },

  /** @param {Partial<import('../data/schema.js').Resource>} patch */
  updateResource(id, patch) {
    mutate((d) => {
      const r = byId(d, id)
      if (r) Object.assign(touch(r), patch)
    })
  },

  /** @param {import('../data/schema.js').ResourceStatus} status */
  setStatus(id, status) {
    if (!STATUSES.includes(status)) return
    mutate((d) => {
      const r = byId(d, id)
      if (!r || r.status === status) return
      const now = nowISO()
      const userId = owner(d)
      const prev = r.status
      r.status = status
      r.updatedAt = now

      const active = d.resourceSessions.find(
        (s) => s.resourceId === id && s.completedAt === null,
      )
      if (status === 'in_progress') {
        if (!active) {
          d.resourceSessions.push({
            id: `s_${uid()}`,
            resourceId: id,
            startedAt: now,
            completedAt: null,
            createdAt: now,
            updatedAt: now,
            userId,
          })
        }
      } else if (status === 'completed') {
        if (active) {
          active.completedAt = now
          active.updatedAt = now
        } else {
          d.resourceSessions.push({
            id: `s_${uid()}`,
            resourceId: id,
            startedAt: now,
            completedAt: now,
            createdAt: now,
            updatedAt: now,
            userId,
          })
        }
      } else if (status === 'unread' && prev === 'in_progress' && active) {
        d.resourceSessions = d.resourceSessions.filter((s) => s.id !== active.id)
      }
    })
  },

  deleteResource(id) {
    mutate((d) => {
      d.resources = d.resources.filter((r) => r.id !== id)
      d.resourceTags = d.resourceTags.filter((rt) => rt.resourceId !== id)
      d.resourceRelations = d.resourceRelations.filter(
        (rel) => rel.resourceAId !== id && rel.resourceBId !== id,
      )
      d.notes = d.notes.filter((n) => n.resourceId !== id)
      d.resourceSessions = d.resourceSessions.filter((s) => s.resourceId !== id)
      pruneTags(d)
    })
  },

  /** @param {string} raw "#vue", "@evan" or "Video" */
  addTag(resourceId, raw) {
    mutate((d) => {
      const tag = ensureTag(d, raw)
      if (!tag) return
      if (
        !d.resourceTags.some(
          (rt) => rt.resourceId === resourceId && rt.tagId === tag.id,
        )
      ) {
        d.resourceTags.push({
          resourceId,
          tagId: tag.id,
          createdAt: nowISO(),
          userId: owner(d),
        })
        touch(byId(d, resourceId))
      }
    })
  },

  removeTag(resourceId, tagId) {
    mutate((d) => {
      d.resourceTags = d.resourceTags.filter(
        (rt) => !(rt.resourceId === resourceId && rt.tagId === tagId),
      )
      pruneTags(d)
      const r = byId(d, resourceId)
      if (r) touch(r)
    })
  },

  /** @param {{ title: string, content: string }} note */
  addNote(resourceId, note) {
    if (!note.content.trim()) return
    mutate((d) => {
      const r = byId(d, resourceId)
      if (!r) return
      const now = nowISO()
      d.notes.push({
        id: uid(),
        resourceId,
        title: note.title.trim(),
        content: note.content.trim(),
        createdAt: now,
        updatedAt: now,
        userId: owner(d),
      })
      touch(r)
    })
  },

  removeNote(resourceId, noteId) {
    mutate((d) => {
      const r = byId(d, resourceId)
      if (!r) return
      d.notes = d.notes.filter(
        (n) => !(n.id === noteId && n.resourceId === resourceId),
      )
      touch(r)
    })
  },

  /**
   * Change the title and/or the markdown content of a note.
   * @param {string} noteId
   * @param {{ title?: string, content?: string }} patch
   */
  updateNote(noteId, patch) {
    mutate((d) => {
      const note = d.notes.find((n) => n.id === noteId)
      if (!note) return
      if (patch.title !== undefined) note.title = patch.title.trim()
      if (patch.content !== undefined) note.content = patch.content
      note.updatedAt = nowISO()
      const r = byId(d, note.resourceId)
      if (r) touch(r)
    })
  },

  addRelation(a, b) {
    if (a === b) return
    const [resourceAId, resourceBId] = orderPair(a, b)
    mutate((d) => {
      const exists = d.resourceRelations.some(
        (rel) =>
          rel.resourceAId === resourceAId && rel.resourceBId === resourceBId,
      )
      if (exists) return
      d.resourceRelations.push({
        resourceAId,
        resourceBId,
        createdAt: nowISO(),
        userId: owner(d),
      })
    })
  },

  removeRelation(a, b) {
    const [resourceAId, resourceBId] = orderPair(a, b)
    mutate((d) => {
      d.resourceRelations = d.resourceRelations.filter(
        (rel) =>
          !(rel.resourceAId === resourceAId && rel.resourceBId === resourceBId),
      )
    })
  },

  /** Whole library as pretty JSON envelope, mirroring the DB tables. */
  exportData() {
    /** @type {import('../data/schema.js').DataFile} */
    const file = {
      version: DATA_VERSION,
      exportedAt: nowISO(),
      tables: store.get(),
    }
    return JSON.stringify(file, null, 2)
  },

  /**
   * Merge a JSON export into the current library. Every imported row becomes
   * the current user's, whatever user it belonged to before.
   * @returns {{ added: number, updated: number }}
   */
  importData(text) {
    const file = JSON.parse(text)
    if (file?.version !== DATA_VERSION || !isTables(file?.tables)) {
      throw new Error(
        file?.version && file.version !== DATA_VERSION
          ? `Unsupported export version (${file.version}, expected ${DATA_VERSION})`
          : 'Not a loookmark export',
      )
    }
    const incoming = file.tables
    /** @type {{ added: number, updated: number }} */
    const result = { added: 0, updated: 0 }
    mutate((d) => {
      const now = nowISO()
      const userId = owner(d)
      for (const tt of incoming.tagTypes ?? []) {
        if (!d.tagTypes.some((x) => x.id === tt.id)) {
          d.tagTypes.push({ ...tt, prefix: tt.prefix ?? '', userId })
        }
      }
      const tagIds = new Map(d.tags.map((t) => [t.id, t.id]))
      // a tag is (tag type, name), the unique key of `tags_table`
      const tagKeys = new Map(
        d.tags.map((t) => [`${t.tagTypeId} ${t.name.toLowerCase()}`, t.id]),
      )
      for (const t of incoming.tags) {
        const existing = tagKeys.get(`${t.tagTypeId} ${t.name.toLowerCase()}`)
        if (existing) {
          tagIds.set(t.id, existing)
          continue
        }
        d.tags.push({ ...t, userId })
        tagIds.set(t.id, t.id)
        tagKeys.set(`${t.tagTypeId} ${t.name.toLowerCase()}`, t.id)
      }
      for (const r of incoming.resources) {
        const nextResource = {
          ...r,
          durationSeconds: r.durationSeconds ?? null,
          publishedAt: r.publishedAt ?? null,
          userId,
        }
        const i = d.resources.findIndex((x) => x.id === r.id)
        if (i >= 0) {
          d.resources[i] = nextResource
          result.updated++
        } else {
          d.resources.push(nextResource)
          result.added++
        }
      }
      for (const rt of incoming.resourceTags ?? []) {
        const tagId = tagIds.get(rt.tagId)
        if (
          tagId &&
          !d.resourceTags.some(
            (x) => x.resourceId === rt.resourceId && x.tagId === tagId,
          )
        ) {
          d.resourceTags.push({
            resourceId: rt.resourceId,
            tagId,
            createdAt: rt.createdAt ?? now,
            userId,
          })
        }
      }
      for (const rel of incoming.resourceRelations ?? []) {
        if (rel.resourceAId === rel.resourceBId) continue
        const [resourceAId, resourceBId] = orderPair(
          rel.resourceAId,
          rel.resourceBId,
        )
        const exists = d.resourceRelations.some(
          (x) =>
            x.resourceAId === resourceAId && x.resourceBId === resourceBId,
        )
        if (!exists) {
          d.resourceRelations.push({
            resourceAId,
            resourceBId,
            createdAt: rel.createdAt ?? now,
            userId,
          })
        }
      }
      for (const rule of incoming.tagUrlRules ?? []) {
        const tagId = tagIds.get(rule.tagId)
        if (
          tagId &&
          !d.tagUrlRules.some(
            (x) => x.tagId === tagId && x.domain === rule.domain,
          )
        ) {
          d.tagUrlRules.push({
            id: rule.id ?? `tur_${uid()}`,
            tagId,
            domain: rule.domain,
            createdAt: rule.createdAt ?? now,
            updatedAt: rule.updatedAt ?? now,
            userId,
          })
        }
      }
      for (const n of incoming.notes ?? []) {
        if (!d.notes.some((x) => x.id === n.id)) {
          d.notes.push({
            ...n,
            createdAt: n.createdAt ?? now,
            updatedAt: n.updatedAt ?? n.createdAt ?? now,
            userId,
          })
        }
      }
      for (const s of incoming.resourceSessions ?? []) {
        if (!s.startedAt || d.resourceSessions.some((x) => x.id === s.id)) {
          continue
        }
        if (
          s.completedAt === null &&
          d.resourceSessions.some(
            (x) => x.resourceId === s.resourceId && x.completedAt === null,
          )
        ) {
          continue
        }
        d.resourceSessions.push({
          ...s,
          completedAt: s.completedAt ?? null,
          createdAt: s.createdAt ?? s.startedAt,
          updatedAt: s.updatedAt ?? s.completedAt ?? s.startedAt,
          userId,
        })
      }
      pruneTags(d)
    })
    return result
  },

  /** Back to the seed data from data/loookmark-seed.json. */
  async reset() {
    const seed = await loadSeedData()
    store.set(seed)
    save(seed)
  },

  /** Empty the library using data/loookmark-empty.json. */
  async clear() {
    const empty = await loadEmptyData()
    store.set(empty)
    save(empty)
  },
}
