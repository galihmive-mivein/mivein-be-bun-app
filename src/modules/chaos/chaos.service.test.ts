import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { ChaosHttpError, chaosService } from './chaos.service';

const originalFetch = globalThis.fetch;
const originalAutomationUrl = process.env.AUTOMATION_URL;
const originalAutomationToken = process.env.AUTOMATION_TOKEN;

describe('ChaosService network-partition delegation', () => {
	beforeEach(async () => {
		process.env.AUTOMATION_URL = 'http://automation-test.local:8000';
		process.env.AUTOMATION_TOKEN = 'test-bearer-token';
		globalThis.fetch = originalFetch;
		// Ensure clean state between tests without calling remote abort
		const current = chaosService.getActiveExecution();
		if (current) {
			current.attackUid = undefined;
			current.resolvedIp = undefined;
			await chaosService.abort();
		}
	});

	afterEach(async () => {
		const current = chaosService.getActiveExecution();
		if (current) {
			current.attackUid = undefined;
			current.resolvedIp = undefined;
			await chaosService.abort();
		}
		globalThis.fetch = originalFetch;
		process.env.AUTOMATION_URL = originalAutomationUrl;
		process.env.AUTOMATION_TOKEN = originalAutomationToken;
	});

	it('delegates network-partition inject to AUTOMATION_URL and stores attack metadata', async () => {
		const calls: Array<{ url: string; init?: RequestInit }> = [];
		globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
			calls.push({ url: String(input), init });
			return new Response(
				JSON.stringify({
					execution_id: 'exec-remote-1',
					attack_uid: 'uid-chaosd-42',
					resolved_host: 'Database-postgresql-1',
					resolved_ip: '192.168.200.21',
					status: 'running',
					expires_at: new Date(Date.now() + 25_000).toISOString()
				}),
				{ status: 200, headers: { 'Content-Type': 'application/json' } }
			);
		}) as unknown as typeof fetch;

		const execution = await chaosService.inject('network-partition', 'db-primary', 25);

		expect(calls).toHaveLength(1);
		const firstCall = calls[0]!;
		expect(firstCall.url).toBe('http://automation-test.local:8000/api/v1/chaos/inject');
		expect((firstCall.init?.headers as Record<string, string>)?.Authorization).toBe('Bearer test-bearer-token');
		expect(execution.status).toBe('RUNNING');
		expect(execution.attackUid).toBe('uid-chaosd-42');
		expect(execution.resolvedHost).toBe('Database-postgresql-1');
		expect(execution.resolvedIp).toBe('192.168.200.21');
		expect(chaosService.getActiveExecution()?.attackUid).toBe('uid-chaosd-42');
	});

	it('throws ChaosHttpError(502) without marking RUNNING when upstream fails', async () => {
		globalThis.fetch = (async () => {
			return new Response('upstream error', { status: 500 });
		}) as unknown as typeof fetch;

		await expect(chaosService.inject('network-partition', 'db-primary', 25)).rejects.toBeInstanceOf(ChaosHttpError);
		expect(chaosService.getActiveExecution()).toBeNull();
	});

	it('delegates abort to AUTOMATION_URL when attackUid and resolvedIp are present', async () => {
		const calls: Array<{ url: string; body?: string }> = [];
		globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
			const url = String(input);
			calls.push({ url, body: init?.body ? String(init.body) : undefined });
			if (url.endsWith('/inject')) {
				return new Response(
					JSON.stringify({
						execution_id: 'exec-1',
						attack_uid: 'uid-abort-99',
						resolved_host: 'Database-postgresql-1',
						resolved_ip: '192.168.200.21',
						status: 'running',
						expires_at: new Date(Date.now() + 25_000).toISOString()
					}),
					{ status: 200, headers: { 'Content-Type': 'application/json' } }
				);
			}
			return new Response(JSON.stringify({ status: 'aborted', execution_id: 'exec-1' }), {
				status: 200,
				headers: { 'Content-Type': 'application/json' }
			});
		}) as unknown as typeof fetch;

		const execution = await chaosService.inject('network-partition', 'db-primary', 25);
		const aborted = await chaosService.abort();

		expect(calls).toHaveLength(2);
		const abortCall = calls[1]!;
		expect(abortCall.url).toBe('http://automation-test.local:8000/api/v1/chaos/abort');
		expect(JSON.parse(abortCall.body!)).toEqual({
			execution_id: execution.id,
			attack_uid: 'uid-abort-99',
			target_ip: '192.168.200.21'
		});
		expect(aborted?.status).toBe('ABORTED');
		expect(chaosService.getActiveExecution()).toBeNull();
	});
});
