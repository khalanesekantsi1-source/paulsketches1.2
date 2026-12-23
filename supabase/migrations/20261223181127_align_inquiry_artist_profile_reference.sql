-- The current application uses profiles as the canonical artist identity.
-- Align inquiry ownership with artworks.artist_id so public enquiries can be stored.

alter table public.inquiries
  drop constraint if exists inquiries_artist_id_fkey;

alter table public.inquiries
  add constraint inquiries_artist_id_fkey
  foreign key (artist_id)
  references public.profiles(id)
  on delete set null;

drop policy if exists "anyone can send an inquiry" on public.inquiries;
drop policy if exists "Visitors can submit enquiries" on public.inquiries;
create policy "Visitors can submit enquiries"
on public.inquiries for insert to anon, authenticated
with check (
  state = 'new'
  and char_length(name) between 1 and 100
  and char_length(email) between 3 and 254
  and char_length(message) <= 2000
  and (
    artwork_id is null
    or exists (
      select 1
      from public.artworks w
      join public.profiles p on p.id = w.artist_id
      where w.id = inquiries.artwork_id
        and w.published = true
        and p.approved = true
    )
  )
  and (
    artist_id is null
    or exists (
      select 1
      from public.profiles p
      where p.id = inquiries.artist_id
        and p.approved = true
        and p.role in ('artist', 'admin')
    )
  )
);

drop policy if exists "reads inquiries" on public.inquiries;
drop policy if exists "Artists can read their enquiries" on public.inquiries;
create policy "Artists can read their enquiries"
on public.inquiries for select to authenticated
using (artist_id = (select auth.uid()) or (select public.is_admin()));

drop policy if exists "updates inquiries" on public.inquiries;
drop policy if exists "Artists can update their enquiries" on public.inquiries;
create policy "Artists can update their enquiries"
on public.inquiries for update to authenticated
using (artist_id = (select auth.uid()) or (select public.is_admin()))
with check (artist_id = (select auth.uid()) or (select public.is_admin()));
