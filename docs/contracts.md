# Kontrak bersama TiketKampus

Status: disetujui pengguna pada 9 Desember 2026 sebagai acuan implementasi. Skema domain, autentikasi, dan UI anggota sudah terintegrasi. UI admin dikerjakan pada TK-04. Perubahan kontrak harus dikoordinasikan dengan pemilik backend, autentikasi, dan antarmuka yang terdampak.

## Batas kontrak

Aplikasi memakai Express dengan halaman EJS dan form HTML. Kontrak ini mengatur data, identitas, route, akses, respons, dan status. Runtime, dependency, dan alat database scaffold tercatat di [development.md](development.md). Penyimpanan sesi memakai PostgreSQL. Konfigurasi deployment publik dikerjakan pada TK-05.

## Data domain

| Entitas | Field |
| --- | --- |
| `units` | `id`, `name` |
| `users` | `id`, `unit_id`, `name`, `email`, `password_hash`, `role` |
| `tickets` | `id`, `reporter_id`, `title`, `category`, `location`, `description`, `status`, `created_at` |

- `users.unit_id` mengacu ke `units.id`; `tickets.reporter_id` mengacu ke `users.id`.
- Nilai role: `member` dan `admin`.
- Satu akun berada di satu unit. Unit tiket diturunkan dari akun pembuat; tidak ada `tickets.unit_id` dalam baseline.
- Perpindahan unit akun tidak didukung MVP karena akan mengubah unit tiket historis.
- Email dipakai untuk login dan harus unik. Password disimpan sebagai hash dan tidak dikirim ke view.

## Identitas dan akses

Pada request yang sudah terautentikasi, middleware menyediakan objek server:

```js
req.user = { id, unit_id, role };
```

Objek berasal dari sesi dan data pengguna yang diverifikasi server, bukan field form, parameter URL, atau nilai role/unit dari browser. Lihat panduan database dan akses untuk detail sesi.

- Member hanya boleh membuat tiket dan membaca daftar/detail tiket sendiri.
- Member tidak boleh membaca tiket member lain, termasuk dalam unit yang sama.
- Admin boleh membaca dan mengubah status tiket dari pengguna di unitnya.
- Admin tidak membuat tiket dalam baseline MVP.
- Semua pembatasan diterapkan di backend pada daftar, filter, detail, dan mutation. Menyembunyikan kontrol UI saja tidak cukup.

## Route dan input

| Method | Route | Fungsi | Akses | Input aplikasi |
| --- | --- | --- | --- | --- |
| GET | `/login` | Halaman login | Publik | Tidak ada |
| POST | `/login` | Memeriksa kredensial dan membuat sesi | Publik | `email`, `password` |
| POST | `/logout` | Mengakhiri sesi aktif | Sudah login | Tidak ada |
| GET | `/tickets` | Daftar sesuai hak akses | Member/admin | Admin dapat memakai query `status` |
| GET | `/tickets/new` | Form laporan | Member | Tidak ada |
| POST | `/tickets` | Menyimpan laporan | Member | `title`, `category`, `location`, `description` |
| GET | `/tickets/:id` | Detail sesuai hak akses | Member/admin | ID tiket pada URL |
| POST | `/tickets/:id/status` | Mengubah status | Admin unit pemilik tiket | `status`; ID tiket pada URL |

Daftarkan route `/tickets/new` sebelum `/tickets/:id` agar `new` tidak dibaca sebagai ID tiket. Field teknis perlindungan form, misalnya token CSRF, ditentukan pada TK-00 dan tidak memberikan otoritas pengguna.

Pada pembuatan tiket, server menetapkan:

```text
reporter_id = req.user.id
status = open
created_at = waktu server/database
```

Unit mengikuti akun pembuat. Input tambahan seperti `reporter_id`, `unit_id`, atau `role` tidak boleh mengubah identitas/otorisasi. Status awal tidak boleh diambil dari browser.

Filter admin memakai nilai internal status. Tanpa filter, tampilkan semua status dalam unit admin. Filter tidak boleh memperluas batas akses.

## Respons

| Kondisi | Hasil |
| --- | --- |
| Akses route terlindungi tanpa sesi | Redirect ke `/login`; jangan melakukan perubahan data |
| Kredensial salah | Tampilkan kembali form login dengan pesan kesalahan; jangan membuat sesi login |
| Input form tidak valid | Tampilkan kembali form dengan pesan kesalahan; jangan menyimpan perubahan |
| Member mencoba operasi admin | HTTP `403` |
| Admin mencoba fitur pembuatan tiket khusus member | HTTP `403` |
| Tiket tidak ada atau tidak boleh dilihat/dikelola | HTTP `404`, tanpa membocorkan keberadaan atau isi tiket |
| Tiket berhasil dibuat | Redirect ke `/tickets/:id` milik tiket baru |
| Status berhasil diubah | Redirect ke `/tickets/:id` tiket terkait |
| Login berhasil | Redirect ke `/tickets` |
| Logout berhasil | Sesi diakhiri, redirect ke `/login` |

Periksa login dan peran sebelum operasi resource. Untuk admin, tiket unit lain menghasilkan `404`; untuk member, operasi perubahan status menghasilkan `403` tanpa perlu mengungkap keberadaan tiket. Jangan mengembalikan password pada form atau pesan kesalahan.

## Status tiket

| Nilai internal | Label |
| --- | --- |
| `open` | Terbuka |
| `in_progress` | Diproses |
| `resolved` | Selesai |

Transisi yang diizinkan hanya:

```text
open -> in_progress -> resolved
```

Tidak boleh langsung `open -> resolved`, mundur ke status sebelumnya, membuka ulang tiket, atau mengirim status di luar daftar. Request perubahan ke status yang sama juga tidak termasuk transisi. Perubahan yang tidak valid harus ditolak tanpa mengubah data dan menampilkan kesalahan. Pemeriksaan transisi dan perubahan data harus konsisten meskipun ada request bersamaan.

## Rincian integrasi TK-00/TK-02

- Pilihan awal batas input, kategori teks bebas, status HTTP validasi/transisi/redirect, dan variabel EJS sudah dicatat di [ticket-backend.md](ticket-backend.md). Cocokkan dengan DB/UI saat integrasi.
- ID ketiga entitas memakai integer identity PostgreSQL. Email untuk login di-trim dan diubah menjadi huruf kecil.
- Password memakai scrypt. Sesi disimpan di PostgreSQL dan formulir mengirim token CSRF melalui field `_csrf`. Lihat [panduan database dan akses](../db/README.md).

Rincian ini harus tercatat sebelum bagian terkait diimplementasikan paralel. Jangan membuat kontrak berbeda per agent.

## Verifikasi kontrak

- Dua unit dan empat akun demo dapat menjalankan alur login, pembuatan, pemantauan, dan pengelolaan tiket sesuai peran.
- Fixture member tambahan membuktikan bahwa member satu unit tetap tidak dapat membaca tiket satu sama lain.
- Request langsung tidak bisa melewati batas peran, kepemilikan, atau unit.
- Manipulasi field pembuat/unit/role/status awal tidak meningkatkan hak akses.
- Semua transisi selain dua transisi yang diizinkan ditolak tanpa mutation.
- Filter hanya menampilkan tiket dalam scope admin; logout mengakhiri akses sesi aktif.
