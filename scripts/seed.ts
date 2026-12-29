import { reset, seed } from 'drizzle-seed'

import { db } from '@/db/db'
import { usersTable } from '@/db/schema/user'

async function main() {
  await reset(db, { usersTable })

  await seed(db, { usersTable })
}

main()
