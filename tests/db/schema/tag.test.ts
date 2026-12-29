import { eq } from 'drizzle-orm'

import { resourcesTable } from '@/db/schema/resource'
import { resourceTagsTable, tagsTable } from '@/db/schema/tag'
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

describe('tags_table', () => {
  it('rejects duplicate name for the same user', async () => {
    const { db, client } = await createTestDb()
    try {
      await seedData(db)

      await expectCauseMessage(
        db.insert(tagsTable).values({
          id: 'tag-dup-same-user',
          createdAt: '2026-12-29T00:00:00.000Z',
          updatedAt: '2026-12-29T00:00:00.000Z',
          name: 'Vue',
          userId: 'user-001',
        }),
        /UNIQUE constraint failed: tags_table\.user_id, tags_table\.name/,
      )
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
          userId: 'user-999',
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
