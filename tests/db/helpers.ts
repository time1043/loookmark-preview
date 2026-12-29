import { createClient } from '@libsql/client'
import { exportSql } from 'drizzle-kit/cli'
import { drizzle } from 'drizzle-orm/libsql'

let cachedStatements: Promise<string[]> | undefined

function getSchemaStatements() {
  if (!cachedStatements) {
    cachedStatements = exportSql({
      dialect: 'sqlite',
      schema: './src/db/schema/',
    }).then((result) => {
      if (result.status !== 'ok') {
        throw new Error(`Failed to export schema SQL: ${JSON.stringify(result)}`)
      }
      return result.statements
    })
  }
  return cachedStatements
}

export async function createTestDb() {
  const client = createClient({ url: ':memory:' })
  const statements = await getSchemaStatements()

  for (const statement of statements) {
    await client.execute(statement)
  }

  return {
    client,
    db: drizzle({ client }),
  }
}
