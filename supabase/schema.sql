-- ============================================================================
-- FONDANTE.CHOCOLATE BY GUNGRAKA
-- Supabase schema + Row Level Security
-- Jalankan seluruh file ini di Supabase SQL Editor (sekali).
-- ============================================================================

create extension if not exists pgcrypto;

-- ─────────────────────────────────────────────────────────────────────────────
-- 1. ADMIN
-- Profil admin yang terhubung ke Supabase Auth (auth.users).
-- ─────────────────────────────────────────────────────────────────────────────
create table if not exists public.admins (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  full_name text not null default 'Admin Fondante',
  created_at timestamptz not null default now()
);

-- ─────────────────────────────────────────────────────────────────────────────
-- 2. PRODUCTS
-- ─────────────────────────────────────────────────────────────────────────────
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  description text not null default '',
  category text not null default 'Signature',
  variant text not null default '',
  price numeric(12, 2) not null check (price >= 0),
  price_unit text not null default 'box',
  image_url text not null default '',
  is_available boolean not null default true,
  is_best_seller boolean not null default false,
  free_topping boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Upgrade aman untuk database yang sudah dibuat sebelum fitur kategori/varian.
alter table public.products add column if not exists category text not null default 'Signature';
alter table public.products add column if not exists variant text not null default '';
alter table public.products add column if not exists price_unit text not null default 'box';
alter table public.products add column if not exists is_best_seller boolean not null default false;
alter table public.products add column if not exists free_topping boolean not null default false;

create index if not exists products_category_idx on public.products(category);

-- ─────────────────────────────────────────────────────────────────────────────
-- 3. ORDERS
-- ─────────────────────────────────────────────────────────────────────────────
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique,
  customer_name text not null,
  customer_phone text not null,
  needed_date date not null,
  needed_time time not null,
  notes text not null default '',
  total numeric(12, 2) not null default 0 check (total >= 0),
  status text not null default 'received'
    check (status in ('received', 'processing', 'ready', 'completed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists orders_status_idx on public.orders(status);
create index if not exists orders_created_at_idx on public.orders(created_at desc);
create index if not exists orders_customer_phone_idx on public.orders(customer_phone);

-- ─────────────────────────────────────────────────────────────────────────────
-- 4. ORDER ITEMS
-- Menyimpan snapshot nama & harga agar riwayat tidak berubah saat produk diedit.
-- ─────────────────────────────────────────────────────────────────────────────
create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  product_name text not null,
  unit_price numeric(12, 2) not null check (unit_price >= 0),
  quantity integer not null check (quantity between 1 and 99),
  subtotal numeric(12, 2) not null check (subtotal >= 0),
  created_at timestamptz not null default now()
);

create index if not exists order_items_order_id_idx on public.order_items(order_id);

-- ─────────────────────────────────────────────────────────────────────────────
-- 5. INVENTORY
-- ─────────────────────────────────────────────────────────────────────────────
create table if not exists public.inventory (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  quantity numeric(12, 2) not null default 0 check (quantity >= 0),
  unit text not null default 'gram',
  low_stock_threshold numeric(12, 2) not null default 0 check (low_stock_threshold >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ─────────────────────────────────────────────────────────────────────────────
-- 6. SETTINGS (satu baris, id = 1)
-- ─────────────────────────────────────────────────────────────────────────────
create table if not exists public.settings (
  id integer primary key default 1 check (id = 1),
  store_name text not null default 'FONDANTÉ CHOCOLATE',
  whatsapp text not null default '6281234567890',
  address text not null default '',
  opening_hours text not null default '',
  low_stock_threshold integer not null default 500 check (low_stock_threshold >= 0),
  updated_at timestamptz not null default now()
);

-- ─────────────────────────────────────────────────────────────────────────────
-- TRIGGER updated_at
-- ─────────────────────────────────────────────────────────────────────────────
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists products_set_updated_at on public.products;
create trigger products_set_updated_at
  before update on public.products
  for each row execute function public.set_updated_at();

drop trigger if exists orders_set_updated_at on public.orders;
create trigger orders_set_updated_at
  before update on public.orders
  for each row execute function public.set_updated_at();

drop trigger if exists inventory_set_updated_at on public.inventory;
create trigger inventory_set_updated_at
  before update on public.inventory
  for each row execute function public.set_updated_at();

drop trigger if exists settings_set_updated_at on public.settings;
create trigger settings_set_updated_at
  before update on public.settings
  for each row execute function public.set_updated_at();

-- ─────────────────────────────────────────────────────────────────────────────
-- HELPER: is_admin()
-- ─────────────────────────────────────────────────────────────────────────────
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.admins
    where id = auth.uid()
  );
$$;

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;

-- ─────────────────────────────────────────────────────────────────────────────
-- ROW LEVEL SECURITY
-- ─────────────────────────────────────────────────────────────────────────────
alter table public.admins enable row level security;
alter table public.products enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.inventory enable row level security;
alter table public.settings enable row level security;

-- Admin: hanya bisa membaca profilnya sendiri.
drop policy if exists "admins_read_self" on public.admins;
create policy "admins_read_self" on public.admins
  for select to authenticated
  using (auth.uid() = id);

-- Products: publik hanya melihat produk tersedia. Admin akses penuh.
drop policy if exists "products_public_read" on public.products;
create policy "products_public_read" on public.products
  for select to anon, authenticated
  using (is_available = true or public.is_admin());

drop policy if exists "products_admin_all" on public.products;
create policy "products_admin_all" on public.products
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- Orders: tidak ada akses langsung untuk anon. Customer memakai RPC.
drop policy if exists "orders_admin_all" on public.orders;
create policy "orders_admin_all" on public.orders
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- Order items: hanya admin.
drop policy if exists "order_items_admin_all" on public.order_items;
create policy "order_items_admin_all" on public.order_items
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- Inventory: hanya admin.
drop policy if exists "inventory_admin_all" on public.inventory;
create policy "inventory_admin_all" on public.inventory
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- Settings: publik boleh membaca info toko, admin boleh mengubah.
drop policy if exists "settings_public_read" on public.settings;
create policy "settings_public_read" on public.settings
  for select to anon, authenticated
  using (true);

drop policy if exists "settings_admin_all" on public.settings;
create policy "settings_admin_all" on public.settings
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- ─────────────────────────────────────────────────────────────────────────────
-- RPC: create_order
-- Guest checkout. Menghitung harga dari database (bukan dari client),
-- menyimpan order + order_items dalam satu transaksi.
-- ─────────────────────────────────────────────────────────────────────────────
create or replace function public.create_order(
  p_customer_name text,
  p_customer_phone text,
  p_needed_date date,
  p_needed_time time,
  p_notes text,
  p_items jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_name text := btrim(coalesce(p_customer_name, ''));
  v_phone text := regexp_replace(coalesce(p_customer_phone, ''), '\D', '', 'g');
  v_notes text := btrim(coalesce(p_notes, ''));
  v_order_id uuid;
  v_order_number text;
  v_total numeric(12, 2) := 0;
  v_item_count integer;
  v_available_count integer;
  v_attempt integer := 0;
begin
  if length(v_name) < 2 or length(v_name) > 80 then
    raise exception 'Nama pelanggan harus terdiri dari 2–80 karakter.';
  end if;

  if v_phone !~ '^62[0-9]{8,13}$' then
    raise exception 'Nomor WhatsApp tidak valid.';
  end if;

  if p_needed_date is null or p_needed_date < current_date then
    raise exception 'Tanggal kebutuhan tidak valid.';
  end if;

  if p_needed_time is null then
    raise exception 'Waktu kebutuhan tidak valid.';
  end if;

  if length(v_notes) > 500 then
    raise exception 'Catatan maksimal 500 karakter.';
  end if;

  if p_items is null or jsonb_typeof(p_items) <> 'array' then
    raise exception 'Keranjang masih kosong.';
  end if;

  v_item_count := jsonb_array_length(p_items);

  if v_item_count < 1 or v_item_count > 10 then
    raise exception 'Jumlah jenis produk tidak valid.';
  end if;

  if exists (
    select 1
    from jsonb_to_recordset(p_items) as x(product_id uuid, quantity integer)
    where x.product_id is null
      or x.quantity is null
      or x.quantity < 1
      or x.quantity > 50
  ) then
    raise exception 'Jumlah produk tidak valid.';
  end if;

  if (
    select count(distinct x.product_id)
    from jsonb_to_recordset(p_items) as x(product_id uuid, quantity integer)
  ) <> v_item_count then
    raise exception 'Ada produk duplikat dalam pesanan.';
  end if;

  select count(*) into v_available_count
  from public.products p
  where p.is_available = true
    and p.id in (
      select x.product_id
      from jsonb_to_recordset(p_items) as x(product_id uuid, quantity integer)
    );

  if v_available_count <> v_item_count then
    raise exception 'Salah satu produk tidak tersedia.';
  end if;

  loop
    v_attempt := v_attempt + 1;
    v_order_number := 'FND-' ||
      to_char(now() at time zone 'Asia/Jakarta', 'YYMMDD') || '-' ||
      upper(substr(md5(random()::text || clock_timestamp()::text), 1, 4));
    exit when not exists (
      select 1 from public.orders o where o.order_number = v_order_number
    );
    if v_attempt >= 10 then
      raise exception 'Gagal membuat nomor pesanan. Silakan coba lagi.';
    end if;
  end loop;

  insert into public.orders (
    order_number, customer_name, customer_phone, needed_date, needed_time, notes, total, status
  ) values (
    v_order_number, v_name, v_phone, p_needed_date, p_needed_time, v_notes, 0, 'received'
  )
  returning id into v_order_id;

  insert into public.order_items (
    order_id, product_id, product_name, unit_price, quantity, subtotal
  )
  select
    v_order_id, p.id, p.name, p.price, x.quantity, p.price * x.quantity
  from jsonb_to_recordset(p_items) as x(product_id uuid, quantity integer)
  join public.products p on p.id = x.product_id;

  select coalesce(sum(oi.subtotal), 0)
  into v_total
  from public.order_items oi
  where oi.order_id = v_order_id;

  update public.orders set total = v_total where id = v_order_id;

  return jsonb_build_object('id', v_order_id, 'order_number', v_order_number);
end;
$$;

revoke all on function public.create_order(text, text, date, time, text, jsonb) from public;
grant execute on function public.create_order(text, text, date, time, text, jsonb) to anon, authenticated;

-- ─────────────────────────────────────────────────────────────────────────────
-- RPC: get_order_by_number
-- Hanya mengembalikan pesanan jika nomor pesanan DAN nomor WhatsApp cocok.
-- ─────────────────────────────────────────────────────────────────────────────
create or replace function public.get_order_by_number(
  p_order_number text,
  p_phone text
)
returns jsonb
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select jsonb_build_object(
    'id', o.id,
    'order_number', o.order_number,
    'customer_name', o.customer_name,
    'customer_phone', o.customer_phone,
    'needed_date', o.needed_date,
    'needed_time', o.needed_time,
    'notes', o.notes,
    'total', o.total,
    'status', o.status,
    'created_at', o.created_at,
    'updated_at', o.updated_at,
    'items', coalesce(
      (
        select jsonb_agg(
          jsonb_build_object(
            'id', oi.id,
            'order_id', oi.order_id,
            'product_id', oi.product_id,
            'product_name', oi.product_name,
            'unit_price', oi.unit_price,
            'quantity', oi.quantity,
            'subtotal', oi.subtotal
          ) order by oi.created_at
        )
        from public.order_items oi
        where oi.order_id = o.id
      ),
      '[]'::jsonb
    )
  )
  from public.orders o
  where upper(o.order_number) = upper(btrim(coalesce(p_order_number, '')))
    and regexp_replace(o.customer_phone, '\D', '', 'g') =
        regexp_replace(coalesce(p_phone, ''), '\D', '', 'g')
  limit 1;
$$;

revoke all on function public.get_order_by_number(text, text) from public;
grant execute on function public.get_order_by_number(text, text) to anon, authenticated;

-- ─────────────────────────────────────────────────────────────────────────────
-- STORAGE: bucket foto produk
-- ─────────────────────────────────────────────────────────────────────────────
insert into storage.buckets (id, name, public)
values ('product-images', 'product-images', true)
on conflict (id) do update set public = true;

drop policy if exists "product_images_public_read" on storage.objects;
create policy "product_images_public_read" on storage.objects
  for select using (bucket_id = 'product-images');

drop policy if exists "product_images_admin_insert" on storage.objects;
create policy "product_images_admin_insert" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'product-images' and public.is_admin());

drop policy if exists "product_images_admin_update" on storage.objects;
create policy "product_images_admin_update" on storage.objects
  for update to authenticated
  using (bucket_id = 'product-images' and public.is_admin())
  with check (bucket_id = 'product-images' and public.is_admin());

drop policy if exists "product_images_admin_delete" on storage.objects;
create policy "product_images_admin_delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'product-images' and public.is_admin());
