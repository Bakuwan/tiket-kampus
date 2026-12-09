# TiketKampus

Prototipe SaaS laporan fasilitas kampus dengan pemisahan data per unit. Member membuat dan memantau laporan sendiri; admin mengelola laporan unitnya.

Repo sudah berisi fondasi Express + EJS, koneksi PostgreSQL, test, lint, CI, dan Docker Compose lokal. Modul backend tiket sudah tersedia untuk integrasi. Login, skema/seed database, halaman pengguna, dan wiring fitur ke dependency asli belum diimplementasikan.

## Mulai lokal tanpa database

Gunakan Node.js 24 dan npm 11. Jika memakai nvm, jalankan `nvm install` lalu `nvm use` dari folder proyek.

```sh
npm ci
cp .env.example .env
npm run dev
```

Periksa [http://127.0.0.1:3000/health](http://127.0.0.1:3000/health). Endpoint ini hanya memeriksa proses aplikasi, bukan koneksi DB atau kesiapan fitur. `/` menghasilkan 404; route `/tickets` mengarahkan ke `/login` sampai autentikasi asli tersambung. Halaman login belum tersedia.

`.env.example` berisi credential contoh untuk lokal. Ganti credential sebelum dipakai pada server dan jangan commit `.env`.

## PostgreSQL lokal

Jalankan Docker engine terlebih dahulu. Setelah `.env` tersedia:

```sh
docker compose up -d db
npm run db:check
```

Database lokal diakses di `127.0.0.1:5432`. Jika mengubah credential contoh, sesuaikan juga `DATABASE_URL` untuk proses Node di host. Volume menyimpan data lintas restart; perubahan credential environment tidak otomatis mengubah user database pada volume yang sudah diinisialisasi.

Belum ada migration atau seed. Lihat [panduan database](db/README.md).

## Menjalankan seluruh scaffold di Docker

```sh
docker compose up --build -d
```

App dan database berjalan di container; port host keduanya dibatasi ke localhost. Ini konfigurasi pengembangan lokal, belum publikasi EC2. Container app memakai variabel `PG*` untuk koneksi ke host internal `db`.

```sh
docker compose logs -f app
docker compose down
```

`down` mempertahankan volume database. Pengaturan ingress, HTTPS, backup dan pemulihan harus diselesaikan sebelum deployment publik.

## Pemeriksaan

```sh
npm run lint
npm test
npm run check
docker compose --env-file .env.example config --quiet
```

`npm run check` menjalankan lint dan test tanpa DB. `npm start` menjalankan server tanpa watcher. Tidak ada langkah compile untuk JavaScript. CI juga membangun image Docker; hasil remote baru tersedia setelah repo dipush dan workflow berjalan.

## Dokumen kerja tim

- [Instruksi agent](AGENTS.md): aturan kerja sebelum mengubah kode.
- [Requirement](docs/requirements.md): scope dan acceptance criteria.
- [Kontrak bersama](docs/contracts.md): route, form, akses, dan status.
- [Backend tiket TK-02](docs/ticket-backend.md): modul, wiring auth/DB/CSRF, kontrak view, dan batas pengujian.
- [UI anggota & panduan desain TK-03](docs/member-ui.md): hasil UI anggota, kontrak auth/CSRF, panduan admin TK-04, dan prompt lanjutan.
- [Panduan visual](DESIGN.md): token warna, tipografi, komponen bersama, dan aturan aksesibilitas.
- [Fondasi dan integrasi](docs/development.md): pilihan alat, struktur, batas scaffold, dan cara memindahkan ke repo baru.
- [Arsitektur](docs/architecture.md): alasan dan konsekuensi keputusan.
- [Backlog tim](docs/backlog.md): pembagian task dan contoh prompt agent.
- [Kontribusi](CONTRIBUTING.md): branch, PR, dan review.

## Langkah berikutnya

Selesaikan rincian TK-00 yang masih terbuka, lalu kerjakan auth/database (TK-01) dan backend tiket (TK-02) melalui kontrak yang sama. Logika tiket dan test bisa memakai repository in-memory khusus test sebelum DB siap; integrasi akhir wajib memakai DB dan autentikasi asli.
