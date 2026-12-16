import { pgTable, serial, text, timestamp, varchar } from 'drizzle-orm/pg-core';

export const chaosNotes = pgTable('chaos_notes', {
	id: serial('id').primaryKey(),
	title: varchar('title', { length: 120 }).notNull(),
	content: text('content').notNull(),
	servedByIp: varchar('served_by_ip', { length: 64 }).notNull(),
	createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull()
});
