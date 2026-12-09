# Kontribusi

## Dari issue ke PR

1. Buat issue dengan tujuan, batas scope, acceptance criteria, dependency task, dan penanggung jawab.
2. Satu task memakai satu branch. Gunakan nama fitur langsung tanpa kode task, misalnya `feat/backend-tiket`, `fix/status-tiket`, atau `docs/requirements`.
3. Gunakan clone atau worktree terpisah untuk setiap pekerjaan paralel. Setiap agent harus mengetahui issue, branch, dan batas file yang menjadi tanggung jawabnya.
4. Buat PR kecil yang menyelesaikan satu tujuan. Kaitkan issue dan sertakan bukti verifikasi.
5. Minta review anggota lain sebelum merge. Rekomendasi pengaturan hosting repo: lindungi branch utama, wajibkan satu approval dan CI lulus setelah CI tersedia.

## Format task untuk manusia atau agent

```text
Tujuan:
Konteks dan dokumen yang perlu dibaca:
Scope yang boleh diubah:
Di luar scope:
Acceptance criteria:
Dependency / kontrak yang sudah disepakati:
Cara verifikasi:
```

Scope file membantu membatasi konflik, tetapi bukan pengganti koordinasi. Tentukan satu penanggung jawab untuk perubahan kontrak API, migration, lockfile, dan konfigurasi bersama.

## Definition of done

- Acceptance criteria terpenuhi dan perubahan telah direview.
- Validasi input, otorisasi, dan skenario gagal diperiksa jika relevan.
- Pemeriksaan otomatis yang tersedia dan relevan lulus; keterbatasan dicatat di PR.
- Tidak ada secret atau data pribadi dalam perubahan.
- Dokumentasi, contoh environment, dan migration diperbarui bila terdampak.
- Untuk UI: sertakan screenshot dan hasil pemeriksaan alur utama, mobile, serta keyboard.

## Menjaga instruksi tetap berguna

`AGENTS.md` berisi aturan kerja singkat. Detail produk masuk ke requirement, keputusan teknis masuk ke dokumen arsitektur, dan pekerjaan sementara masuk ke issue. Tambahkan instruksi per direktori hanya jika direktori itu memiliki kebutuhan yang berbeda.
