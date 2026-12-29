import { eq } from 'drizzle-orm'

import { resourcesTable } from '@/db/schema/resource'
import { seedData } from '@/db/seed'

import { createTestDb } from '../helpers'

describe('resources_table', () => {
  it('defaults status to unread when omitted', async () => {
    const { db, client } = await createTestDb()
    try {
      await db.insert(resourcesTable).values({
        id: 'resource-new',
        createdAt: '2026-12-29T00:00:00.000Z',
        updatedAt: '2026-12-29T00:00:00.000Z',
        url: 'https://example.com/default-status',
        title: 'Default Status',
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

  it('rejects duplicate url', async () => {
    const { db, client } = await createTestDb()
    try {
      await seedData(db)

      await expect(
        db.insert(resourcesTable).values({
          id: 'resource-dup',
          createdAt: '2026-12-29T00:00:00.000Z',
          updatedAt: '2026-12-29T00:00:00.000Z',
          url: 'https://antfu.me/',
          title: 'Duplicate URL',
        }),
      ).rejects.toThrow()
    } finally {
      client.close()
    }
  })
})
