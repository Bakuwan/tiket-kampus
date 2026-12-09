# Requirement TiketKampus

Status: ringkasan spek teman yang diberikan pengguna; belum merupakan persetujuan akhir seluruh tim. Kontrak implementasi di [contracts.md](contracts.md) telah disetujui pengguna; keputusan lain tetap ditandai sebagai usulan.

## Sumber dan istilah

Empat gambar WhatsApp yang dilampirkan pada 9 Desember 2026:

- S1: `WhatsApp Image 2026-12-08 at 20.05.09.jpeg`: tujuan SaaS dan scope prototipe.
- S2: `WhatsApp Image 2026-12-08 at 20.05.11.jpeg`: pembagian lima anggota dan kontribusi laporan/video.
- S3: `WhatsApp Image 2026-12-08 at 20.33.28-2.jpeg`: tiga entitas dan asumsi kepemilikan.
- S4: `WhatsApp Image 2026-12-08 at 20.33.28.jpeg`: usulan Node.js, Express, PostgreSQL, EJS/HTML, EC2, Docker Compose.

Gambar tidak disalin ke repo. Ringkasan ini menjadi referensi kerja yang bisa dibaca agent tanpa akses ke folder pribadi.

Tiket adalah laporan fasilitas kampus. Unit/organisasi adalah tenant; istilah teknis yang diusulkan untuk tabel adalah `units` agar konsisten dengan S3. S4 memakai istilah `organizations` untuk konsep yang sama.

## Model pengguna

- Satu akun terdaftar pada tepat satu unit.
- `member`: membuat laporan dan melihat daftar/detail laporan sendiri.
- `admin`: melihat seluruh laporan di unitnya, memfilter status, dan mengubah status.
- Unit tiket mengikuti unit pembuatnya. Pilihan tujuan laporan lintas unit adalah varian opsional S3, di luar baseline MVP.
- Demo memerlukan dua unit, masing-masing satu member dan satu admin: empat akun total.

## Scope dan acceptance criteria

Semua fitur berikut wajib untuk baseline prototipe berdasarkan S1 dan S3. Rincian validasi dan respons penolakan adalah usulan implementasi.

| ID | Fitur | Acceptance criteria | Sumber |
| --- | --- | --- | --- |
| REQ-001 | Login dan sesi | Empat akun demo dapat login dengan peran/unit yang benar. Kredensial salah ditolak. Akses terlindungi tanpa sesi ditolak. Logout mengakhiri sesi aktif. | S1; logout/penolakan sebagai usulan |
| REQ-002 | Membuat laporan | Member mengisi judul, kategori, lokasi, deskripsi. Laporan tersimpan dengan pembuat dari sesi dan status awal Terbuka. Input tidak valid ditolak; klien tidak dapat memilih pembuat, unit, atau status awal. | S1; validasi sebagai usulan |
| REQ-003 | Memantau laporan | Member melihat daftar dan detail tiketnya beserta status. Tiket member lain tidak dapat dibuka meskipun satu unit. | S1; aturan detail menegaskan kepemilikan |
| REQ-004 | Mengelola laporan | Admin melihat semua tiket di unitnya dan dapat memfilter status. Admin dapat mengubah status menjadi Diproses atau Selesai. Member tidak dapat memakai operasi admin. | S1 |
| REQ-005 | Isolasi tenant | Daftar tidak memuat tiket unit lain. Membuka detail atau mengubah tiket unit lain melalui URL/request langsung ditolak tanpa membocorkan isi atau mengubah data. | S1, S2 |
| REQ-006 | Deployment demo | Aplikasi dan database berjalan pada satu EC2 melalui Docker Compose; aplikasi dapat diakses lewat browser. Ini usulan deployment sumber, perlu dicocokkan dengan rubrik kuliah. | S2, S4 |

## Status dan keputusan yang masih terbuka

Label sumber: Terbuka, Diproses, Selesai. Nilai internal yang disetujui: `open`, `in_progress`, `resolved`.

Kontrak yang disetujui menetapkan hanya `open -> in_progress -> resolved`. Melompati tahap, kembali ke status sebelumnya, membuka kembali tiket, dan perubahan ke status yang sama ditolak. Daftar kategori, panjang maksimum input, dan aturan normalisasi email juga belum ditentukan.

## Di luar baseline MVP

Pembayaran/subscription billing, registrasi publik, undangan, akun multiunit, perpindahan unit, superadmin, lampiran, komentar, notifikasi email, penghapusan tiket, analitik, dan aplikasi mobile native tidak tercantum sebagai kebutuhan wajib sumber. Jangan menambahkannya tanpa keputusan scope.

## Bukti demo

1. Member unit A membuat laporan dan melihat status Terbuka.
2. Admin A melihat, memfilter, dan memperbarui status sesuai aturan yang disepakati.
3. Member A melihat perubahan status.
4. Admin/member unit B tidak dapat mengakses tiket A, termasuk dengan URL atau request langsung.
5. Member kedua di unit A juga tidak dapat membaca tiket milik member pertama; gunakan fixture test tambahan untuk pembuktian ini.
6. Catat kontribusi tiap anggota pada implementasi, laporan, dan video menurut backlog.

## Hal yang belum diketahui

- Deadline, nama anggota, pengalaman stack, dan apakah jumlah lima orang di sumber sesuai tim aktual.
- Rubrik serta layanan cloud wajib, region, akses akun AWS, dan batas biaya.
- Strategi sesi dan alat migration; versi dependency dan alat test scaffold kini tersedia di `package.json` dan `docs/development.md`. Rendering Express + EJS mengikuti kontrak yang disetujui.
- Kebutuhan HTTPS/domain, retensi data, backup/pemulihan, dan target kinerja.

Tidak ada klaim uptime, keamanan produksi, atau kapasitas yang sudah diverifikasi. Data demo harus sintetis.
