create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  baker_id uuid not null references auth.users(id) on delete cascade,
  customer_name text not null,
  customer_phone text not null,
  order_source text not null,
  flavour text not null,
  weight text not null,
  is_eggless boolean not null default false,
  theme_notes text not null default '',
  delivery_date date not null,
  delivery_time text not null,
  delivery_type text not null,
  delivery_address text not null default '',
  status text not null default 'Confirmed',
  total_amount numeric not null default 0,
  advance_paid numeric not null default 0,
  payment_method text not null,
  reference_images text[] not null default '{}',
  final_image_url text,
  created_at timestamptz not null default now()
);

alter table public.orders enable row level security;
grant select, insert, update, delete on table public.orders to authenticated;

drop policy if exists "Bakers manage their own orders" on public.orders;
create policy "Bakers manage their own orders" on public.orders
for all using (baker_id = auth.uid()) with check (baker_id = auth.uid());

create table if not exists public.recipes (
  id uuid primary key default gen_random_uuid(),
  baker_id uuid not null references auth.users(id) on delete cascade,
  flavour_name text not null,
  weight text not null,
  ingredients text not null,
  baking_notes text not null default '',
  created_at timestamptz not null default now()
);

create unique index if not exists recipes_baker_flavour_name_unique
  on public.recipes (baker_id, lower(btrim(flavour_name)));

alter table public.recipes enable row level security;
revoke all on table public.recipes from anon, public;
grant select, insert, update, delete on table public.recipes to authenticated;

drop policy if exists "Bakers manage their own recipes" on public.recipes;
create policy "Bakers manage their own recipes" on public.recipes
for all to authenticated using (baker_id = auth.uid()) with check (baker_id = auth.uid());

drop policy if exists "Recipes are baker-private" on public.recipes;
create policy "Recipes are baker-private" on public.recipes
as restrictive for all to authenticated
using (baker_id = auth.uid()) with check (baker_id = auth.uid());

alter table public.orders add column if not exists delivery_address text not null default '';

alter table public.orders drop constraint if exists orders_status_check;
alter table public.orders add constraint orders_status_check
  check (status in ('Confirmed', 'Delivered', 'Cancelled'));

insert into storage.buckets (id, name, public)
values ('cake-photos', 'cake-photos', false)
on conflict (id) do update set public = false;

drop policy if exists "Bakers manage their own cake photos" on storage.objects;
create policy "Bakers manage their own cake photos" on storage.objects
for all using (
  bucket_id = 'cake-photos'
  and (storage.foldername(name))[1] = auth.uid()::text
) with check (
  bucket_id = 'cake-photos'
  and (storage.foldername(name))[1] = auth.uid()::text
);
