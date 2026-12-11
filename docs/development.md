# Fondasi implementasi

## Pilihan awal scaffold

Pilihan berikut ditetapkan sebagai baseline scaffold pada 9 Desember 2026 agar repo bisa dijalankan bersama. Perubahan harus dikoordinasikan melalui PR.

| Bagian | Pilihan |
| --- | --- |
| Bahasa | JavaScript ESM (`import` / `export`) |
| Runtime tim dan container | Node.js 24; `.nvmrc` menjadi acuan CI |
| Package manager | npm 11, commit `package-lock.json`, gunakan `npm ci` |
| Web | Express 5, EJS, parsing form bawaan Express |
| Database | PostgreSQL 17, `pg`, query SQL berparameter tanpa ORM |
| Test | `node:test` + `node:assert`, test HTTP memakai server lokal dan `fetch` |
| Lint | ESLint 10 flat config |
| Header keamanan awal | Helmet; konfigurasi auth/CSRF masih task terpisah |

Rentang engine juga mengizinkan Node.js 25/26 untuk pengembangan lokal, tetapi baseline tim tetap 24. JavaScript tidak memiliki langkah compile/build; Docker build adalah pengemasan aplikasi.

## Struktur aktual

```text
src/
  app.js             factory Express, konfigurasi EJS, parser, health, error handler
  server.js          proses listen dan shutdown
  config/env.js      validasi konfigurasi
  db/pool.js         factory pool PostgreSQL
  auth/              login, sesi, dan CSRF TK-01
  tickets/           router, service, validasi, dan adapter SQL TK-02
  views/             template EJS login, member, admin, dan halaman error
  public/            aset statis, dipasang di /assets
scripts/check-db.js  pemeriksaan koneksi, tanpa perubahan skema
db/                  petunjuk dan tempat migration/seed
tests/               pengujian fondasi
```

## Titik integrasi

- Tambahkan router auth dan tiket di `createApp()` setelah parser dan sebelum handler 404.
- `src/app.js` tidak memanggil `listen` dan tidak membuat koneksi DB saat import, sehingga mudah diuji tanpa DB.
- Tidak ada identitas palsu dari header atau query. TK-01 memasang middleware yang menghasilkan `req.user` dari sesi tepercaya. Titik injection auth/service/CSRF tersedia di `createApp`; lihat `ticket-backend.md`.
- TK-02 memisahkan logika tiket dari repository database. Gunakan repository in-memory hanya di test sementara DB belum selesai.
- Halaman login, member, dan admin memakai template EJS dan backend asli. Route tiket menolak akses tanpa identitas dari sesi.
- `/health` adalah liveness proses saja. Respons ini tidak membuktikan database terhubung atau fitur aplikasi siap. Readiness DB ditambahkan setelah integrasi.
- Error 400, 403, 404, 413, 500, dan 503 melewati `sendError` di `src/http-errors.js`. Browser yang meminta HTML menerima halaman `shared/error.ejs`, sedangkan klien lain tetap menerima JSON generik.

## Batas penyelesaian TK-00

Scaffold menyediakan scripts, lint/test, CI, Dockerfile, dan Compose lokal. TK-00 belum lengkap untuk semua task paralel: tipe ID, kategori, batas input, kontrak variabel EJS, sesi/cookie, hashing password, serta CSRF masih perlu disepakati dengan pemilik bagian terkait. Tabel, login, dan alur tiket end-to-end kini tersedia dan diuji dengan PostgreSQL. Modul TK-02 dan rincian validasi/view awal ada di `ticket-backend.md`.

CI menjalankan lint, test, validasi Compose dan build image. Pemeriksaan integrasi DB dan alur autentikasi/tiket ditambahkan bersama fitur tersebut, bukan diganti dengan health check.

## Memindahkan ke repo baru

Semua file proyek termasuk dotfile seperti `.github/`, `.gitignore`, `.nvmrc`, dan `.env.example` harus ikut. Jangan membawa `.env`, `node_modules`, credential, atau cache. File yang sudah diabaikan Git tetap sensitif jika disalin manual.

Buat repository remote kosong tanpa README bawaan untuk menghindari konflik awal. Dari folder proyek yang sudah diinisialisasi Git pada branch `main`:

```sh
git status --short
git add .
git diff --cached --stat
git commit -m "chore: initialize TiketKampus foundation"
git remote add origin <URL_REPO_BARU>
git push -u origin main
```

Ganti placeholder URL dengan remote milik tim. Perintah commit/push ini panduan untuk dijalankan setelah memeriksa file; scaffold tidak membuat repository remote, commit, atau push otomatis. Setelah push, aktifkan perlindungan main dan wajibkan review serta job CI `check`.

## Pemeriksaan saat penyiapan

- Instalasi bersih `npm ci` dari lockfile berhasil.
- `npm run check` lulus: lint dan lima test HTTP/konfigurasi pada Node.js 26.10.0 milik lingkungan lokal. Baseline Node.js 24 ditetapkan di CI dan image; belum dijalankan lokal.
- `docker compose --env-file .env.example config --quiet` lulus.
- Docker engine lokal belum aktif, sehingga build image, startup container, dan koneksi PostgreSQL belum diuji. Workflow CI sudah disiapkan, belum berjalan di remote.
- Tidak ada backend tiket, autentikasi, migration, seed, atau klaim isolasi tenant yang sudah lolos test pada tahap scaffold ini.
