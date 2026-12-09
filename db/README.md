# Database

Fondasi memakai PostgreSQL 17 dan driver `pg` dengan query SQL berparameter, tanpa ORM.

- `migrations/`: migration skema milik TK-01; saat ini kosong.
- `seeds/`: data demo sintetis milik TK-01; saat ini kosong.
- `src/db/pool.js`: factory koneksi bersama. Tidak membuka koneksi ketika aplikasi di-import.
- `npm run db:check`: memeriksa koneksi dengan `SELECT 1`; tidak membuat tabel.

Lokal memakai `DATABASE_URL` dari `.env`. Container Compose memakai `PGHOST`, `PGPORT`, `PGUSER`, `PGPASSWORD`, `PGDATABASE` agar password tidak perlu disisipkan ke URI. `createPool` memprioritaskan DATABASE_URL jika diberikan. Jangan menggunakan URL localhost milik host di dalam container.

Pemilik TK-01 harus menambahkan runner migration, migration tiga entitas sesuai kontrak, seed dua unit/empat akun, dan pengujian constraint. Tentukan tipe ID sebelum TK-02 menulis validasi ID. Tidak ada migration atau seed otomatis saat startup.

Pemanggil bertanggung jawab menangani error pool, melepas client transaksi dengan `finally`, dan memanggil `pool.end()` pada shutdown. Query harus memakai parameter; identitas dan scope akses mengikuti kontrak server.
