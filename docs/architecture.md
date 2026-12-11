# Arsitektur dan keputusan

Status: rancangan usulan berdasarkan S3 dan S4 di `requirements.md`; kontrak Express + EJS telah disetujui pengguna di [contracts.md](contracts.md). Scaffold aplikasi, Dockerfile, dan Compose lokal sudah tersedia; baseline alat tercatat di [development.md](development.md). Modul tiket, database, autentikasi, UI, dan deployment EC2 sudah terintegrasi. Rincian deployment ada di [deployment.md](deployment.md).

## ADR-001: satu aplikasi untuk prototipe

- Tanggal: 2026-12-09.
- Status: diterima pengguna untuk Express + EJS; PostgreSQL dan deployment EC2/Compose masih usulan.
- Dasar: sumber menyarankan Node.js + Express, PostgreSQL, satu EC2 dengan Docker Compose, serta EJS atau HTML sederhana.
- Keputusan rendering: gunakan EJS agar halaman dan backend berada pada satu aplikasi Express. Route dan form mengikuti `contracts.md`.
- Alasan: sesuai bentuk prototipe sumber dan membatasi bagian yang harus diintegrasikan oleh lima anggota.
- Konsekuensi: satu VM menjadi titik kegagalan bersama; ini belum rancangan high availability. Hindari menambah microservice tanpa kebutuhan dari rubrik atau produk.

```mermaid
flowchart LR
    B[Browser] --> A[Aplikasi Express dan EJS]
    subgraph EC2[Usulan satu VM EC2 / Docker Compose]
        A --> P[(PostgreSQL)]
    end
```

Diagram menggambarkan rancangan, bukan infrastruktur yang sudah dibuat. Database diusulkan hanya dapat diakses dari jaringan internal aplikasi. Pengaturan TLS, ingress, volume persisten, backup, dan health check harus ditentukan pada task deployment.

## ADR-002: model tiga entitas

- Status: usulan, mengikuti skema pertama S3.
- `units`: `id`, `name`.
- `users`: `id`, `unit_id` (FK units), `name`, `email`, `password_hash`, `role` (`member` atau `admin`).
- `tickets`: `id`, `reporter_id` (FK users), `title`, `category`, `location`, `description`, `status`, `created_at`.
- Usulan constraint: email unik untuk login, FK wajib, validasi role/status, serta indeks untuk pencarian tiket menurut pembuat dan unit pengguna. Bentuk indeks final mengikuti query implementasi.

Unit tiket diperoleh melalui `tickets.reporter_id -> users.unit_id`. `tickets.unit_id` tidak diperlukan dalam baseline sumber. Karena itu perpindahan unit pengguna tidak didukung MVP: mengubahnya akan mengubah unit seluruh tiket historis pengguna tersebut. Jika fitur pindah unit diperlukan, revisi model kepemilikan sebelum implementasi.

Tiga entitas domain tidak berarti harus tepat tiga tabel fisik. Penyimpanan sesi dapat memerlukan tabel teknis, tergantung mekanisme yang dipilih. Jangan menggunakan password plaintext atau secret sesi tetap dari repo.

## Aturan akses untuk kontrak implementasi

| Operasi | Member | Admin |
| --- | --- | --- |
| Membuat tiket | Pembuat dari sesi, unit mengikuti akun | Belum diminta sumber; di luar baseline |
| Daftar/detail | Hanya tiket sendiri | Tiket dari pembuat di unit yang sama |
| Filter status | Belum diwajibkan untuk member | Hanya dalam unit sendiri |
| Mengubah status | Ditolak | Tiket unit sendiri; hanya `open -> in_progress -> resolved` |

Semua query resource harus dibatasi oleh identitas/peran/unit yang telah diverifikasi di server. Menyembunyikan tombol tidak menggantikan otorisasi. Batas akses juga berlaku untuk filter dan request langsung.

Respons mengikuti `contracts.md`: tanpa sesi diarahkan ke `/login`, member memakai operasi admin mendapat `403`, dan tiket yang tidak ada atau di luar hak akses mendapat `404`. Implementasikan pemeriksaan akses dan mutation secara konsisten agar request yang ditolak tidak mengubah data.

## Keputusan fondasi sebelum pembagian implementasi

1. Terima/revisi stack, runtime yang masih didukung, package manager, dan lockfile.
2. Implementasikan rendering Express + EJS sesuai `contracts.md`; jangan membuat backend API paralel.
3. Lengkapi rincian validasi dan variabel view yang masih terbuka di `contracts.md`; route, akses, dan transisi status sudah disepakati.
4. Pilih hashing password, penyimpanan sesi, cookie, serta perlindungan request perubahan data termasuk CSRF bila memakai cookie sesi.
5. Tetapkan migration, seed sintetis, perintah lokal, dan pemeriksaan CI yang benar-benar berjalan.

Versi library dan konfigurasi keamanan perlu diverifikasi dari dokumentasi resmi saat scaffold dibuat. Dokumen ini belum menetapkan versi maupun perintah instalasi.

## Bentuk direktori yang diusulkan

```text
src/
  app.*                 # Perakitan aplikasi
  auth/                 # Login, sesi, dan pemeriksaan akses
  tickets/              # Query dan operasi tiket
  views/
    shared/             # Layout dan elemen bersama
    auth/
    member/
    admin/
  public/               # Aset statis
db/                     # Migration dan seed
tests/                  # Pengujian integrasi dan alur pengguna
```

Struktur scaffold aktual dan titik integrasi ada di `development.md`. File aplikasi memakai `.js` dengan ESM. Modul auth ada di `src/auth/`, template di `src/views/`, dan modul tiket beserta titik integrasinya tercatat di `ticket-backend.md`.

## Format keputusan berikutnya

Catat ID, tanggal, status (usulan/diterima/tergantikan), masalah, pilihan, keputusan, alasan, konsekuensi, penanggung jawab, serta referensi issue/PR. Ubah keputusan melalui review agar agent tidak membangun dengan asumsi berbeda.

## ADR-003: alat fondasi scaffold

- Tanggal: 2026-12-09.
- Status: dipilih untuk scaffold atas permintaan persiapan repo utama; detail ada di `development.md`.
- Pilihan: JavaScript ESM, npm 11, Node.js 24, Express 5, EJS, PostgreSQL 17 dengan `pg` tanpa ORM, ESLint 10, dan test bawaan Node.
- Alasan: satu bahasa untuk backend/template, query eksplisit untuk otorisasi tenant, dan pengujian tanpa kompilasi atau database bagi logika mandiri.
- Konsekuensi: belum ada pemeriksaan tipe statis; migration runner dan strategi sesi tetap menjadi pekerjaan anggota database/auth. Docker Compose dipakai untuk lokal dan produksi, lihat ADR-004.

## ADR-004: deployment satu EC2 dengan Caddy

- Tanggal: 2026-12-11.
- Status: usulan penanggung jawab deployment, ditinjau lewat PR `feat/deployment`.
- Masalah: REQ-006 meminta aplikasi dan database berjalan di satu EC2 lewat Docker Compose dan bisa diakses dari browser. Cookie sesi memakai prefix `__Host-` dan atribut `Secure` saat `COOKIE_SECURE=true`, sehingga login di produksi membutuhkan HTTPS.
- Pilihan: HTTP saja dengan cookie tidak aman, Caddy dengan sertifikat otomatis di EC2, atau Application Load Balancer dengan ACM.
- Keputusan: Caddy sebagai container ketiga di `compose.prod.yaml`, alamat dari Elastic IP lewat sslip.io, migration dan health check dijalankan oleh `scripts/deploy.sh`, backup dengan `pg_dump`.
- Alasan: HTTPS tanpa membeli domain atau load balancer, tidak ada dependency npm baru, dan app serta database tetap tidak terbuka ke internet.
- Konsekuensi: satu VM tetap menjadi titik kegagalan tunggal. Rollback hanya mengembalikan image aplikasi, bukan skema database. Alamat bergantung pada Elastic IP dan layanan sslip.io. Detail operasi ada di [deployment.md](deployment.md).

## ADR-005: deploy otomatis lewat GHCR dan self-hosted runner

- Tanggal: 2026-12-11.
- Status: usulan penanggung jawab deployment, ditinjau lewat PR `feat/cd-pipeline`.
- Masalah: deploy manual lewat SSH bergantung pada satu orang. Akun AWS Academy Learner Lab memakai kredensial sementara dan tidak mengizinkan pembuatan IAM role atau OIDC provider, sehingga GitHub Actions tidak bisa login ke AWS tanpa menyimpan key.
- Pilihan: GitHub-hosted runner yang SSH ke EC2 dengan private key di GitHub secrets, OIDC ke AWS lalu SSM atau ECR, atau build di GitHub-hosted runner ke GHCR lalu deploy oleh self-hosted runner di EC2.
- Keputusan: job `build` mendorong image `ghcr.io/bakuwan/tiket-kampus:<sha>` dengan `GITHUB_TOKEN`. Job `deploy` berjalan di runner EC2 berlabel `tiketkampus-prod` sebagai user `deploy`, hanya untuk push ke `main`, dalam environment `production`.
- Alasan: tidak ada key AWS, key SSH, atau token jangka panjang di GitHub. Runner hanya membuka koneksi keluar, sehingga port SSH tidak dibuka untuk GitHub. Image yang dites dan yang berjalan di server adalah image yang sama, dan rollback cukup menjalankan ulang job deploy dari commit lama.
- Konsekuensi: repo bersifat publik, sehingga workflow dari fork wajib menunggu approval agar tidak berjalan di runner EC2. Runner mati saat sesi lab berakhir, sehingga deploy menunggu sampai instance hidup kembali. Grup `docker` setara akses root pada server, jadi akses ke `main` setara akses ke server.
