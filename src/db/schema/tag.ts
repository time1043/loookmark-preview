import { foreignKey, index, primaryKey, sqliteTable, text, unique } from 'drizzle-orm/sqlite-core'

import { resourcesTable } from './resource'
import { usersTable } from './user'

export const tagTypesTable = sqliteTable(
  'tag_types_table',
  {
    id: text().primaryKey(),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),

    name: text().notNull(),
    prefix: text().notNull().default(''),

    userId: text('user_id')
      .notNull()
      .references(() => usersTable.id, { onDelete: 'cascade' }),
  },
  (table) => [
    unique().on(table.userId, table.name, table.prefix),
    unique().on(table.userId, table.id),
  ],
)

export const tagsTable = sqliteTable(
  'tags_table',
  {
    id: text().primaryKey(),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),

    name: text().notNull(),

    tagTypeId: text('tag_type_id').notNull(),
    userId: text('user_id')
      .notNull()
      .references(() => usersTable.id, { onDelete: 'cascade' }),
  },
  (table) => [
    unique().on(table.userId, table.tagTypeId, table.name),
    index('tags_tag_type_idx').on(table.tagTypeId),
    foreignKey({
      columns: [table.userId, table.tagTypeId],
      foreignColumns: [tagTypesTable.userId, tagTypesTable.id],
    }).onDelete('cascade'),
  ],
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

// RLS
export const tagUrlRulesTable = sqliteTable(
  'tag_url_rules_table',
  {
    id: text().primaryKey(),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),

    domain: text().notNull(),

    tagId: text('tag_id')
      .notNull()
      .references(() => tagsTable.id, { onDelete: 'cascade' }),
  },
  (table) => [
    unique().on(table.tagId, table.domain),
    index('tag_url_rules_domain_idx').on(table.domain),
  ],
)
