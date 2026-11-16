// src/index.ts
import { app } from './app';

const port = Number(process.env.PORT) || 3000;

app.listen({
	port,
	hostname: '0.0.0.0'
});

console.log(`Elysia metrics bridge running at http://${app.server?.hostname}:${app.server?.port}`);