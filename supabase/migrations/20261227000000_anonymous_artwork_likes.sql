-- Allow anyone to like public artwork without creating an account.
-- A browser-generated visitor UUID prevents repeat likes from the same browser.
-- This is lightweight duplicate prevention, not strong protection against automated abuse.

create table if not exists public.anonymous_artwork_likes (
  visitor_id uuid not null,
  artwork_id uuid not null references public.artworks(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (visitor_id, artwork_id)
);

create index if not exists anonymous_artwork_likes_artwork_id_idx
  on public.anonymous_artwork_likes(artwork_id);

alter table public.anonymous_artwork_likes enable row level security;

drop policy if exists "Public can read anonymous artwork likes" on public.anonymous_artwork_likes;
create policy "Public can read anonymous artwork likes"
  on public.anonymous_artwork_likes
  for select
  to anon, authenticated
  using (true);

drop policy if exists "Anyone can like published artwork" on public.anonymous_artwork_likes;
create policy "Anyone can like published artwork"
  on public.anonymous_artwork_likes
  for insert
  to anon, authenticated
  with check (
    visitor_id is not null
    and exists (
      select 1
      from public.artworks w
      where w.id = artwork_id
        and w.published = true
    )
  );

grant select, insert on public.anonymous_artwork_likes to anon, authenticated;
