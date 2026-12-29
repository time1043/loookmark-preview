import { sqliteTable, text, unique } from 'drizzle-orm/sqlite-core'

export const resourceStatus = ['unread', 'in_progress', 'completed', 'archived'] as const
export type ResourceStatus = (typeof resourceStatus)[number]

export const resourcesTable = sqliteTable(
  'resources_table',
  {
    id: text().primaryKey(),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),

    url: text().notNull(),
    title: text().notNull(),
    coverUrl: text('cover_url'),
    status: text({ enum: resourceStatus }).notNull().default('unread'),
  },
  (table) => [unique().on(table.url)],
)
