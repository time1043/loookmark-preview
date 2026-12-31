import type { LibSQLDatabase } from 'drizzle-orm/libsql'

import loookmarkData from '@/data/loookmark.json' with { type: 'json' }

import { notesTable } from './schema/note'
import { resourceRelationsTable, resourcesTable } from './schema/resource'
import { resourceSessionsTable } from './schema/session'
import { resourceTagsTable, tagsTable, tagTypesTable, tagUrlRulesTable } from './schema/tag'
import { usersTable } from './schema/user'

export async function seedData(db: LibSQLDatabase) {
  const {
    users,
    resources,
    resourceRelations,
    tagTypes,
    tags,
    resourceTags,
    tagUrlRules,
    notes,
    resourceSessions,
  } = loookmarkData

  await db.insert(usersTable).values(users)

  await db.insert(resourcesTable).values(
    resources.map((resource) => ({
      ...resource,
      status: resource.status as typeof resourcesTable.$inferInsert.status,
    })),
  )
  await db.insert(resourceRelationsTable).values(resourceRelations)

  await db.insert(tagTypesTable).values(tagTypes)
  await db.insert(tagsTable).values(tags)
  await db.insert(resourceTagsTable).values(resourceTags)
  await db.insert(tagUrlRulesTable).values(tagUrlRules)

  await db.insert(notesTable).values(notes)
  await db.insert(resourceSessionsTable).values(resourceSessions)
}
