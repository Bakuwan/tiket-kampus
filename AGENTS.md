# Panduan agent TiketKampus

## Mulai dari sini

- Baca `README.md`, `docs/requirements.md`, `docs/architecture.md`, `docs/contracts.md`, `docs/development.md`, dan `CONTRIBUTING.md` sebelum mengubah kode.
- Baca instruksi `AGENTS.md` tambahan di direktori yang akan diubah jika tersedia.
- Spesifikasi sumber telah diringkas di `docs/requirements.md`. Tiket berarti laporan fasilitas; tenant adalah unit/organisasi. Pilihan scaffold dan bagian yang belum tersedia tercatat di `docs/development.md`; task di `docs/backlog.md` belum semuanya selesai.
- Kontrak di `docs/contracts.md` telah disetujui pengguna dan menjadi acuan lintas bagian. Jangan mengganti route, field, aturan akses, atau transisi status secara sepihak.
- Jika informasi belum cukup, kerjakan bagian yang sudah jelas dan tanyakan hal yang memblokir implementasi. Catat asumsi yang berdampak pada produk.

## Perintah yang tersedia

- `npm ci`: instalasi dari lockfile; Node.js 24 / npm 11 sebagai baseline tim.
- `npm run dev` / `npm start`: server lokal dengan/tanpa watcher.
- `npm run check`: lint dan test tanpa database.
- `npm run db:check`: pemeriksaan koneksi PostgreSQL, perlu konfigurasi DB.
- JavaScript ESM; tidak ada build compiler atau pemeriksaan tipe tersendiri.

## Batas pekerjaan

- Selesaikan acceptance criteria pada issue dengan perubahan sekecil yang masuk akal.
- Jangan mengubah file yang tidak terkait, menimpa pekerjaan anggota lain, atau menjalankan perintah Git destruktif tanpa instruksi eksplisit.
- Hindari dependency baru, penggantian stack, atau refactor besar tanpa menjelaskan kebutuhan dan dampaknya.
- Jangan mengarang perintah setup atau test. Gunakan perintah yang benar-benar tersedia di repo; perbarui README ketika perintah berubah.
- Jangan menyatakan pekerjaan selesai jika pemeriksaan belum dijalankan. Laporkan pemeriksaan yang dijalankan, hasilnya, dan batas verifikasinya.

## Keamanan dan data

- Jangan commit secret, token, credential cloud, data pribadi, atau file `.env` lokal. Dokumentasikan nama variabel dan contoh aman di `.env.example` setelah stack dipilih.
- Validasi input di server dan periksa otorisasi setiap operasi terhadap resource.
- Tenant MVP adalah unit. Satu akun hanya berada di satu unit. Identitas, peran, dan unit berasal dari sesi tepercaya; jangan mengambil otoritas dari input klien. Uji penolakan akses lintas unit pada daftar, detail, dan perubahan status. Anggota hanya boleh membaca tiket sendiri, termasuk dalam unit yang sama.
- Jangan menggunakan data produksi dalam fixture atau log. Hindari mencatat token dan data pribadi.
- Sertakan migration untuk perubahan skema, beserta dampak terhadap data yang sudah ada.
- Deploy, perubahan infrastruktur berbayar, dan perubahan data produksi memerlukan instruksi yang jelas dari penanggung jawab.

## Koordinasi dan verifikasi

- Gunakan satu branch atau worktree per task. Jangan menjalankan agent berbeda pada working tree yang sama secara bersamaan.
- Sebelum mengubah kontrak API, skema bersama, dependency, atau konfigurasi CI, koordinasikan perubahan pada issue/PR terkait.
- Tambahkan test yang membuktikan perilaku penting dan kasus gagal. Untuk perbaikan bug, tambahkan regression test bila memungkinkan.
- Jalankan lint, pemeriksaan tipe, test terkait, dan build jika tersedia dan relevan. Catat pemeriksaan yang belum tersedia atau tidak bisa dijalankan.
- Perbarui dokumentasi jika perilaku, konfigurasi, atau cara menjalankan proyek berubah.

## Pekerjaan UI

- Tentukan arah visual dan alur pengguna sebelum membangun halaman. Simpan arah visual yang disepakati di `DESIGN.md` ketika fase UI dimulai.
- Gunakan panduan antislop jika tersedia di lingkungan agent. Repo tidak boleh bergantung pada plugin pribadi satu anggota; keputusan desain yang disepakati harus tercatat di repo.
- Verifikasi tampilan mobile, navigasi keyboard, label input, serta loading, empty, error, dan success state yang relevan.
- Jangan membuat angka penggunaan, testimoni, atau klaim keamanan yang tidak memiliki sumber.
