// src/modules/chaos/chaos.routes.ts
import { Elysia, t } from 'elysia';
import { chaosService, ChaosHttpError, CHAOS_TYPES, SERVERS } from './chaos.service';

export const ChaosIdSchema = t.Union([
	t.Literal('network-partition'),
	t.Literal('container-kill'),
	t.Literal('disk-io'),
	t.Literal('disk-space'),
	t.Literal('dns-failure'),
	t.Literal('oom'),
	t.Literal('cpu-memory-stress'),
	t.Literal('latency-injection'),
	t.Literal('packet-chaos'),
	t.Literal('dns-container')
]);

export const chaosRoutes = new Elysia({ prefix: '/api/v1/chaos' })
	.get('/scenarios', () => ({
		success: true,
		data: CHAOS_TYPES
	}))
	.get('/targets', () => ({
		success: true,
		data: SERVERS
	}))
	.get('/status', () => ({
		success: true,
		data: chaosService.getActiveExecution()
	}))
	.get('/status/:execution_id', ({ params: { execution_id } }) => {
		const active = chaosService.getActiveExecution();
		if (active && active.id === execution_id) {
			return { success: true, data: active };
		}
		return { success: false, message: 'Execution not found or completed' };
	})
	.post(
		'/inject',
		async ({ body, set }) => {
			const { chaosId, targetId, durationSec } = body;
			try {
				const execution = await chaosService.inject(chaosId, targetId, durationSec ?? 25);
				return {
					success: true,
					message: `Fault injection triggered on ${targetId}`,
					data: execution
				};
			} catch (err) {
				if (err instanceof ChaosHttpError) {
					set.status = err.statusCode;
					return { success: false, message: err.message };
				}
				set.status = 502;
				return { success: false, message: err instanceof Error ? err.message : 'Failed to inject chaos' };
			}
		},
		{
			body: t.Object({
				chaosId: ChaosIdSchema,
				targetId: t.String({ minLength: 1 }),
				durationSec: t.Optional(t.Number({ minimum: 5, maximum: 300 }))
			})
		}
	)
	.post(
		'/trigger', // Legacy compatibility endpoint
		async ({ body, set }) => {
			const { target, action } = body;
			const chaosId = action === 'restart' ? 'container-kill' : action;
			try {
				const execution = await chaosService.inject(chaosId, target, 25);
				return {
					success: true,
					message: `Chaos triggered on ${target}`,
					data: execution
				};
			} catch (err) {
				if (err instanceof ChaosHttpError) {
					set.status = err.statusCode;
					return { success: false, message: err.message };
				}
				set.status = 502;
				return { success: false, message: err instanceof Error ? err.message : 'Failed to trigger chaos' };
			}
		},
		{
			body: t.Object({
				target: t.String({ minLength: 1 }),
				action: t.String({ minLength: 1 })
			})
		}
	)
	.post('/abort', async ({ set }) => {
		try {
			const aborted = await chaosService.abort();
			return {
				success: true,
				message: aborted ? 'Active chaos test aborted and rolled back' : 'No active test to abort',
				data: aborted
			};
		} catch (err) {
			if (err instanceof ChaosHttpError) {
				set.status = err.statusCode;
				return { success: false, message: err.message };
			}
			set.status = 502;
			return { success: false, message: err instanceof Error ? err.message : 'Failed to abort chaos' };
		}
	});
