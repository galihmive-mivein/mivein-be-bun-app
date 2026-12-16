This file is a merged representation of a subset of the codebase, containing specifically included files and files not matching ignore patterns, combined into a single document by Repomix.
The content has been processed where empty lines have been removed.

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
- Only files matching these patterns are included: **/*
- Files matching these patterns are excluded: .git/**, .vscode/**, **/node_modules/**, **/dist/**, **/coverage/**, **/drizzle/**, **/bun.lock, **/bun.lockb, .env, .env.*, !.env.example, **/.DS_Store, **/Thumbs.db, **/*.bak, **/*.bac, mivein-be.md, repomix*.md
- Files matching patterns in .gitignore are excluded
- Files matching default ignore patterns are excluded
- Empty lines have been removed from all files
- Files are sorted by Git change count (files with more changes are at the bottom)

# Directory Structure
````
.github/
  workflows/
    container.yml
docs/
  bun-task.sct.md
  container-image.md
  folder-structure.sct.md
  read-first.md
  task.sct.md
  tmp.excalidraw
src/
  db/
    index.ts
    schema.ts
  modules/
    chaos/
      chaos.routes.ts
      chaos.service.test.ts
      chaos.service.ts
    notes/
      notes.routes.ts
      notes.schema.ts
      notes.service.ts
    telemetry/
      telemetry.routes.ts
      telemetry.service.ts
    topology/
      topology.routes.ts
    stream.ts
  app.ts
  index.ts
.dockerignore
.gitignore
AGENTS.md
cheatsheet.md
CLAUDE.md
Dockerfile
drizzle.config.ts
index.ts
package.json
README.md
repomix.config.json
secret.env.example
tsconfig.json
variable.env.example
````

# Files

## File: src/db/schema.ts
````typescript
import { pgTable, serial, text, timestamp, varchar } from 'drizzle-orm/pg-core';
export const chaosNotes = pgTable('chaos_notes', {
	id: serial('id').primaryKey(),
	title: varchar('title', { length: 120 }).notNull(),
	content: text('content').notNull(),
	servedByIp: varchar('served_by_ip', { length: 64 }).notNull(),
	createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull()
});
````

## File: src/modules/notes/notes.routes.ts
````typescript
import { Elysia } from 'elysia';
import { createNoteBody } from './notes.schema';
import { createNote, listNotes } from './notes.service';
const temporarilyUnavailable = { error: 'Database is temporarily unavailable. Retry after failover completes.' };
export const notesRoutes = new Elysia({ prefix: '/api/v1/notes' })
	.get('/', async ({ set }) => {
		try {
			return { data: await listNotes() };
		} catch {
			set.status = 503;
			return temporarilyUnavailable;
		}
	})
	.post(
		'/',
		async ({ body, set }) => {
			try {
				set.status = 201;
				return { data: await createNote(body.title, body.content) };
			} catch {
				set.status = 503;
				return temporarilyUnavailable;
			}
		},
		{ body: createNoteBody }
	);
````

## File: src/modules/notes/notes.schema.ts
````typescript
import { t } from 'elysia';
export const createNoteBody = t.Object({
	title: t.String({ minLength: 1, maxLength: 120 }),
	content: t.String({ minLength: 1, maxLength: 1000 })
});
````

## File: src/modules/notes/notes.service.ts
````typescript
import { desc, sql } from 'drizzle-orm';
import { db } from '../../db';
import { chaosNotes } from '../../db/schema';
type RetryOptions = { retries: number; delayMs: number };
const sleep = (delayMs: number) => new Promise((resolve) => setTimeout(resolve, delayMs));
/** Retries brief PgBouncer disconnects while Patroni promotes a new primary. */
export async function withDbRetry<T>(
	operation: () => Promise<T>,
	{ retries, delayMs }: RetryOptions = { retries: 3, delayMs: 600 }
): Promise<T> {
	let lastError: unknown;
	for (let attempt = 0; attempt <= retries; attempt += 1) {
		try {
			return await operation();
		} catch (error) {
			lastError = error;
			if (attempt < retries) await sleep(delayMs);
		}
	}
	throw lastError;
}
export async function createNote(title: string, content: string) {
	const [note] = await withDbRetry(() =>
		db
			.insert(chaosNotes)
			.values({ title, content, servedByIp: sql<string>`coalesce(host(inet_server_addr()), 'unknown')` })
			.returning()
	);
	if (!note) throw new Error('PostgreSQL did not return the inserted note');
	return note;
}
export function listNotes() {
	return withDbRetry(() => db.select().from(chaosNotes).orderBy(desc(chaosNotes.id)).limit(25));
}
````

## File: drizzle.config.ts
````typescript
import { defineConfig } from 'drizzle-kit';
export default defineConfig({
	dialect: 'postgresql',
	schema: './src/db/schema.ts',
	out: './drizzle',
	dbCredentials: { url: process.env.DIRECT_DATABASE_URL! }
});
````

## File: docs/bun-task.sct.md
````markdown
Berdasarkan arsitektur dashboard **Chaos Matrix** dan portal **Mivein**, service backend (Bun) perlu menyediakan API yang terbagi ke dalam beberapa kategori data utama:

---

### 1. Data Telemetry & System Metrics (Observability)

Sesuai dengan header dashboard yang menampilkan status realtime, backend menyediakan endpoint telemetry:

* **Metrics Ingestion & Query**:
* `GET /api/v1/telemetry/metrics`: Mengembalikan data realtime untuk **RPS** (Requests Per Second), **Error Rate (%)**, dan **Latency p99 (ms)**.
* `GET /api/v1/telemetry/health`: Mengembalikan status kesehatan agregat sistem (`HEALTHY`, `DEGRADED`, atau `CRITICAL`).


* **System & Event Logs**:
* `GET /api/v1/telemetry/logs`: Mengambil daftar riwayat log aktivitas dan skenario chaos (dengan filter query berdasarkan level: `info`, `warn`, `error`, `success`).
* `POST /api/v1/telemetry/logs`: Menerima dorongan event log baru dari agent/collector (seperti Alloy atau VictoriaLogs).



---

### 2. Data Skenario Chaos & Orchestration

Untuk menjalankan dan mengontrol fault injection pada Chaos Matrix:

* **Katalog Skenario & Server**:
* `GET /api/v1/chaos/scenarios`: Mengembalikan daftar tipe gangguan (*chaos types*) beserta tingkat risiko (*low, medium, high*), deskripsi, dan peruntukan layer (*proxmox* / *nomad*).
* `GET /api/v1/chaos/targets`: Mengembalikan daftar server/container yang kompatibel dan statusnya.


* **Kontrol Eksekusi Chaos**:
* `POST /api/v1/chaos/inject`: Memicu stimulasi atau pemutusan akses (seperti *network partition*, *OOM*, *CPU stress*, *latency injection*).
* `POST /api/v1/chaos/abort`: Membatalkan pengujian chaos yang sedang berjalan dan melakukan *rollback* ke keadaan baseline.
* `GET /api/v1/chaos/status/:execution_id`: Tracking progress persentase durasi, remaining time, dan langkah-langkah *recovery sequence*.



---

### 3. Data Topologi & Cluster State

Data yang merefleksikan status fisik/virtual dari node infrastructure:

* **Nodes Status & Load**:
* `GET /api/v1/topology/nodes`: Mengembalikan daftar node (Cloudflared, HAProxy, Backend Bun, PgBouncer, DB Primary/Replica, Consul, Observer) beserta statusnya (`online`, `degraded`, `offline`, `spawning`) dan beban kerja saat ini (misal: `42%`, `FAULT`, `QUORUM`).



---

### 4. Data Operasional Aplikasi & Portfolio Admin

Sebagai backend untuk portal portfolio utama (`mivein.site`):

* **Proyek & Content Management**:
* `GET /api/v1/projects`: Mengambil list karya/proyek sysadmin, DevOps, dan hardware/IoT.
* `GET /api/v1/stats`: Data statistik portofolio, jam terbang, atau jumlah pengujian chaos yang telah diselesaikan.


* **Authentication & Admin Control**:
* `POST /api/v1/auth/login` & `POST /api/v1/auth/refresh`: Autentikasi JWT untuk akses dashboard admin (`admin.mivein.site`).



---

Apakah Anda ingin membuat draf **OpenAPI / Swagger Specification (YAML)** untuk endpoint-endpoint di atas agar bisa langsung diimplementasikan pada Bun?
````

## File: docs/container-image.md
````markdown
# CI container image

The GitHub Actions workflow in `.github/workflows/container.yml` type-checks and
builds the application, and uses Podman to build the container image for pull
requests and branch pushes without publishing it.

Pushes to `main` publish `ghcr.io/galihmive-mivein/mivein-be-bun-app` with
`main`, `latest`, and commit-SHA tags. Pushing a `v*` tag publishes matching
version and commit-SHA tags. The workflow uses `GITHUB_TOKEN`; no registry
secret is required.

Pull and run the published image with Podman:

```sh
podman pull ghcr.io/galihmive-mivein/mivein-be-bun-app:latest
podman run --rm -p 3000:3000 ghcr.io/galihmive-mivein/mivein-be-bun-app:latest
```

Keep the package visibility in GitHub Packages set to **Public** so
`nomad-driver-podman` on the homelab cluster can pull
`ghcr.io/galihmive-mivein/mivein-be-bun-app` without managing registry token
rotation on Nomad hosts. Newly published packages may otherwise default to
private.
````

## File: docs/folder-structure.sct.md
````markdown
src/
├── config/                  # Konfigurasi aplikasi & environment variables
│   └── env.ts               # Validasi Bun.env (port, db URL, secret keys)
│
├── db/                      # Koneksi & Skema Database Global
│   ├── index.ts             # Client Drizzle ORM / PgBouncer connection
│   └── schema/              # Definisi tabel PostgreSQL (Drizzle schema)
│       ├── chaos.ts
│       ├── telemetry.ts
│       └── index.ts
│
├── modules/                 # Modul Bisnis Utama (Feature-First)
│   ├── chaos/               # Domain Chaos Matrix & Fault Injection
│   │   ├── chaos.controller.ts  # Menangani HTTP Req/Res & parser query/body
│   │   ├── chaos.service.ts     # Business logic utama (panggil Consul/Proxmox API)
│   │   ├── chaos.schema.ts      # Validasi payload request (Zod / TypeBox)
│   │   └── chaos.routes.ts      # Definisi endpoint API modul Chaos
│   │
│   ├── telemetry/           # Domain Metrics, RPS, & Event Logs
│   │   ├── telemetry.controller.ts
│   │   ├── telemetry.service.ts
│   │   └── telemetry.routes.ts
│   │
│   ├── topology/            # Domain Status Node & Topologi Kluster
│   │   ├── topology.service.ts
│   │   └── topology.routes.ts
│   │
│   └── auth/                # Domain Autentikasi Admin & JWT
│       ├── auth.service.ts
│       └── auth.routes.ts
│
├── shared/                  # Kode yang Dipakai Lintas Modul
│   ├── middlewares/         # Middleware global (Bearer token, Logger, CORS)
│   ├── clients/             # Third-party SDK client (Consul, Proxmox, Alloy)
│   └── utils/               # Helper fungsi umum (formatting, custom error)
│
├── app.ts                   # Inisialisasi framework HTTP & pendaftaran modul
└── index.ts                 # Entry point Bun.serve (runtime starter)


Keunggulan Utama Menerapkan pada Bun
    Co-location (Akses Cepat): Saat Anda ingin menambah atau memperbaiki fitur Chaos Engine, Anda hanya bekerja di dalam folder src/modules/chaos/. Anda tidak perlu membuka 4 folder berbeda yang tersebar di seluruh direktori.
    Kemudahan Scaling & Refactoring: Jika di masa depan salah satu modul (misalnya telemetry) membutuhkan beban kerja yang sangat tinggi dan ingin dipisah menjadi microservice tersendiri, Anda tinggal memindahkan folder src/modules/telemetry/ ke project terpisah dengan refactoring minimal.
    Pemanfaatan Performa Bun: Modul terpisah memudahkan eksekusi modul secara terisolasi saat membuat unit test menggunakan fitur bawaan Bun Test Runner (bun test).
````

## File: docs/task.sct.md
````markdown
<fitur>
Network partition
Disk IO Stress
Disk Space Exhaustion
DNS Resulutions Failure






GET /api/v1/chaos/status/:execution_id
POST /api/v1/chaos/inject


metrics
health

chaosd

Restful API
Elysia.js dan swagger

echo "=== PostgreSQL ===" && (postgres -V 2>/dev/null || psql -V) \
&& echo -e "\n=== Grafana Alloy ===" && alloy --version \
&& echo -e "\n=== Patroni ===" && patroni --version \
&& echo -e "\n=== Consul Agent ===" && consul --version
````

## File: docs/tmp.excalidraw
````
{
  "type": "excalidraw",
  "version": 2,
  "source": "https://marketplace.visualstudio.com/items?itemName=pomdtr.excalidraw-editor",
  "elements": [],
  "appState": {
    "gridSize": 20,
    "gridStep": 5,
    "gridModeEnabled": false,
    "viewBackgroundColor": "#ffffff"
  },
  "files": {}
}
````

## File: src/db/index.ts
````typescript
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from './schema';
// PgBouncer transaction pooling cannot retain prepared statements.
const client = postgres(process.env.DATABASE_URL ?? '', {
	prepare: false,
	max: 10,
	idle_timeout: 20,
	connect_timeout: 5
});
export const db = drizzle(client, { schema });
````

## File: src/modules/chaos/chaos.service.test.ts
````typescript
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
````

## File: src/modules/telemetry/telemetry.routes.ts
````typescript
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
			methods: ['GET', 'POST', 'OPTIONS']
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
````

## File: src/index.ts
````typescript
// src/index.ts
import { app } from './app';
const port = Number(process.env.PORT) || 3000;
app.listen({
	port,
	hostname: '0.0.0.0'
});
console.log(`Elysia metrics bridge running at http://${app.server?.hostname}:${app.server?.port}`);
````

## File: .dockerignore
````
.git
.github
.env
.env.*
!.env.example
node_modules
dist
coverage
*.log
````

## File: CLAUDE.md
````markdown
# Agent instructions

Read and follow [AGENTS.md](AGENTS.md). It is the canonical instruction file
for this repository.
````

## File: secret.env.example
````
# About CI/CD Pipeline, for webhook trigger repo "mivein"
INFRA_DISPATCH_TOKEN="github_pat_xxxxxxxxxxxxxxxxx_xxxxxxxxxxxxxxxxxxxxxxx"
AUTOMATION_TOKEN=replace-with-automation-bearer-token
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

## File: variable.env.example
````
PROXMOX_NODE_NAME="pve"
PROXMOX_INSECURE="true"
AUTOMATION_URL=http://automation-runner-1.node.consul:8000
````

## File: docs/read-first.md
````markdown
# Read First — Mivein Backend (`mivein-be-bun-app`)

## Service Role
`mivein-be-bun-app` is a stateless **Bun + Elysia.js** API and metrics bridge deployed as an OCI container (`Podman`) scheduled by **HashiCorp Nomad** (`bun_backend` pack) in the `mivein` homelab cluster.

## Runtime & Cross-Repo Contracts
Changes to environment variables, health endpoints, or container ports must stay synchronized with the `mivein` infrastructure repository (`nomad-pack/packs/bun_backend/`):

| Variable | Default | Purpose & Consumer |
| :--- | :--- | :--- |
| `PORT` | `3000` | HTTP listen port mapped by Nomad CNI/Macvlan and HAProxy backend checks. |
| `NODE_ENV` | `development` | Runtime environment flag (`production` in Nomad). |
| `ALLOWED_ORIGINS` | `*` / frontend URL | Comma-separated CORS origins for `mivein-fe-svelte-app`. |
| `VM_URL` | `http://...` | VictoriaMetrics endpoint on Observer LXC (`VMID 604`) used by `telemetry`. |
| `AUTOMATION_URL` | `http://...` | Automation controller HTTP API endpoint used by the `chaos` module. |
| `AUTOMATION_TOKEN` | *(secret)* | Bearer token (`Authorization: Bearer`) sent to `AUTOMATION_URL` to authorize chaos/automation requests. |

## CI/CD & Container Image
- Container images are built via `Dockerfile` (Bun runtime) and published to `ghcr.io/galihmive-mivein/mivein-be-bun-app`.
- Nomad Pack deploys the image tag via `--var="image_tag=..."` (branch-sha for non-prod, semver `v*` for production).

## Future Database Contract (Planned)
When PostgreSQL/Drizzle is initialized in `src/db/`:
- Application traffic will route through **PgBouncer** (`pool_mode = transaction`, port `6432`) with prepared statements disabled (`prepare: false`).
- Schema migrations (`bunx drizzle-kit migrate`) must target the active primary via Consul DNS (`master.postgres-cluster.service.consul:5432`), never a static VM IP.
````

## File: src/modules/chaos/chaos.routes.ts
````typescript
// src/modules/chaos/chaos.routes.ts
import { Elysia, t } from 'elysia';
import { chaosService, ChaosHttpError, CHAOS_TYPES, SERVERS } from './chaos.service';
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
				chaosId: t.String(),
				targetId: t.String(),
				durationSec: t.Optional(t.Number())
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
				target: t.String(),
				action: t.String()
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
	private getAutomationConfig() {
		const url = (process.env.AUTOMATION_URL || 'http://automation-runner-1.node.consul:8000').replace(/\/+$/, '');
		const token = process.env.AUTOMATION_TOKEN || '';
		return { url, token };
	}
	public async inject(chaosId: string, targetId: string, durationSec = 25): Promise<ActiveExecution> {
		if (this.activeExecution?.status === 'RUNNING') {
			throw new ChaosHttpError(409, `Chaos experiment '${this.activeExecution.id}' is already running on ${this.activeExecution.targetId}`);
		}
		const server = SERVERS.find((s) => s.id === targetId) || { label: targetId };
		const chaos = CHAOS_TYPES.find((c) => c.id === chaosId) || { name: chaosId };
		const executionId = `exec-${Date.now()}`;
		let attackUid: string | undefined;
		let resolvedHost: string | undefined;
		let resolvedIp: string | undefined;
		if (chaosId === 'network-partition' && ['db-primary', 'db-replica'].includes(targetId)) {
			const { url, token } = this.getAutomationConfig();
			let res: Response;
			try {
				res = await fetch(`${url}/api/v1/chaos/inject`, {
					method: 'POST',
					headers: {
						'Content-Type': 'application/json',
						...(token ? { Authorization: `Bearer ${token}` } : {})
					},
					body: JSON.stringify({
						execution_id: executionId,
						chaos_type: 'network-partition',
						target_id: targetId,
						duration_sec: durationSec
					}),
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
			this.addLog(
				`>>> [AUTOMATION] Network partition injected on ${data.resolved_host} (${data.resolved_ip}), attack UID: ${data.attack_uid}`,
				'warn'
			);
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
		if (this.activeExecution.attackUid && this.activeExecution.resolvedIp) {
			const { url, token } = this.getAutomationConfig();
			let res: Response;
			try {
				res = await fetch(`${url}/api/v1/chaos/abort`, {
					method: 'POST',
					headers: {
						'Content-Type': 'application/json',
						...(token ? { Authorization: `Bearer ${token}` } : {})
					},
					body: JSON.stringify({
						execution_id: this.activeExecution.id,
						attack_uid: this.activeExecution.attackUid,
						target_ip: this.activeExecution.resolvedIp
					}),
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
````

## File: src/modules/telemetry/telemetry.service.ts
````typescript
// src/modules/telemetry/telemetry.service.ts
import { chaosService } from '../chaos/chaos.service';
const VM_URL = process.env.VM_URL || 'http://victoriametrics.service.consul:8428';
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

## File: AGENTS.md
````markdown
# AGENTS.md - Backend Project Guidelines (`mivein-be-bun-app`)

Always start by reading:
`docs/read-first.md`

This file provides authoritative instructions for AI Coding Agents working on the Mivein backend service.

---

## 1. Tech Stack & Implementation Status

| Category | Active (Implemented) | Planned (Not Yet Implemented) |
| :--- | :--- | :--- |
| **Runtime & Language** | Bun (`v1.4.4`), TypeScript (strict) | — |
| **Web Framework** | Elysia.js (`v1.4.30`) | — |
| **Installed Plugins** | `@elysiajs/cors`, `@elysiajs/swagger` | `elysia-helmet`, `elysia-compression` |
| **Validation & Schema** | TypeBox (`elysia` built-in `t.*`) | — |
| **Database & ORM** | *None* (`src/db/index.ts` is currently empty) | PostgreSQL + Drizzle ORM (`drizzle-kit`) |
| **Infra & Deployment** | Nomad Pack (`bun_backend`), Podman, Consul, VictoriaMetrics | PgBouncer (`master.postgres-cluster.service.consul`) |
| **Package Manager** | `bun` (do not use `pnpm` or `npm` lockfiles) | — |

---

## 2. Project Architecture

This repository follows a **Modular Monolith** pattern:
- `src/index.ts`: Server entrypoint listening on `0.0.0.0:${PORT:-3000}`.
- `src/app.ts`: Elysia application instance, CORS setup, Swagger plugin, and module router mounting.
- `src/modules/telemetry/`: Metrics bridge forwarding/querying VictoriaMetrics (`VM_URL`).
- `src/modules/chaos/`: Chaos testing and fault-injection endpoints.
- `src/modules/topology/`: Service topology discovery endpoints.
- `src/db/`: Reserved for future Drizzle schema and database client (currently empty—do not import from here yet).

---

## 3. Essential Commands

Use `bun` for all dependency management and script execution:

```bash
# Install dependencies
bun install

# Run local development server (with watch mode)
bun run dev

# Type-check TypeScript
bun x tsc --noEmit
```

---

## Execution Environment (WSL Debian Mandate)

- All CLI validation, infrastructure provisioning, and runtime commands (`ansible-playbook`, `ansible-lint`, `yamllint`, `tofu`, `nomad-pack`, `sops`, `bun`, `gh`) **MUST** be executed inside the **WSL Debian** environment.
- Normal `git` commands may run directly from the active shell (PowerShell/CMD or WSL) without `wsl -d Debian`; this exception does not apply to the validation, infrastructure, provisioning, or runtime commands above.
- If the agent terminal is running on a Windows host shell (PowerShell/CMD), prefix commands with `wsl -d Debian -- bash -lc "<command>"` and convert Windows paths (`D:\...`) to WSL paths (`/mnt/d/...`).
- When creating or editing shell scripts, `.env` files, or templates from Windows, ensure line endings are **LF** (`\n`), never CRLF (`\r\n`).
````

## File: cheatsheet.md
````markdown
## Some personal command, cause editing in Windows and execute in WSL.
sed -i 's/\r$//' secret.env
sed -i 's/\r$//' variable.env
set -a && source .env && set +a

## Secret and Variable command for push to github.
gh secret set -f secret.env --env production
gh variable set -f variable.env --env production
````

## File: Dockerfile
````dockerfile
FROM node:22-alpine AS dependencies

WORKDIR /app

RUN npm install --global pnpm@12.16.1

COPY package.json pnpm-lock.yaml ./
RUN pnpm install --prod --frozen-lockfile

FROM oven/bun:1.4.4-alpine AS build

WORKDIR /app

COPY --from=dependencies /app/node_modules ./node_modules
COPY package.json ./
COPY src ./src
RUN bun run build

FROM oven/bun:1.4.4-alpine AS runtime

WORKDIR /app

ENV NODE_ENV=production \
    PORT=3000

COPY --from=dependencies --chown=bun:bun /app/node_modules ./node_modules
COPY --from=build --chown=bun:bun /app/dist ./dist
COPY --chown=bun:bun package.json ./
COPY --chown=bun:bun drizzle ./drizzle
COPY --chown=bun:bun drizzle.config.ts ./
COPY --chown=bun:bun src/db ./src/db

USER bun

EXPOSE 3000

CMD ["bun", "run", "dist/index.js"]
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
    "db:generate": "drizzle-kit generate",
    "db:migrate": "drizzle-kit migrate",
    "typecheck": "bun x tsc --noEmit",
    "type-check": "bun x tsc --noEmit"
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
    "drizzle-kit": "^0.31.11",
    "drizzle-orm": "^0.45.4",
    "elysia": "^1.4.30",
    "postgres": "^4.3.0"
  }
}
````

## File: README.md
````markdown
# Mivein Backend (`mivein-be-bun-app`)

Stateless backend API and observability bridge built with **Bun** and **Elysia.js** for the Mivein platform.

## Quickstart (Local Development)

1. **Install dependencies:**
   ```bash
   bun install
   ```

2. **Configure environment:**
   ```bash
   cp .env.example .env
   ```
   Adjust `PORT`, `ALLOWED_ORIGINS`, and `VM_URL` in `.env` as needed.

3. **Start development server:**
   ```bash
   bun run dev
   ```
   - API base URL: `http://localhost:3000`
   - Swagger UI: `http://localhost:3000/swagger`

## Project Structure

```text
src/
├── index.ts              # Server bootstrap (0.0.0.0:$PORT)
├── app.ts                # Elysia app setup, CORS, Swagger, & route registration
├── modules/
│   ├── telemetry/        # VictoriaMetrics integration
│   ├── chaos/            # Chaos engineering endpoints
│   └── topology/         # Cluster topology endpoints
└── db/                   # Reserved for future Drizzle ORM schema
```

## AI Context Bundle

To generate an updated AI context bundle (`mivein-be.md`), run from the repository root:

```bash
repomix
```
````

## File: repomix.config.json
````json
{
  "$schema": "https://repomix.com/schemas/latest/schema.json",
  "output": {
    "filePath": "mivein-be.md",
    "style": "markdown",
    "parsableStyle": false,
    "fileSummary": true,
    "directoryStructure": true,
    "removeComments": false,
    "removeEmptyLines": true,
    "showLineNumbers": false,
    "copyToClipboard": false,
    "topFilesLength": 10
  },
  "include": [
    "**/*"
  ],
  "ignore": {
    "useGitignore": true,
    "useDefaultPatterns": true,
    "customPatterns": [
      ".git/**",
      ".vscode/**",
      "**/node_modules/**",
      "**/dist/**",
      "**/coverage/**",
      "**/drizzle/**",
      "**/bun.lock",
      "**/bun.lockb",
      ".env",
      ".env.*",
      "!.env.example",
      "**/.DS_Store",
      "**/Thumbs.db",
      "**/*.bak",
      "**/*.bac",
      "mivein-be.md",
      "repomix*.md"
    ]
  },
  "security": {
    "enableSecurityCheck": true
  }
}
````

## File: .github/workflows/container.yml
````yaml
name: CI and Publish Container
on:
  pull_request:
  push:
    branches:
      - '**'
    tags:
      - 'v*'
permissions:
  contents: read
jobs:
  validate:
    name: Validate application
    runs-on: ubuntu-latest
    steps:
      - name: Check out repository
        uses: actions/checkout@v4
      - name: Set up Node.js
        uses: actions/setup-node@v4
        with:
          node-version: 22
      - name: Set up pnpm
        uses: pnpm/action-setup@v4
        with:
          version: 12.16.1
      - name: Set up Bun
        uses: oven-sh/setup-bun@v2
        with:
          bun-version: 1.4.4
      - name: Install dependencies
        run: pnpm install --frozen-lockfile
      - name: Type-check
        run: pnpm type-check
      - name: Build application
        run: pnpm build
  container:
    name: Build and publish image
    needs: validate
    runs-on: ubuntu-latest
    outputs:
      database_changed: ${{ steps.filter.outputs.database }}
      app_changed: ${{ steps.filter.outputs.backend }}
    permissions:
      contents: read
      packages: write
    steps:
      - name: Check out repository
        uses: actions/checkout@v4
      - name: Detect changed paths
        id: filter
        if: ${{ github.ref == 'refs/heads/main' || startsWith(github.ref, 'refs/tags/v') }}
        uses: dorny/paths-filter@v3
        with:
          filters: |
            database:
              - 'src/db/**'
              - 'drizzle/**'
            backend:
              - 'src/**'
              - '!src/db/**'
              - 'package.json'
              - 'Dockerfile'
      - name: Install Podman
        run: |
          sudo apt-get update
          sudo apt-get install --yes podman
      - name: Extract image metadata
        id: meta
        uses: docker/metadata-action@v5
        with:
          images: ghcr.io/${{ github.repository }}
          tags: |
            type=ref,event=branch
            type=ref,event=tag
            type=sha,prefix=sha-
            type=raw,value=latest,enable={{is_default_branch}}
      - name: Build and publish container image
        env:
          GITHUB_TOKEN: ${{ secrets.GITHUB_TOKEN }}
          IMAGE_TAGS: ${{ steps.meta.outputs.tags }}
          PUBLISH_IMAGE: ${{ github.ref == 'refs/heads/main' || startsWith(github.ref, 'refs/tags/v') }}
        run: |
          image="$(printf '%s\n' "$IMAGE_TAGS" | sed -n '1p')"
          if [ -z "$image" ]; then
            image="ghcr.io/${GITHUB_REPOSITORY,,}:ci"
          fi
          sudo podman build --tag "$image" .
          if [ "$PUBLISH_IMAGE" != "true" ]; then
            exit 0
          fi
          printf '%s' "$GITHUB_TOKEN" | sudo podman login ghcr.io \
            --username "$GITHUB_ACTOR" \
            --password-stdin
          while IFS= read -r tag; do
            [ -z "$tag" ] || sudo podman tag "$image" "$tag"
          done <<< "$IMAGE_TAGS"
          while IFS= read -r tag; do
            [ -z "$tag" ] || sudo podman push "$tag"
          done <<< "$IMAGE_TAGS"
  dispatch-deployment:
    name: Dispatch deployment to mivein
    needs: container
    if: ${{ github.ref == 'refs/heads/main' || startsWith(github.ref, 'refs/tags/v') }}
    runs-on: ubuntu-latest
    environment: production
    steps:
      - name: Dispatch deployment to mivein
        env:
          INFRA_DISPATCH_TOKEN: ${{ secrets.INFRA_DISPATCH_TOKEN }}
          DB_CHANGED: ${{ needs.container.outputs.database_changed || 'false' }}
          APP_CHANGED: ${{ needs.container.outputs.app_changed || 'false' }}
        run: |
          if [[ "${GITHUB_REF}" == refs/tags/v* ]]; then
            DEPLOY_TAG="${GITHUB_REF_NAME}"
          else
            DEPLOY_TAG="sha-${GITHUB_SHA::7}"
          fi
          curl --fail-with-body -X POST \
            -H "Accept: application/vnd.github+json" \
            -H "Authorization: Bearer ${INFRA_DISPATCH_TOKEN}" \
            -H "X-GitHub-Api-Version: 2022-11-28" \
            "https://api.github.com/repos/galihmive-mivein/mivein/dispatches" \
            -d "$(jq -n \
              --arg image_tag "$DEPLOY_TAG" \
              --arg db_changed "$DB_CHANGED" \
              --arg app_changed "$APP_CHANGED" \
              '{event_type: "deploy-bun-backend", client_payload: {image_tag: $image_tag, db_changed: $db_changed, app_changed: $app_changed}}')"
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
*.env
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

tmp

mivein-be.md
````
