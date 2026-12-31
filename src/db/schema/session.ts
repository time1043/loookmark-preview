import { sql } from 'drizzle-orm'
import { check, index, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'

import { resourcesTable } from './resource'

// RLS
export const resourceSessionsTable = sqliteTable(
  'resource_sessions_table',
  {
    id: text().primaryKey(),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),

    startedAt: text('started_at').notNull(),
    completedAt: text('completed_at'),

    resourceId: text('resource_id')
      .notNull()
      .references(() => resourcesTable.id, { onDelete: 'cascade' }),
  },
  (table) => [
    index('resource_sessions_resource_idx').on(table.resourceId),
    uniqueIndex('resource_sessions_active_unique')
      .on(table.resourceId)
      .where(sql`${table.completedAt} IS NULL`),
    check(
      'resource_sessions_valid_time_range',
      sql`${table.completedAt} IS NULL OR ${table.completedAt} >= ${table.startedAt}`,
    ),
  ],
)
