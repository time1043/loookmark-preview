import { and, eq } from 'drizzle-orm'

import { resourcesTable } from '@/db/schema/resource'
import { resourceTagsTable, tagsTable, tagTypesTable, tagUrlRulesTable } from '@/db/schema/tag'
import { usersTable } from '@/db/schema/user'
import { seedData } from '@/db/seed'

import { createTestDb } from '../helpers'

async function expectCauseMessage(promise: Promise<unknown>, pattern: RegExp) {
  await expect(promise).rejects.toSatisfy((error: unknown) => {
    const message =
      error instanceof Error && error.cause instanceof Error ? error.cause.message : ''
    return pattern.test(message)
  })
}

describe('tag_types_table', () => {
  it('defaults prefix to empty string when omitted', async () => {
    const { db, client } = await createTestDb()
    try {
      await seedData(db)

      await db.insert(tagTypesTable).values({
        id: 'tt-no-prefix',
        createdAt: '2026-12-29T00:00:00.000Z',
        updatedAt: '2026-12-29T00:00:00.000Z',
        name: 'Custom',
        userId: 'user-001',
      })

      const [inserted] = await db
        .select()
        .from(tagTypesTable)
        .where(eq(tagTypesTable.id, 'tt-no-prefix'))

      expect(inserted?.prefix).toBe('')
    } finally {
      client.close()
    }
  })

  it('rejects duplicate (user_id, name, prefix)', async () => {
    const { db, client } = await createTestDb()
    try {
      await seedData(db)

      await expectCauseMessage(
        db.insert(tagTypesTable).values({
          id: 'tt-dup-same-user',
          createdAt: '2026-12-29T00:00:00.000Z',
          updatedAt: '2026-12-29T00:00:00.000Z',
          name: 'Topic',
          prefix: '#',
          userId: 'user-001',
        }),
        /UNIQUE constraint failed: tag_types_table\.user_id, tag_types_table\.name, tag_types_table\.prefix/,
      )
    } finally {
      client.close()
    }
  })

  it('allows same name with different prefix for the same user', async () => {
    const { db, client } = await createTestDb()
    try {
      await seedData(db)

      await db.insert(tagTypesTable).values({
        id: 'tt-topic-at',
        createdAt: '2026-12-29T00:00:00.000Z',
        updatedAt: '2026-12-29T00:00:00.000Z',
        name: 'Topic',
        prefix: '@',
        userId: 'user-001',
      })

      const matches = await db
        .select()
        .from(tagTypesTable)
        .where(and(eq(tagTypesTable.userId, 'user-001'), eq(tagTypesTable.name, 'Topic')))

      expect(matches).toHaveLength(2)
    } finally {
      client.close()
    }
  })

  it('allows same (name, prefix) for different users', async () => {
    const { db, client } = await createTestDb()
    try {
      await seedData(db)

      const matches = await db
        .select()
        .from(tagTypesTable)
        .where(and(eq(tagTypesTable.name, 'Topic'), eq(tagTypesTable.prefix, '#')))

      expect(matches).toHaveLength(2)
    } finally {
      client.close()
    }
  })

  it('rejects inserting a tag type for a non-existent user', async () => {
    const { db, client } = await createTestDb()
    try {
      await seedData(db)

      await expectCauseMessage(
        db.insert(tagTypesTable).values({
          id: 'tt-missing-user',
          createdAt: '2026-12-29T00:00:00.000Z',
          updatedAt: '2026-12-29T00:00:00.000Z',
          name: 'Custom',
          prefix: '~',
          userId: 'user-999',
        }),
        /FOREIGN KEY constraint failed/,
      )
    } finally {
      client.close()
    }
  })

  it('cascades delete from users_table to tag_types_table', async () => {
    const { db, client } = await createTestDb()
    try {
      await seedData(db)

      await db.delete(usersTable).where(eq(usersTable.id, 'user-001'))

      const remaining = await db.select().from(tagTypesTable)
      expect(remaining).toHaveLength(1)
      expect(remaining[0]?.userId).toBe('user-002')
    } finally {
      client.close()
    }
  })
})

describe('tags_table', () => {
  it('rejects duplicate (user_id, tag_type_id, name)', async () => {
    const { db, client } = await createTestDb()
    try {
      await seedData(db)

      await expectCauseMessage(
        db.insert(tagsTable).values({
          id: 'tag-dup-same-user',
          createdAt: '2026-12-29T00:00:00.000Z',
          updatedAt: '2026-12-29T00:00:00.000Z',
          name: 'Vue',
          tagTypeId: 'tt-001',
          userId: 'user-001',
        }),
        /UNIQUE constraint failed: tags_table\.user_id, tags_table\.tag_type_id, tags_table\.name/,
      )
    } finally {
      client.close()
    }
  })

  it('allows same name with different tag types for the same user', async () => {
    const { db, client } = await createTestDb()
    try {
      await seedData(db)

      await db.insert(tagsTable).values({
        id: 'tag-vue-author',
        createdAt: '2026-12-29T00:00:00.000Z',
        updatedAt: '2026-12-29T00:00:00.000Z',
        name: 'Vue',
        tagTypeId: 'tt-002',
        userId: 'user-001',
      })

      const matches = await db
        .select()
        .from(tagsTable)
        .where(and(eq(tagsTable.userId, 'user-001'), eq(tagsTable.name, 'Vue')))

      expect(matches).toHaveLength(2)
    } finally {
      client.close()
    }
  })

  it('allows the same name for different users', async () => {
    const { db, client } = await createTestDb()
    try {
      await seedData(db)

      const matches = await db.select().from(tagsTable).where(eq(tagsTable.name, 'Backend'))

      expect(matches).toHaveLength(2)
    } finally {
      client.close()
    }
  })

  it('rejects inserting a tag for a non-existent user', async () => {
    const { db, client } = await createTestDb()
    try {
      await seedData(db)

      await expectCauseMessage(
        db.insert(tagsTable).values({
          id: 'tag-missing-user',
          createdAt: '2026-12-29T00:00:00.000Z',
          updatedAt: '2026-12-29T00:00:00.000Z',
          name: 'Rust',
          tagTypeId: 'tt-001',
          userId: 'user-999',
        }),
        /FOREIGN KEY constraint failed/,
      )
    } finally {
      client.close()
    }
  })

  it('rejects inserting a tag for a non-existent tag type', async () => {
    const { db, client } = await createTestDb()
    try {
      await seedData(db)

      await expectCauseMessage(
        db.insert(tagsTable).values({
          id: 'tag-missing-type',
          createdAt: '2026-12-29T00:00:00.000Z',
          updatedAt: '2026-12-29T00:00:00.000Z',
          name: 'Rust',
          tagTypeId: 'tt-999',
          userId: 'user-001',
        }),
        /FOREIGN KEY constraint failed/,
      )
    } finally {
      client.close()
    }
  })

  it('rejects inserting a tag referencing another user tag type', async () => {
    const { db, client } = await createTestDb()
    try {
      await seedData(db)

      await expectCauseMessage(
        db.insert(tagsTable).values({
          id: 'tag-cross-user-type',
          createdAt: '2026-12-29T00:00:00.000Z',
          updatedAt: '2026-12-29T00:00:00.000Z',
          name: 'Rust',
          tagTypeId: 'tt-005',
          userId: 'user-001',
        }),
        /FOREIGN KEY constraint failed/,
      )
    } finally {
      client.close()
    }
  })

  it('cascades delete from users_table to tags_table', async () => {
    const { db, client } = await createTestDb()
    try {
      await seedData(db)

      await db.delete(usersTable).where(eq(usersTable.id, 'user-001'))

      const remaining = await db.select().from(tagsTable)
      expect(remaining).toHaveLength(1)
      expect(remaining[0]?.userId).toBe('user-002')
    } finally {
      client.close()
    }
  })

  it('cascades delete from tag_types_table to tags_table and resource_tags_table', async () => {
    const { db, client } = await createTestDb()
    try {
      await seedData(db)

      // Delete tt-002 (Author): removes tag-003 (Anthony Fu) and its 2 resource_tags
      await db.delete(tagTypesTable).where(eq(tagTypesTable.id, 'tt-002'))

      expect(await db.select().from(tagsTable)).toHaveLength(4)
      expect(await db.select().from(resourceTagsTable)).toHaveLength(7)
    } finally {
      client.close()
    }
  })
})

describe('resource_tags_table', () => {
  it('rejects duplicate (resource_id, tag_id)', async () => {
    const { db, client } = await createTestDb()
    try {
      await seedData(db)

      await expectCauseMessage(
        db.insert(resourceTagsTable).values({
          createdAt: '2026-12-29T00:00:00.000Z',
          resourceId: 'resource-001',
          tagId: 'tag-002',
          userId: 'user-001',
        }),
        /UNIQUE constraint failed: resource_tags_table\.resource_id, resource_tags_table\.tag_id/,
      )
    } finally {
      client.close()
    }
  })

  it('rejects referencing a missing resource', async () => {
    const { db, client } = await createTestDb()
    try {
      await seedData(db)

      await expectCauseMessage(
        db.insert(resourceTagsTable).values({
          createdAt: '2026-12-29T00:00:00.000Z',
          resourceId: 'resource-999',
          tagId: 'tag-001',
          userId: 'user-001',
        }),
        /FOREIGN KEY constraint failed/,
      )
    } finally {
      client.close()
    }
  })

  it('rejects referencing a missing tag', async () => {
    const { db, client } = await createTestDb()
    try {
      await seedData(db)

      await expectCauseMessage(
        db.insert(resourceTagsTable).values({
          createdAt: '2026-12-29T00:00:00.000Z',
          resourceId: 'resource-001',
          tagId: 'tag-999',
          userId: 'user-001',
        }),
        /FOREIGN KEY constraint failed/,
      )
    } finally {
      client.close()
    }
  })

  it('rejects binding a resource and tag belonging to different users', async () => {
    const { db, client } = await createTestDb()
    try {
      await seedData(db)

      await expectCauseMessage(
        db.insert(resourceTagsTable).values({
          createdAt: '2026-12-29T00:00:00.000Z',
          resourceId: 'resource-001',
          tagId: 'tag-005',
          userId: 'user-001',
        }),
        /FOREIGN KEY constraint failed/,
      )
    } finally {
      client.close()
    }
  })

  it('cascades delete when a resource is deleted', async () => {
    const { db, client } = await createTestDb()
    try {
      await seedData(db)

      // Delete resource-002: removes (resource-002, tag-001), (resource-002, tag-002)
      await db.delete(resourcesTable).where(eq(resourcesTable.id, 'resource-002'))

      const remaining = await db.select().from(resourceTagsTable)
      expect(remaining).toHaveLength(7)
    } finally {
      client.close()
    }
  })

  it('cascades delete when a tag is deleted', async () => {
    const { db, client } = await createTestDb()
    try {
      await seedData(db)

      // Delete tag-003: removes (resource-001, tag-003), (resource-008, tag-003)
      await db.delete(tagsTable).where(eq(tagsTable.id, 'tag-003'))

      const remaining = await db.select().from(resourceTagsTable)
      expect(remaining).toHaveLength(7)
    } finally {
      client.close()
    }
  })
})

describe('tag_url_rules_table', () => {
  it('rejects duplicate (tag_id, domain)', async () => {
    const { db, client } = await createTestDb()
    try {
      await seedData(db)

      await expectCauseMessage(
        db.insert(tagUrlRulesTable).values({
          id: 'tur-dup',
          createdAt: '2026-12-29T00:00:00.000Z',
          updatedAt: '2026-12-29T00:00:00.000Z',
          tagId: 'tag-001',
          domain: 'vuejs.org',
          userId: 'user-001',
        }),
        /UNIQUE constraint failed: tag_url_rules_table\.tag_id, tag_url_rules_table\.domain/,
      )
    } finally {
      client.close()
    }
  })

  it('allows the same domain to match multiple tags', async () => {
    const { db, client } = await createTestDb()
    try {
      await seedData(db)

      const matches = await db
        .select()
        .from(tagUrlRulesTable)
        .where(eq(tagUrlRulesTable.domain, 'vuejs.org'))

      expect(matches).toHaveLength(2)
    } finally {
      client.close()
    }
  })

  it('rejects inserting a rule for a non-existent tag', async () => {
    const { db, client } = await createTestDb()
    try {
      await seedData(db)

      await expectCauseMessage(
        db.insert(tagUrlRulesTable).values({
          id: 'tur-missing-tag',
          createdAt: '2026-12-29T00:00:00.000Z',
          updatedAt: '2026-12-29T00:00:00.000Z',
          tagId: 'tag-999',
          domain: 'example.com',
          userId: 'user-001',
        }),
        /FOREIGN KEY constraint failed/,
      )
    } finally {
      client.close()
    }
  })

  it('rejects inserting a rule referencing another user tag', async () => {
    const { db, client } = await createTestDb()
    try {
      await seedData(db)

      await expectCauseMessage(
        db.insert(tagUrlRulesTable).values({
          id: 'tur-cross-user-tag',
          createdAt: '2026-12-29T00:00:00.000Z',
          updatedAt: '2026-12-29T00:00:00.000Z',
          tagId: 'tag-005',
          domain: 'example.com',
          userId: 'user-001',
        }),
        /FOREIGN KEY constraint failed/,
      )
    } finally {
      client.close()
    }
  })

  it('cascades delete from tags_table to tag_url_rules_table', async () => {
    const { db, client } = await createTestDb()
    try {
      await seedData(db)

      // Delete tag-002 (TypeScript): removes tur-002 and tur-006
      await db.delete(tagsTable).where(eq(tagsTable.id, 'tag-002'))

      const remaining = await db.select().from(tagUrlRulesTable)
      expect(remaining).toHaveLength(4)
    } finally {
      client.close()
    }
  })

  it('cascades delete from tag_types_table through tags_table', async () => {
    const { db, client } = await createTestDb()
    try {
      await seedData(db)

      // Delete tt-002 (Author): removes tag-003 (Anthony Fu) and tur-003
      await db.delete(tagTypesTable).where(eq(tagTypesTable.id, 'tt-002'))

      const remaining = await db.select().from(tagUrlRulesTable)
      expect(remaining).toHaveLength(5)
    } finally {
      client.close()
    }
  })
})
