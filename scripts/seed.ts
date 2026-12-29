import { reset } from 'drizzle-seed'

import { db } from '@/db/db'
import { resourceRelationsTable, resourcesTable } from '@/db/schema/resource'
import { resourceTagsTable, tagsTable } from '@/db/schema/tag'
import { usersTable } from '@/db/schema/user'
import { seedData } from '@/db/seed'

async function main() {
  await reset(db, {
    usersTable,
    resourcesTable,
    resourceRelationsTable,
    tagsTable,
    resourceTagsTable,
  })

  await seedData(db)
}

main()
