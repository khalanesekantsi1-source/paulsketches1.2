-- Align artist submission and publication with the profile approval workflow.
-- Artists must be approved before they can upload or submit work. Only admins publish.

drop policy if exists "approved artist adds works to rooms" on public.artworks;
drop policy if exists "approved artist edits own works" on public.artworks;
drop policy if exists "approved artist deletes own works" on public.artworks;
drop policy if exists "Artists can create artworks" on public.artworks;
drop policy if exists "artist sees own works" on public.artworks;
drop policy if exists "Published artworks are public" on public.artworks;
drop policy if exists "public sees published works of approved artists" on public.artworks;

create policy "Public can read approved published artwork and owners can read own"
on public.artworks for select to anon, authenticated
using (
  (
    published = true
    and exists (
      select 1 from public.profiles p
      where p.id = artworks.artist_id and p.approved = true
    )
  )
  or artist_id = (select auth.uid())
  or (select public.is_admin())
);

create policy "Approved artists can submit unpublished artwork"
on public.artworks for insert to authenticated
with check (
  artist_id = (select auth.uid())
  and published = false
  and room = 0
  and slot is null
  and exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid())
      and p.role = 'artist'
      and p.approved = true
  )
);

drop policy if exists "Owners can update artworks" on public.artworks;
create policy "Owners can update artworks"
on public.artworks for update to authenticated
using (artist_id = (select auth.uid()) or (select public.is_admin()))
with check (artist_id = (select auth.uid()) or (select public.is_admin()));

drop policy if exists "Owners can delete artworks" on public.artworks;
create policy "Owners can delete artworks"
on public.artworks for delete to authenticated
using (artist_id = (select auth.uid()) or (select public.is_admin()));

drop policy if exists "Approved artist profiles are public" on public.profiles;
create policy "Approved artist profiles are public"
on public.profiles for select to public
using (approved = true or id = (select auth.uid()) or (select public.is_admin()));

drop policy if exists "Artists can create their profile" on public.profiles;
create policy "Artists can create their profile"
on public.profiles for insert to authenticated
with check (id = (select auth.uid()) and role = 'artist' and approved = false);

drop policy if exists "Artists can update their profile" on public.profiles;
create policy "Artists can update their profile"
on public.profiles for update to authenticated
using (id = (select auth.uid()) or (select public.is_admin()))
with check (id = (select auth.uid()) or (select public.is_admin()));

drop policy if exists "artists add images to own folder" on storage.objects;
drop policy if exists "Artists upload to own folder" on storage.objects;
create policy "Approved artists upload artwork images"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'artworks'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid())
      and p.role = 'artist'
      and p.approved = true
  )
);

drop policy if exists "artists change own images" on storage.objects;
drop policy if exists "Artists update own images" on storage.objects;
create policy "Approved artists update own artwork images"
on storage.objects for update to authenticated
using (
  bucket_id = 'artworks'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid())
      and p.role = 'artist'
      and p.approved = true
  )
)
with check (
  bucket_id = 'artworks'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid())
      and p.role = 'artist'
      and p.approved = true
  )
);

-- The bucket remains public so published gallery images keep their existing URLs.
-- Removing the object SELECT policy prevents public bucket listing.
drop policy if exists "Public can view artwork images" on storage.objects;

create or replace function public.guard_artwork_publication()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is not null and not public.is_admin() then
    if tg_op = 'INSERT' then
      if new.published is distinct from false then
        raise exception 'Artwork must be submitted unpublished for administrator review'
          using errcode = '42501';
      end if;
      if new.room is distinct from 0 or new.slot is not null then
        raise exception 'Only a gallery administrator can assign a gallery frame'
          using errcode = '42501';
      end if;
    elsif tg_op = 'UPDATE' then
      if new.published is distinct from old.published then
        raise exception 'Only a gallery administrator can publish or hide artwork'
          using errcode = '42501';
      end if;
      if new.room is distinct from old.room or new.slot is distinct from old.slot then
        raise exception 'Only a gallery administrator can change gallery placement'
          using errcode = '42501';
      end if;
    end if;
  end if;
  return new;
end;
$$;

create or replace function public.admin_publish_artwork(
  p_artwork_id uuid,
  p_room integer,
  p_artist_credit text,
  p_credited_profile_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_slot integer;
  v_capacity integer;
  v_artwork public.artworks;
begin
  if not public.is_admin() then
    raise exception 'Only a gallery administrator can publish artwork' using errcode = '42501';
  end if;
  if p_room is null or p_room < 0 or p_room > 3 then
    raise exception 'Choose the corridor or one of the three rooms';
  end if;
  if nullif(btrim(p_artist_credit), '') is null then
    raise exception 'Enter the artist or studio name to credit';
  end if;

  select * into v_artwork
  from public.artworks
  where id = p_artwork_id and published = false
  for update;

  if not found then
    raise exception 'This artwork is no longer waiting for review. Refresh the page.';
  end if;

  if not exists (
    select 1 from public.profiles p
    where p.id = v_artwork.artist_id
      and p.approved = true
      and p.role in ('artist', 'admin')
  ) then
    raise exception 'Approve the artist account before publishing this artwork';
  end if;

  if p_credited_profile_id is not null and not exists (
    select 1 from public.profiles
    where id = p_credited_profile_id and approved = true and role = 'artist'
  ) then
    raise exception 'Choose an approved artist profile or leave it unlinked';
  end if;

  perform pg_advisory_xact_lock(1937338685, p_room);
  v_capacity := case when p_room = 0 then 20 else 24 end;

  select slots.slot into v_slot
  from generate_series(0, v_capacity - 1) as slots(slot)
  where not exists (
    select 1 from public.artworks w
    where w.room = p_room and w.slot = slots.slot
  )
  order by slots.slot
  limit 1;

  if v_slot is null then
    raise exception 'That destination has no free frames. Choose another room or the corridor.';
  end if;

  update public.artworks
  set published = true,
      room = p_room,
      slot = v_slot,
      artist_credit = btrim(p_artist_credit),
      credited_profile_id = p_credited_profile_id
  where id = p_artwork_id and published = false
  returning * into v_artwork;

  if not found then
    raise exception 'This artwork is no longer waiting for review. Refresh the page.';
  end if;

  return jsonb_build_object(
    'id', v_artwork.id,
    'published', v_artwork.published,
    'room', v_artwork.room,
    'slot', v_artwork.slot,
    'artist_credit', v_artwork.artist_credit,
    'credited_profile_id', v_artwork.credited_profile_id
  );
end;
$$;

revoke all on function public.admin_publish_artwork(uuid, integer, text, uuid) from public;
grant execute on function public.admin_publish_artwork(uuid, integer, text, uuid) to authenticated;
revoke all on function public.is_approved_artist() from public, anon, authenticated;

create index if not exists artworks_credited_profile_id_idx on public.artworks(credited_profile_id);
create index if not exists artworks_reviewed_by_idx on public.artworks(reviewed_by);
create index if not exists inquiries_artwork_id_idx on public.inquiries(artwork_id);
