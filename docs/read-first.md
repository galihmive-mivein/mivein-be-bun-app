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