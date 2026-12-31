import { sql } from 'drizzle-orm'
import { check, foreignKey, index, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'

import { resourcesTable } from './resource'
import { usersTable } from './user'

// RLS
export const resourceSessionsTable = sqliteTable(
  'resource_sessions_table',
  {
    id: text().primaryKey(),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),

    startedAt: text('started_at').notNull(),
    completedAt: text('completed_at'),

    resourceId: text('resource_id').notNull(),
    userId: text('user_id')
      .notNull()
      .references(() => usersTable.id, { onDelete: 'cascade' }),
  },
  (table) => [
    index('resource_sessions_resource_idx').on(table.resourceId),
    index('resource_sessions_user_idx').on(table.userId),
    uniqueIndex('resource_sessions_active_unique')
      .on(table.resourceId)
      .where(sql`${table.completedAt} IS NULL`),
    check(
      'resource_sessions_valid_time_range',
      sql`${table.completedAt} IS NULL OR ${table.completedAt} >= ${table.startedAt}`,
    ),
    foreignKey({
      columns: [table.userId, table.resourceId],
      foreignColumns: [resourcesTable.userId, resourcesTable.id],
    }).onDelete('cascade'),
  ],
)
