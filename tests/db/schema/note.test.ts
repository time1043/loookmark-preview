import { eq } from 'drizzle-orm'

import { notesTable } from '@/db/schema/note'
import { resourcesTable } from '@/db/schema/resource'
import { usersTable } from '@/db/schema/user'
import { seedData } from '@/db/seed'

import { createTestDb } from '../helpers'

async function expectCauseMessage(promise: Promise<unknown>, pattern: RegExp) {
  await expect(promise).rejects.toSatisfy((error: unknown) => {
    const message =
      error instanceof Error && error.cause instanceof Error ? error.cause.message : ''
    return pattern.test(message)
  })
}

describe('notes_table', () => {
  it('defaults content to empty string when omitted', async () => {
    const { db, client } = await createTestDb()
    try {
      await seedData(db)

      await db.insert(notesTable).values({
        id: 'note-empty',
        createdAt: '2026-12-29T00:00:00.000Z',
        updatedAt: '2026-12-29T00:00:00.000Z',
        title: 'draft.md',
        resourceId: 'resource-002',
        userId: 'user-001',
      })

      const [inserted] = await db.select().from(notesTable).where(eq(notesTable.id, 'note-empty'))

      expect(inserted?.content).toBe('')
    } finally {
      client.close()
    }
  })

  it('allows multiple notes for the same resource', async () => {
    const { db, client } = await createTestDb()
    try {
      await seedData(db)

      const matches = await db
        .select()
        .from(notesTable)
        .where(eq(notesTable.resourceId, 'resource-001'))

      expect(matches).toHaveLength(2)
    } finally {
      client.close()
    }
  })

  it('rejects inserting a note for a non-existent resource', async () => {
    const { db, client } = await createTestDb()
    try {
      await seedData(db)

      await expectCauseMessage(
        db.insert(notesTable).values({
          id: 'note-missing-resource',
          createdAt: '2026-12-29T00:00:00.000Z',
          updatedAt: '2026-12-29T00:00:00.000Z',
          title: 'orphan.md',
          resourceId: 'resource-999',
          userId: 'user-001',
        }),
        /FOREIGN KEY constraint failed/,
      )
    } finally {
      client.close()
    }
  })

  it('rejects inserting a note referencing another user resource', async () => {
    const { db, client } = await createTestDb()
    try {
      await seedData(db)

      await expectCauseMessage(
        db.insert(notesTable).values({
          id: 'note-cross-user-resource',
          createdAt: '2026-12-29T00:00:00.000Z',
          updatedAt: '2026-12-29T00:00:00.000Z',
          title: 'cross-user.md',
          resourceId: 'resource-005',
          userId: 'user-001',
        }),
        /FOREIGN KEY constraint failed/,
      )
    } finally {
      client.close()
    }
  })

  it('cascades delete from resources_table to notes_table', async () => {
    const { db, client } = await createTestDb()
    try {
      await seedData(db)

      // Delete resource-001: removes note-001 and note-002
      await db.delete(resourcesTable).where(eq(resourcesTable.id, 'resource-001'))

      const remaining = await db.select().from(notesTable)
      expect(remaining).toHaveLength(1)
      expect(remaining[0]?.id).toBe('note-003')
    } finally {
      client.close()
    }
  })

  it('cascades delete from users_table through resources_table', async () => {
    const { db, client } = await createTestDb()
    try {
      await seedData(db)

      await db.delete(usersTable).where(eq(usersTable.id, 'user-001'))

      const remaining = await db.select().from(notesTable)
      expect(remaining).toHaveLength(0)
    } finally {
      client.close()
    }
  })
})
