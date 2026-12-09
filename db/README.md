# Database dan akses

TiketKampus memakai PostgreSQL dan driver `pg`. Tiga tabel domain adalah `units`, `users`, dan `tickets`. Satu unit memiliki banyak pengguna dan satu pengguna dapat membuat banyak tiket. Unit tiket mengikuti `users.unit_id` milik pembuatnya. Tabel `sessions` menyimpan sesi web dan `schema_migrations` mencatat migration yang sudah diterapkan.

## Setup lokal

Salin `.env.example` ke `.env`, install dependency dengan `npm ci`, lalu jalankan:

```sh
docker compose up -d --wait db
npm run db:migrate
npm run db:seed
npm run dev
```

Buka [http://127.0.0.1:3000/login](http://127.0.0.1:3000/login). Seed membuat unit Lab Komputer dan Perpustakaan dengan satu member dan satu admin per unit. Empat password acak terlihat di terminal saat akun pertama kali dibuat. Simpan secara privat. Menjalankan seed lagi mempertahankan akun dan password yang sudah ada. Gunakan data sintetis untuk demo.

Migration dijalankan sesuai urutan nama file dalam transaksi dan dicatat sesudah berhasil. Tambahkan file bernomor baru ketika mengubah skema yang sudah dipakai. `npm run db:check` hanya memeriksa koneksi.

Proses Node di host memakai `DATABASE_URL`. Container memakai `PGHOST=db` dan variabel `PG*` dari Compose. Gunakan volume PostgreSQL yang sama antarrestart. Perubahan credential di `.env` tidak mengubah credential pada volume yang sudah diinisialisasi.

## Handoff deployment

Setelah DB siap, jalankan migration secara eksplisit sebelum membuka layanan web:

```sh
docker compose up -d --wait db
docker compose run --rm --build --no-deps app npm run db:migrate
docker compose run --rm --no-deps app npm run db:seed
docker compose up -d app
```

Seed adalah langkah opsional untuk deployment demo. Simpan kredensial yang dicetak secara privat. Set `COOKIE_SECURE=true` saat browser mengakses aplikasi lewat HTTPS. Compose lokal memakai HTTP di localhost dan dapat memakai `COOKIE_SECURE=false`. Penanggung jawab deployment mengatur HTTPS, ingress, dan backup.

## Login, sesi, dan otorisasi

- Login memakai email unik yang di-trim dan diubah menjadi huruf kecil. Password disimpan sebagai hash scrypt dengan salt acak.
- Browser memperoleh cookie sesi HttpOnly dan SameSite Lax. Token sesi acak disimpan sebagai digest SHA-256 di PostgreSQL, diputar setelah login, dan dihapus saat logout. Sesi form login berlaku 15 menit dan sesi autentikasi berlaku 8 jam.
- Backend mengambil kembali `id`, `unit_id`, dan `role` dari akun pada setiap request dengan sesi valid. Router dan query tiket membatasi operasi berdasarkan identitas ini.
- Form login, logout, pembuatan tiket, dan perubahan status memakai hidden field `_csrf`. Middleware menyediakan `res.locals.csrfToken` untuk template EJS.

## Pengujian PostgreSQL

Jalankan `npm run check` seperti biasa. Agar tes integrasi database ikut berjalan, set `TEST_DATABASE_URL` ke database PostgreSQL khusus tes dengan izin membuat schema, lalu jalankan `npm test`. Test membuat schema sementara sendiri dan membersihkannya setelah selesai.
