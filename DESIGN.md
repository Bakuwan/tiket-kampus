# Panduan Desain Antarmuka TiketKampus

Dokumen ini menjadi acuan visual bersama untuk **TK-03 (UI Anggota)** dan **TK-04 (UI Admin)** agar seluruh halaman memiliki karakter yang konsisten, mudah diakses, dan bebas dari gaya template generik.

## 1. Arah Visual: Editorial Arsip Kampus (*Paper & Ink*)

TiketKampus mengadopsi nuansa **slip layanan kampus dan buku arsip laboratorium**: hangat, tegas, terbaca jelas, dan fungsional.

- **Prinsip utama**:
  - Tidak memakai gradien neon, kartu melayang dengan bayangan tebal (*glassmorphism*), ikon dekoratif berlebihan, atau angka statistik/testimoni fiktif.
  - Hirarki dibentuk lewat **garis pemisah tipis (`1px` & `2px`)**, **tipografi kontras antara judul serif editorial dan isi sans-serif**, serta **penomoran monospaced** untuk ID laporan dan tanggal.
  - Sudut elemen dibuat tajam-halus (`2px`–`4px`) seperti kertas slip cetak, bukan kapsul bulat berlebihan.

## 2. Token Warna & Tipografi

| Token | Nilai | Penggunaan |
| --- | --- | --- |
| `--bg-paper` | `#F5F1E8` | Latar utama halaman (kertas arsip hangat) |
| `--bg-sheet` | `#FFFDF8` | Permukaan slip laporan, form, dan kartu login |
| `--bg-strip` | `#EDE7DA` | Strip metadata, latar sekunder halus |
| `--ink-primary` | `#1B1F1C` | Teks utama, judul, label aktif |
| `--ink-secondary` | `#525953` | Metadata, teks bantu, label sekunder |
| `--rule-subtle` | `#D8D0C1` | Garis pemisah tipis dan border input |
| `--rule-strong` | `#232925` | Garis kepala halaman (*masthead*) dan aksen tebal |
| `--accent-primary` | `#1F4D3A` | Tombol utama (*Chalkboard Forest Green*), hover `#163A2B` |
| `--focus-ring` | `#B85D19` | Garis fokus keyboard (`2px solid`, `outline-offset: 2px`) |

### Stempel Status Tiket

Status selalu menampilkan warna latar, garis tepi, titik indikator, dan teks label Indonesia sehingga tidak bergantung pada warna saja:

| Status Internal | Label | Tinta | Latar | Garis Tepi |
| --- | --- | --- | --- | --- |
| `open` | `Terbuka` | `#9A341E` | `#FBECE7` | `#D99B8C` |
| `in_progress` | `Diproses` | `#7D4E06` | `#FCF2D9` | `#D9B76B` |
| `resolved` | `Selesai` | `#195637` | `#E4F2EA` | `#8CBFA2` |

### Tipografi
- **Judul / Masthead**: `'Iowan Old Style', 'Palatino Linotype', 'Book Antiqua', Georgia, Cambria, serif`
- **Teks UI & Form**: `'Segoe UI', system-ui, -apple-system, sans-serif`
- **Kode Tiket / Waktu / Penghitung**: `'Cascadia Mono', 'SFMono-Regular', Consolas, monospace`

Semua font menggunakan sistem lokal (tanpa request ke CDN eksternal).

## 3. Tata Letak & Pola Halaman

- **Satu Kolom Terstruktur (*Slip / Ledger*)**:
  - Lebar baca utama `--container-width: 860px` (`--form-width: 680px`, `--auth-width: 440px`).
  - **Masthead**: Header dengan garis ganda di bawahnya, menampilkan logo geometris + `TiketKampus`, penanda unit pengguna (`.unit-chip`), tautan navigasi, dan tombol `Keluar` (`POST /logout`).
  - **Daftar Laporan (`.ledger-list`)**: Setiap laporan ditampilkan sebagai baris slip terstruktur dengan kode `#ID`, stempel status, judul, dan metadata (`Kategori · Lokasi · Tanggal`).
  - **Detail Laporan (`.report-sheet`)**: Menampilkan strip arsip atas, judul laporan, pelacak tahapan 3 langkah (`status-stepper.ejs`), daftar metadata `<dl class="meta-grid">`, dan kotak deskripsi (`white-space: pre-wrap`).
  - **Empty & Error State**: Menggunakan `.empty-sheet` (bingkai garis putus-putus dengan ajakan tindakan utama) dan `.alert` (`role="alert"` / `role="status"`).

## 4. Panduan Integrasi untuk Tim

### Untuk TK-04 (UI Admin — Alvin)
- Gunakan partial bersama di `src/views/shared/`:
  - `head.ejs` (passing `pageTitle`, `activeNav`, `user`, dan opsional `csrfToken`/`_csrf`).
  - `footer.ejs` (otomatis menutup `<main>` dan memuat `/assets/app.js`).
  - `status-badge.ejs` dan `status-stepper.ejs` untuk menampilkan status dan tahapan.
  - `flash.ejs` untuk pesan umpan balik.
- Gunakan kelas CSS yang sudah tersedia di [styles.css](src/public/styles.css): `.page-shell`, `.page-header`, `.ledger-list`, `.ledger-item`, `.report-sheet`, `.meta-grid`, `.alert`, `.btn`, `.btn-primary`, `.btn-secondary`, `.field`, `.field-control`.
- Jangan ubah token warna atau menambahkan inline `<script>` / `<style>`.

### Untuk TK-01 (Database & Auth — Akmal)
- **CSRF**: Setiap form (`POST /logout`, `POST /login`, `POST /tickets`, dan form status admin) memeriksa `csrfToken` atau `_csrf` dari template locals dan menyisipkan `<input type="hidden" name="_csrf" value="...">` jika tersedia.
- **Identitas di Header**: Header menampilkan `user.unit_name || ('Unit ' + user.unit_id)` dan `user.name || ('Anggota #' + user.id)` bila disediakan di `req.user` / `res.locals.user`. Kontrak inti tetap mengikuti `{ id, unit_id, role }` dari sesi server.
- **Logout**: Menggunakan `POST /logout` melalui tombol form di header.

## 5. Keamanan & Aksesibilitas
- **Kompatibel Helmet CSP (`default-src 'self'`)**: Nol inline `<script>`, nol inline `style="..."`, dan nol aset eksternal. Semua interaksi ringan berada di `/assets/app.js` dan seluruh gaya di `/assets/styles.css`.
- **Pencegahan XSS**: Seluruh data pengguna (`title`, `category`, `location`, `description`, `email`, `id`, nama unit) di-render memakai `<%= ... %>` (escaped).
- **Aksesibilitas**:
  - Tautan *skip-to-content* (`.skip-link`) ke `#main-content`.
  - Setiap input memiliki `<label for="...">` yang cocok dengan `id`, `aria-invalid="true"` saat gagal validasi, dan `aria-describedby` ke pesan error.
  - Target sentuh di layar mobile minimal `44px`, tanpa overflow horizontal (`390px` ke atas).
  - Mendukung `prefers-reduced-motion: reduce`.
