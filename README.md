<p align="center">
    <img src="docs/images/logo.svg" width="96" height="96" alt="">
</p>

<h1 align="center">TiketKampus</h1>

<p align="center"><em>Laporan fasilitas kampus, terpisah per unit.</em></p>

<p align="center">
    Prototipe Software as a Service untuk melaporkan dan menangani kerusakan fasilitas kampus.<br>
    Berjalan di AWS EC2 dengan Docker Compose, PostgreSQL, HTTPS otomatis, dan deploy otomatis dari GitHub.
</p>

<p align="center">
    <a href="https://50-17-11-45.sslip.io">Demo</a> ·
    <a href="#fitur">Fitur</a> ·
    <a href="#arsitektur">Arsitektur</a> ·
    <a href="#pilihan-teknologi">Teknologi</a> ·
    <a href="#cicd">CI/CD</a> ·
    <a href="docs/deployment.md">Panduan deployment</a>
</p>

<p align="center">
    <img src="docs/images/admin-daftar.png" width="800" alt="Halaman admin unit Lab Komputer berisi tiga laporan dengan status Terbuka, Diproses, dan Selesai">
</p>

<p align="center">
    <a href="https://github.com/Bakuwan/tiket-kampus/actions/workflows/ci-cd.yml"><img src="https://github.com/Bakuwan/tiket-kampus/actions/workflows/ci-cd.yml/badge.svg?branch=main" alt="Status CI/CD"></a>
    <img src="https://img.shields.io/badge/node-24-339933?style=flat-square" alt="Node.js 24">
    <img src="https://img.shields.io/badge/PostgreSQL-17-4169e1?style=flat-square" alt="PostgreSQL 17">
    <img src="https://img.shields.io/badge/runs%20on-AWS%20EC2-ff9900?style=flat-square" alt="Berjalan di AWS EC2">
</p>

## Ringkasan

TiketKampus adalah aplikasi SaaS untuk melaporkan kerusakan fasilitas kampus. Setiap unit kampus, misalnya Lab Komputer atau Perpustakaan, menjadi satu tenant. Anggota unit membuat laporan, lalu admin unit menanganinya sampai selesai.

Satu aplikasi melayani semua unit, tetapi data setiap unit terpisah. Batas ini diterapkan di query database, bukan hanya dengan menyembunyikan tombol di tampilan.

Yang tersedia di repo ini:

- **Aplikasi web** Express dan EJS dengan login, laporan anggota, pengelolaan laporan admin, dan halaman error.
- **Basis data** PostgreSQL 17 dengan migration, seed akun demo, dan penyimpanan sesi.
- **Pengujian** otomatis untuk aturan akses, transisi status, tampilan, dan alur login dengan PostgreSQL asli.
- **Deployment** di satu EC2 dengan Docker Compose dan Caddy sebagai reverse proxy HTTPS.
- **CI/CD** di GitHub Actions. Setiap merge ke `main` dites, dibangun menjadi image, lalu di-deploy otomatis ke EC2.
- **Operasi** berupa script deploy dengan rollback, backup, dan restore database.

Demo berjalan di [50-17-11-45.sslip.io](https://50-17-11-45.sslip.io). Instance berada di AWS Academy Learner Lab, sehingga situs hanya bisa diakses saat sesi lab aktif.

## Anggota tim

| Nama | NPM |
| --- | --- |
| Muhammad Akmal Abdul Halim | 2306245125 |
| Muhammad Zaid Ats Tsabit | 2306224410 |
| Fadhli Raihan Ardiansyah | 2306207594 |
| M. Alvin Rheinaldy G.Z. | 2306275866 |
| Makarim Zufar Prambudyo | 2306241751 |

## Fitur

| Peran | Yang bisa dilakukan |
| --- | --- |
| Anggota (`member`) | Masuk, membuat laporan berisi judul, kategori, lokasi, dan deskripsi, melihat daftar dan detail laporan miliknya, dan memantau status penanganan. |
| Admin (`admin`) | Masuk, melihat semua laporan dari anggota unitnya, menyaring laporan menurut status, dan mengubah status laporan. |

Status laporan hanya bisa maju satu langkah:

```text
Terbuka (open) -> Diproses (in_progress) -> Selesai (resolved)
```

Melompati tahap, mundur, dan membuka ulang laporan ditolak. Jika dua admin mengubah laporan yang sama bersamaan, hanya satu perubahan yang tersimpan.

### Isolasi antar unit

| Situasi | Hasil |
| --- | --- |
| Belum login lalu membuka `/tickets` | Diarahkan ke `/login` |
| Anggota membuka laporan anggota lain, termasuk di unit yang sama | Halaman 404 |
| Admin membuka laporan dari unit lain | Halaman 404, sama persis dengan laporan yang tidak ada |
| Anggota mengirim perubahan status | Halaman 403 |
| Form dikirim dengan `reporter_id`, `unit_id`, `role`, atau `status` palsu | Diabaikan. Identitas selalu diambil dari sesi di server. |

### Tampilan aplikasi

Screenshot diambil dari aplikasi yang berjalan lokal dengan data sintetis dua unit.

| | |
| --- | --- |
| <img src="docs/images/login.png" alt="Halaman masuk TiketKampus" width="400"><br>**Halaman masuk** | <img src="docs/images/member-daftar.png" alt="Daftar laporan milik anggota Lab Komputer" width="400"><br>**Laporan Saya (anggota)** |
| <img src="docs/images/member-form.png" alt="Form pembuatan laporan dengan isian judul, kategori, lokasi, dan deskripsi" width="400"><br>**Form laporan baru (anggota)** | <img src="docs/images/member-detail.png" alt="Detail laporan berstatus Diproses dengan pelacak tiga tahap" width="400"><br>**Detail laporan (anggota)** |
| <img src="docs/images/admin-filter.png" alt="Daftar laporan unit yang disaring dengan status Diproses" width="400"><br>**Filter status (admin)** | <img src="docs/images/admin-detail.png" alt="Detail laporan untuk admin dengan nama pelapor dan tombol Ubah ke Diproses" width="400"><br>**Detail dan ubah status (admin)** |
| <img src="docs/images/isolasi-404.png" alt="Admin Lab Komputer membuka laporan milik Perpustakaan dan mendapat halaman Laporan tidak ditemukan" width="400"><br>**Admin membuka laporan unit lain** | <img src="docs/images/mobile-member-detail.png" alt="Detail laporan pada layar ponsel selebar 390 piksel" width="200"><br>**Tampilan ponsel** |

## Arsitektur

<p align="center"><img src="docs/images/arsitektur.png" alt="Arsitektur TiketKampus di AWS EC2 dengan GitHub Actions dan GHCR" width="100%"></p>

| Komponen | Layanan | Peran |
| --- | --- | --- |
| `tiketkampus-prod` | AWS EC2 t3.small, Ubuntu 24.04, disk 20 GB gp3 | Satu server yang menjalankan seluruh container. |
| Elastic IP | AWS EC2 | Alamat publik tetap `50.17.11.45`, tidak berubah saat instance dihentikan lalu dinyalakan lagi. |
| `tiketkampus-web` | Security group | Port 22 hanya dari IP admin, port 80 dan 443 untuk publik. Port aplikasi dan database tidak dibuka. |
| `caddy` | Container Caddy 2.11 | Menerima HTTPS, mengambil sertifikat Let's Encrypt otomatis, dan meneruskan request ke `app`. |
| `app` | Container Node.js 24 | Aplikasi Express dan EJS. Hanya bisa dicapai dari jaringan internal Docker. |
| `db` | Container PostgreSQL 17 | Menyimpan unit, pengguna, laporan, dan sesi. Data berada di volume `postgres_data`. |
| Actions runner | Service systemd di EC2 | Mengambil job deploy dari GitHub lewat koneksi keluar, lalu menjalankan `scripts/deploy.sh`. |
| `ghcr.io/bakuwan/tiket-kampus` | GitHub Container Registry | Menyimpan image aplikasi dengan tag SHA commit. |
| `50-17-11-45.sslip.io` | sslip.io | Nama domain gratis yang langsung menunjuk ke Elastic IP, dibutuhkan untuk sertifikat HTTPS. |

### Alur satu request

1. Browser membuka `https://50-17-11-45.sslip.io`. sslip.io menerjemahkan nama tersebut menjadi `50.17.11.45`.
2. Security group mengizinkan port 443, dan Caddy menyelesaikan TLS.
3. Caddy meneruskan request ke container `app` di port 3000.
4. Middleware auth membaca cookie sesi, mencocokkan hash token di tabel `sessions`, lalu mengisi `req.user = { id, unit_id, role }`.
5. Service tiket memeriksa peran, dan repository PostgreSQL menambahkan batas unit atau pemilik ke setiap query.
6. Hasilnya dirender oleh template EJS dan dikirim kembali lewat Caddy.

### Model data

| Tabel | Kolom utama | Catatan |
| --- | --- | --- |
| `units` | `id`, `name` | Satu baris untuk setiap tenant. |
| `users` | `id`, `unit_id`, `name`, `email`, `password_hash`, `role` | Satu akun berada di tepat satu unit. Role hanya `member` atau `admin`. |
| `tickets` | `id`, `reporter_id`, `title`, `category`, `location`, `description`, `status`, `created_at` | Unit laporan diturunkan dari pelapor, sehingga tidak ada kolom `unit_id` yang bisa dipalsukan. |
| `sessions` | `token_hash`, `user_id`, `csrf_token`, `expires_at` | Token sesi hanya disimpan dalam bentuk hash SHA-256. |

Constraint di database ikut menjaga data, misalnya panjang maksimum isian, email unik dan berhuruf kecil, serta status yang hanya boleh salah satu dari tiga nilai. Migration ada di [db/migrations](db/migrations) dan dicatat di tabel `schema_migrations`.

### Keamanan

- Password di-hash dengan scrypt. Email yang tidak terdaftar tetap melewati perhitungan hash yang sama, sehingga waktu respons tidak membocorkan email mana yang ada.
- Cookie sesi memakai `HttpOnly`, `SameSite=Lax`, dan di produksi memakai prefix `__Host-` dengan `Secure`. Sesi tamu berlaku 15 menit, sesi login 8 jam, dan token diganti setiap kali login.
- Setiap form yang mengubah data membawa token CSRF `_csrf` yang dicek di server.
- Helmet memasang Content Security Policy dan header keamanan lain. Template tidak memakai script atau style inline.
- Body request dibatasi 16 KB, dan semua isian divalidasi di server.
- Error ditampilkan sebagai halaman HTML untuk browser, tanpa pesan teknis atau isi laporan.

## Pilihan teknologi

| Kebutuhan | Pilihan | Alasan |
| --- | --- | --- |
| Bahasa dan runtime | JavaScript ESM, Node.js 24 | Satu bahasa untuk server dan template. Node.js 24 adalah versi LTS yang masih didukung. |
| Framework web | Express 5 | Minimal dan umum dipakai, sehingga lima anggota bisa mengerjakan bagian berbeda dengan pola yang sama. |
| Tampilan | EJS dan CSS biasa | Halaman dirender di server dalam satu aplikasi. Tidak perlu API terpisah, build frontend, atau framework JavaScript di browser. |
| Basis data | PostgreSQL 17 dengan `pg`, tanpa ORM | Data laporan berelasi (unit, pengguna, laporan). Query SQL ditulis eksplisit agar batas tenant terlihat jelas dan mudah diuji. |
| Sesi | Tabel PostgreSQL | Tidak perlu Redis atau layanan tambahan. Sesi tetap ada setelah container aplikasi di-restart. |
| Keamanan HTTP | Helmet, scrypt bawaan Node.js | Hanya empat dependency produksi (`express`, `ejs`, `pg`, `helmet`). |
| Pengujian | `node:test` dan ESLint | Test runner bawaan Node.js, tanpa compiler atau framework test tambahan. |
| Kemasan | Docker dan Docker Compose | Lingkungan lokal, CI, dan produksi memakai image yang sama. |
| Cloud | AWS EC2 di Learner Lab | Satu VM cukup untuk prototipe dan tersedia di akun AWS Academy kelas. Learner Lab tidak mengizinkan pembuatan IAM role atau OIDC provider, sehingga deploy memakai runner di dalam EC2. |
| HTTPS | Caddy dengan Let's Encrypt dan sslip.io | Cookie `__Host-` mewajibkan HTTPS. Caddy mengurus sertifikat otomatis tanpa membeli domain atau load balancer. |
| CI/CD | GitHub Actions, GHCR, self-hosted runner | Tidak ada key AWS, key SSH, atau token jangka panjang yang disimpan di GitHub. Image yang dites sama dengan image yang berjalan di server. |

Rincian keputusan beserta pilihan lain yang dipertimbangkan ada di [docs/architecture.md](docs/architecture.md).

## CI/CD

Workflow [.github/workflows/ci-cd.yml](.github/workflows/ci-cd.yml) berisi tiga job:

1. **check**, pada setiap push dan pull request: `npm ci`, lint, test, validasi konfigurasi Compose, dan `docker build`.
2. **build**, hanya pada push ke `main`: membangun image dan mendorongnya ke `ghcr.io/bakuwan/tiket-kampus:<sha>` dengan `GITHUB_TOKEN`.
3. **deploy**, hanya pada push ke `main`: berjalan di runner EC2 dalam environment `production`. Runner melakukan checkout commit yang sama, lalu menjalankan `scripts/deploy.sh` dengan image tersebut.

`scripts/deploy.sh` menarik image, menjalankan migration, menyalakan container dengan `up --wait`, lalu memeriksa `/health` dari dalam container. Jika pemeriksaan gagal, script mengembalikan image sebelumnya yang tercatat di `.deploy/current-image`. Satu merge sampai berjalan di produksi butuh sekitar satu menit.

Pull request, termasuk dari fork, hanya menjalankan job `check`. Workflow dari kontributor luar menunggu persetujuan pemilik repo agar tidak bisa berjalan di runner EC2.

## Deployment dan operasi

Langkah membuat EC2, memasang runner, rollback, serta backup dan restore ada di [panduan deployment](docs/deployment.md). Perintah utama di server:

```sh
scripts/deploy.sh                 # build dari commit aktif, migrate, jalankan, health check
scripts/deploy.sh <image>         # deploy image tertentu, dipakai oleh job deploy
scripts/backup.sh                 # pg_dump ke backups/
scripts/restore.sh <file.dump>    # ganti isi database dari dump
```

Batasan prototipe ini:

- Satu EC2 menjadi titik kegagalan tunggal. Tidak ada load balancer atau replika database.
- Rollback hanya mengembalikan image aplikasi. Migration berjalan maju dan tidak dibatalkan otomatis.
- Instance Learner Lab berhenti saat sesi lab berakhir. Deploy yang tertunda berjalan setelah instance dan runner hidup kembali.

## Menjalankan lokal

Butuh Node.js 24, npm 11, dan Docker. Salin `.env.example` ke `.env`, lalu jalankan:

```sh
npm ci
docker compose up -d --wait db
npm run db:migrate
npm run db:seed
npm run dev
```

Buka [http://127.0.0.1:3000/login](http://127.0.0.1:3000/login). Seed membuat dua unit (Lab Komputer dan Perpustakaan) dengan satu anggota dan satu admin di masing-masing unit. Password acak hanya dicetak sekali saat akun dibuat. Lihat [panduan database dan akses](db/README.md) untuk detail akun dan menjalankan seluruh aplikasi lewat Compose.

`/health` hanya memeriksa proses aplikasi, sehingga `npm start` tetap bisa dipakai untuk pemeriksaan ini tanpa database.

## Pengujian

```sh
npm run check                                            # lint dan test tanpa database
TEST_DATABASE_URL=postgresql://... npm test              # ikut menjalankan test PostgreSQL
docker compose --env-file .env.example config --quiet
docker compose -f compose.yaml -f compose.prod.yaml --env-file .env.example config --quiet
```

Saat ini ada 47 test di delapan file. Satu test berjalan dengan PostgreSQL asli dan dilewati jika `TEST_DATABASE_URL` tidak diisi. Test lain memakai repository in-memory dengan kontrak yang sama.

| Area | File |
| --- | --- |
| Aturan akses, validasi, dan transisi status | `tickets-service.test.js`, `tickets-http.test.js` |
| Query PostgreSQL dan batas tenant | `tickets-postgres.test.js` |
| Login, logout, constraint, dan isolasi dengan database asli | `auth-postgres.test.js` |
| Halaman anggota, admin, dan error | `views-member.test.js`, `views-admin.test.js`, `views-errors.test.js` |
| Perakitan aplikasi dan health check | `app.test.js` |

## Struktur proyek

```text
src/
├── app.js            perakitan Express, Helmet, router, dan handler error
├── server.js         membuat pool database dan menjalankan server
├── auth/             login, sesi, CSRF, dan hash password
├── tickets/          service, validasi, router, dan query PostgreSQL
├── views/            template EJS untuk auth, member, admin, dan shared
└── public/           CSS dan JavaScript statis
db/                   migration SQL dan seed akun demo
scripts/              migrate dan seed, deploy, backup, restore
deploy/               Caddyfile dan user data EC2
tests/                test unit, HTTP, tampilan, dan PostgreSQL
docs/                 requirement, kontrak, arsitektur, deployment
```

## Dokumentasi lain

- [Requirement](docs/requirements.md): scope dan acceptance criteria.
- [Kontrak bersama](docs/contracts.md): route, form, akses, dan status.
- [Arsitektur](docs/architecture.md): keputusan beserta alasan dan konsekuensinya.
- [Deployment](docs/deployment.md): EC2, Caddy, deploy otomatis, rollback, backup, dan restore.
- [Backend tiket](docs/ticket-backend.md): modul, kontrak view, dan batas pengujian.
- [UI anggota](docs/member-ui.md) dan [panduan visual](DESIGN.md): komponen dan aturan tampilan.
- [Fondasi dan integrasi](docs/development.md): struktur dan titik integrasi.
- [Backlog tim](docs/backlog.md): pembagian task.
- [Kontribusi](CONTRIBUTING.md): aturan branch, PR, dan review.
