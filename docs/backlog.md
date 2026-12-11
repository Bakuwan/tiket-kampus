# Backlog dan pembagian kerja

Status: usulan task lokal; belum dibuat sebagai GitHub issue. Pembagian lima anggota mengikuti S2; nama, deadline, dan jumlah anggota aktual belum dikonfirmasi.

## Status fondasi

Scaffold TK-00 sudah tersedia: aplikasi dasar, scripts, lint/test, CI, dan konfigurasi Docker. Struktur dan titik integrasi ada di [development.md](development.md), modul tiket ada di [ticket-backend.md](ticket-backend.md). Login, tabel domain, halaman member dan admin, deployment EC2, serta integrasi akhir sudah tersedia. Lihat [deployment.md](deployment.md).

## Urutan integrasi

Fondasi TK-00 selesai dahulu. Kontrak route, akses, dan status telah disetujui di [contracts.md](contracts.md). Setelah fondasi dan rincian kontrak yang masih terbuka selesai, TK-01 sampai TK-04 dapat dikerjakan pada branch/worktree terpisah. UI boleh memakai fixture sintetis yang mengikuti kontrak sementara dependency backend belum selesai; hasil final harus memakai backend asli. Anggota 5 menyiapkan konfigurasi deployment paralel, lalu mengintegrasikan aplikasi setelah alur lokal berjalan.

| Task | Pemilik usulan | Scope utama | Dependency | Bukti selesai |
| --- | --- | --- | --- | --- |
| TK-00 Fondasi | Anggota 5, review anggota 1–4 | Scaffold, scripts, rincian validasi/view sesuai kontrak, CI, `.env.example`, konvensi styling bersama | Konfirmasi keputusan terbuka | Instalasi bersih, smoke check/CI berjalan, README sesuai perintah nyata |
| TK-01 Database dan akses | Anggota 1 | `db/`, `src/auth/`, pengujian akses | TK-00 | Migration/seed dua unit dan empat akun; login/logout; peran dan unit tervalidasi; test kredensial salah |
| TK-02 Backend tiket | Anggota 2 | `src/tickets/`, test operasi tiket | Kontrak TK-00, akses TK-01 untuk integrasi | REQ-002 sampai REQ-005 lulus, termasuk penolakan lintas unit dan member lain |
| TK-03 Alur member | Anggota 3 | `src/views/shared/`, `src/views/auth/`, `src/views/member/` | TK-00; TK-01/TK-02 untuk integrasi | Login, buat laporan, daftar/detail milik sendiri, status terlihat; bukti alur pengguna |
| TK-04 Alur admin dan uji integrasi | Anggota 4 | `src/views/admin/`, test alur pengguna | TK-00; TK-01/TK-02 untuk integrasi | Daftar unit, filter, perubahan status; test URL/request lintas unit; test akses member lain dalam satu unit |
| TK-05 Deployment dan demo | Anggota 5 | Dockerfile, Compose, konfigurasi CI/deploy, panduan operasi | Alur aplikasi lokal lengkap | Browser dapat mengakses aplikasi; data bertahan setelah restart container; langkah deploy dan backup/restore tercatat dan diperiksa |

Direktori scope sudah disediakan dalam scaffold; modul fitur masih kosong. `src/app.*`, manifest/lockfile, CSS bersama, dan kontrak route diubah dengan koordinasi penanggung jawab integrasi. Anggota 3 memiliki layout/styling bersama; anggota 4 menggunakan pola yang disepakati agar halaman admin konsisten.

## Verifikasi penting

- Pengunjung tanpa sesi tidak dapat membaca atau mengubah tiket.
- Member tidak dapat membaca tiket member lain dalam unit yang sama.
- Member tidak dapat mengubah status, termasuk lewat request langsung.
- Admin A dapat mengelola tiket A, tetapi tidak dapat membaca/mengubah tiket B.
- Filter tidak memperluas scope unit atau kepemilikan.
- Input palsu untuk reporter/unit/role/status tidak meningkatkan hak akses.
- Status di luar daftar atau transisi yang tidak diizinkan ditolak tanpa perubahan data.
- Data yang ditampilkan berasal dari backend; tidak ada fixture UI tertinggal pada demo akhir.

## Kontribusi laporan dan video

- Anggota 1: skema, relasi, autentikasi, pemisahan data.
- Anggota 2: alur data dari form ke penyimpanan dan perubahan status.
- Anggota 3: screenshot dan demonstrasi pembuatan/pemantauan laporan.
- Anggota 4: screenshot admin serta bukti isolasi dua unit dan pengujian akses.
- Anggota 5: diagram arsitektur, alasan teknologi, deployment, dan penyatuan laporan.

## Contoh prompt task agent

```text
Kerjakan TK-02 di branch khusus backend tiket.
Baca AGENTS.md, docs/requirements.md, docs/architecture.md, dan docs/contracts.md beserta rincian hasil TK-00.
Scope: src/tickets/ dan test terkait; koordinasikan wiring aplikasi dengan pemilik TK-00.
Gunakan identitas dan helper akses hasil TK-01; jangan buat mekanisme login baru.
Penuhi REQ-002 sampai REQ-005 sesuai batas peran yang tercatat.
Jangan mengubah manifest, lockfile, schema, atau kontrak tanpa koordinasi.
Tambahkan pengujian lintas unit dan kepemilikan member; jalankan pemeriksaan relevan.
Laporkan file berubah, hasil pemeriksaan, serta bagian yang masih terblokir.
```
