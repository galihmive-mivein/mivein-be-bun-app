// src/modules/chaos/chaos.routes.ts
import { Elysia, t } from 'elysia';
import { chaosService, CHAOS_TYPES, SERVERS } from './chaos.service';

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
		({ body }) => {
			const { chaosId, targetId, durationSec } = body;
			const execution = chaosService.inject(chaosId, targetId, durationSec ?? 25);
			return {
				success: true,
				message: `Fault injection triggered on ${targetId}`,
				data: execution
			};
		},
		{
			body: t.Object({
				chaosId: t.String(),
				targetId: t.String(),
				durationSec: t.Optional(t.Number())
			})
		}
	)
	.post(
		'/trigger', // Legacy compatibility endpoint
		({ body }) => {
			const { target, action } = body;
			const chaosId = action === 'restart' ? 'container-kill' : action;
			const execution = chaosService.inject(chaosId, target, 25);
			return {
				success: true,
				message: `Chaos triggered on ${target}`,
				data: execution
			};
		},
		{
			body: t.Object({
				target: t.String(),
				action: t.String()
			})
		}
	)
	.post('/abort', () => {
		const aborted = chaosService.abort();
		return {
			success: true,
			message: aborted ? 'Active chaos test aborted and rolled back' : 'No active test to abort',
			data: aborted
		};
	});
