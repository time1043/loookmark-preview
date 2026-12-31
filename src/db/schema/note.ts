import { foreignKey, index, sqliteTable, text } from 'drizzle-orm/sqlite-core'

import { resourcesTable } from './resource'
import { usersTable } from './user'

// RLS
export const notesTable = sqliteTable(
  'notes_table',
  {
    id: text().primaryKey(),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),

    title: text().notNull(),
    content: text().notNull().default(''),

    resourceId: text('resource_id').notNull(),
    userId: text('user_id')
      .notNull()
      .references(() => usersTable.id, { onDelete: 'cascade' }),
  },
  (table) => [
    index('notes_resource_idx').on(table.resourceId),
    index('notes_user_idx').on(table.userId),
    foreignKey({
      columns: [table.userId, table.resourceId],
      foreignColumns: [resourcesTable.userId, resourcesTable.id],
    }).onDelete('cascade'),
  ],
)
