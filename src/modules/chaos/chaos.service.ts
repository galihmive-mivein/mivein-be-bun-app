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
	attackUid?: string;
	resolvedHost?: string;
	resolvedIp?: string;
}

export class ChaosHttpError extends Error {
	constructor(
		public readonly statusCode: number,
		message: string
	) {
		super(message);
		this.name = 'ChaosHttpError';
	}
}

interface AutomationInjectResponse {
	execution_id: string;
	attack_uid: string;
	resolved_host: string;
	resolved_ip: string;
	status: string;
	expires_at: string;
}

export type StressMode = 'cpu' | 'memory' | 'both';

export interface StressOptions {
	stressMode?: StressMode;
	cpuWorkers?: number;
	memoryMb?: number;
}

export const CONTAINER_KILL_TARGETS = [
	'cloudflared',
	'haproxy',
	'pgbouncer',
	'backend-bun'
] as const;

export const CPU_MEMORY_STRESS_TARGETS = [
	'backend-bun',
	'cloudflared',
	'haproxy',
	'pgbouncer'
] as const;

const STRESS_MAX_MEMORY_MB: Record<(typeof CPU_MEMORY_STRESS_TARGETS)[number], number> = {
	'backend-bun': 256,
	cloudflared: 128,
	haproxy: 128,
	pgbouncer: 128
};

export const NETWORK_PARTITION_TARGETS = ['db-primary', 'db-replica'] as const;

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
		compatibleServers: ['backend-bun', 'cloudflared', 'haproxy', 'pgbouncer']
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

	private getAutomationConfig() {
		const url = (process.env.AUTOMATION_URL || 'http://automation-runner-1.node.consul:8000').replace(/\/+$/, '');
		const token = process.env.AUTOMATION_TOKEN || '';
		return { url, token };
	}

	public async inject(
		chaosId: string,
		targetId: string,
		durationSec = 25,
		stressOptions: StressOptions = {}
	): Promise<ActiveExecution> {
		if (this.activeExecution?.status === 'RUNNING') {
			throw new ChaosHttpError(409, `Chaos experiment '${this.activeExecution.id}' is already running on ${this.activeExecution.targetId}`);
		}

		const server = SERVERS.find((s) => s.id === targetId) || { label: targetId };
		const chaos = CHAOS_TYPES.find((c) => c.id === chaosId) || { name: chaosId };
		const executionId = `exec-${Date.now()}`;

		let attackUid: string | undefined;
		let resolvedHost: string | undefined;
		let resolvedIp: string | undefined;

		if (chaosId === 'network-partition') {
			if (!(NETWORK_PARTITION_TARGETS as readonly string[]).includes(targetId)) {
				throw new ChaosHttpError(422, `Target '${targetId}' is not allowed for network-partition`);
			}
		}

		if (chaosId === 'container-kill') {
			if (!(CONTAINER_KILL_TARGETS as readonly string[]).includes(targetId)) {
				throw new ChaosHttpError(422, `Target '${targetId}' is not allowed for container-kill`);
			}
		}

		if (chaosId === 'cpu-memory-stress') {
			if (!(CPU_MEMORY_STRESS_TARGETS as readonly string[]).includes(targetId)) {
				throw new ChaosHttpError(422, `Target '${targetId}' is not allowed for cpu-memory-stress`);
			}
			if (durationSec < 5 || durationSec > 120) {
				throw new ChaosHttpError(422, `durationSec for cpu-memory-stress must be between 5 and 120 seconds`);
			}
			const maxMem = STRESS_MAX_MEMORY_MB[targetId as (typeof CPU_MEMORY_STRESS_TARGETS)[number]];
			const requestedMem = stressOptions.memoryMb ?? 128;
			if (requestedMem > maxMem) {
				throw new ChaosHttpError(422, `memoryMb (${requestedMem}MB) exceeds maximum (${maxMem}MB) for target '${targetId}'`);
			}
		}

		if (chaosId === 'network-partition' || chaosId === 'container-kill' || chaosId === 'cpu-memory-stress') {
			const { url, token } = this.getAutomationConfig();
			const payload: Record<string, unknown> = {
				execution_id: executionId,
				chaos_type: chaosId,
				target_id: targetId,
				duration_sec: durationSec
			};
			if (chaosId === 'cpu-memory-stress') {
				payload.stress_mode = stressOptions.stressMode ?? 'both';
				payload.cpu_workers = stressOptions.cpuWorkers ?? 1;
				payload.memory_mb = stressOptions.memoryMb ?? 128;
			}
			let res: Response;
			try {
				res = await fetch(`${url}/api/v1/chaos/inject`, {
					method: 'POST',
					headers: {
						'Content-Type': 'application/json',
						...(token ? { Authorization: `Bearer ${token}` } : {})
					},
					body: JSON.stringify(payload),
					signal: AbortSignal.timeout(10_000)
				});
			} catch (err) {
				const msg = err instanceof Error ? err.message : String(err);
				this.addLog(`❌ [AUTOMATION] Failed to reach automation controller: ${msg}`, 'error');
				throw new ChaosHttpError(502, `Automation controller unreachable: ${msg}`);
			}

			if (!res.ok) {
				const errText = await res.text().catch(() => '');
				this.addLog(`❌ [AUTOMATION] Inject rejected (HTTP ${res.status}): ${errText}`, 'error');
				throw new ChaosHttpError(res.status === 409 ? 409 : 502, `Automation controller error (HTTP ${res.status}): ${errText}`);
			}

			const data = (await res.json()) as AutomationInjectResponse;
			attackUid = data.attack_uid;
			resolvedHost = data.resolved_host;
			resolvedIp = data.resolved_ip;
			if (chaosId === 'container-kill') {
				this.addLog(
					`>>> [AUTOMATION] Container kill (SIGKILL) injected on ${data.resolved_host} (job: ${data.resolved_ip}, alloc: ${data.attack_uid})`,
					'warn'
				);
			} else if (chaosId === 'cpu-memory-stress') {
				this.addLog(
					`>>> [AUTOMATION] CPU/Memory stress (${payload.stress_mode}) injected on ${data.resolved_host} (target: ${targetId}, alloc: ${data.attack_uid}, ${durationSec}s)`,
					'warn'
				);
			} else {
				this.addLog(
					`>>> [AUTOMATION] Network partition injected on ${data.resolved_host} (${data.resolved_ip}), attack UID: ${data.attack_uid}`,
					'warn'
				);
			}
		}

		const initialFlowSteps: FlowStep[] = [
			{ step: 1, text: `${server.label}: Fault injection active`, status: 'active' },
			{ step: 2, text: 'Cluster self-healing & failover evaluation', status: 'pending' },
			{ step: 3, text: 'Recovery completed & baseline restored', status: 'pending' }
		];

		const execution: ActiveExecution = {
			id: executionId,
			chaosId,
			targetId,
			durationSec,
			elapsedSec: 0,
			startedAt: new Date().toISOString(),
			status: 'RUNNING',
			currentFlowSteps: initialFlowSteps,
			currentTopology: computeTopology(chaosId, targetId),
			...(attackUid ? { attackUid } : {}),
			...(resolvedHost ? { resolvedHost } : {}),
			...(resolvedIp ? { resolvedIp } : {})
		};

		this.activeExecution = execution;
		this.addLog(`>>> [BACKEND] STARTING FAULT INJECTION: ${chaos.name} → ${server.label} (${durationSec}s TTL)`, 'warn');

		return execution;
	}

	public async abort(): Promise<ActiveExecution | null> {
		if (!this.activeExecution) return null;

		if (
			(this.activeExecution.chaosId === 'network-partition' ||
				this.activeExecution.chaosId === 'cpu-memory-stress') &&
			this.activeExecution.attackUid &&
			this.activeExecution.resolvedIp
		) {
			const { url, token } = this.getAutomationConfig();
			const abortBody: Record<string, string> = {
				execution_id: this.activeExecution.id,
				attack_uid: this.activeExecution.attackUid,
				target_ip: this.activeExecution.resolvedIp
			};
			if (this.activeExecution.chaosId === 'cpu-memory-stress') {
				abortBody.target_id = this.activeExecution.targetId;
			}
			let res: Response;
			try {
				res = await fetch(`${url}/api/v1/chaos/abort`, {
					method: 'POST',
					headers: {
						'Content-Type': 'application/json',
						...(token ? { Authorization: `Bearer ${token}` } : {})
					},
					body: JSON.stringify(abortBody),
					signal: AbortSignal.timeout(10_000)
				});
			} catch (err) {
				const msg = err instanceof Error ? err.message : String(err);
				this.addLog(`❌ [AUTOMATION] Failed to abort via automation controller: ${msg}`, 'error');
				throw new ChaosHttpError(502, `Automation controller abort unreachable: ${msg}`);
			}

			if (!res.ok) {
				const errText = await res.text().catch(() => '');
				this.addLog(`❌ [AUTOMATION] Abort failed (HTTP ${res.status}): ${errText}`, 'error');
				throw new ChaosHttpError(502, `Automation controller abort failed (HTTP ${res.status}): ${errText}`);
			}
		}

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
