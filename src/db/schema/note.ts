import { index, sqliteTable, text } from 'drizzle-orm/sqlite-core'

import { resourcesTable } from './resource'

// RLS
export const notesTable = sqliteTable(
  'notes_table',
  {
    id: text().primaryKey(),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),

    title: text().notNull(),
    content: text().notNull().default(''),

    resourceId: text('resource_id')
      .notNull()
      .references(() => resourcesTable.id, { onDelete: 'cascade' }),
  },
  (table) => [index('notes_resource_idx').on(table.resourceId)],
)
