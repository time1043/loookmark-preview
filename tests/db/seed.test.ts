import loookmarkData from '@/data/loookmark.json' with { type: 'json' }
import { resourcesTable } from '@/db/schema/resource'
import { usersTable } from '@/db/schema/user'
import { seedData } from '@/db/seed'

import { createTestDb } from './helpers'

describe('loookmark.json seed data', () => {
  it('loads users and resources cleanly', async () => {
    const { db, client } = await createTestDb()
    try {
      await seedData(db)

      const users = await db.select().from(usersTable)
      const resources = await db.select().from(resourcesTable)

      expect(users).toHaveLength(loookmarkData.users.length)
      expect(resources).toHaveLength(loookmarkData.resources.length)
    } finally {
      client.close()
    }
  })
})
