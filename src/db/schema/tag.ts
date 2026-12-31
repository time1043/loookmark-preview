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
    unique().on(table.userId, table.id),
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

    resourceId: text('resource_id').notNull(),
    tagId: text('tag_id').notNull(),
    userId: text('user_id')
      .notNull()
      .references(() => usersTable.id, { onDelete: 'cascade' }),
  },
  (table) => [
    primaryKey({
      columns: [table.resourceId, table.tagId],
    }),
    index('resource_tags_tag_idx').on(table.tagId),
    index('resource_tags_user_idx').on(table.userId),
    foreignKey({
      columns: [table.userId, table.resourceId],
      foreignColumns: [resourcesTable.userId, resourcesTable.id],
    }).onDelete('cascade'),
    foreignKey({
      columns: [table.userId, table.tagId],
      foreignColumns: [tagsTable.userId, tagsTable.id],
    }).onDelete('cascade'),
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

    tagId: text('tag_id').notNull(),
    userId: text('user_id')
      .notNull()
      .references(() => usersTable.id, { onDelete: 'cascade' }),
  },
  (table) => [
    unique().on(table.tagId, table.domain),
    index('tag_url_rules_user_domain_idx').on(table.userId, table.domain),
    foreignKey({
      columns: [table.userId, table.tagId],
      foreignColumns: [tagsTable.userId, tagsTable.id],
    }).onDelete('cascade'),
  ],
)
