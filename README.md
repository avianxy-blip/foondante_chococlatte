# Fondante.Chocolate by Gungraka

Sistem digitalisasi usaha brownies Fondante.Chocolate: **customer website** dan **admin dashboard** dalam satu aplikasi Next.js yang terhubung ke database yang sama.

## Teknologi

- **Next.js 15 (App Router)** + TypeScript
- **Tailwind CSS** dengan design system premium bakery (cream, cokelat, beige)
- **Supabase** — PostgreSQL, Authentication, Storage
- **Lucide Icons**
- **Row Level Security** + RPC guest checkout (tanpa mengekspos Service Role Key)

## Fitur

### Customer
- Home dengan hero, produk unggulan, keunggulan, dan cara pemesanan
- Our Menu (3 varian), product detail, pencarian produk via database
- Cart persisten (localStorage): tambah/kurangi, hapus, subtotal, total
- Guest checkout: nama, WhatsApp, tanggal, waktu, catatan, ringkasan, nomor pesanan unik
- Halaman konfirmasi pesanan + status
- My Orders: lacak pesanan dengan nomor pesanan + nomor WhatsApp (tanpa akun)
- Fully responsive (mobile, tablet, desktop)

### Admin
- Login admin (Supabase Auth / akun demo)
- Dashboard: total pesanan + pesanan diterima/diproses/siap/selesai, pesanan terbaru, peringatan stok
- Orders: filter status, pencarian, detail pelanggan/produk/jadwal, ubah status, hapus
- Products: tambah/edit/hapus, upload foto (Supabase Storage), harga, deskripsi, ketersediaan
- Inventory: tambah/edit/hapus bahan, update stok manual, peringatan stok menipis
- Settings: identitas toko, WhatsApp, alamat, jam operasional, batas minimum stok

### Tidak termasuk (sesuai batasan proyek)
Payment gateway, pembayaran otomatis, aplikasi native, akuntansi, integrasi pemasok, pengadaan otomatis, pengiriman otomatis, iklan/media sosial.

---

## Menjalankan secara lokal

```bash
npm install
npm run dev
```

Buka <http://localhost:3000>.

### Mode Demo (tanpa Supabase)

Jika `NEXT_PUBLIC_SUPABASE_URL` dan `NEXT_PUBLIC_SUPABASE_ANON_KEY` kosong, aplikasi otomatis memakai **Mode Demo**:

- Data disimpan di `.data/db.json` (dibuat otomatis, tidak masuk git)
- Semua fitur berfungsi penuh, termasuk login admin
- Tersedia 3 produk, 6 bahan baku, dan 4 pesanan contoh

Akun demo default:

| Email | Password |
| --- | --- |
| `admin@fondante.id` | `fondante123` |

Ubah lewat `.env.local`:

```env
DEMO_ADMIN_EMAIL=admin@fondante.id
DEMO_ADMIN_PASSWORD=fondante123
DEMO_SESSION_SECRET=ganti-dengan-string-acak-panjang
```

> Mode Demo adalah fallback pengembangan. Untuk produksi dan data permanen, gunakan Supabase.

---

## Setup Supabase (produksi)

1. Buat project baru di <https://supabase.com>.
2. Buka **SQL Editor**, jalankan isi [`supabase/schema.sql`](supabase/schema.sql).
3. Jalankan [`supabase/seed.sql`](supabase/seed.sql) untuk produk, bahan baku, dan settings awal.
4. Buat admin:
   - **Authentication → Users → Add user**, isi email + password, centang **Auto Confirm User**.
   - Jalankan snippet di bagian bawah `seed.sql` dengan email admin tersebut untuk memasukkan profil ke tabel `admins`.
5. Salin `.env.example` menjadi `.env.local` dan isi:

```env
NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
NEXT_PUBLIC_SITE_URL=https://domain-kamu.com
```

6. Isi `NEXT_PUBLIC_SITE_URL` dengan domain produksi (dipakai untuk `sitemap.xml` dan `robots.txt`).
7. Restart server. Aplikasi otomatis beralih dari Mode Demo ke Supabase. Login di `/admin/login`.

### Yang dibuat otomatis oleh schema
- Tabel `admins`, `products`, `orders`, `order_items`, `inventory`, `settings`
- Relasi + index + trigger `updated_at`
- RLS pada seluruh tabel
- RPC `create_order` (security definer, hitung harga dari DB) dan `get_order_by_number` (verifikasi nomor pesanan + WhatsApp)
- Bucket Storage `product-images` (public read, admin write)

### Keamanan
- Tidak ada Service Role Key di aplikasi maupun browser. Hanya anon key yang memang aman dipublikasikan.
- Customer **tidak** memiliki akses langsung ke tabel `orders`/`order_items`. Pembuatan pesanan dan pelacakan dilakukan lewat RPC.
- RPC pelacakan hanya mengembalikan data jika `order_number` **dan** nomor WhatsApp cocok.
- Admin diidentifikasi via `auth.uid()` dan tabel `admins` melalui fungsi `is_admin()`.
- Semua policy admin memakai `is_admin()`; produk publik hanya menampilkan `is_available = true`.

---

## Struktur folder

```
src/
├─ app/
│  ├─ (shop)/                 # Customer website
│  │  ├─ page.tsx             # Home
│  │  ├─ menu/                # Our Menu + detail produk
│  │  ├─ about/
│  │  ├─ cart/
│  │  ├─ checkout/
│  │  ├─ track/               # My Orders
│  │  └─ order/[orderNumber]/ # Konfirmasi + verifikasi
│  ├─ admin/
│  │  ├─ login/
│  │  └─ (dashboard)/         # Dashboard, Orders, Products, Inventory, Settings
│  └─ actions/                # Server Actions (orders, products, inventory, settings, auth)
├─ components/
│  ├─ shop/                   # Header, footer, cart, checkout, receipt, dll.
│  └─ admin/                  # Shell, tables, forms, modals
├─ lib/
│  ├─ data/                   # Repository Supabase + fallback demo
│  ├─ supabase/server.ts
│  ├─ auth.ts
│  ├─ types.ts
│  └─ utils.ts
└─ middleware.ts              # Proteksi /admin + refresh sesi Supabase
supabase/
├─ schema.sql
└─ seed.sql
public/images/                # Foto produk & brand
```

## Alur data

- Satu repository interface (`lib/data`) dipakai oleh customer dan admin.
- Jika env Supabase tersedia → `supabase-repo.ts`; jika tidak → `demo-store.ts`.
- Perubahan admin memanggil Server Actions → repository → database → `revalidatePath`, sehingga website customer langsung menampilkan data terbaru.
- Harga pesanan **selalu dihitung ulang di server** dari harga produk di database.

## Script

```bash
npm run dev        # development
npm run build      # production build
npm run start      # jalankan hasil build
npm run typecheck  # cek TypeScript
```

## Reset data demo

Hentikan server, hapus folder `.data`, lalu jalankan ulang. Seed baru akan dibuat otomatis
(3 produk, 6 bahan baku, 4 pesanan contoh).

## Catatan aset

Foto demo berasal dari [Unsplash](https://unsplash.com) dan bebas digunakan sesuai Unsplash
License:

- Hero / login: `photo-1606313564200-e75d5e30476c`
- Almond Brownies: `photo-1780682570683-71754767f8cc`
- Choco Chip Brownies: `photo-1515037893149-de7f840978e2`
- Original Brownies: `photo-1769434128994-fa6634bf6310`
- About: `photo-1762922425478-7049c54bfbec`

Ganti dengan foto produk asli melalui **Admin → Products → Edit → Foto Produk** (mendukung
upload JPG/PNG/WEBP hingga 3 MB ke Supabase Storage).
