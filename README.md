# SmartKos

Aplikasi manajemen kos dengan **frontend React** (Vite + TypeScript + Tailwind)
dan **backend REST API** (Express + Prisma). Database: **PostgreSQL (Supabase)**.

Kedua folder berdiri sendiri: masing-masing punya `package.json`, lockfile, dan
`node_modules` sendiri.

```
.
├── SmartKos_frontend/   # frontend React (Vite)  — port 5173
└── SmartKos-backend/    # backend Express + Prisma — port 4000
```

## Prasyarat

- Node.js 22.12 atau lebih baru
- Project Supabase (paket gratis cukup)

## Setup sekali

1. **Install dependency di masing-masing folder:**

   ```bash
   cd SmartKos_frontend && npm install
   cd ../SmartKos-backend && npm install
   ```

2. **Siapkan database Supabase.** Di Supabase Dashboard buka
   *Project Settings → Database → Connection string*, lalu salin dua URL:

   ```bash
   cd SmartKos-backend
   cp .env.example .env
   ```

   Isi `.env`:

   ```env
   # Session pooler (port 5432) untuk aplikasi: satu round trip per query
   DATABASE_URL="postgresql://postgres.<PROJECT_REF>:<PASSWORD>@aws-0-<REGION>.pooler.supabase.com:5432/postgres?connection_limit=5"
   # Port yang sama, dipakai Prisma untuk migrasi
   DIRECT_URL="postgresql://postgres.<PROJECT_REF>:<PASSWORD>@aws-0-<REGION>.pooler.supabase.com:5432/postgres"
   JWT_SECRET="string-acak-yang-panjang"
   ```

   **Kenapa 5432, bukan 6543?** Transaction pooler (6543, `?pgbouncer=true`)
   dibuat untuk serverless dan menambah sekitar 4 round trip jaringan per query.
   Di server Node biasa (Express yang hidup terus) itu membuat tiap request
   terasa lambat; session pooler 5432 hanya butuh satu round trip per query.
   Di sisi lain, pilih region Supabase terdekat saat membuat project
   (`ap-southeast-1` Singapura untuk Indonesia, bukan `ap-northeast-2` Seoul),
   karena jarak menentukan besar round trip-nya.

3. **Buat tabel dan isi data contoh** (dari folder `SmartKos-backend`):

   ```bash
   npm run db:deploy   # menerapkan migrasi Prisma ke Supabase
   npm run db:seed     # data contoh (mengganti data lama)
   ```

   Saat mengembangkan perubahan skema, gunakan `npm run db:migrate`.

## Menjalankan aplikasi

Pakai dua terminal, satu untuk tiap folder.

**Terminal 1 — backend:**

```bash
cd SmartKos-backend
npm run dev
```

API: <http://127.0.0.1:4000> (cek `curl http://127.0.0.1:4000/api/health`)

**Terminal 2 — frontend:**

```bash
cd SmartKos_frontend
npm run dev
```

Web: <http://localhost:5173>

Vite mem-proxy `/api` dan `/uploads` ke `http://127.0.0.1:4000`, jadi frontend
memakai path relatif. Untuk build produksi, isi `VITE_API_URL` dengan alamat
server (misal `VITE_API_URL=https://api.contoh.com npm run build`).

## Perintah lain

Dijalankan di dalam foldernya masing-masing.

| Folder | Perintah | Kegunaan |
|---|---|---|
| `SmartKos_frontend` | `npm run build` | Build produksi ke `dist/` |
| `SmartKos_frontend` | `npm run typecheck` | Typecheck TypeScript |
| `SmartKos_frontend` | `npm run lint` | Lint frontend (oxlint) |
| `SmartKos-backend` | `npm run typecheck` | Typecheck backend |
| `SmartKos-backend` | `npm run build` | Compile backend ke `dist/` |
| `SmartKos-backend` | `npm run db:generate` | Regenerasi Prisma Client |
| `SmartKos-backend` | `npm run db:migrate` | Buat migrasi baru (development) |
| `SmartKos-backend` | `npm run db:deploy` | Terapkan migrasi (Supabase/produksi) |
| `SmartKos-backend` | `npm run db:seed` | Isi ulang data contoh |
| `SmartKos-backend` | `npm run prisma:studio` | Buka Prisma Studio |

## Akun

- **Admin:** username `Admin`, password `Admin` (dibuat oleh seed).
- **Penghuni:** pilih **Daftar Akun Baru** pada halaman login.

Data contoh berisi penghuni Budi Santoso di kamar 102. Untuk menghubungkan akun
penghuni ke data tersebut, ajukan penautan memakai nomor HP yang terdaftar,
`08123456789`. Admin perlu menyetujui permintaan di menu **Data penghuni**.

## Struktur backend

```
SmartKos-backend/
├── prisma/
│   ├── schema.prisma   # User, KlaimAkun, Kamar, Penghuni, Tagihan, Transaksi, Keluhan
│   ├── migrations/     # riwayat migrasi SQL
│   └── seed.ts         # data awal
└── src/
    ├── routes/         # endpoint per modul
    ├── middleware/     # JWT, pembatasan role, error handler
    ├── lib/            # Prisma client, validasi zod, upload, serialisasi
    └── index.ts        # titik masuk server
```

## Endpoint API

| Modul | Endpoint |
|---|---|
| Auth | `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`, `PATCH /api/auth/password`, `POST /api/auth/lupa-password`, `PATCH /api/auth/email` |
| Klaim akun | `POST /api/auth/klaim`, `DELETE /api/auth/klaim`, `GET /api/klaim` (admin), `POST /api/klaim/:userId` (admin) |
| Kamar | `GET /api/kamar`, `POST /api/kamar` (admin), `PATCH /api/kamar/:id` (admin), `DELETE /api/kamar/:id` (admin) |
| Penghuni | `GET /api/penghuni`, `POST /api/penghuni` (admin), `PATCH /api/penghuni/:id` (admin), `POST /api/penghuni/:id/checkout` (admin), `PATCH /api/penghuni/:id/email-akun` (admin), `DELETE /api/penghuni/:id` (admin) |
| Tagihan | `GET /api/tagihan`, `POST /api/tagihan/generate` (admin), `POST /api/tagihan/:id/bayar` (penghuni, tunai; multipart `bukti` opsional), `POST /api/tagihan/:id/midtrans` (penghuni, token Snap), `POST /api/tagihan/:id/cek-status` (penghuni, cek status Midtrans), `POST /api/tagihan/:id/verifikasi` (admin) |
| Transaksi | `GET /api/transaksi` (admin), `POST /api/transaksi` (admin) |
| Keluhan | `GET /api/keluhan`, `POST /api/keluhan` (penghuni), `PATCH /api/keluhan/:id/status` (admin), `DELETE /api/keluhan/:id` |
| Dashboard | `GET /api/dashboard/summary` (admin), `GET /api/dashboard/grafik` (admin) |

Semua endpoint selain register/login memerlukan header
`Authorization: Bearer <token>`. Kesalahan dikirim sebagai
`{ "success": false, "message": "..." }`.

## Fitur admin

- **Ringkasan:** kamar terisi, penghuni aktif, laporan terbuka, saldo bersih.
- **Grafik pemasukan:** grafik batang pemasukan 12 bulan terakhir di dashboard.
- **Pengingat tagihan:** panel tagihan belum dibayar yang jatuh tempo dalam 3 hari
  (H-3) atau sudah lewat, dengan badge jumlah di menu Keuangan.
- **Email akun penghuni:** admin mengatur email akun di Data penghuni. Reset
  password dilakukan penghuni sendiri lewat tautan "Lupa password" di halaman
  login; password sementara dikirim ke email tersebut.
- **Manajemen kamar:** tambah/ubah/hapus kamar. Nomor unik; kamar terisi tidak
  bisa dihapus. ID kamar mengikuti nomor (`k-101`); bila nomor diubah, ID ikut
  berubah dan relasi tagihan/keluhan tetap tersambung.
- **Data penghuni:** tambah/ubah penghuni, atur kamar, checkout, hapus data
  penghuni yang sudah keluar. Tanggal masuk terisi otomatis saat penghuni
  ditambahkan dan tampil di tabel.
- **Penautan akun:** setujui/tolak permintaan penautan akun ke data kamar.
- **Keuangan:** catat pemasukan/pengeluaran, terbitkan tagihan bulan berjalan
  (jatuh tempo mengikuti tanggal masuk penghuni, maksimal hari terakhir bulan),
  verifikasi pembayaran (termasuk melihat bukti transfer), filter per periode.
- **Laporan penghuni:** lihat laporan, ubah status `Pending` → `Proses` →
  `Selesai`, atau hapus laporan.

## Fitur penghuni

- **Dashboard:** kamar, status penghuni, tagihan belum dibayar, laporan aktif,
  pengingat tagihan jatuh tempo H-3 (badge di menu Tagihan Saya).
- **Tagihan saya:** lihat tagihan dan jatuh tempo, bayar online lewat popup
  Midtrans (VA, QRIS, e-wallet, kartu) atau kirim konfirmasi pembayaran tunai.
  Pembayaran online memakai sandbox; tanpa webhook, status dicek ke API Midtrans
  saat popup selesai atau lewat tombol **Cek status**.
- **Lapor keluhan:** kirim dan lihat laporan untuk kamar sendiri.
- **Profil saya:** status penautan kamar, ajukan/batalkan penautan, ganti
  password.
- **Lupa password:** penghuni memasukkan username atau email di halaman login,
  lalu password sementara dikirim ke email akun. Penghuni wajib membuat password
  baru sebelum membuka menu lain.

## Melihat database dengan DBeaver (opsional)

DBeaver hanya alat inspeksi; aplikasi tetap terhubung memakai `DATABASE_URL` di
`SmartKos-backend/.env`.

1. DBeaver → **New Database Connection** → **PostgreSQL**.
2. Isi dari Supabase Dashboard → *Project Settings → Database*:
   - **Host**: host pooler (mis. `aws-0-ap-southeast-1.pooler.supabase.com`)
   - **Port**: `5432` (Session mode; port 6543 transaction mode tidak cocok untuk sesi panjang)
   - **Database**: `postgres`
   - **Username**: `postgres.<PROJECT_REF>`
   - **Password**: password database project
3. Tab **SSL** → centang **Use SSL** (`require`).
4. Setelah terhubung, tabel ada di schema `public`.

Untuk mengubah struktur tabel, tetap gunakan Prisma (`npm run db:migrate` di
lokal atau `npm run db:deploy`). Kalau tabel dibuat manual lewat DBeaver,
riwayat migrasi Prisma tidak tercatat dan `db:deploy` berikutnya bisa gagal.

## Catatan

- Password disimpan sebagai hash bcrypt; sesi memakai JWT.
- Reset password lewat email memakai SMTP (lihat `.env.example`: `SMTP_USER`,
  `SMTP_PASS`, dan variabel `SMTP_*` lain). Reset memakai kolom
  `User.harusGantiPassword`. Setelah menarik perubahan, jalankan `npm run db:deploy`
  di `SmartKos-backend` untuk menerapkan migrasinya.
- Akun lama yang belum punya email tidak bisa reset mandiri sampai email diisi di
  Profil atau oleh admin di Data penghuni.
- Bukti transfer disimpan di `SmartKos-backend/uploads` (maks 5 MB, JPG/PNG/WEBP/PDF) dan
  disajikan pada `/uploads/...`. Pada server tanpa penyimpanan permanen, file
  ini perlu dipindahkan ke object storage.
- Pembayaran online memakai Midtrans (lihat `.env.example`: `MIDTRANS_SERVER_KEY`,
  `MIDTRANS_CLIENT_KEY`, `MIDTRANS_IS_PRODUCTION`). Bila kunci kosong, tombol
  bayar online dibalas 503. URL Snap.js di `TagihanSaya.tsx` masih sandbox
  (`app.sandbox.midtrans.com`); ganti ke `app.midtrans.com` saat produksi.
- `.env` berisi kredensial database dan tidak boleh di-commit.
