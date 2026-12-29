import loookmarkData from '@/data/loookmark.json' with { type: 'json' }
import { resourcesTable } from '@/db/schema/resource'
import { seedData } from '@/db/seed'

import { createTestDb } from './helpers'

describe('loookmark.json seed data', () => {
  it('loads resources cleanly', async () => {
    const { db, client } = await createTestDb()
    try {
      await seedData(db)

      const resources = await db.select().from(resourcesTable)
      expect(resources).toHaveLength(loookmarkData.resources.length)
    } finally {
      client.close()
    }
  })
})
