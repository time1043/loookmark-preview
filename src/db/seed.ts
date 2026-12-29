import type { LibSQLDatabase } from 'drizzle-orm/libsql'

import loookmarkData from '@/data/loookmark.json' with { type: 'json' }

import { resourcesTable } from './schema/resource'
import { usersTable } from './schema/user'

export async function seedData(db: LibSQLDatabase) {
  const { users, resources } = loookmarkData

  await db.insert(usersTable).values(users)

  await db.insert(resourcesTable).values(
    resources.map((resource) => ({
      ...resource,
      status: resource.status as typeof resourcesTable.$inferInsert.status,
    })),
  )
}
