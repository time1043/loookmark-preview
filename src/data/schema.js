/**
 * Data model of loookmark.
 *
 * The JSDoc types below mirror the target database schema (Supabase) one-to-one,
 * so the localStorage store of this prototype can later be swapped for real
 * tables without reshaping anything.
 */

/**
 * @typedef {'unread' | 'in_progress' | 'completed' | 'archived'} ResourceStatus
 */

/**
 * A reflection attached to a resource.
 * @typedef {Object} Note
 * @property {string} id needed to delete a note, the DB table would have it too
 * @property {string} title
 * @property {string} content
 * @property {string} createdAt ISO date string
 */

/**
 * @typedef {Object} Resource
 * @property {string} id PK
 * @property {string} url unique
 * @property {string} title
 * @property {string | null} coverUrl
 * @property {number | null} durationSeconds
 * @property {ResourceStatus} status
 * @property {Note[]} reflections embedded in the prototype, a `notes` table in the DB
 * @property {string | null} completedAt set when status becomes `completed`, powers 回顾
 * @property {string} createdAt ISO date string
 * @property {string} updatedAt ISO date string
 */

/**
 * @typedef {Object} TagType
 * @property {string} id
 * @property {string} name
 * @property {string} prefix
 * @property {string} createdAt
 * @property {string} updatedAt
 */

/**
 * @typedef {Object} Tag
 * @property {string} id
 * @property {string} name unique
 * @property {string} tagTypeId FK to TagType.id
 * @property {string} createdAt
 * @property {string} updatedAt
 */

/**
 * @typedef {Object} ResourceTag
 * @property {string} resourceId
 * @property {string} tagId
 * @property {string} createdAt ISO date string
 */

/**
 * Undirected link between two resources (ordered pair: resourceAId < resourceBId).
 * @typedef {Object} ResourceRelation
 * @property {string} resourceAId
 * @property {string} resourceBId
 * @property {string} createdAt
 */

/**
 * Table collections mirroring the database schema one-to-one.
 * @typedef {Object} Data
 * @property {Resource[]} resources
 * @property {Tag[]} tags
 * @property {TagType[]} tagTypes
 * @property {ResourceTag[]} resourceTags
 * @property {ResourceRelation[]} resourceRelations
 */

/**
 * Serialized JSON envelope (used by data/loookmark.json, localStorage, and exports).
 * @typedef {Object} DataFile
 * @property {string} version SemVer string (e.g. "0.0.3")
 * @property {string} [exportedAt] ISO date string, added on export
 * @property {Data} tables
 */

/** @type {ResourceStatus[]} */
export const STATUSES = ['unread', 'in_progress', 'completed', 'archived']

/**
 * @type {Record<ResourceStatus, { label: string, short: string }>}
 */
export const STATUS_META = {
  unread: { label: 'Unread', short: 'Unread' },
  in_progress: { label: 'In progress', short: 'Doing' },
  completed: { label: 'Completed', short: 'Done' },
  archived: { label: 'Archived', short: 'Archived' },
}

/**
 * Fixed vocabulary of tag types. `prefix` is the typing shortcut
 * used in seed data and in the quick save input.
 * @type {{ id: string, name: string, prefix: '#' | '@' | '', hint: string }[]}
 */
export const TAG_TYPES = [
  { id: 'topic', name: 'Topic', prefix: '#', hint: 'what it is about' },
  { id: 'people', name: 'People', prefix: '@', hint: 'who made it' },
  {
    id: 'format',
    name: 'Format',
    prefix: '',
    hint: 'video · post · article · repo',
  },
  {
    id: 'source',
    name: 'Source',
    prefix: '',
    hint: 'bilibili · youtube · x · github',
  },
]
