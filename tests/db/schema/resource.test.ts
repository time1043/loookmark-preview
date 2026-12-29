import { eq } from 'drizzle-orm'

import loookmarkData from '@/data/loookmark.json' with { type: 'json' }
import { resourcesTable } from '@/db/schema/resource'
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
