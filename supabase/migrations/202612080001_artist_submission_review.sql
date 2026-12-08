-- Let authenticated artist accounts submit unpublished artwork for review.
-- Admin approval of publication remains enforced by admin_publish_artwork().
drop policy if exists "Artists can create artworks" on public.artworks;
create policy "Artists can submit artworks for review" on public.artworks
for insert to authenticated
with check (
  artist_id = auth.uid()
  and exists (
    select 1 from public.profiles p
    where p.id = auth.uid()
      and p.role in ('artist', 'admin')
  )
);

-- Allow the signed-in account to upload its own image into its UUID folder
-- before artist-profile approval; the artwork remains private until published.
drop policy if exists "Artists upload to own folder" on storage.objects;
create policy "Artists upload to own folder" on storage.objects
for insert to authenticated
with check (
  bucket_id = 'artworks'
  and (storage.foldername(name))[1] = auth.uid()::text
  and exists (
    select 1 from public.profiles p
    where p.id = auth.uid()
      and p.role in ('artist', 'admin')
  )
);
