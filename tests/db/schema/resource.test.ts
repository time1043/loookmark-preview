import { eq } from 'drizzle-orm'

import loookmarkData from '@/data/loookmark.json' with { type: 'json' }
import { resourceRelationsTable, resourcesTable } from '@/db/schema/resource'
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

describe('resources_table', () => {
  it('defaults status to unread when omitted', async () => {
    const { db, client } = await createTestDb()
    try {
      await db.insert(usersTable).values(loookmarkData.users[0]!)
      await db.insert(resourcesTable).values({
        id: 'resource-new',
        createdAt: '2026-12-29T00:00:00.000Z',
        updatedAt: '2026-12-29T00:00:00.000Z',
        url: 'https://example.com/default-status',
        title: 'Default Status',
        userId: 'user-001',
      })

      const [inserted] = await db
        .select()
        .from(resourcesTable)
        .where(eq(resourcesTable.id, 'resource-new'))

      expect(inserted?.status).toBe('unread')
      expect(inserted?.coverUrl).toBeNull()
      expect(inserted?.durationSeconds).toBeNull()
    } finally {
      client.close()
    }
  })

  it('accepts a positive duration_seconds value', async () => {
    const { db, client } = await createTestDb()
    try {
      await db.insert(usersTable).values(loookmarkData.users[0]!)
      await db.insert(resourcesTable).values({
        id: 'resource-with-duration',
        createdAt: '2026-12-29T00:00:00.000Z',
        updatedAt: '2026-12-29T00:00:00.000Z',
        url: 'https://example.com/with-duration',
        title: 'With Duration',
        durationSeconds: 14430,
        userId: 'user-001',
      })

      const [inserted] = await db
        .select()
        .from(resourcesTable)
        .where(eq(resourcesTable.id, 'resource-with-duration'))

      expect(inserted?.durationSeconds).toBe(14430)
    } finally {
      client.close()
    }
  })

  it('rejects non-positive duration_seconds values', async () => {
    const { db, client } = await createTestDb()
    try {
      await db.insert(usersTable).values(loookmarkData.users[0]!)

      await expectCauseMessage(
        db.insert(resourcesTable).values({
          id: 'resource-zero-duration',
          createdAt: '2026-12-29T00:00:00.000Z',
          updatedAt: '2026-12-29T00:00:00.000Z',
          url: 'https://example.com/zero-duration',
          title: 'Zero Duration',
          durationSeconds: 0,
          userId: 'user-001',
        }),
        /CHECK constraint failed: resources_valid_duration/,
      )

      await expectCauseMessage(
        db.insert(resourcesTable).values({
          id: 'resource-negative-duration',
          createdAt: '2026-12-29T00:00:00.000Z',
          updatedAt: '2026-12-29T00:00:00.000Z',
          url: 'https://example.com/negative-duration',
          title: 'Negative Duration',
          durationSeconds: -1,
          userId: 'user-001',
        }),
        /CHECK constraint failed: resources_valid_duration/,
      )
    } finally {
      client.close()
    }
  })

  it('rejects invalid status values', async () => {
    const { db, client } = await createTestDb()
    try {
      await db.insert(usersTable).values(loookmarkData.users[0]!)

      await expectCauseMessage(
        db.insert(resourcesTable).values({
          id: 'resource-invalid-status',
          createdAt: '2026-12-29T00:00:00.000Z',
          updatedAt: '2026-12-29T00:00:00.000Z',
          url: 'https://example.com/invalid-status',
          title: 'Invalid Status',
          status: 'invalid' as typeof resourcesTable.$inferInsert.status,
          userId: 'user-001',
        }),
        /CHECK constraint failed: resources_valid_status/,
      )
    } finally {
      client.close()
    }
  })

  it('rejects duplicate url for the same user', async () => {
    const { db, client } = await createTestDb()
    try {
      await seedData(db)

      await expectCauseMessage(
        db.insert(resourcesTable).values({
          id: 'resource-dup-same-user',
          createdAt: '2026-12-29T00:00:00.000Z',
          updatedAt: '2026-12-29T00:00:00.000Z',
          url: 'https://antfu.me/',
          title: 'Duplicate URL',
          userId: 'user-001',
        }),
        /UNIQUE constraint failed: resources_table\.user_id, resources_table\.url/,
      )
    } finally {
      client.close()
    }
  })

  it('allows the same url for different users', async () => {
    const { db, client } = await createTestDb()
    try {
      await seedData(db)

      await db.insert(resourcesTable).values({
        id: 'resource-same-url-other-user',
        createdAt: '2026-12-29T00:00:00.000Z',
        updatedAt: '2026-12-29T00:00:00.000Z',
        url: 'https://antfu.me/',
        title: 'Same URL Other User',
        userId: 'user-002',
      })

      const matches = await db
        .select()
        .from(resourcesTable)
        .where(eq(resourcesTable.url, 'https://antfu.me/'))

      expect(matches).toHaveLength(2)
    } finally {
      client.close()
    }
  })

  it('rejects inserting a resource for a non-existent user', async () => {
    const { db, client } = await createTestDb()
    try {
      await seedData(db)

      await expectCauseMessage(
        db.insert(resourcesTable).values({
          id: 'resource-missing-user',
          createdAt: '2026-12-29T00:00:00.000Z',
          updatedAt: '2026-12-29T00:00:00.000Z',
          url: 'https://example.com/missing-user',
          title: 'Missing User',
          userId: 'user-999',
        }),
        /FOREIGN KEY constraint failed/,
      )
    } finally {
      client.close()
    }
  })

  it('cascades delete from users_table to resources_table', async () => {
    const { db, client } = await createTestDb()
    try {
      await seedData(db)

      await db.delete(usersTable).where(eq(usersTable.id, 'user-001'))

      const remaining = await db.select().from(resourcesTable)
      expect(remaining).toHaveLength(1)
      expect(remaining[0]?.userId).toBe('user-002')
    } finally {
      client.close()
    }
  })
})

describe('resource_relations_table', () => {
  it('rejects reversed pair (B, A)', async () => {
    const { db, client } = await createTestDb()
    try {
      await seedData(db)

      await expectCauseMessage(
        db.insert(resourceRelationsTable).values({
          createdAt: '2026-12-29T00:00:00.000Z',
          resourceAId: 'resource-007',
          resourceBId: 'resource-001',
          userId: 'user-001',
        }),
        /CHECK constraint failed: resource_relations_ordered_pair/,
      )
    } finally {
      client.close()
    }
  })

  it('rejects self-reference (A, A)', async () => {
    const { db, client } = await createTestDb()
    try {
      await seedData(db)

      await expectCauseMessage(
        db.insert(resourceRelationsTable).values({
          createdAt: '2026-12-29T00:00:00.000Z',
          resourceAId: 'resource-001',
          resourceBId: 'resource-001',
          userId: 'user-001',
        }),
        /CHECK constraint failed: resource_relations_ordered_pair/,
      )
    } finally {
      client.close()
    }
  })

  it('rejects duplicate pair (A, B)', async () => {
    const { db, client } = await createTestDb()
    try {
      await seedData(db)

      await expectCauseMessage(
        db.insert(resourceRelationsTable).values({
          createdAt: '2026-12-29T00:00:00.000Z',
          resourceAId: 'resource-001',
          resourceBId: 'resource-007',
          userId: 'user-001',
        }),
        /UNIQUE constraint failed: resource_relations_table\.resource_a_id, resource_relations_table\.resource_b_id/,
      )
    } finally {
      client.close()
    }
  })

  it('rejects relations referencing a missing resource', async () => {
    const { db, client } = await createTestDb()
    try {
      await seedData(db)

      await expectCauseMessage(
        db.insert(resourceRelationsTable).values({
          createdAt: '2026-12-29T00:00:00.000Z',
          resourceAId: 'resource-001',
          resourceBId: 'resource-999',
          userId: 'user-001',
        }),
        /FOREIGN KEY constraint failed/,
      )
    } finally {
      client.close()
    }
  })

  it('rejects relating resources belonging to different users', async () => {
    const { db, client } = await createTestDb()
    try {
      await seedData(db)

      await expectCauseMessage(
        db.insert(resourceRelationsTable).values({
          createdAt: '2026-12-29T00:00:00.000Z',
          resourceAId: 'resource-001',
          resourceBId: 'resource-005',
          userId: 'user-001',
        }),
        /FOREIGN KEY constraint failed/,
      )
    } finally {
      client.close()
    }
  })

  it('cascades delete when either endpoint resource is deleted', async () => {
    const { db, client } = await createTestDb()
    try {
      await seedData(db)

      // Delete resource-007: removes (001, 007), (002, 007)
      await db.delete(resourcesTable).where(eq(resourcesTable.id, 'resource-007'))
      expect(await db.select().from(resourceRelationsTable)).toHaveLength(2)

      // Delete resource-001: removes (001, 008)
      await db.delete(resourcesTable).where(eq(resourcesTable.id, 'resource-001'))
      const remaining = await db.select().from(resourceRelationsTable)
      expect(remaining).toHaveLength(1)
      expect(remaining[0]).toMatchObject({
        resourceAId: 'resource-003',
        resourceBId: 'resource-004',
      })
    } finally {
      client.close()
    }
  })
})
