-- Paulssketches initial schema
-- Apply in the Supabase SQL Editor. Never expose the service_role key in the browser.

create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '',
  bio text not null default '',
  district text,
  mediums text[] not null default '{}',
  website text,
  instagram text,
  avatar_path text,
  role text not null default 'artist' check (role in ('artist','admin')),
  approved boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.artworks (
  id uuid primary key default gen_random_uuid(),
  artist_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 120),
  slug text not null unique,
  medium text,
  description text not null default '',
  image_path text not null,
  thumb_path text,
  status text not null default 'available' check (status in ('available','reserved','sold','not_for_sale')),
  published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.inquiries (
  id uuid primary key default gen_random_uuid(),
  artwork_id uuid references public.artworks(id) on delete set null,
  artist_id uuid references public.profiles(id) on delete set null,
  kind text not null default 'artwork' check (kind in ('artwork','commission','general')),
  name text not null check (char_length(name) between 1 and 100),
  email text not null check (char_length(email) between 3 and 254),
  message text not null default '' check (char_length(message) <= 2000),
  state text not null default 'new' check (state in ('new','replied','closed')),
  created_at timestamptz not null default now()
);

create index if not exists artworks_artist_created_idx on public.artworks(artist_id, created_at desc);
create index if not exists artworks_published_created_idx on public.artworks(published, created_at desc);
create index if not exists inquiries_artist_created_idx on public.inquiries(artist_id, created_at desc);

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'display_name', 'New artist'))
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
for each row execute procedure public.handle_new_user();

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists(select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

alter table public.profiles enable row level security;
alter table public.artworks enable row level security;
alter table public.inquiries enable row level security;

drop policy if exists "Approved artist profiles are public" on public.profiles;
create policy "Approved artist profiles are public" on public.profiles for select using (approved = true or id = auth.uid() or public.is_admin());
drop policy if exists "Artists can create their profile" on public.profiles;
create policy "Artists can create their profile" on public.profiles for insert to authenticated with check (id = auth.uid() and role = 'artist' and approved = false);
drop policy if exists "Artists can update their profile" on public.profiles;
create policy "Artists can update their profile" on public.profiles for update to authenticated using (id = auth.uid() or public.is_admin()) with check ((id = auth.uid() and role = 'artist' and approved = false) or public.is_admin());

drop policy if exists "Published artworks are public" on public.artworks;
create policy "Published artworks are public" on public.artworks for select using (published = true or artist_id = auth.uid() or public.is_admin());
drop policy if exists "Artists can create artworks" on public.artworks;
create policy "Artists can create artworks" on public.artworks for insert to authenticated with check (artist_id = auth.uid() and exists(select 1 from public.profiles p where p.id = auth.uid() and p.approved = true));
drop policy if exists "Owners can update artworks" on public.artworks;
create policy "Owners can update artworks" on public.artworks for update to authenticated using (artist_id = auth.uid() or public.is_admin()) with check (artist_id = auth.uid() or public.is_admin());
drop policy if exists "Owners can delete artworks" on public.artworks;
create policy "Owners can delete artworks" on public.artworks for delete to authenticated using (artist_id = auth.uid() or public.is_admin());

drop policy if exists "Visitors can submit enquiries" on public.inquiries;
create policy "Visitors can submit enquiries" on public.inquiries for insert to anon, authenticated with check (
  char_length(name) between 1 and 100 and char_length(email) between 3 and 254 and char_length(message) <= 2000
);
drop policy if exists "Artists can read their enquiries" on public.inquiries;
create policy "Artists can read their enquiries" on public.inquiries for select to authenticated using (artist_id = auth.uid() or public.is_admin());
drop policy if exists "Artists can update their enquiries" on public.inquiries;
create policy "Artists can update their enquiries" on public.inquiries for update to authenticated using (artist_id = auth.uid() or public.is_admin()) with check (artist_id = auth.uid() or public.is_admin());

-- Public image bucket. Writes are restricted to each artist's own UUID folder.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('artworks','artworks',true,12582912,array['image/jpeg','image/png','image/webp','image/avif'])
on conflict (id) do update set public = true, file_size_limit = 12582912, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Public can view artwork images" on storage.objects;
create policy "Public can view artwork images" on storage.objects for select using (bucket_id = 'artworks');
drop policy if exists "Artists upload to own folder" on storage.objects;
create policy "Artists upload to own folder" on storage.objects for insert to authenticated with check (
  bucket_id = 'artworks' and (storage.foldername(name))[1] = auth.uid()::text
  and exists(select 1 from public.profiles p where p.id = auth.uid() and p.approved = true)
);
drop policy if exists "Artists update own images" on storage.objects;
create policy "Artists update own images" on storage.objects for update to authenticated using (bucket_id = 'artworks' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "Artists delete own images" on storage.objects;
create policy "Artists delete own images" on storage.objects for delete to authenticated using (bucket_id = 'artworks' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));

-- After your own account exists, grant the gallery administrator role manually:
-- update public.profiles set role = 'admin', approved = true where id = '<YOUR AUTH USER UUID>';
-- Approve artists individually:
-- update public.profiles set approved = true where id = '<ARTIST AUTH USER UUID>';
