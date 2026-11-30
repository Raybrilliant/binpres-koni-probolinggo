# BINPRES KONI — Backend (Elysia + Drizzle + SQLite)

Backend REST untuk panel admin & landing page BINPRES KONI Kota Probolinggo.
Dibangun dengan **Bun + ElysiaJS + DrizzleORM (bun:sqlite)**, dokumentasi OpenAPI otomatis di `/swagger`.

## Menjalankan

```bash
bun install
cp .env.example .env       # wajib isi DB_URL & JWT_SECRET
bun run db:push            # buat/mutakan tabel di PostgreSQL
bun run dev                # http://localhost:3000 (docs: /swagger)
```

## Membuat akun admin pertama

```bash
bun run admin:create adminkoni passwordKuat123
```

- Jika username belum ada → dibuat sebagai Super Admin (`cabor: Semua`).
- Jika sudah ada → password-nya direset.

## Migrasi dari SQLite (selesai)

Data warisan SQLite sudah dimigrasi ke PostgreSQL: `bun run migrate:sqlite`
(id lama dipertahankan, sequence disamakan). Google Apps Script sudah tidak
dipakai sama sekali — backend ini satu-satunya sumber data.

## Endpoint utama

| Method | Path | Keterangan |
|---|---|---|
| POST | `/api/auth/login` | Login → `{ token, user }` |
| GET | `/api/auth/me` | Profil dari token |
| GET | `/api/public/summary` | Publik: jumlah atlit/pelatih/klub + pengurus (landing) |
| GET | `/api/public/cabor` | Publik: daftar cabang olahraga dari DB (combobox & footer landing) |
| GET | `/api/sheets/all` | Semua data sekaligus (login; operator terbatas ke datanya) — tidak dipakai frontend lagi |
| GET | `/api/{koleksi}?page&perPage&q&periode` | List **terpaginasi server-side** → `{ data, total }` (perPage maks 100; `q` pencarian ILIKE; `periode` khusus medali) |
| GET | `/api/{koleksi}/:id` | Detail satu baris (atlit menyertakan `prestasi[]`) |
| POST | `/api/{koleksi}` | Tambah |
| PATCH/DELETE | `/api/{koleksi}/:id` | Ubah & hapus |
| GET | `/api/stats` | Agregasi statistik dashboard (GROUP BY di SQL, khusus admin) |
| POST | `/api/upload` | Unggah gambar/PDF **maks 3MB** → `{ url }` (gambar dikonversi WebP) |
| GET | `/api/export/{koleksi}?q&periode&sort&dir` | Unduh `.xlsx` seluruh baris (filter & urutan sama dengan list; **khusus admin**). Atlit: kolom KK/Akte/KTP/Foto berisi tautan berkas yang bisa diklik + sheet **Prestasi Atlit** (daftar prestasi & tautan piagam) |
| GET | `/uploads/:file` | Berkas yang sudah diunggah |
| GET | `/swagger` | Dokumentasi OpenAPI interaktif |

Catatan:
- `prestasi` tidak punya endpoint sendiri — dikelola lewat payload `prestasi[]` pada atlit (create/update sinkron delete+insert by `atlitId`, hapus atlit ikut menghapus prestasinya via FK cascade).
- `cabor` (46 cabang, khusus admin) di-CRUD lewat koleksi generik; seed awal: `bun run cabor:seed` (idempotent). Nama unik case-insensitive — duplikat ditolak 409. Data lama yang memakai nama cabor yang dihapus tetap tersimpan (kolom teks, tanpa FK).
- RBAC: admin (`cabor = Semua` / role selain Operator) melihat semuanya; operator hanya melihat & mengubah data yang ia buat (`createdBy`), dan cabor data yang ia buat dikunci ke cabor akunnya di sisi server.
- Field dokumen (kk/akte/ktp/piagam/fileLisensi/foto) berisi URL hasil `/api/upload`, bukan lagi link Google Drive.
- Tautan berkas di Excel dibuat absolut dari `PUBLIC_BASE_URL` (bila diset) atau origin request (menghormati `x-forwarded-proto`/`x-forwarded-host` bila di belakang reverse proxy). Bagian `/uploads/...` selalu diarahkan ke backend aktif, jadi data lama berisi URL domain lama tetap benar.
- Normalisasi data lama sekali jalan: `bun run fix:urls` (dry-run) lalu `bun run fix:urls --apply` — mengubah URL absolut `https://<host>/uploads/<file>` di DB menjadi `/uploads/<file>`. Link eksternal tidak disentuh dan aman dijalankan ulang.
- Menghapus data otomatis menghapus berkas terkait; mengganti dokumen menghapus berkas lamanya.

## Keamanan & performa

- Password: **argon2id** (`Bun.password`), JWT **7 hari** (`Authorization: Bearer`).
- Rate limit: global 300 req/menit per IP, login 10 percobaan/menit per IP+username.
- Header keamanan (nosniff, frame-deny, referrer-policy, permissions-policy) di semua respons.
- Validasi body ketat (TypeBox), pesan error login generik (anti user-enumeration).
- PostgreSQL dengan koneksi pool bawaan `Bun.sql`; index pada `created_by` & `atlit_id`, `username` unik.

## Produksi

1. `JWT_SECRET` wajib diganti (server menolak jalan bila masih default).
2. Set `PUBLIC_BASE_URL` ke URL publik API (mis. `https://backend.binpreskonikotaprobolinggo.com`) agar tautan berkas selalu absolut ke domain aktif.
3. Arahkan reverse proxy (Nginx/Caddy) `/api` + `/uploads` + `/swagger` ke port ini, dan set `CORS_ORIGIN` ke domain frontend.
4. Backup rutin database PostgreSQL (`pg_dump`).
5. Berkas unggahan tersimpan di `uploads/` — ikutkan ke backup, atau pindahkan ke object storage (S3) bila volume membesar.
