# TiketKampus

Prototipe SaaS laporan fasilitas kampus dengan pemisahan data per unit. Member membuat dan memantau laporan sendiri; admin mengelola laporan unitnya.

Repo berisi Express + EJS, PostgreSQL, login dan logout, alur tiket anggota dan admin, test, Docker Compose lokal, serta konfigurasi deployment ke AWS EC2.

## Menjalankan aplikasi lokal

Gunakan Node.js 24, npm 11, dan Docker. Salin .env.example ke .env, lalu jalankan:

```sh
npm ci
docker compose up -d --wait db
npm run db:migrate
npm run db:seed
npm run dev
```

Buka [http://127.0.0.1:3000/login](http://127.0.0.1:3000/login). Seed hanya mencetak password acak untuk akun yang baru dibuat. Lihat [panduan database dan akses](db/README.md) untuk akun, test PostgreSQL, dan perintah jika seluruh aplikasi memakai Compose.

`/health` memeriksa proses aplikasi. Dari proyek yang belum dikonfigurasi dengan database, `npm start` tetap bisa dipakai untuk pemeriksaan ini.

## Pemeriksaan

```sh
npm run lint
npm test
npm run check
docker compose --env-file .env.example config --quiet
docker compose -f compose.yaml -f compose.prod.yaml --env-file .env.example config --quiet
```

`npm run check` menjalankan lint dan test tanpa DB. `npm start` menjalankan server tanpa watcher. Tidak ada langkah compile untuk JavaScript. CI juga membangun image Docker; hasil remote baru tersedia setelah repo dipush dan workflow berjalan.

## Deployment

Produksi berjalan di satu EC2 dengan Docker Compose dan Caddy sebagai reverse proxy HTTPS. Setiap merge ke `main` membangun image ke GitHub Container Registry, lalu runner di EC2 men-deploy image tersebut. Langkah AWS, pemasangan runner, rollback, serta backup dan restore ada di [panduan deployment](docs/deployment.md).

```sh
scripts/deploy.sh                 # build dari commit aktif, migrate, jalankan, health check
scripts/backup.sh                 # pg_dump ke backups/
scripts/restore.sh <file.dump>    # ganti isi database dari dump
```

## Dokumen kerja tim

- [Instruksi agent](AGENTS.md): aturan kerja sebelum mengubah kode.
- [Requirement](docs/requirements.md): scope dan acceptance criteria.
- [Kontrak bersama](docs/contracts.md): route, form, akses, dan status.
- [Backend tiket TK-02](docs/ticket-backend.md): modul, wiring auth/DB/CSRF, kontrak view, dan batas pengujian.
- [UI anggota & panduan desain TK-03](docs/member-ui.md): hasil UI anggota, kontrak auth/CSRF, panduan admin TK-04, dan prompt lanjutan.
- [Panduan visual](DESIGN.md): token warna, tipografi, komponen bersama, dan aturan aksesibilitas.
- [Deployment](docs/deployment.md): EC2, Caddy, deploy, rollback, backup dan restore.
- [Fondasi dan integrasi](docs/development.md): pilihan alat, struktur, batas scaffold, dan cara memindahkan ke repo baru.
- [Arsitektur](docs/architecture.md): alasan dan konsekuensi keputusan.
- [Backlog tim](docs/backlog.md): pembagian task dan contoh prompt agent.
- [Kontribusi](CONTRIBUTING.md): branch, PR, dan review.
