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