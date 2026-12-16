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
