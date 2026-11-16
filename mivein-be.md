This file is a merged representation of a subset of the codebase, containing files not matching ignore patterns, combined into a single document by Repomix.

# File Summary

## Purpose
This file contains a packed representation of a subset of the repository's contents that is considered the most important context.
It is designed to be easily consumable by AI systems for analysis, code review,
or other automated processes.

## File Format
The content is organized as follows:
1. This summary section
2. Repository information
3. Directory structure
4. Repository files (if enabled)
5. Multiple file entries, each consisting of:
  a. A header with the file path (## File: path/to/file)
  b. The full contents of the file in a code block

## Usage Guidelines
- This file should be treated as read-only. Any changes should be made to the
  original repository files, not this packed version.
- When processing this file, use the file path to distinguish
  between different files in the repository.
- Be aware that this file may contain sensitive information. Handle it with
  the same level of security as you would the original repository.

## Notes
- Some files may have been excluded based on .gitignore rules and Repomix's configuration
- Binary files are not included in this packed representation. Please refer to the Repository Structure section for a complete list of file paths, including binary files
- Files matching these patterns are excluded: .env, docs/*.sct.md, docs/*.excalidraw, **/node_modules/**, **/.output/**, **/.vercel/**, **/.netlify/**, **/.wrangler/**, **/.svelte-kit/**, **/build/**, **/.DS_Store, **/Thumbs.db, **/vite.config.js.timestamp-*, **/vite.config.ts.timestamp-*
- Files matching patterns in .gitignore are excluded
- Files matching default ignore patterns are excluded
- Files are sorted by Git change count (files with more changes are at the bottom)

# Directory Structure
````
docs/
  read-first.md
src/
  db/
    index.ts
  modules/
    chaos/
      chaos.routes.ts
      chaos.service.ts
    telemetry/
      telemetry.routes.ts
      telemetry.service.ts
    topology/
      topology.routes.ts
    metrics.ts
    stream.ts
  app.ts
  index.ts
.env.example
.gitignore
AGENTS.md
index.ts
package.json
README.md
repomix.config.json
repomix.md
tsconfig.json
````

# Files

## File: docs/read-first.md
````markdown
# Backend Context & Guardrails (`mivein-be-bun-app`)

> **AGENT INSTRUCTION:** Read this file before analyzing or modifying any backend code. Follow the Modular Monolith conventions defined in `AGENTS.md` and `bun-task.sct.md`.

## 1. Architecture & Runtime
* **Stack:** Bun + Elysia.js (TypeScript).
* **Pattern:** Modular Monolith — keep route handlers (`*.routes.ts`) thin and isolate business/infrastructure logic inside services (`*.service.ts`). Refer to `AGENTS.md` and `bun-task.sct.md` before scaffolding new modules.

## 2. Core Modules & API Contracts
* **Chaos Engine & Orchestration (`chaos.service.ts`, `chaos.routes.ts`):**
  * `POST /api/v1/chaos/inject` — Dispatches fault injection scenarios to target nodes.
  * `POST /api/v1/chaos/abort` — Terminates active chaos scenarios and restores normal state.
  * Exposes scenario catalogs and target server registries.
* **Telemetry & Health (`telemetry.service.ts`, `telemetry.routes.ts`):**
  * **Fail-Fast Policy:** Enforces a strict `1000ms` (`1s`) timeout when querying remote VictoriaMetrics.
  * **Adaptive Fallback:** If the VictoriaMetrics VM is unreachable, automatically switches to dynamic simulated telemetry that responds realistically to active fault injection states.
* **Cluster Topology (`topology.routes.ts`):**
  * Exposes real-time health status (`online` | `degraded` | `offline`) across all 8 infrastructure nodes.
* **Realtime SSE Streaming (`stream.ts`):**
  * `GET /api/v1/stream/metrics` — Pushes Server-Sent Events (SSE) every `1s` containing: `RPS`, `p99 latency`, `Error Rate`, `System Health`, and `active scenario state`.
````

## File: src/db/index.ts
````typescript
// src/db/index.ts
````

## File: src/modules/chaos/chaos.routes.ts
````typescript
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
````

## File: src/modules/chaos/chaos.service.ts
````typescript
// src/modules/chaos/chaos.service.ts

export type LogLevel = 'info' | 'warn' | 'error' | 'success';
export type InfraLayer = 'nomad' | 'proxmox';

export interface LogEntry {
	id: string;
	timestamp: string;
	text: string;
	level: LogLevel;
}

export interface FlowStep {
	step: number;
	text: string;
	status: 'completed' | 'active' | 'pending' | 'failed';
}

export interface ScenarioLog {
	offsetSec: number;
	text: string;
	level: LogLevel;
	flowStep?: FlowStep;
}

export interface NodeStatus {
	id: string;
	name: string;
	type: 'gateway' | 'backend' | 'db' | 'cache' | 'observer' | 'automation';
	status: 'online' | 'degraded' | 'offline' | 'spawning';
	load: string;
}

export interface ServerOption {
	id: string;
	label: string;
	sublabel: string;
	layer: InfraLayer;
	services: string[];
}

export interface ChaosType {
	id: string;
	name: string;
	shortName: string;
	description: string;
	whatItTests: string;
	layer: InfraLayer | 'both';
	risk: 'low' | 'medium' | 'high';
	compatibleServers: string[];
}

export interface ActiveExecution {
	id: string;
	chaosId: string;
	targetId: string;
	durationSec: number;
	elapsedSec: number;
	startedAt: string;
	status: 'RUNNING' | 'COMPLETED' | 'ABORTED';
	currentFlowSteps: FlowStep[];
	currentTopology: NodeStatus[];
}

export const SERVERS: ServerOption[] = [
	{
		id: 'db-primary',
		label: 'Database Primary',
		sublabel: 'PostgreSQL · Patroni · Alloy',
		layer: 'proxmox',
		services: ['PostgreSQL', 'Patroni', 'Alloy']
	},
	{
		id: 'db-replica',
		label: 'Database Replica',
		sublabel: 'PostgreSQL · Patroni · Alloy (read-only)',
		layer: 'proxmox',
		services: ['PostgreSQL (replica)', 'Patroni', 'Alloy']
	},
	{
		id: 'observer',
		label: 'Observer',
		sublabel: 'Grafana · VictoriaMetrics · VictoriaLogs · Tempo',
		layer: 'proxmox',
		services: ['Grafana', 'VictoriaMetrics', 'VictoriaLogs', 'Tempo']
	},
	{
		id: 'automation',
		label: 'Automation',
		sublabel: 'FastAPI · GitHub Runner · Ansible · Terraform',
		layer: 'proxmox',
		services: ['FastAPI (Python)', 'GitHub Actions Runner', 'Ansible', 'Terraform', 'Drizzle']
	},
	{
		id: 'cloudflared',
		label: 'Cloudflared',
		sublabel: '2 containers · auto-heal · 1 tunnel',
		layer: 'nomad',
		services: ['cloudflared (×2)']
	},
	{
		id: 'haproxy',
		label: 'HAProxy',
		sublabel: '1 container · reverse proxy + load balancer',
		layer: 'nomad',
		services: ['HAProxy']
	},
	{
		id: 'pgbouncer',
		label: 'PgBouncer',
		sublabel: '1 container · connection pooler',
		layer: 'nomad',
		services: ['PgBouncer']
	},
	{
		id: 'backend-bun',
		label: 'Backend Bun',
		sublabel: '2 active containers · 1 standby scale',
		layer: 'nomad',
		services: ['Bun (×2 active + 1 scale)']
	},
	{
		id: 'consul',
		label: 'Consul',
		sublabel: '3 containers · service discovery',
		layer: 'nomad',
		services: ['Consul (×3)']
	},
	{
		id: 'nomad-autoscaler',
		label: 'Nomad Autoscaler',
		sublabel: '1 container · resource orchestration',
		layer: 'nomad',
		services: ['Nomad Autoscaler']
	}
];

export const CHAOS_TYPES: ChaosType[] = [
	{
		id: 'network-partition',
		name: 'Network Partition',
		shortName: 'Blackhole / Isolation',
		description: 'Mengisolasi node dari jaringan untuk menguji algoritma quorum Patroni dan memastikan automatic failover.',
		whatItTests: 'Patroni quorum, automatic failover, split-brain prevention',
		layer: 'proxmox',
		risk: 'high',
		compatibleServers: ['db-primary', 'db-replica']
	},
	{
		id: 'disk-io',
		name: 'Disk I/O Stress',
		shortName: 'I/O Saturation',
		description: 'Membebani disk I/O untuk menguji performa transmisi log Alloy serta latensi write database PostgreSQL.',
		whatItTests: 'Alloy log transmission, PostgreSQL write latency, VictoriaMetrics ingestion rate',
		layer: 'proxmox',
		risk: 'medium',
		compatibleServers: ['db-primary', 'db-replica', 'observer']
	},
	{
		id: 'disk-space',
		name: 'Disk Space Exhaustion',
		shortName: 'Disk Full',
		description: 'Mensimulasikan disk penuh pada server Observer atau Database untuk memastikan alerting dini berfungsi.',
		whatItTests: 'Early alerting system, PostgreSQL WAL files, VictoriaLogs storage',
		layer: 'proxmox',
		risk: 'high',
		compatibleServers: ['observer', 'db-primary']
	},
	{
		id: 'dns-failure',
		name: 'DNS Resolution Failure',
		shortName: 'DNS Latency / Failure',
		description: 'Mengganggu koneksi DNS internal untuk menguji alur automation (Ansible/Terraform/Runner).',
		whatItTests: 'Ansible/Terraform/Drizzle DNS dependency, GitHub Runner connectivity',
		layer: 'proxmox',
		risk: 'medium',
		compatibleServers: ['automation']
	},
	{
		id: 'container-kill',
		name: 'Container Kill',
		shortName: 'SIGKILL Container',
		description: 'Mematikan container secara paksa untuk menguji auto-healing cloudflared dan elastisitas nomad.',
		whatItTests: 'Auto-healing (cloudflared), elastic scaling (haproxy, pgbouncer, backend bun)',
		layer: 'nomad',
		risk: 'medium',
		compatibleServers: ['cloudflared', 'haproxy', 'pgbouncer', 'backend-bun']
	},
	{
		id: 'oom',
		name: 'Sudden OOM',
		shortName: 'Out of Memory',
		description: 'Memaksa container melampaui batas memori untuk memastikan Nomad Autoscaler merespons dengan benar.',
		whatItTests: 'Nomad Autoscaler OOM response, container memory limit enforcement',
		layer: 'nomad',
		risk: 'medium',
		compatibleServers: ['backend-bun', 'pgbouncer']
	},
	{
		id: 'cpu-memory-stress',
		name: 'CPU & Memory Stress',
		shortName: 'Resource Saturation',
		description: 'Menyatukan beban CPU dan RAM untuk menguji pemicu auto-scale sebelum alokasi Nomad kehabisan resource.',
		whatItTests: 'Auto-scale trigger metrics, Nomad allocation exhaustion',
		layer: 'nomad',
		risk: 'medium',
		compatibleServers: ['backend-bun', 'pgbouncer', 'nomad-autoscaler']
	},
	{
		id: 'latency-injection',
		name: 'Network Latency Injection',
		shortName: '+Delay (netem)',
		description: 'Menginjeksi delay jaringan untuk menguji timeout, retry policy, dan circuit breaker.',
		whatItTests: 'Timeout handling, retry policy, circuit breaker (Bun → Consul → PgBouncer)',
		layer: 'nomad',
		risk: 'low',
		compatibleServers: ['backend-bun', 'consul', 'pgbouncer']
	},
	{
		id: 'packet-chaos',
		name: 'Packet Loss / Corruption',
		shortName: 'Flaky Network',
		description: 'Menginjeksi packet loss dan corruption untuk menguji konsistensi konsensus Raft Consul Cluster.',
		whatItTests: 'Consul cluster consistency, Raft consensus under flaky network',
		layer: 'nomad',
		risk: 'medium',
		compatibleServers: ['consul', 'backend-bun']
	},
	{
		id: 'dns-container',
		name: 'DNS Failure (Container)',
		shortName: 'Consul DNS Failure',
		description: 'Mensimulasikan kegagalan Consul DNS resolve untuk memastikan ketahanan fallback caching.',
		whatItTests: 'Backend Bun DNS fallback, Cloudflared resilience, Consul DNS dependency',
		layer: 'nomad',
		risk: 'high',
		compatibleServers: ['consul', 'backend-bun', 'cloudflared']
	}
];

export function getBaseTopology(): NodeStatus[] {
	return [
		{ id: 'cloudflared', name: 'Cloudflared', type: 'gateway', status: 'online', load: 'OK' },
		{ id: 'haproxy', name: 'HAProxy', type: 'gateway', status: 'online', load: '42%' },
		{ id: 'backend-bun', name: 'Backend Bun (×2)', type: 'backend', status: 'online', load: '30%' },
		{ id: 'pgbouncer', name: 'PgBouncer', type: 'cache', status: 'online', load: '22%' },
		{ id: 'db-primary', name: 'DB Primary', type: 'db', status: 'online', load: '18%' },
		{ id: 'db-replica', name: 'DB Replica', type: 'db', status: 'online', load: '5%' },
		{ id: 'consul', name: 'Consul (×3)', type: 'backend', status: 'online', load: 'QUORUM' },
		{ id: 'observer', name: 'Observer', type: 'observer', status: 'online', load: 'OK' }
	];
}

export function computeTopology(chaosId: string, serverId: string): NodeStatus[] {
	return getBaseTopology().map((node) => {
		if (node.id === serverId) {
			if (['network-partition', 'disk-space', 'container-kill', 'oom', 'dns-container'].includes(chaosId)) {
				return { ...node, status: 'offline', load: 'FAULT' };
			}
			return { ...node, status: 'degraded', load: 'STRESS' };
		}
		return node;
	});
}

export function buildScenarioLogs(chaosId: string, serverLabel: string): ScenarioLog[] {
	const map: Record<string, ScenarioLog[]> = {
		'network-partition': [
			{ offsetSec: 1, text: `[Chaos] Applying iptables DROP rules on ${serverLabel}... Network isolated.`, level: 'warn', flowStep: { step: 1, text: `${serverLabel} network isolated`, status: 'failed' } },
			{ offsetSec: 4, text: '[Patroni] Leader lease expired. Initiating Raft election...', level: 'error', flowStep: { step: 2, text: 'Patroni quorum election triggered', status: 'active' } },
			{ offsetSec: 10, text: '[Patroni] Replica promoted to Leader. No split-brain detected.', level: 'info' },
			{ offsetSec: 18, text: '[Chaos] Removing iptables rules. Network partition lifted.', level: 'info', flowStep: { step: 3, text: 'Network restored, old leader rejoins as replica', status: 'completed' } },
			{ offsetSec: 22, text: '[Patroni] Old primary rejoined cluster as standby replica. Cluster stable.', level: 'success' }
		],
		'disk-io': [
			{ offsetSec: 1, text: `[Chaos] Starting fio stress on ${serverLabel} disk...`, level: 'warn', flowStep: { step: 1, text: 'Disk I/O saturated — write queue growing', status: 'failed' } },
			{ offsetSec: 5, text: '[Alloy] Log transmission latency increased: 340ms avg.', level: 'warn' },
			{ offsetSec: 10, text: '[PostgreSQL] Write latency spike detected: p99 = 820ms.', level: 'error', flowStep: { step: 2, text: 'PostgreSQL write latency elevated', status: 'active' } },
			{ offsetSec: 18, text: '[Chaos] Stopping fio stress. Disk I/O returning to normal.', level: 'info', flowStep: { step: 3, text: 'I/O normalized — latency recovering', status: 'completed' } },
			{ offsetSec: 22, text: '[PostgreSQL] Write latency back to p99 = 14ms.', level: 'success' }
		],
		'container-kill': [
			{ offsetSec: 1, text: `[Chaos] Sending SIGKILL to ${serverLabel} container...`, level: 'error', flowStep: { step: 1, text: `${serverLabel} container killed`, status: 'failed' } },
			{ offsetSec: 3, text: '[Nomad] Health check failed. Scheduling replacement container...', level: 'warn', flowStep: { step: 2, text: 'Nomad scheduling replacement', status: 'active' } },
			{ offsetSec: 9, text: '[Nomad] Replacement container deployed. Health checks passing.', level: 'info', flowStep: { step: 3, text: 'Replacement container healthy', status: 'completed' } },
			{ offsetSec: 12, text: `[${serverLabel}] Service fully restored. Auto-heal complete.`, level: 'success' }
		]
	};

	if (map[chaosId]) return map[chaosId];

	return [
		{ offsetSec: 1, text: `[Chaos] Initiating fault injection (${chaosId}) on ${serverLabel}...`, level: 'warn', flowStep: { step: 1, text: `Fault injection active on ${serverLabel}`, status: 'failed' } },
		{ offsetSec: 5, text: `[Observability] Telemetry anomaly detected on ${serverLabel}.`, level: 'warn', flowStep: { step: 2, text: 'Self-healing & resilience policies evaluating', status: 'active' } },
		{ offsetSec: 15, text: `[Chaos] Fault injection clearing on ${serverLabel}. Recovering state...`, level: 'info', flowStep: { step: 3, text: 'Services recovering and re-establishing baseline', status: 'completed' } },
		{ offsetSec: 20, text: `[System] Node ${serverLabel} healthy. All sanity checks passed.`, level: 'success' }
	];
}

class ChaosService {
	private activeExecution: ActiveExecution | null = null;
	private logsBuffer: LogEntry[] = [
		{
			id: 'sys-init-1',
			timestamp: new Date().toLocaleTimeString(),
			text: 'Mivein Chaos Engine backend active. Ready for fault injection experiments.',
			level: 'info'
		}
	];
	private tickInterval: ReturnType<typeof setInterval> | null = null;

	constructor() {
		this.startEngineLoop();
	}

	private startEngineLoop() {
		if (this.tickInterval) clearInterval(this.tickInterval);
		this.tickInterval = setInterval(() => {
			this.onTick();
		}, 1000);
	}

	private onTick() {
		if (!this.activeExecution || this.activeExecution.status !== 'RUNNING') return;

		this.activeExecution.elapsedSec += 1;
		const targetServer = SERVERS.find((s) => s.id === this.activeExecution!.targetId);
		const targetLabel = targetServer?.label || this.activeExecution.targetId;
		const plannedLogs = buildScenarioLogs(this.activeExecution.chaosId, targetLabel);

		const matchedLog = plannedLogs.find((l) => l.offsetSec === this.activeExecution!.elapsedSec);
		if (matchedLog) {
			this.addLog(matchedLog.text, matchedLog.level);
			if (matchedLog.flowStep) {
				const stepNum = matchedLog.flowStep.step;
				this.activeExecution.currentFlowSteps = this.activeExecution.currentFlowSteps.map((fs) => {
					if (fs.step === stepNum) return matchedLog.flowStep!;
					if (fs.step < stepNum) return { ...fs, status: 'completed' };
					return fs;
				});
			}
		}

		if (this.activeExecution.elapsedSec >= this.activeExecution.durationSec) {
			this.finish();
		}
	}

	public inject(chaosId: string, targetId: string, durationSec = 25) {
		const server = SERVERS.find((s) => s.id === targetId) || { label: targetId };
		const chaos = CHAOS_TYPES.find((c) => c.id === chaosId) || { name: chaosId };

		const initialFlowSteps: FlowStep[] = [
			{ step: 1, text: `${server.label}: Fault injection active`, status: 'active' },
			{ step: 2, text: 'Cluster self-healing & failover evaluation', status: 'pending' },
			{ step: 3, text: 'Recovery completed & baseline restored', status: 'pending' }
		];

		const execution: ActiveExecution = {
			id: `exec-${Date.now()}`,
			chaosId,
			targetId,
			durationSec,
			elapsedSec: 0,
			startedAt: new Date().toISOString(),
			status: 'RUNNING',
			currentFlowSteps: initialFlowSteps,
			currentTopology: computeTopology(chaosId, targetId)
		};

		this.activeExecution = execution;
		this.addLog(`>>> [BACKEND] STARTING FAULT INJECTION: ${chaos.name} → ${server.label} (${durationSec}s TTL)`, 'warn');

		return execution;
	}

	public abort() {
		if (!this.activeExecution) return null;
		this.addLog(`🛑 [BACKEND] ABORT: Rolling back fault injection for ${this.activeExecution.chaosId}...`, 'error');
		this.activeExecution.status = 'ABORTED';
		const prev = this.activeExecution;
		this.activeExecution = null;
		this.addLog('[Rollback] Infrastructure restored to HEALTHY baseline.', 'success');
		return prev;
	}

	private finish() {
		if (!this.activeExecution) return;
		this.addLog(`✅ [BACKEND] COMPLETED: Fault injection on ${this.activeExecution.targetId} passed all resilience checks.`, 'success');
		this.activeExecution.status = 'COMPLETED';
		this.activeExecution = null;
	}

	public getActiveExecution() {
		return this.activeExecution;
	}

	public getTopology(): NodeStatus[] {
		if (this.activeExecution && this.activeExecution.status === 'RUNNING') {
			return this.activeExecution.currentTopology;
		}
		return getBaseTopology();
	}

	public addLog(text: string, level: LogLevel = 'info') {
		const entry: LogEntry = {
			id: Math.random().toString(36).substring(2, 9),
			timestamp: new Date().toLocaleTimeString(),
			text,
			level
		};
		this.logsBuffer.push(entry);
		if (this.logsBuffer.length > 200) {
			this.logsBuffer.shift();
		}
		return entry;
	}

	public getLogs(limit = 100, level?: string): LogEntry[] {
		let result = [...this.logsBuffer];
		if (level && level !== 'all') {
			result = result.filter((l) => l.level === level);
		}
		return result.slice(-limit);
	}
}

export const chaosService = new ChaosService();
````

## File: src/modules/telemetry/telemetry.routes.ts
````typescript
// src/modules/telemetry/telemetry.routes.ts
import { Elysia, t } from 'elysia';
import { telemetryService } from './telemetry.service';
import { chaosService } from '../chaos/chaos.service';

export const telemetryRoutes = new Elysia({ prefix: '/api/v1/telemetry' })
	.get('/metrics', async () => {
		const metrics = await telemetryService.getMetrics();
		return {
			success: true,
			data: metrics
		};
	})
	.get('/health', () => telemetryService.getHealth())
	.get('/logs', ({ query }) => {
		const limit = query.limit ? parseInt(query.limit, 10) : 100;
		const level = query.level;
		const logs = chaosService.getLogs(limit, level);
		return {
			success: true,
			data: logs
		};
	}, {
		query: t.Object({
			limit: t.Optional(t.String()),
			level: t.Optional(t.String())
		})
	})
	.post('/logs', ({ body }) => {
		const { text, level } = body;
		const entry = chaosService.addLog(text, (level as any) || 'info');
		return {
			success: true,
			data: entry
		};
	}, {
		body: t.Object({
			text: t.String(),
			level: t.Optional(t.String())
		})
	});
````

## File: src/modules/telemetry/telemetry.service.ts
````typescript
// src/modules/telemetry/telemetry.service.ts
import { chaosService } from '../chaos/chaos.service';

const VM_URL = process.env.VICTORIA_METRICS_URL || 'http://192.168.200.200:8428';

export interface TelemetryMetrics {
	rps: number;
	errorRate: number;
	p99Latency: number;
	avgLatency: number;
	systemHealth: 'HEALTHY' | 'DEGRADED' | 'CRITICAL';
	timestamp: string;
}

interface PromQLResponse {
	status: string;
	data?: {
		result?: Array<{
			value?: [number, string];
		}>;
	};
}

async function queryVM(promql: string): Promise<number | null> {
	try {
		const res = await fetch(`${VM_URL}/api/v1/query?query=${encodeURIComponent(promql)}`, {
			signal: AbortSignal.timeout(1000)
		});
		if (!res.ok) return null;
		const json = (await res.json()) as PromQLResponse;
		const val = json?.data?.result?.[0]?.value?.[1];
		return val ? parseFloat(val) : null;
	} catch {
		return null;
	}
}

export class TelemetryService {
	public async getMetrics(): Promise<TelemetryMetrics> {
		const active = chaosService.getActiveExecution();

		// Check if active chaos execution is altering the metrics
		if (active && active.status === 'RUNNING') {
			const chaosId = active.chaosId;
			const remaining = active.durationSec - active.elapsedSec;
			const ending = remaining <= 3;

			if (ending) {
				return {
					rps: 1380 + Math.floor(Math.random() * 20),
					errorRate: 0.04,
					p99Latency: 22,
					avgLatency: 20,
					systemHealth: 'DEGRADED',
					timestamp: new Date().toISOString()
				};
			}

			if (chaosId.includes('network-partition') || chaosId.includes('disk-space')) {
				return {
					rps: 280 + Math.floor(Math.random() * 30),
					errorRate: Number((21.5 + Math.random() * 2).toFixed(2)),
					p99Latency: 950 + Math.floor(Math.random() * 50),
					avgLatency: 920,
					systemHealth: 'CRITICAL',
					timestamp: new Date().toISOString()
				};
			}

			if (chaosId.includes('container-kill') || chaosId.includes('oom')) {
				return {
					rps: 820 + Math.floor(Math.random() * 40),
					errorRate: Number((7.8 + Math.random()).toFixed(2)),
					p99Latency: 275 + Math.floor(Math.random() * 20),
					avgLatency: 260,
					systemHealth: 'CRITICAL',
					timestamp: new Date().toISOString()
				};
			}

			if (chaosId.includes('latency') || chaosId.includes('dns')) {
				return {
					rps: 1090 + Math.floor(Math.random() * 30),
					errorRate: Number((2.0 + Math.random() * 0.4).toFixed(2)),
					p99Latency: 515 + Math.floor(Math.random() * 25),
					avgLatency: 490,
					systemHealth: 'DEGRADED',
					timestamp: new Date().toISOString()
				};
			}

			return {
				rps: 1040 + Math.floor(Math.random() * 30),
				errorRate: Number((4.2 + Math.random() * 0.5).toFixed(2)),
				p99Latency: 190 + Math.floor(Math.random() * 15),
				avgLatency: 180,
				systemHealth: 'DEGRADED',
				timestamp: new Date().toISOString()
			};
		}

		// Try to query real VictoriaMetrics if available
		const rpsPromQL = 'sum(rate(haproxy_frontend_http_requests_total[1m]))';
		const errPromQL = '(sum(rate(haproxy_frontend_http_responses_total{code=~"5.."}[1m])) / sum(rate(haproxy_frontend_http_requests_total[1m]))) * 100';
		const p99PromQL = 'histogram_quantile(0.99, sum(rate(haproxy_frontend_http_request_duration_seconds_bucket[1m])) by (le)) * 1000';

		const [rawRps, rawErr, rawP99] = await Promise.all([
			queryVM(rpsPromQL),
			queryVM(errPromQL),
			queryVM(p99PromQL)
		]);

		if (rawRps !== null && rawErr !== null && rawP99 !== null) {
			const rps = Math.round(rawRps);
			const errorRate = Number(isNaN(rawErr) ? 0 : rawErr.toFixed(2));
			const p99Latency = Math.round(rawP99);

			let systemHealth: 'HEALTHY' | 'DEGRADED' | 'CRITICAL' = 'HEALTHY';
			if (errorRate > 5 || p99Latency > 500) systemHealth = 'DEGRADED';
			if (errorRate > 20) systemHealth = 'CRITICAL';

			return {
				rps,
				errorRate,
				p99Latency,
				avgLatency: Math.round(p99Latency * 0.65),
				systemHealth,
				timestamp: new Date().toISOString()
			};
		}

		// Resilient realistic baseline telemetry
		const jitter = Math.floor(Math.sin(Date.now() / 2000) * 20);
		return {
			rps: 1420 + jitter,
			errorRate: 0.02,
			p99Latency: 18,
			avgLatency: 16,
			systemHealth: 'HEALTHY',
			timestamp: new Date().toISOString()
		};
	}

	public getHealth() {
		const active = chaosService.getActiveExecution();
		return {
			success: true,
			data: {
				status: active ? 'DEGRADED' : 'HEALTHY',
				nodesTotal: 8,
				nodesOnline: active ? 7 : 8,
				uptime: '99.98%',
				engine: 'Mivein Chaos Engine (Bun + Elysia)'
			}
		};
	}
}

export const telemetryService = new TelemetryService();
````

## File: src/modules/topology/topology.routes.ts
````typescript
// src/modules/topology/topology.routes.ts
import { Elysia } from 'elysia';
import { chaosService } from '../chaos/chaos.service';

export const topologyRoutes = new Elysia({ prefix: '/api/v1/topology' })
	.get('/nodes', () => {
		const nodes = chaosService.getTopology();
		return {
			success: true,
			data: nodes
		};
	});
````

## File: src/modules/metrics.ts
````typescript
// src/modules/metrics.ts
import { Elysia } from 'elysia'

const VM_URL = process.env.VICTORIA_METRICS_URL || 'http://192.168.200.200:8428'

interface PromQLResponse {
  status: string
  data?: {
    resultType?: string
    result?: Array<{
      metric?: Record<string, string>
      value?: [number, string]
    }>
  }
}

async function queryVM(promql: string): Promise<number> {
  try {
    const res = await fetch(`${VM_URL}/api/v1/query?query=${encodeURIComponent(promql)}`)
    if (!res.ok) return 0
    
    const json = (await res.json()) as PromQLResponse
    const val = json?.data?.result?.[0]?.value?.[1]
    return val ? parseFloat(val) : 0
  } catch {
    return 0
  }
}

export const metricsModule = new Elysia({ prefix: '/api/v1/metrics' })
  .get('/summary', async () => {
    const rpsPromQL = 'sum(rate(haproxy_frontend_http_requests_total[1m]))'
    const errPromQL = '(sum(rate(haproxy_frontend_http_responses_total{code=~"5.."}[1m])) / sum(rate(haproxy_frontend_http_requests_total[1m]))) * 100'
    const p99PromQL = 'histogram_quantile(0.99, sum(rate(haproxy_frontend_http_request_duration_seconds_bucket[1m])) by (le)) * 1000'

    const [rawRps, rawErr, rawP99] = await Promise.all([
      queryVM(rpsPromQL),
      queryVM(errPromQL),
      queryVM(p99PromQL),
    ])

    const rps = Math.round(rawRps)
    const errorRate = Number(isNaN(rawErr) ? 0 : rawErr.toFixed(2))
    const p99Latency = Math.round(rawP99)

    let status = 'HEALTHY'
    if (errorRate > 5 || p99Latency > 500) status = 'DEGRADED'
    if (errorRate > 20) status = 'CRITICAL'

    return {
      success: true,
      data: {
        status,
        rps,
        errorRate,
        p99Latency,
        timestamp: new Date().toISOString()
      }
    }
  })
````

## File: src/modules/stream.ts
````typescript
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
````

## File: src/app.ts
````typescript
// src/app.ts
import { Elysia } from 'elysia';
import { cors } from '@elysiajs/cors';
import { swagger } from '@elysiajs/swagger';
import { metricsModule } from './modules/metrics';
import { streamModule } from './modules/stream';
import { chaosRoutes } from './modules/chaos/chaos.routes';
import { telemetryRoutes } from './modules/telemetry/telemetry.routes';
import { topologyRoutes } from './modules/topology/topology.routes';

export const app = new Elysia()
	.use(cors())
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
	.use(metricsModule)
	.use(streamModule)
	.use(chaosRoutes)
	.use(telemetryRoutes)
	.use(topologyRoutes);
````

## File: src/index.ts
````typescript
// src/index.ts
import { app } from './app'

app.listen(3000)

console.log(`Elysia metrics bridge running at http://localhost:${app.server?.port}`)
````

## File: AGENTS.md
````markdown
# AGENTS.md - Global Project Guidelines

Selalu diawali membaca file berikut:
`docs/read-first.md`


Dokumen ini berisi panduan global untuk AI Coding Agent saat bekerja pada repository ini.

---

## 1. Tech Stack
| Kategori | Spesifikasi / Tools |
| :--- | :--- |
| **Language** | TypeScript |
| **Runtime & Framework** | Bun v1.4.4, Elysia.js v1.4.30 |
| **Elysia Plugins** | • `@elysiajs/swagger` v1.3.1<br>• `@elysiajs/cors` v1.4.2<br>• `elysia-helmet` v3.1.0<br>• `elysia-compression` v0.0.7 |
| **Schema & Validation** | TypeBox (`@sinclair/typebox`) |
| **Database & ORM** | PostgreSQL, Drizzle ORM |
| **Infrastructure & HA** | PgBouncer, Consul, Patroni |
| **Package Manager** | `pnpm` |

---

## 2. Project Architecture
Repository ini mengikuti pola **Modular Monolith** dan ditulis di `src/folder-structure.md`.

---

## 3. Essential Commands

### Build & Development
- Install dependensi: `pnpm install`
- Jalankan local dev server: `pnpm dev -- --host`
- Build produksi: `pnpm build`

### Testing & Verification
- Unit & Integration tests: `pnpm test`
- E2E tests: `pnpm test:e2e`
- Type checking: `pnpm type-check`

### Linting & Formatting
- Check linter: `pnpm lint`
- Auto-fix lint & format: `pnpm format`

---

## 4. Execution Rules for AI
1. **Verifikasi**: Jalankan `pnpm type-check` dan `pnpm lint` sebelum menyelesaikan tugas.
2. **Keamanan**: Jangan pernah menaruh *hardcoded credentials*, API keys, atau rahasia lainnya di dalam kode.
3. **Dokumentasi**: Update berkas `.md` jika ada perubahan pada struktur project atau perintah penting.

---

## 5. Rules & Conventions

### Kode & Arsitektur
- **Strict TypeScript:** Tulis kode yang *type-safe* sepenuhnya tanpa `any` secara implisit.
- **Elysia Standards:** Manfaatkan fitur native Elysia seperti `t.Object` dari TypeBox untuk schema validation agar otomatis terhubung ke Swagger.
- **Drizzle ORM:** Prioritaskan sintaks query builder milik Drizzle untuk performa maksimal dan efisiensi eksekusi di atas runtime Bun.

### Workflow & Package Management
- Selalu gunakan **`pnpm`** sebagai *package manager* untuk instalasi dependensi dan eksekusi skrip.
- Eksekusi runtime dilakukan melalui engine **Bun**.
````

## File: repomix.config.json
````json
{
  "output": {
    "filePath": "mivein-fe.md",
    "style": "markdown"
  },
  "ignore": {
    "customPatterns": [
      ".env",
      "docs/*.sct.md",
      "docs/*.excalidraw",
      "**/node_modules/**",
      "**/.output/**",
      "**/.vercel/**",
      "**/.netlify/**",
      "**/.wrangler/**",
      "**/.svelte-kit/**",
      "**/build/**",
      "**/.DS_Store",
      "**/Thumbs.db",
      "**/vite.config.js.timestamp-*",
      "**/vite.config.ts.timestamp-*"
    ]
  }
}
````

## File: repomix.md
````markdown
repomix -o mivein-be.md --style markdown --ignore ".env,*.md,node_modules,.output,.vercel,.netlify,.wrangler,.svelte-kit,build,.DS_Store,Thumbs.db,vite.config.js.timestamp-*,vite.config.ts.timestamp-*"
repomix -o mivein-be.md --style markdown
````

## File: .env.example
````

````

## File: .gitignore
````
# dependencies (bun install)
node_modules

# output
out
dist
*.tgz

# code coverage
coverage
*.lcov

# logs
logs
_.log
report.[0-9]_.[0-9]_.[0-9]_.[0-9]_.json

# dotenv environment variable files
.env
.env.development.local
.env.test.local
.env.production.local
.env.local

# caches
.eslintcache
.cache
*.tsbuildinfo

# IntelliJ based IDEs
.idea

# Finder (MacOS) folder config
.DS_Store

# Only in Repomix exclude
# *.sct.md
# AGENTS.md
````

## File: index.ts
````typescript
import { Elysia } from 'elysia'
import { swagger } from '@elysiajs/swagger'

const app = new Elysia()
  .use(swagger({
    path: '/swagger'
  }))
  .get('/', () => 'Hello Elysia')
  .listen(3000)

console.log(
  `🦊 Elysia is running at ${app.server?.hostname}:${app.server?.port}`
)
````

## File: package.json
````json
{
  "name": "mivein-be-bun-app",
  "module": "src/index.ts",
  "type": "module",
  "private": true,
  "scripts": {
    "dev": "bun --watch src/index.ts",
    "start": "bun run src/index.ts",
    "build": "bun build src/index.ts --outdir dist --target bun",
    "typecheck": "bun x tsc --noEmit"
  },
  "devDependencies": {
    "@types/bun": "1.4.4"
  },
  "peerDependencies": {
    "typescript": "^7"
  },
  "dependencies": {
    "@elysiajs/cors": "^1.4.2",
    "@elysiajs/swagger": "^1.3.1",
    "elysia": "^1.4.30",
    "elysia-compression": "^0.0.7",
    "elysia-helmet": "^3.1.0"
  }
}
````

## File: README.md
````markdown
# mivein-be-bun-app

To install dependencies:

```bash
bun install
```

To run:

```bash
bun run index.ts
```

To type check:

```bash
bun check
```

Run `bun fmt` to format the code.

This project was created using `bun init` in bun v1.4.4. [Bun](https://bun.com) is a fast all-in-one JavaScript runtime.
````

## File: tsconfig.json
````json
{
  "compilerOptions": {
    // Environment setup & latest features
    "lib": ["ESNext"],
    "target": "ESNext",
    "module": "Preserve",
    "moduleDetection": "force",
    "jsx": "react-jsx",
    "allowJs": true,
    "types": ["bun"],

    // Bundler mode
    "moduleResolution": "bundler",
    "allowImportingTsExtensions": true,
    "verbatimModuleSyntax": true,
    "noEmit": true,

    // Best practices
    "strict": true,
    "skipLibCheck": true,
    "noFallthroughCasesInSwitch": true,
    "noUncheckedIndexedAccess": true,
    "noImplicitOverride": true,

    // Some stricter flags (disabled by default)
    "noUnusedLocals": false,
    "noUnusedParameters": false,
    "noPropertyAccessFromIndexSignature": false
  }
}
````
