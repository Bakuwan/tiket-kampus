# Backend tiket TK-02

Implementasi berada di branch `feat/backend-tiket`. Route, logika bisnis, dan adapter PostgreSQL tersedia. Modul ini sudah terhubung dengan database, auth, CSRF, dan template EJS asli.

## Modul

- `src/tickets/router.js`: route Express, render/redirect, penanganan kesalahan tiket.
- `src/tickets/service.js`: validasi, pembatasan peran, transisi status.
- `src/tickets/postgres-repository.js`: query SQL berparameter, filter kepemilikan/unit, perubahan status bersyarat.
- `src/tickets/validation.js`: batas input dan nilai status.
- `src/tickets/errors.js`: error domain dengan status HTTP dan kode.

## Penyambungan dengan TK-01

`createApp` menerima dependency melalui objek konfigurasi. Contoh wiring setelah dependency asli tersedia:

```js
const repository = createPostgresTicketRepository(pool);
const ticketService = createTicketService(repository);
const app = createApp({ ticketService, authenticate, csrfProtection });
```

Factory repository berasal dari `src/tickets/postgres-repository.js`; factory service dari `src/tickets/service.js`; factory aplikasi dari `src/app.js`. `pool` dibuat oleh modul DB bersama.

- `authenticate(req, res, next)`: memasang `req.user = { id, unit_id, role }` berdasarkan sesi yang diverifikasi. Middleware sesi harus tersedia sebelum pembacaan sesi ini.
- `csrfProtection(req, res, next)`: middleware asli yang memverifikasi token pada operasi tulis dan menolak token tidak valid. Token harus disediakan ke template oleh integrasi sesi/CSRF.
- `ticketService`: service dengan repository PostgreSQL asli; pemilik bootstrap mengatur pool dan shutdown.
- Tanpa identitas: semua route tiket mengarahkan ke `/login`.
- Dengan identitas tetapi tanpa service: route data menghasilkan `503 tickets_unavailable`.
- Tanpa middleware CSRF: operasi tulis yang telah lolos autentikasi/peran/service menghasilkan `503 csrf_not_configured`, tanpa mutation.

`src/server.js` masih menjalankan fondasi tanpa auth/service. Menyetel `DATABASE_URL` saja belum menyambungkan fitur tiket. Tidak ada bypass login di aplikasi; identitas dan repository in-memory hanya berada di test.

## Kontrak repository

Semua method bersifat asynchronous. `actor` hanya berasal dari identitas server yang sudah diverifikasi.

| Method | Input | Hasil |
| --- | --- | --- |
| `list` | `{ actor, status? }` | Array tiket yang sudah dibatasi hak akses |
| `findById` | `{ actor, id }` | Tiket yang boleh dilihat atau `null` |
| `create` | `{ actor, values }` | Tiket baru atau `null` jika akun pembuat tidak lagi cocok |
| `updateStatus` | `{ actor, id, from, to }` | Tiket berubah atau `null` jika scope/status lama tidak cocok |

`updateStatus` melakukan satu UPDATE dengan kondisi unit, ID tiket, dan status lama. Service membaca tiket dalam scope terlebih dahulu dan hanya menerima transisi yang disepakati. Jika UPDATE tidak mengubah baris, respons `409 ticket_changed`; data tidak ditimpa.

Adapter mengharapkan skema kontrak: `users.unit_id`, `tickets.reporter_id`, kolom tiket lain, serta default pembangkitan `tickets.id`. Tipe ID database belum dipaksakan: service menerima ID route berupa string alfanumerik, underscore, atau tanda hubung sampai 128 karakter; ini mendukung ID integer/UUID sebagai string. TK-01 perlu mengonfirmasi tipe final dan default ID. Adapter menerjemahkan kesalahan input ID bertipe PostgreSQL menjadi resource tidak ditemukan; error operasional tetap diteruskan.

## Rincian validasi awal implementasi

Nilai ini dipilih untuk implementasi mandiri TK-02 dan dicatat agar anggota DB/UI dapat menyesuaikan sebelum integrasi. Perubahan dikoordinasikan, terutama ukuran kolom database.

- Judul wajib, maksimum 200 karakter.
- Kategori wajib berupa teks, maksimum 100 karakter; belum ada enum kategori dari tim.
- Lokasi wajib, maksimum 200 karakter.
- Deskripsi wajib, maksimum 5000 karakter.
- Semua field harus string, di-trim, dan tidak boleh kosong. Array/objek ditolak.
- Parser aplikasi membatasi keseluruhan body 16 KB. Encoding form dapat memperbesar ukuran request meskipun batas karakter per field belum tercapai.
- Field pembuat/unit/peran/status awal dari browser tidak diteruskan ke operasi pembuatan.
- Filter status admin harus berupa satu nilai status yang dikenal; member tidak memakai filter status.
- Validasi: `422`. Transisi terlarang atau benturan update: `409`. Redirect GET ke login: `302`. Redirect setelah mutation berhasil: `303`.

## Kontrak view untuk TK-03/TK-04

Template ini belum dibuat. Router memanggil nama dan data berikut; tidak ada format JSON API pengganti untuk fitur sukses.

| Template | Data khusus |
| --- | --- |
| `member/new` | `values`, `errors`, `fieldLimits` |
| `member/tickets` | `tickets`, `filter`, `errors` |
| `admin/tickets` | `tickets`, `filter`, `errors` |
| `member/detail` | `ticket`, `errors` |
| `admin/detail` | `ticket`, `errors` |

Semua render menerima `user`, `statusLabels`, dan `nextStatus`. Otorisasi hanya memakai `id`, `unit_id`, dan `role` dari `user`. Field `name` dan `unit_name` ikut dikirim hanya untuk tampilan. Setiap baris tiket juga membawa `reporter_name` untuk ditampilkan di halaman admin. `errors` adalah objek kode per field; kode validasi saat ini `required`, `too_long`, `invalid`. Error transisi menggunakan `invalid_transition` atau `ticket_changed` pada field `status`. UI memetakan kode menjadi pesan Indonesia. Pada form gagal, hanya empat field laporan yang dipertahankan dan panjangnya dibatasi; password/field tambahan tidak diteruskan.

UI harus meng-escape teks pengguna dengan sintaks EJS yang sesuai, memasang token CSRF dari middleware bersama, dan memakai label status dari kontrak. Aturan akses backend tetap berlaku jika kontrol UI dilewati. Halaman kesalahan 403, 404, dan 503 dirender lewat `sendError` di `src/http-errors.js` dengan template `shared/error.ejs` bila browser meminta HTML. Tiket yang tidak ada dan tiket di luar akses memakai teks yang sama. Klien yang meminta JSON tetap menerima `{ "error": "<kode>" }`.

## Pengujian dan batas bukti

`npm run check` lulus dengan 26 test: lima test fondasi, sepuluh service, delapan HTTP, dan tiga adapter SQL. Pengujian membuktikan pembuatan, whitelist field, scope member/admin, akses lintas unit, filter, transisi, penolakan mutation tanpa CSRF, serta konflik request bersamaan pada repository in-memory.

Test HTTP memakai renderer JSON khusus test agar kontrak nama view dan data dapat diperiksa tanpa template UI. Middleware identitas/CSRF fixture juga hanya ada dalam test. Test adapter memeriksa query dan parameter melalui query spy; belum mengeksekusi SQL pada PostgreSQL asli. Klaim konkurensi dan isolasi SQL harus diverifikasi lagi dengan database sebenarnya setelah migration tersedia. Docker engine lokal belum aktif.

## Syarat integrasi akhir

1. TK-01 menyediakan migration/seed dan menyepakati tipe/default ID serta batas kolom.
2. Sambungkan sesi tepercaya dan CSRF, repository/pool asli, serta penutupan pool pada shutdown.
3. TK-03/TK-04 menyediakan lima template dan token CSRF sesuai kontrak render.
4. Jalankan test integrasi PostgreSQL untuk scope unit, constraint, dan concurrent update, lalu demo browser dengan dua unit dan empat akun.
