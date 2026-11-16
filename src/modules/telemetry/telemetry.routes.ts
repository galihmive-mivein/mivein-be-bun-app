// src/modules/telemetry/telemetry.routes.ts
import { Elysia, t } from 'elysia';
import { telemetryService } from './telemetry.service';
import { chaosService } from '../chaos/chaos.service';

const LogLevelSchema = t.Union([
	t.Literal('info'),
	t.Literal('warn'),
	t.Literal('error'),
	t.Literal('success')
]);

export const telemetryRoutes = new Elysia({ prefix: '/api/v1/telemetry' })
	.get('/metrics', async () => {
		const metrics = await telemetryService.getMetrics();
		return {
			success: true,
			data: metrics
		};
	})
	.get('/health', () => telemetryService.getHealth())
	.get(
		'/logs',
		({ query }) => {
			const limit = query.limit ? parseInt(query.limit, 10) : 100;
			const level = query.level;
			const logs = chaosService.getLogs(limit, level);
			return {
				success: true,
				data: logs
			};
		},
		{
			query: t.Object({
				limit: t.Optional(t.String()),
				level: t.Optional(LogLevelSchema)
			})
		}
	)
	.post(
		'/logs',
		({ body }) => {
			const { text, level } = body;
			const entry = chaosService.addLog(text, level ?? 'info');
			return {
				success: true,
				data: entry
			};
		},
		{
			body: t.Object({
				text: t.String(),
				level: t.Optional(LogLevelSchema)
			})
		}
	);