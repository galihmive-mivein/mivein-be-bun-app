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