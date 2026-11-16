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