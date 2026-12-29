import { reset, seed } from 'drizzle-seed'

import { db } from '@/db/db'
import { usersTable } from '@/db/schema'

async function main() {
  await reset(db, { usersTable })

  await seed(db, { usersTable })
}

main()
