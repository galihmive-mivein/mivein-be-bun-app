import { Elysia } from 'elysia';
import { cors } from '@elysiajs/cors';
import { swagger } from '@elysiajs/swagger';
import { streamModule } from './modules/stream';
import { chaosRoutes } from './modules/chaos/chaos.routes';
import { telemetryRoutes } from './modules/telemetry/telemetry.routes';
import { topologyRoutes } from './modules/topology/topology.routes';
import { notesRoutes } from './modules/notes/notes.routes';

const allowedOrigins = (process.env.ALLOWED_ORIGINS || 'http://localhost:5173,https://mivein.site')
	.split(',')
	.map((o) => o.trim());

export const app = new Elysia()
	.use(
		cors({
			origin: allowedOrigins,
			methods: ['GET', 'POST', 'OPTIONS'],
			allowedHeaders: ['Content-Type', 'Authorization']
		})
	)
	.get('/', () => ({
		service: 'mivein-be-bun-app',
		status: 'ok',
		docs: '/swagger'
	}))
	.use(
		swagger({
			path: '/swagger',
			documentation: {
				info: {
					title: 'Mivein Backend & Chaos Matrix API',
					version: '1.0.0',
					description: 'Elysia & Bun service powering telemetry, chaos injection testbed, and cluster topology'
				}
			}
		})
	)
	.use(streamModule)
	.use(chaosRoutes)
	.use(telemetryRoutes)
	.use(topologyRoutes)
	.use(notesRoutes);
