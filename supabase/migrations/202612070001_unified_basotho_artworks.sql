-- Keep artwork, the 3D gallery, search, and artist dashboards on one shared model.
-- Public bucket URLs work without a SELECT policy; drop any broad list policy.
drop policy if exists "Public can view artwork images" on storage.objects;
-- Public clients use only Supabase's publishable key; no service-role key is needed.

alter table public.profiles
  add column if not exists art_forms text[] not null default '{}';

alter table public.artworks
  add column if not exists category text not null default 'Drawing',
  add column if not exists width_cm numeric,
  add column if not exists height_cm numeric,
  add column if not exists price_amount numeric,
  add column if not exists currency text not null default 'LSL',
  add column if not exists room integer not null default 0,
  add column if not exists slot integer,
  add column if not exists sort integer not null default 0;

alter table public.inquiries
  add column if not exists details jsonb not null default '{}'::jsonb;

create table if not exists public.art_views (
  id uuid primary key default gen_random_uuid(),
  artwork_id uuid not null references public.artworks(id) on delete cascade,
  viewer_key text not null check (char_length(viewer_key) between 4 and 128),
  created_at timestamptz not null default now()
);
create index if not exists art_views_artwork_created_idx
  on public.art_views(artwork_id, created_at desc);
alter table public.art_views enable row level security;

drop policy if exists "Visitors can record views of public artwork" on public.art_views;
create policy "Visitors can record views of public artwork"
  on public.art_views for insert to anon, authenticated
  with check (
    char_length(viewer_key) between 4 and 128
    and exists (
      select 1 from public.artworks w
      where w.id = artwork_id and w.published = true
    )
  );

drop policy if exists "Artists can read views of their own work" on public.art_views;
create policy "Artists can read views of their own work"
  on public.art_views for select to authenticated
  using (
    exists (
      select 1 from public.artworks w
      where w.id = artwork_id and (w.artist_id = auth.uid() or public.is_admin())
    )
  );

-- An artist account and each artwork must be approved before public display.
drop policy if exists "Artists can create artworks" on public.artworks;
create policy "Artists can create artworks"
  on public.artworks for insert to authenticated
  with check (
    artist_id = auth.uid()
    and (published = false or public.is_admin())
    and exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.approved = true
    )
  );

create or replace function public.guard_artwork_publication()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not public.is_admin()
    and new.published is distinct from old.published then
    raise exception 'Only a gallery administrator can publish or hide artwork';
  end if;
  return new;
end;
$$;

drop trigger if exists protect_artwork_publication on public.artworks;
create trigger protect_artwork_publication
before update on public.artworks
for each row execute function public.guard_artwork_publication();

do $$
begin
  alter publication supabase_realtime add table public.artworks;
exception
  when duplicate_object then null;
  when undefined_object then null;
end $$;

-- Anonymous collection searches are recorded without account or device identifiers.
create table if not exists public.art_searches (
  id uuid primary key default gen_random_uuid(),
  query text not null check (char_length(query) between 1 and 120),
  category text,
  created_at timestamptz not null default now()
);
create index if not exists art_searches_created_idx on public.art_searches(created_at desc);
alter table public.art_searches enable row level security;

drop policy if exists "Visitors can record collection searches" on public.art_searches;
create policy "Visitors can record collection searches"
  on public.art_searches for insert to anon, authenticated
  with check (char_length(query) between 1 and 120);

drop policy if exists "Approved artists can read collection search activity" on public.art_searches;
create policy "Gallery admins can read collection search activity"
  on public.art_searches for select to authenticated
  using (public.is_admin());
