-- AI Travel Planner: run this entire script in Supabase SQL Editor.
create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  insert into public.profiles (id, email)
  values (new.id, new.email)
  on conflict (id) do update set email = excluded.email, updated_at = now();
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute procedure public.handle_new_user();

create table if not exists public.trips (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  destination text not null,
  start_date date,
  end_date date,
  payload jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint trips_date_order check (end_date is null or start_date is null or end_date >= start_date)
);
create index if not exists trips_user_updated_idx on public.trips(user_id, updated_at desc);

create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end;
$$;
drop trigger if exists trips_updated_at on public.trips;
create trigger trips_updated_at before update on public.trips
for each row execute procedure public.set_updated_at();

alter table public.profiles enable row level security;
alter table public.trips enable row level security;

drop policy if exists "Users can read own profile" on public.profiles;
create policy "Users can read own profile" on public.profiles for select using (auth.uid() = id);
drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile" on public.profiles for update using (auth.uid() = id) with check (auth.uid() = id);

drop policy if exists "Users can read own trips" on public.trips;
create policy "Users can read own trips" on public.trips for select using (auth.uid() = user_id);
drop policy if exists "Users can insert own trips" on public.trips;
create policy "Users can insert own trips" on public.trips for insert with check (auth.uid() = user_id);
drop policy if exists "Users can update own trips" on public.trips;
create policy "Users can update own trips" on public.trips for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "Users can delete own trips" on public.trips;
create policy "Users can delete own trips" on public.trips for delete using (auth.uid() = user_id);

grant usage on schema public to authenticated;
grant select, update on public.profiles to authenticated;
grant select, insert, update, delete on public.trips to authenticated;
