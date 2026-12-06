-- ============================================================================
-- SEED DATA — Fondante.Chocolate
-- Jalankan setelah schema.sql.
-- Tidak membuat pesanan contoh dan tidak membuat user admin.
-- ============================================================================

-- ── Produk awal ────────────────────────────────────────────────────────────
insert into public.products (
  name, slug, description, category, variant, price, price_unit,
  image_url, is_available, is_best_seller, free_topping
)
values
  (
    'FONCUP',
    'foncup',
    'Dessert cokelat dalam cup dengan tekstur lembut dan rasa cokelat yang nikmat.',
    'Foncup',
    '500 ml',
    20000,
    'cup',
    '/images/foncup.jpg',
    true,
    false,
    false
  ),
  (
    'SIGNATURE',
    'signature',
    'Produk signature Fondanté Chocolate dengan tampilan premium dan topping pilihan pelanggan.',
    'Signature',
    'Free Topping',
    70000,
    'box',
    '/images/signature.jpg',
    true,
    false,
    true
  ),
  (
    'MINIBITE',
    'minibite',
    'Camilan cokelat mini dengan ukuran praktis dan cocok untuk teman santai.',
    'Minibite',
    'Mini bite',
    5000,
    'pcs',
    '/images/minibite.jpg',
    true,
    true,
    false
  )
on conflict (slug) do nothing;

-- Hapus produk seed lama agar katalog sesuai daftar resmi (3 kategori).
delete from public.products
where slug in ('almond-brownies', 'choco-chip-brownies', 'original-brownies');

-- ── Bahan baku awal ────────────────────────────────────────────────────────
insert into public.inventory (name, quantity, unit, low_stock_threshold)
values
  ('Dark Chocolate Couverture', 2500, 'gram', 1000),
  ('Unsalted Butter', 1800, 'gram', 800),
  ('Almond Slice', 350, 'gram', 500),
  ('Chocolate Chip', 900, 'gram', 500),
  ('Telur Ayam', 24, 'butir', 12),
  ('Gula Kastor', 4000, 'gram', 1000)
on conflict (name) do nothing;

-- ── Pengaturan toko ────────────────────────────────────────────────────────
insert into public.settings (id, store_name, whatsapp, address, opening_hours, low_stock_threshold)
values (
  1,
  'FONDANTÉ CHOCOLATE',
  '6281234567890',
  'Jl. Kaliurang KM 5, Sleman, Yogyakarta',
  'Senin – Sabtu, 08.00 – 20.00 WIB',
  500
)
on conflict (id) do nothing;

-- ── Membuat profil admin ───────────────────────────────────────────────────
-- LANGKAH WAJIB:
-- 1. Buka Supabase Dashboard → Authentication → Users → Add user.
--    Buat user dengan email + password, centang "Auto Confirm User".
-- 2. Ganti email di bawah dengan email admin tersebut, lalu jalankan:
--
-- insert into public.admins (id, email, full_name)
-- select id, email, coalesce(raw_user_meta_data->>'full_name', 'Admin Fondante')
-- from auth.users
-- where email = 'admin@fondante.id'
-- on conflict (id) do update
--   set email = excluded.email, full_name = excluded.full_name;
--
-- 3. Login di /admin/login menggunakan email & password tersebut.
