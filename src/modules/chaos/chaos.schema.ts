// src/modules/chaos/chaos.schema.ts
import { t } from 'elysia';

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

export const StressModeSchema = t.Union([
	t.Literal('cpu'),
	t.Literal('memory'),
	t.Literal('both')
]);

export const ChaosInjectBodySchema = t.Object({
	chaosId: ChaosIdSchema,
	targetId: t.String({ minLength: 1 }),
	durationSec: t.Optional(t.Number({ minimum: 5, maximum: 300 })),
	stressMode: t.Optional(StressModeSchema),
	cpuWorkers: t.Optional(t.Number({ minimum: 1, maximum: 2 })),
	memoryMb: t.Optional(t.Number({ minimum: 16, maximum: 256 }))
});
