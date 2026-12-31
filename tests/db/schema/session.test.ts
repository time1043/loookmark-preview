import { eq } from 'drizzle-orm'

import { resourcesTable } from '@/db/schema/resource'
import { resourceSessionsTable } from '@/db/schema/session'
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

describe('resource_sessions_table', () => {
  it('allows multiple sessions for the same resource', async () => {
    const { db, client } = await createTestDb()
    try {
      await seedData(db)

      const matches = await db
        .select()
        .from(resourceSessionsTable)
        .where(eq(resourceSessionsTable.resourceId, 'resource-001'))

      expect(matches).toHaveLength(2)
    } finally {
      client.close()
    }
  })

  it('allows null completedAt when startedAt is provided', async () => {
    const { db, client } = await createTestDb()
    try {
      await seedData(db)

      await db.insert(resourceSessionsTable).values({
        id: 'session-in-progress',
        createdAt: '2026-12-29T00:00:00.000Z',
        updatedAt: '2026-12-29T00:00:00.000Z',
        startedAt: '2026-12-29T10:00:00.000Z',
        resourceId: 'resource-003',
        userId: 'user-001',
      })

      const [inserted] = await db
        .select()
        .from(resourceSessionsTable)
        .where(eq(resourceSessionsTable.id, 'session-in-progress'))

      expect(inserted?.startedAt).toBe('2026-12-29T10:00:00.000Z')
      expect(inserted?.completedAt).toBeNull()
    } finally {
      client.close()
    }
  })

  it('rejects a second active session for the same resource', async () => {
    const { db, client } = await createTestDb()
    try {
      await seedData(db)

      // resource-002 already has active session-003 (completedAt: null)
      await expectCauseMessage(
        db.insert(resourceSessionsTable).values({
          id: 'session-second-active',
          createdAt: '2026-12-29T00:00:00.000Z',
          updatedAt: '2026-12-29T00:00:00.000Z',
          startedAt: '2026-12-29T10:00:00.000Z',
          resourceId: 'resource-002',
          userId: 'user-001',
        }),
        /UNIQUE constraint failed: resource_sessions_table\.resource_id/,
      )
    } finally {
      client.close()
    }
  })

  it('allows multiple completed sessions and a new active session for the same resource', async () => {
    const { db, client } = await createTestDb()
    try {
      await seedData(db)

      // resource-001 already has two completed sessions (session-001, session-002)
      await db.insert(resourceSessionsTable).values({
        id: 'session-round-3',
        createdAt: '2026-12-29T00:00:00.000Z',
        updatedAt: '2026-12-29T00:00:00.000Z',
        startedAt: '2026-12-29T10:00:00.000Z',
        resourceId: 'resource-001',
        userId: 'user-001',
      })

      const matches = await db
        .select()
        .from(resourceSessionsTable)
        .where(eq(resourceSessionsTable.resourceId, 'resource-001'))

      expect(matches).toHaveLength(3)
    } finally {
      client.close()
    }
  })

  it('rejects null startedAt', async () => {
    const { db, client } = await createTestDb()
    try {
      await seedData(db)

      await expectCauseMessage(
        db.insert(resourceSessionsTable).values({
          id: 'session-null-started-at',
          createdAt: '2026-12-29T00:00:00.000Z',
          updatedAt: '2026-12-29T00:00:00.000Z',
          startedAt: null as unknown as string,
          resourceId: 'resource-003',
          userId: 'user-001',
        }),
        /NOT NULL constraint failed: resource_sessions_table\.started_at/,
      )
    } finally {
      client.close()
    }
  })

  it('rejects completedAt earlier than startedAt', async () => {
    const { db, client } = await createTestDb()
    try {
      await seedData(db)

      await expectCauseMessage(
        db.insert(resourceSessionsTable).values({
          id: 'session-invalid-range',
          createdAt: '2026-12-29T00:00:00.000Z',
          updatedAt: '2026-12-29T00:00:00.000Z',
          startedAt: '2026-12-29T12:00:00.000Z',
          completedAt: '2026-12-29T11:00:00.000Z',
          resourceId: 'resource-003',
          userId: 'user-001',
        }),
        /CHECK constraint failed: resource_sessions_valid_time_range/,
      )
    } finally {
      client.close()
    }
  })

  it('allows completedAt equal to startedAt', async () => {
    const { db, client } = await createTestDb()
    try {
      await seedData(db)

      await db.insert(resourceSessionsTable).values({
        id: 'session-instant',
        createdAt: '2026-12-29T00:00:00.000Z',
        updatedAt: '2026-12-29T00:00:00.000Z',
        startedAt: '2026-12-29T12:00:00.000Z',
        completedAt: '2026-12-29T12:00:00.000Z',
        resourceId: 'resource-003',
        userId: 'user-001',
      })

      const [inserted] = await db
        .select()
        .from(resourceSessionsTable)
        .where(eq(resourceSessionsTable.id, 'session-instant'))

      expect(inserted?.startedAt).toBe(inserted?.completedAt)
    } finally {
      client.close()
    }
  })

  it('rejects inserting a session for a non-existent resource', async () => {
    const { db, client } = await createTestDb()
    try {
      await seedData(db)

      await expectCauseMessage(
        db.insert(resourceSessionsTable).values({
          id: 'session-missing-resource',
          createdAt: '2026-12-29T00:00:00.000Z',
          updatedAt: '2026-12-29T00:00:00.000Z',
          startedAt: '2026-12-29T10:00:00.000Z',
          resourceId: 'resource-999',
          userId: 'user-001',
        }),
        /FOREIGN KEY constraint failed/,
      )
    } finally {
      client.close()
    }
  })

  it('rejects inserting a session referencing another user resource', async () => {
    const { db, client } = await createTestDb()
    try {
      await seedData(db)

      await expectCauseMessage(
        db.insert(resourceSessionsTable).values({
          id: 'session-cross-user-resource',
          createdAt: '2026-12-29T00:00:00.000Z',
          updatedAt: '2026-12-29T00:00:00.000Z',
          startedAt: '2026-12-29T10:00:00.000Z',
          resourceId: 'resource-005',
          userId: 'user-001',
        }),
        /FOREIGN KEY constraint failed/,
      )
    } finally {
      client.close()
    }
  })

  it('cascades delete from resources_table to resource_sessions_table', async () => {
    const { db, client } = await createTestDb()
    try {
      await seedData(db)

      // Delete resource-001: removes session-001 and session-002
      await db.delete(resourcesTable).where(eq(resourcesTable.id, 'resource-001'))

      const remaining = await db.select().from(resourceSessionsTable)
      expect(remaining).toHaveLength(2)
    } finally {
      client.close()
    }
  })

  it('cascades delete from users_table through resources_table', async () => {
    const { db, client } = await createTestDb()
    try {
      await seedData(db)

      await db.delete(usersTable).where(eq(usersTable.id, 'user-001'))

      const remaining = await db.select().from(resourceSessionsTable)
      expect(remaining).toHaveLength(1)
      expect(remaining[0]?.id).toBe('session-004')
    } finally {
      client.close()
    }
  })
})
