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

