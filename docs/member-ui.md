# Antarmuka Anggota & Panduan Desain (TK-03)

Implementasi **TK-03 (UI Anggota — Zufar)** berada di branch `feat/ui-anggota`. Seluruh halaman login, daftar laporan anggota, formulir pengajuan laporan, detail laporan, aset CSS/JS lokal, partial EJS bersama, panduan desain, dan test render template telah tersedia dan lulus pemeriksaan lokal. Halaman admin (`src/views/admin/`) serta modul database dan autentikasi (`db/`, `src/auth/`) masih menjadi cakupan tugas berikutnya.

## 1. Apa yang Sudah Dikerjakan (TK-03)

- **Panduan desain**: [DESIGN.md](../DESIGN.md) — mendefinisikan arah visual **Editorial Arsip Kampus (*Paper & Ink*)**, palet kertas arsip hangat & hijau papan tulis, stempel status (`Terbuka`, `Diproses`, `Selesai`), tipografi lokal, dan konvensi integrasi tim.
- **Aset statis** (terpasang di `/assets` tanpa CDN eksternal dan kompatibel Helmet CSP `default-src 'self'`):
  - `src/public/styles.css`: layout satu kolom *slip/ledger* responsif hingga lebar mobile `390px`, fokus keyboard kontras tinggi, tombol minimum `44px`, dan dukungan `prefers-reduced-motion`.
  - `src/public/app.js`: penghitung karakter langsung (`[data-counter-target]`) dan pengaman submit ganda (`button[type="submit"][data-loading-text]`).
- **Partial EJS bersama** (`src/views/shared/`):
  - `head.ejs`: header *masthead*, chip unit pengguna, navigasi adaptif berdasarkan `user.role`, form `POST /logout` dengan dukungan CSRF, dan *skip-link* ke `#main-content`.
  - `footer.ejs`: penutup `<main>` dan pemuatan `/assets/app.js`.
  - `status-badge.ejs`: stempel status dengan warna, garis tepi, titik indikator, dan label Indonesia.
  - `status-stepper.ejs`: pelacak 3 tahapan (`Terbuka` → `Diproses` → `Selesai`) dengan `aria-current="step"`.
  - `flash.ejs`: banner notifikasi opsional (`flash` berupa string atau `{ type, message }`).
- **Halaman auth & anggota**:
  - `src/views/auth/login.ejs`: form `POST /login` (`email`, `password`), retensi `email`, alert kesalahan, tanpa pernah menampilkan nilai `password`.
  - `src/views/member/tickets.ejs`: daftar *ledger* laporan milik anggota beserta *empty state* dan ajakan ke `/tickets/new`.
  - `src/views/member/new.ejs`: form pengajuan laporan dengan pemetaan kode error validasi (`required`, `too_long`, `invalid`) ke pesan bahasa Indonesia, `aria-invalid`, `aria-describedby`, penghitung karakter, dan retensi isian aman.
  - `src/views/member/detail.ejs`: lembar detail laporan dengan pelacak tahapan, metadata `<dl>`, dan deskripsi ter-escape (`<%= ... %>`).
- **Pengujian otomatis**: `tests/views-member.test.js` (7 test render EJS asli, form `422`, *empty state*, alur pembuatan hingga detail, proteksi XSS, `login.ejs`, serta kepatuhan aset statis/CSP).
- Placeholder `.gitkeep` di `src/public/`, `src/views/shared/`, `src/views/auth/`, dan `src/views/member/` sudah dihapus; `src/views/admin/.gitkeep` tidak disentuh.

### Hasil Verifikasi TK-03
- `npm run check`: lulus (`eslint .` bersih dan **33/33** test pada `node --test` lulus: 26 test fondasi/backend + 7 test view anggota).
- Inspeksi visual melalui preview server lokal (`memoryRepository` dan middleware simulasi): halaman `/login`, `/login?error=1`, `/tickets`, `/tickets?empty=1`, `/tickets/new` (penghitung karakter, validasi `422`, submit sukses), serta detail status `open`/`in_progress`/`resolved` terverifikasi di desktop (`1280x800`) dan mobile (`390x844`) tanpa overflow horizontal, dengan fokus `Tab` yang jelas dan nol error konsol/CSP.
- **Batas verifikasi**: pemeriksaan UI berjalan memakai repository in-memory dan simulasi sesi karena modul **TK-01** (`db/`, `src/auth/`) dan wiring di `src/server.js` belum diintegrasikan.

---

## 2. Konteks & Panduan untuk TK-01 (Database & Auth — Akmal)

### Kontrak Render `src/views/auth/login.ejs`
Saat merender halaman login pada `GET /login` dan saat gagal pada `POST /login`:

```js
res.status(401).render('auth/login', {
  values: { email }, // hanya kirim email; JANGAN pernah kirim password
  errors: { form: 'Email atau kata sandi salah.' }, // atau errors.email / errors.password
  flash: null, // opsional: string atau { type: 'info' | 'success' | 'error', message }
  csrfToken: req.csrfToken?.(), // opsional bila sudah tersedia di res.locals.csrfToken
});
```

- `login.ejs` juga mendukung variabel `error` (string tunggal) selain `errors`.
- `password` input **tidak** memiliki atribut `value`, sehingga aman pada kegagalan validasi/autentikasi.

### Konvensi CSRF & Identitas Pengguna
- **Token CSRF**: semua partial & template (`shared/head.ejs` untuk `POST /logout`, `auth/login.ejs` untuk `POST /login`, dan `member/new.ejs` untuk `POST /tickets`) membaca `csrfToken` atau `_csrf` (bisa dipasang di `res.locals.csrfToken = token` pada middleware). Jika ada nilainya, form otomatis menyertakan `<input type="hidden" name="_csrf" value="...">`.
- **Middleware `authenticate`**: pasang `req.user = { id, unit_id, role }` (dan `res.locals.user` jika dibutuhkan di luar router tiket) dari sesi terverifikasi di server. Header di `shared/head.ejs` otomatis menampilkan `user.unit_name || ('Unit ' + user.unit_id)`.
- **Logout**: `POST /logout` sudah terpasang di navigasi header.

### Sinkronisasi Skema Database (`db/migrations/` & `db/seeds/`)
Sesuaikan dengan [docs/ticket-backend.md](ticket-backend.md) dan [docs/contracts.md](contracts.md):
- Tabel `units` (`id`, `name`), `users` (`id`, `unit_id`, `name`, `email`, `password_hash`, `role`), `tickets` (`id`, `reporter_id`, `title`, `category`, `location`, `description`, `status`, `created_at`) + tabel sesi bila memakai store PostgreSQL.
- `tickets.id` wajib memiliki `DEFAULT` di PostgreSQL (`GENERATED ALWAYS AS IDENTITY` atau `UUID` default) karena `postgres-repository.js` tidak mengirim `id` saat `INSERT`.
- Panjang kolom `tickets`: `title` >= 200, `category` >= 100, `location` >= 200, `description` >= 5000.
- Seed sintetis: **2 unit** dan **4 akun demo** (1 `member` dan 1 `admin` per unit) dengan password ter-hash, serta tambahkan fixture/pengujian isolasi untuk 2 `member` dalam 1 unit.

### Contoh Prompt Agent untuk TK-01 (Akmal)

```text
Kerjakan TK-01 (Database & Auth) di branch baru feat/database-auth dari main.
Baca AGENTS.md, docs/requirements.md, docs/architecture.md, docs/contracts.md, docs/ticket-backend.md, dan docs/member-ui.md.
Scope: db/migrations/, db/seeds/, src/auth/, serta pengujian constraint DB, login/logout, sesi, dan CSRF.
Ketentuan:
1. Buat migration untuk units, users, tickets (pastikan tickets.id punya DEFAULT dan panjang kolom >= batas validation.js) serta tabel sesi jika diperlukan.
2. Buat seed sintetis 2 unit dan 4 akun demo (1 member & 1 admin per unit) dengan password hash (scrypt/argon2/bcrypt), tanpa plaintext atau credential produksi.
3. Implementasikan GET /login, POST /login (render ulang 'auth/login' saat gagal dengan values.email dan errors/error, tanpa password), POST /logout, middleware authenticate (req.user = { id, unit_id, role }), dan csrfProtection (isi res.locals.csrfToken serta validasi _csrf pada POST).
4. Tambahkan test integrasi PostgreSQL untuk constraint, isolasi unit/kepemilikan, dan alur login/logout/CSRF.
5. Jangan ubah kontrak route/status di docs/contracts.md atau logic di src/tickets/ tanpa koordinasi.
Jalankan npm run check dan npm run db:check, lalu laporkan file berubah beserta hasil verifikasi.
```

---

## 3. Konteks & Panduan untuk TK-04 (UI Admin & Testing — Alvin)

### Template yang Wajib Dibuat (`src/views/admin/`)
Router di [src/tickets/router.js](../src/tickets/router.js) sudah memanggil dua view berikut ketika aktor memiliki `role === 'admin'`:

1. **`src/views/admin/tickets.ejs`**
   - Locals yang dikirim router: `{ tickets, errors, filter, user, statusLabels, nextStatus }` (+ `res.locals.csrfToken` jika tersedia).
   - **Header & Filter**: form `GET /tickets` dengan `<select name="status">` untuk opsi semua status (`""`), `open` (`Terbuka`), `in_progress` (`Diproses`), dan `resolved` (`Selesai`). Pertahankan pilihan aktif memakai `filter`.
   - **Daftar**: tampilkan `tickets` memakai `.ledger-list` dan partial `../shared/status-badge`, arahkan tiap item ke `/tickets/<%= encodeURIComponent(ticket.id) %>`, serta sediakan *empty state* (`.empty-sheet`) bila unit belum memiliki laporan atau filter kosong.
   - **Error**: tangani `errors.status` (mis. saat query filter tidak valid) dalam banner `.alert.alert--error`.

2. **`src/views/admin/detail.ejs`**
   - Locals yang dikirim router: `{ ticket, errors, user, statusLabels, nextStatus }` (+ `res.locals.csrfToken` jika tersedia).
   - Gunakan struktur `.report-sheet`, `../shared/status-badge`, dan `../shared/status-stepper` agar konsisten dengan halaman anggota.
   - **Form perubahan status**:
     - Hitung status berikutnya: `const targetStatus = nextStatus[ticket.status]`.
     - Jika `targetStatus` ada (`open` → `in_progress` atau `in_progress` → `resolved`), tampilkan `<form method="post" action="/tickets/<%= encodeURIComponent(ticket.id) %>/status" data-enhance-submit>` berisi `<input type="hidden" name="_csrf" value="...">` (jika token ada), `<input type="hidden" name="status" value="<%= targetStatus %>">`, dan tombol aksi (mis. `Mulai Proses Laporan` / `Tandai Selesai`).
     - Jika `ticket.status === 'resolved'` (`targetStatus` kosong), tampilkan keterangan bahwa laporan sudah selesai (tanpa form ubah status).
   - **Error transisi**: pada `409` / `422`, router mengirim `errors.status` bernilai `'invalid'`, `'invalid_transition'`, atau `'ticket_changed'`. Petakan ketiganya ke pesan bahasa Indonesia yang jelas dalam `.alert.alert--error`.

### Aturan Reuse Gaya & Keamanan
- Ikuti token dan komponen bersama di [DESIGN.md](../DESIGN.md) (`shared/head.ejs` dengan `activeNav: 'tickets'`, `shared/footer.ejs`, kelas `.page-header`, `.ledger-list`, `.report-sheet`, `.meta-grid`, `.btn`, `.field`).
- **Patuhi Helmet CSP (`default-src 'self'`)**: dilarang menulis inline `<script>`, atribut `style="..."` atau `onclick="..."`, maupun mengambil font/CSS/JS dari CDN luar.
- **Patuhi XSS escaping**: seluruh field tiket (`id`, `title`, `category`, `location`, `description`, `status`) wajib memakai `<%= ... %>`.

### Pengujian Tambahan yang Diharapkan di TK-04
- Render EJS `admin/tickets.ejs` dan `admin/detail.ejs` (filter valid/tidak valid, transisi `open -> in_progress -> resolved`, state `resolved` tanpa tombol transisi, error `409 ticket_changed` / `invalid_transition`, input `_csrf`, escaping XSS).
- Uji integrasi batas akses: member mengakses `/tickets/:id/status` ditolak `403`, admin unit B mengakses atau mengubah tiket unit A ditolak `404`, dan member 2 dalam unit yang sama mengakses tiket member 1 ditolak `404`.

### Contoh Prompt Agent untuk TK-04 (Alvin)

```text
Kerjakan TK-04 (UI Admin & Pengujian) di branch baru feat/ui-admin.
Baca AGENTS.md, DESIGN.md, docs/contracts.md, docs/ticket-backend.md, dan docs/member-ui.md.
Scope: src/views/admin/tickets.ejs, src/views/admin/detail.ejs, dan test view/integrasi admin di tests/.
Ketentuan:
1. Gunakan partial bersama di src/views/shared/ (head, footer, status-badge, status-stepper, flash) serta class CSS dari src/public/styles.css tanpa inline script/style atau CDN eksternal.
2. Pada admin/tickets.ejs, sediakan filter status GET /tickets?status=..., daftar tiket unit memakai .ledger-list, dan empty state.
3. Pada admin/detail.ejs, tampilkan detail tiket + status-stepper dan form POST /tickets/:id/status untuk transisi searah memakai nextStatus[ticket.status] beserta hidden _csrf dan pemetaan error Indonesia (invalid, invalid_transition, ticket_changed).
4. Hapus src/views/admin/.gitkeep setelah terisi. Jangan ubah src/tickets/, src/views/member/, atau src/public/styles.css kecuali sangat diperlukan dan terkoordinasi.
5. Tambahkan pengujian render admin, XSS escaping, penolakan lintas unit (404), penolakan member lain satu unit (404), dan penolakan operasi admin oleh member (403).
Jalankan npm run check dan verifikasi tampilan desktop + mobile, lalu laporkan hasilnya.
```

---

## 4. Catatan Wiring Akhir untuk TK-05 (Integrasi & Deployment — Zaid)

Setelah **TK-01**, **TK-03**, dan **TK-04** digabungkan ke `main`:
- Sambungkan `createPool`, `createPostgresTicketRepository(pool)`, `createTicketService(repository)`, `authenticate`, `csrfProtection`, dan router auth di `src/server.js` / `src/app.js`, termasuk menutup `pool.end()` saat `SIGTERM`/`SIGINT`.
- Tambahkan route `GET /` (mengarahkan ke `/tickets` atau `/login`) serta halaman error EJS `403` / `404` / `503` jika dibutuhkan agar browser tidak menerima JSON mentah.
- Untuk reverse proxy HTTPS di EC2, aktifkan `app.set('trust proxy', 1)` agar cookie sesi `Secure` bekerja dengan benar.

---

## 5. Perintah Verifikasi yang Tersedia di Repo

| Perintah | Fungsi |
| --- | --- |
| `npm ci` | Instalasi dependency bersih dari `package-lock.json` (Node.js 24 / npm 11). |
| `npm run lint` | Menjalankan ESLint pada seluruh file `.js`. |
| `npm test` | Menjalankan seluruh test suite `node:test` di `tests/`. |
| `npm run check` | Menjalankan `npm run lint && npm test` (wajib lulus sebelum commit/PR). |
| `npm run db:check` | Menguji koneksi PostgreSQL (`SELECT 1`) memakai `.env`. |
| `docker compose --env-file .env.example config --quiet` | Memvalidasi konfigurasi [compose.yaml](../compose.yaml). |
| `docker compose up --build -d` | Membangun dan menjalankan container `app` + `db` lokal. |
| `docker compose down` | Menghentikan container lokal (volume DB tetap tersimpan). |
