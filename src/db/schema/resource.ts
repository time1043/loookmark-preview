import { sql } from 'drizzle-orm'
import {
  check,
  foreignKey,
  index,
  int,
  primaryKey,
  sqliteTable,
  text,
  unique,
} from 'drizzle-orm/sqlite-core'

import { usersTable } from './user'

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
    durationSeconds: int('duration_seconds'),
    status: text({ enum: resourceStatus }).notNull().default('unread'),

    userId: text('user_id')
      .notNull()
      .references(() => usersTable.id, { onDelete: 'cascade' }),
  },
  (table) => [
    unique().on(table.userId, table.url),
    unique().on(table.userId, table.id),
    check(
      'resources_valid_status',
      sql`${table.status} IN (${sql.raw(resourceStatus.map((s) => `'${s}'`).join(', '))})`,
    ),
    check(
      'resources_valid_duration',
      sql`${table.durationSeconds} IS NULL OR ${table.durationSeconds} > 0`,
    ),
  ],
)

// RLS
export const resourceRelationsTable = sqliteTable(
  'resource_relations_table',
  {
    createdAt: text('created_at').notNull(),

    resourceAId: text('resource_a_id').notNull(),
    resourceBId: text('resource_b_id').notNull(),
    userId: text('user_id')
      .notNull()
      .references(() => usersTable.id, { onDelete: 'cascade' }),
  },
  (table) => [
    primaryKey({
      columns: [table.resourceAId, table.resourceBId],
    }),
    // 1. (A, B) = (B, A)
    check('resource_relations_ordered_pair', sql`${table.resourceAId} < ${table.resourceBId}`),
    index('resource_relations_resource_b_idx').on(table.resourceBId),
    index('resource_relations_user_idx').on(table.userId),
    foreignKey({
      columns: [table.userId, table.resourceAId],
      foreignColumns: [resourcesTable.userId, resourcesTable.id],
    }).onDelete('cascade'),
    foreignKey({
      columns: [table.userId, table.resourceBId],
      foreignColumns: [resourcesTable.userId, resourcesTable.id],
    }).onDelete('cascade'),
  ],
)
