import { t } from 'elysia';

export const createNoteBody = t.Object({
	title: t.String({ minLength: 1, maxLength: 120 }),
	content: t.String({ minLength: 1, maxLength: 1000 })
});
