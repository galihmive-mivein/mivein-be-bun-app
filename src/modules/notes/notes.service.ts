import { desc, sql } from 'drizzle-orm';

import { db } from '../../db';
import { chaosNotes } from '../../db/schema';

type RetryOptions = { retries: number; delayMs: number };
const sleep = (delayMs: number) => new Promise((resolve) => setTimeout(resolve, delayMs));

/** Retries brief PgBouncer disconnects while Patroni promotes a new primary. */
export async function withDbRetry<T>(
	operation: () => Promise<T>,
	{ retries, delayMs }: RetryOptions = { retries: 3, delayMs: 600 }
): Promise<T> {
	let lastError: unknown;
	for (let attempt = 0; attempt <= retries; attempt += 1) {
		try {
			return await operation();
		} catch (error) {
			lastError = error;
			if (attempt < retries) await sleep(delayMs);
		}
	}
	throw lastError;
}

export async function createNote(title: string, content: string) {
	const [note] = await withDbRetry(() =>
		db
			.insert(chaosNotes)
			.values({ title, content, servedByIp: sql<string>`coalesce(host(inet_server_addr()), 'unknown')` })
			.returning()
	);
	if (!note) throw new Error('PostgreSQL did not return the inserted note');
	return note;
}

export function listNotes() {
	return withDbRetry(() => db.select().from(chaosNotes).orderBy(desc(chaosNotes.id)).limit(25));
}

export async function clearNotes() {
	await withDbRetry(() => db.delete(chaosNotes));
}
