// src/modules/stream.ts
import { Elysia } from 'elysia';
import { telemetryService } from './telemetry/telemetry.service';
import { chaosService } from './chaos/chaos.service';

export const streamModule = new Elysia().get('/api/v1/stream/metrics', () => {
	let timer: ReturnType<typeof setInterval> | null = null;

	const stream = new ReadableStream({
		async start(controller) {
			const send = async () => {
				try {
					const metrics = await telemetryService.getMetrics();
					const active = chaosService.getActiveExecution();
					const topology = chaosService.getTopology();
					const recentLogs = chaosService.getLogs(20);

					const payload = JSON.stringify({
						metrics,
						activeExecution: active,
						topology,
						recentLogs,
						cpu_usage: Math.round(metrics.rps / 20),
						memory_usage: Math.round(metrics.p99Latency / 10),
						status: metrics.systemHealth,
						uptime: '99.98%'
					});

					controller.enqueue(new TextEncoder().encode(`data: ${payload}\n\n`));
				} catch {
					if (timer) clearInterval(timer);
				}
			};

			await send();
			timer = setInterval(send, 1000);
		},
		cancel() {
			if (timer) clearInterval(timer);
		}
	});

	return new Response(stream, {
		headers: {
			'Content-Type': 'text/event-stream; charset=utf-8',
			'Cache-Control': 'no-cache, no-transform',
			Connection: 'keep-alive'
		}
	});
});
