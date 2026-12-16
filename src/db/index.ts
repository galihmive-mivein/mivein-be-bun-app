import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';

import * as schema from './schema';

// PgBouncer transaction pooling cannot retain prepared statements.
const client = postgres(process.env.DATABASE_URL ?? '', {
	prepare: false,
	max: 10,
	idle_timeout: 20,
	connect_timeout: 5
});

export const db = drizzle(client, { schema });

