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