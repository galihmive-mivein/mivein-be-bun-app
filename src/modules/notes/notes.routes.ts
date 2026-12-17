import { Elysia } from 'elysia';

import { createNoteBody } from './notes.schema';
import { clearNotes, createNote, listNotes } from './notes.service';

const temporarilyUnavailable = { error: 'Database is temporarily unavailable. Retry after failover completes.' };

export const notesRoutes = new Elysia({ prefix: '/api/v1/notes' })
	.get('/', async ({ set }) => {
		try {
			return { data: await listNotes() };
		} catch {
			set.status = 503;
			return temporarilyUnavailable;
		}
	})
	.post(
		'/',
		async ({ body, set }) => {
			try {
				set.status = 201;
				return { data: await createNote(body.title, body.content) };
			} catch {
				set.status = 503;
				return temporarilyUnavailable;
			}
		},
		{ body: createNoteBody }
	)
	.delete('/', async ({ set }) => {
		try {
			await clearNotes();
			return { success: true, message: 'All notes cleared.' };
		} catch {
			set.status = 503;
			return temporarilyUnavailable;
		}
	});
