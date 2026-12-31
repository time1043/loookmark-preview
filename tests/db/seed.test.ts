import loookmarkData from '@/data/loookmark.json' with { type: 'json' }
import { notesTable } from '@/db/schema/note'
import { resourceRelationsTable, resourcesTable } from '@/db/schema/resource'
import { resourceSessionsTable } from '@/db/schema/session'
import { resourceTagsTable, tagsTable, tagTypesTable, tagUrlRulesTable } from '@/db/schema/tag'
import { usersTable } from '@/db/schema/user'
import { seedData } from '@/db/seed'

import { createTestDb } from './helpers'

describe('loookmark.json seed data', () => {
  it('loads all tables from loookmark.json cleanly', async () => {
    const { db, client } = await createTestDb()
    try {
      await seedData(db)

      const users = await db.select().from(usersTable)
      const resources = await db.select().from(resourcesTable)
      const relations = await db.select().from(resourceRelationsTable)
      const tagTypes = await db.select().from(tagTypesTable)
      const tags = await db.select().from(tagsTable)
      const resourceTags = await db.select().from(resourceTagsTable)
      const tagUrlRules = await db.select().from(tagUrlRulesTable)
      const notes = await db.select().from(notesTable)
      const resourceSessions = await db.select().from(resourceSessionsTable)

      expect(users).toHaveLength(loookmarkData.users.length)
      expect(resources).toHaveLength(loookmarkData.resources.length)
      expect(relations).toHaveLength(loookmarkData.resourceRelations.length)
      expect(tagTypes).toHaveLength(loookmarkData.tagTypes.length)
      expect(tags).toHaveLength(loookmarkData.tags.length)
      expect(resourceTags).toHaveLength(loookmarkData.resourceTags.length)
      expect(tagUrlRules).toHaveLength(loookmarkData.tagUrlRules.length)
      expect(notes).toHaveLength(loookmarkData.notes.length)
      expect(resourceSessions).toHaveLength(loookmarkData.resourceSessions.length)
    } finally {
      client.close()
    }
  })
})
