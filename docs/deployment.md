# Deployment ke AWS EC2

Aplikasi berjalan di satu instance EC2 dengan Docker Compose. Caddy menerima HTTPS dari internet dan meneruskan request ke container aplikasi. PostgreSQL hanya dapat dihubungi dari jaringan internal Compose dan menyimpan data di volume `postgres_data`.

```mermaid
flowchart LR
    B[Browser] -->|HTTPS 443| C
    subgraph EC2[EC2 dengan Elastic IP, Docker Compose]
        C[Caddy] -->|HTTP 3000| A[app Express]
        A -->|SQL| P[(PostgreSQL 17)]
        P --- V[(volume postgres_data)]
    end
    P -.->|backup.sh| F[file dump, opsional S3]
```

## File deployment

| File | Fungsi |
| --- | --- |
| `compose.yaml` | Definisi dasar `app` dan `db`, dipakai lokal dan produksi |
| `compose.prod.yaml` | Tambahan produksi: service `caddy`, `COOKIE_SECURE=true`, image aplikasi dari `APP_IMAGE` |
| `deploy/Caddyfile` | Reverse proxy ke `app:3000` dengan sertifikat TLS otomatis untuk `SITE_ADDRESS` |
| `deploy/ec2-user-data.sh` | User data EC2 Ubuntu 24.04: memasang Docker Engine, plugin Compose, dan git |
| `scripts/deploy.sh` | Build atau pull image, migration, menjalankan stack, health check, rollback otomatis |
| `scripts/backup.sh` | `pg_dump` ke `backups/`, opsional salin ke S3, menyimpan 7 dump terbaru |
| `scripts/restore.sh` | Mengganti isi database dengan file dump |

Port `127.0.0.1:3000` dan `127.0.0.1:5433` dari `compose.yaml` tetap terikat ke localhost server, sehingga tidak terbuka ke internet. Security group juga hanya membuka port 80, 443, dan 22.

## Biaya

Komponen yang ditagih adalah jam instance EC2 selama menyala, volume EBS, dan alamat IPv4 publik (Elastic IP ditagih selama dialokasikan, termasuk saat instance mati). Cek tarifnya di halaman harga AWS untuk region us-east-1 sebelum membuat resource. Image Caddy, PostgreSQL, dan sertifikat Let's Encrypt tidak berbayar.

## 1. Siapkan AWS (sekali)

1. Di EC2, hapus volume, snapshot, dan Elastic IP lama yang tidak dipakai.
2. Buat security group `tiketkampus-web`:
   - HTTP 80 dari `0.0.0.0/0` (dibutuhkan Let's Encrypt dan redirect ke HTTPS)
   - HTTPS 443 dari `0.0.0.0/0`
   - SSH 22 hanya dari IP sendiri (`My IP`)
3. Launch instance:
   - AMI Ubuntu Server 24.04 LTS, tipe `t3.small`
   - Key pair `vockey`
   - Security group `tiketkampus-web`
   - Storage 20 GiB gp3
   - Advanced details: IAM instance profile `LabInstanceProfile`, user data diisi isi file `deploy/ec2-user-data.sh`
4. Elastic IPs, Allocate, lalu Associate ke instance tersebut.
5. Tentukan `SITE_ADDRESS` dari Elastic IP dengan titik diganti tanda hubung, ditambah `.sslip.io`. Contoh: IP `3.85.12.34` menjadi `3-85-12-34.sslip.io`. Layanan sslip.io mengarahkan nama itu ke IP tersebut tanpa perlu membeli domain.

## 2. Siapkan server (sekali)

Unduh `labsuser.pem` dari halaman Learner Lab (AWS Details), lalu:

```sh
chmod 400 labsuser.pem
ssh -i labsuser.pem ubuntu@<ELASTIC_IP>
cloud-init status --wait        # tunggu user data selesai
exit                            # login ulang agar grup docker aktif
ssh -i labsuser.pem ubuntu@<ELASTIC_IP>
docker compose version

git clone https://github.com/Bakuwan/tiket-kampus.git
cd tiket-kampus
umask 077
cat > .env <<EOF
POSTGRES_USER=tiketkampus
POSTGRES_PASSWORD=$(openssl rand -hex 24)
POSTGRES_DB=tiketkampus
SITE_ADDRESS=<ip-dengan-tanda-hubung>.sslip.io
EOF
```

File `.env` hanya ada di server dan tidak masuk Git. Password PostgreSQL tersimpan di volume saat database pertama kali dibuat, jadi mengubah `.env` setelahnya tidak mengganti password database.

## 3. Deploy pertama

```sh
scripts/deploy.sh
```

Tanpa argumen, script membangun image dari commit yang sedang di-checkout dan memberi tag `tiketkampus:<sha>`. Urutannya:

1. Build image aplikasi (atau `docker pull` jika argumen berupa image registry).
2. Menjalankan `db` dan menunggu status healthy.
3. Menjalankan migration di container sementara.
4. Menjalankan `app` dan `caddy`, lalu menunggu health check container.
5. Memanggil `/health` dari dalam container aplikasi.
6. Jika berhasil, menyimpan nama image ke `.deploy/current-image`. Jika gagal, menjalankan lagi image sebelumnya dan keluar dengan status 1.

Buat akun demo (opsional, sekali):

```sh
export COMPOSE_FILE=compose.yaml:compose.prod.yaml APP_IMAGE=$(cat .deploy/current-image)
docker compose run --rm --no-deps app npm run db:seed
```

Password empat akun hanya tampil sekali di terminal. Simpan secara privat dan bagikan ke tim lewat kanal tertutup.

## 4. Verifikasi setelah deploy

| Pemeriksaan | Cara | Hasil yang diharapkan |
| --- | --- | --- |
| Status container | `docker compose ps` | `db` dan `app` healthy, `caddy` running |
| HTTPS | Buka `https://<SITE_ADDRESS>/login` | Gembok valid, halaman login tampil |
| Redirect HTTP | Buka `http://<SITE_ADDRESS>` | Diarahkan ke HTTPS |
| Login | Masuk dengan akun member dan admin | Diarahkan ke daftar laporan |
| Isolasi unit | Admin Lab Komputer membuka URL tiket milik Perpustakaan | Ditolak (`not_found`) |
| Data bertahan | `docker compose restart`, lalu buka lagi daftar tiket | Tiket masih ada |
| Port internal | Dari laptop: `curl -m 5 http://<ELASTIC_IP>:3000` | Timeout |

Perintah `docker compose` di tabel memakai variabel dari langkah seed. Di sesi SSH baru, jalankan lagi baris `export` tersebut.

## Update aplikasi

```sh
cd ~/tiket-kampus
git pull
scripts/deploy.sh
```

## Rollback

Setiap deploy meninggalkan image bertag commit di server. Untuk kembali ke versi sebelumnya:

```sh
docker images tiketkampus
scripts/deploy.sh tiketkampus:<sha-lama>
```

Migration hanya berjalan maju. Rollback mengembalikan kode aplikasi, bukan skema database. Migration baru sebaiknya tetap kompatibel dengan versi aplikasi sebelumnya.

## Backup dan restore

```sh
scripts/backup.sh                                   # dump ke backups/
scp -i labsuser.pem ubuntu@<ELASTIC_IP>:tiket-kampus/backups/<file>.dump .   # dari laptop
scripts/restore.sh backups/<file>.dump              # minta konfirmasi RESTORE
```

Dump memakai format custom `pg_dump` dan berisi seluruh tabel, termasuk hash password dan sesi. File dibuat dengan izin hanya untuk pemilik. Restore menghentikan `app`, mengganti isi database dalam satu transaksi, lalu menjalankan `app` kembali.

Salinan ke S3 bersifat opsional. Pasang AWS CLI (`sudo snap install aws-cli --classic`), pastikan role instance boleh menulis ke bucket, lalu jalankan `BACKUP_S3_URI=s3://<bucket>/tiketkampus scripts/backup.sh`. Untuk backup harian, tambahkan ke `crontab -e`:

```text
0 18 * * * cd /home/ubuntu/tiket-kampus && scripts/backup.sh >> backups/backup.log 2>&1
```

## Catatan AWS Academy Learner Lab

- Saat sesi lab berakhir, instance ikut berhenti. Setelah lab dinyalakan lagi, instance hidup kembali, Docker berjalan otomatis, dan container dengan `restart: unless-stopped` ikut berjalan tanpa perlu deploy ulang.
- Elastic IP menjaga alamat dan `SITE_ADDRESS` tetap sama. Tanpa Elastic IP, alamat publik berubah setiap instance dinyalakan.
- Sertifikat TLS disimpan di volume `caddy_data`, sehingga tidak diminta ulang setiap restart.

## Operasi harian

```sh
export COMPOSE_FILE=compose.yaml:compose.prod.yaml APP_IMAGE=$(cat .deploy/current-image)
docker compose ps
docker compose logs -f app
docker compose logs caddy
df -h /                       # sisa disk
docker image prune            # hapus image tanpa tag
```

## Membersihkan setelah penilaian

Terminate instance, release Elastic IP, lalu hapus volume dan snapshot yang tersisa. Simpan dump terakhir jika data perlu diarsipkan.

## Masalah umum

| Gejala | Penyebab dan solusi |
| --- | --- |
| Login kembali ke halaman login tanpa pesan | Aplikasi dibuka lewat HTTP atau IP langsung. Cookie sesi hanya dikirim lewat HTTPS, jadi buka `https://<SITE_ADDRESS>` |
| Caddy gagal mendapatkan sertifikat | Periksa port 80 dan 443 di security group, kecocokan `SITE_ADDRESS` dengan Elastic IP, dan `docker compose logs caddy` |
| `SITE_ADDRESS` belum diisi | `.env` belum berisi `SITE_ADDRESS`. Compose menolak berjalan sampai variabel tersebut ada |
| Deploy gagal dan kembali ke image lama | Lihat `docker compose logs app` untuk error aplikasi, perbaiki, lalu deploy ulang |
| Password database ditolak setelah `.env` diubah | Volume masih memakai password lama. Kembalikan nilai lama, atau backup lalu buat ulang volume |
