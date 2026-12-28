-- Private storage for the sketches and photos people attach to commission requests.
-- Anyone may add an image. Only gallery administrators can open them.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('references', 'references', false, 5242880, array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'])
on conflict (id) do update
set public = false,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Visitors can attach commission references" on storage.objects;
create policy "Visitors can attach commission references"
on storage.objects for insert to anon, authenticated
with check (bucket_id = 'references' and (storage.foldername(name))[1] = 'incoming');

drop policy if exists "Admins can open commission references" on storage.objects;
create policy "Admins can open commission references"
on storage.objects for select to authenticated
using (bucket_id = 'references' and public.is_admin());
