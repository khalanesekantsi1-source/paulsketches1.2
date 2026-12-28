-- The rebuilt corridor grows with the work it holds, up to 13 pieces. New work beyond that goes to a room.
-- Nothing already published is moved or hidden. Only the number in v_capacity differs from the version it replaces.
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
  v_capacity := case when p_room = 0 then 13 else 24 end;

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
