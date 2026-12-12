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