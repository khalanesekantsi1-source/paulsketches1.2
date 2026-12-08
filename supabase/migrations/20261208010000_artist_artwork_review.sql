-- Artist artwork submission and administrator moderation workflow.
-- Requires the existing public.is_admin() function used by the Paulssketches studio.

alter table public.artworks
  add column if not exists moderation_status text not null default 'approved',
  add column if not exists description text,
  add column if not exists category text,
  add column if not exists materials text,
  add column if not exists technique text,
  add column if not exists year_created integer,
  add column if not exists review_note text,
  add column if not exists reviewed_by uuid references auth.users(id) on delete set null,
  add column if not exists reviewed_at timestamptz;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'artworks_moderation_status_check'
      and conrelid = 'public.artworks'::regclass
  ) then
    alter table public.artworks
      add constraint artworks_moderation_status_check
      check (moderation_status in ('pending_review','approved','rejected'));
  end if;
  if not exists (
    select 1 from pg_constraint
    where conname = 'artworks_year_created_check'
      and conrelid = 'public.artworks'::regclass
  ) then
    alter table public.artworks
      add constraint artworks_year_created_check
      check (year_created is null or year_created between 1900 and 2100);
  end if;
end $$;

create index if not exists artworks_moderation_queue_idx
  on public.artworks(moderation_status, created_at desc);
create index if not exists artworks_artist_submissions_idx
  on public.artworks(artist_id, created_at desc);

alter table public.artworks enable row level security;

-- Every non-admin submission is forced into the private review queue,
-- regardless of values sent from the browser.
create or replace function public.enforce_artwork_review_workflow()
returns trigger
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  if coalesce(public.is_admin(), false) then
    if tg_op = 'UPDATE'
       and new.moderation_status is distinct from old.moderation_status then
      new.reviewed_by := auth.uid();
      new.reviewed_at := now();
    end if;
    return new;
  end if;

  if auth.uid() is null then
    raise exception 'You must be signed in to submit artwork';
  end if;

  if tg_op = 'INSERT' then
    if new.artist_id is distinct from auth.uid() then
      raise exception 'Artists may only submit work to their own account';
    end if;
    new.published := false;
    new.moderation_status := 'pending_review';
    new.reviewed_by := null;
    new.reviewed_at := null;
    new.review_note := null;
    new.slot := null;
    new.room := null;
    new.sort := 0;
    return new;
  end if;

  if old.artist_id is distinct from auth.uid() then
    raise exception 'You may only edit your own submissions';
  end if;

  if new.artist_id is distinct from old.artist_id
     or new.published is distinct from old.published
     or new.moderation_status is distinct from old.moderation_status
     or new.reviewed_by is distinct from old.reviewed_by
     or new.reviewed_at is distinct from old.reviewed_at
     or new.review_note is distinct from old.review_note then
    raise exception 'Only the gallery administrator can approve or reject artwork';
  end if;
  return new;
end;
$$;

drop trigger if exists artworks_enforce_review_workflow on public.artworks;
create trigger artworks_enforce_review_workflow
  before insert or update on public.artworks
  for each row execute function public.enforce_artwork_review_workflow();

-- Public visitors see published pieces; artists see their own submissions;
-- the single configured gallery administrator can see the full queue.
drop policy if exists "Artwork public and owner reads" on public.artworks;
create policy "Artwork public and owner reads"
  on public.artworks for select
  using (published = true or artist_id = auth.uid() or public.is_admin());

drop policy if exists "Artists submit own work for review" on public.artworks;
create policy "Artists submit own work for review"
  on public.artworks for insert to authenticated
  with check (artist_id = auth.uid() and published = false);

drop policy if exists "Artists edit own unreviewed work" on public.artworks;
create policy "Artists edit own unreviewed work"
  on public.artworks for update to authenticated
  using (artist_id = auth.uid())
  with check (artist_id = auth.uid());

drop policy if exists "Only admin moderates artwork" on public.artworks;
create policy "Only admin moderates artwork"
  on public.artworks for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- Ensure discovery only counts approved/public work.
update public.artworks
set moderation_status = 'approved'
where published = true and moderation_status is distinct from 'approved';

