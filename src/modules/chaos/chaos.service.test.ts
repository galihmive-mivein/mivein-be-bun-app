import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { chaosRoutes } from './chaos.routes';
import { CHAOS_TYPES, ChaosHttpError, chaosService } from './chaos.service';

const originalFetch = globalThis.fetch;
const originalAutomationUrl = process.env.AUTOMATION_URL;
const originalAutomationToken = process.env.AUTOMATION_TOKEN;

describe('ChaosService network-partition & container-kill delegation', () => {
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

	it('delegates abort to AUTOMATION_URL when attackUid and resolvedIp are present on network-partition', async () => {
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

	it('exposes exact compatibleServers for container-kill', () => {
		const containerKill = CHAOS_TYPES.find((c) => c.id === 'container-kill');
		expect(containerKill).toBeDefined();
		expect(containerKill?.compatibleServers).toEqual(['cloudflared', 'haproxy', 'pgbouncer', 'backend-bun']);
	});

	it('delegates container-kill for all allowlisted targets to AUTOMATION_URL with Bearer token', async () => {
		const targets = ['cloudflared', 'haproxy', 'pgbouncer', 'backend-bun'] as const;

		for (const target of targets) {
			const calls: Array<{ url: string; init?: RequestInit }> = [];
			globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
				calls.push({ url: String(input), init });
				return new Response(
					JSON.stringify({
						execution_id: `exec-ck-${target}`,
						attack_uid: `alloc-${target}-01`,
						resolved_host: 'nomad-worker-1',
						resolved_ip: target,
						status: 'running',
						expires_at: new Date(Date.now() + 25_000).toISOString()
					}),
					{ status: 200, headers: { 'Content-Type': 'application/json' } }
				);
			}) as unknown as typeof fetch;

			const execution = await chaosService.inject('container-kill', target, 25);
			expect(calls).toHaveLength(1);
			const call = calls[0]!;
			expect(call.url).toBe('http://automation-test.local:8000/api/v1/chaos/inject');
			expect((call.init?.headers as Record<string, string>)?.Authorization).toBe('Bearer test-bearer-token');
			const parsedBody = JSON.parse(String(call.init?.body));
			expect(parsedBody.chaos_type).toBe('container-kill');
			expect(parsedBody.target_id).toBe(target);
			expect(execution.status).toBe('RUNNING');
			expect(execution.attackUid).toBe(`alloc-${target}-01`);

			// Abort container-kill should clear local state without calling remote firewall abort
			await chaosService.abort();
			expect(calls).toHaveLength(1);
			expect(chaosService.getActiveExecution()).toBeNull();
		}
	});

	it('returns HTTP 502 and keeps local state idle when container-kill upstream fails', async () => {
		globalThis.fetch = (async () => {
			return new Response('nomad unavailable', { status: 502 });
		}) as unknown as typeof fetch;

		const res = await chaosRoutes.handle(
			new Request('http://localhost/api/v1/chaos/inject', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					chaosId: 'container-kill',
					targetId: 'backend-bun',
					durationSec: 25
				})
			})
		);

		expect(res.status).toBe(502);
		expect(chaosService.getActiveExecution()).toBeNull();
	});

	it('rejects disallowed targets for container-kill without calling upstream', async () => {
		let fetchCalled = false;
		globalThis.fetch = (async () => {
			fetchCalled = true;
			return new Response('{}', { status: 200 });
		}) as unknown as typeof fetch;

		for (const forbidden of ['consul', 'terraform-backend', 'db-primary', 'observer', 'automation']) {
			await expect(chaosService.inject('container-kill', forbidden, 25)).rejects.toBeInstanceOf(ChaosHttpError);
			expect(chaosService.getActiveExecution()).toBeNull();
		}
		expect(fetchCalled).toBe(false);
	});
});
