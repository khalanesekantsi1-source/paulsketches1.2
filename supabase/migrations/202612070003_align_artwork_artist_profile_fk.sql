-- The application stores the signed-in artist's profile UUID in artworks.artist_id.
-- The live project still referenced the legacy public.artists table, which caused valid
-- submissions from public.profiles to fail the foreign-key check.
alter table public.artworks
  drop constraint if exists artworks_artist_id_fkey;

alter table public.artworks
  add constraint artworks_artist_id_fkey
  foreign key (artist_id)
  references public.profiles(id)
  on delete cascade;
