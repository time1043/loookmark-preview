import { reset } from 'drizzle-seed'

import { db } from '@/db/db'
import { notesTable } from '@/db/schema/note'
import { resourceRelationsTable, resourcesTable } from '@/db/schema/resource'
import { resourceSessionsTable } from '@/db/schema/session'
import { resourceTagsTable, tagsTable, tagTypesTable, tagUrlRulesTable } from '@/db/schema/tag'
import { usersTable } from '@/db/schema/user'
import { seedData } from '@/db/seed'

async function main() {
  await reset(db, {
    usersTable,
    resourcesTable,
    resourceRelationsTable,
    tagTypesTable,
    tagsTable,
    resourceTagsTable,
    tagUrlRulesTable,
    notesTable,
    resourceSessionsTable,
  })

  await seedData(db)
}

main()
