import { index, primaryKey, sqliteTable, text, unique } from 'drizzle-orm/sqlite-core'

import { resourcesTable } from './resource'
import { usersTable } from './user'

export const tagsTable = sqliteTable(
  'tags_table',
  {
    id: text().primaryKey(),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),

    name: text().notNull(),

    userId: text('user_id')
      .notNull()
      .references(() => usersTable.id, { onDelete: 'cascade' }),
  },
  (table) => [unique().on(table.userId, table.name)],
)

// RLS
export const resourceTagsTable = sqliteTable(
  'resource_tags_table',
  {
    createdAt: text('created_at').notNull(),

    resourceId: text('resource_id')
      .notNull()
      .references(() => resourcesTable.id, { onDelete: 'cascade' }),
    tagId: text('tag_id')
      .notNull()
      .references(() => tagsTable.id, { onDelete: 'cascade' }),
  },
  (table) => [
    primaryKey({
      columns: [table.resourceId, table.tagId],
    }),
    index('resource_tags_tag_idx').on(table.tagId),
  ],
)
