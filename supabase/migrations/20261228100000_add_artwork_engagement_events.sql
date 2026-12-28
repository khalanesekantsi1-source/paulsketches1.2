-- Preview-only migration. Do not apply to production until explicitly approved.
create table if not exists public.artwork_engagement_events (
  id uuid primary key default gen_random_uuid(),
  artwork_id uuid not null references public.artworks(id) on delete cascade,
  session_key text not null check (char_length(session_key) between 8 and 100),
  duration_ms integer not null default 0 check (duration_ms between 0 and 86400000),
  created_at timestamptz not null default now()
);
create index if not exists artwork_engagement_events_artwork_created_idx
  on public.artwork_engagement_events (artwork_id, created_at desc);
alter table public.artwork_engagement_events enable row level security;
drop policy if exists "Public can record engagement for published artwork" on public.artwork_engagement_events;
create policy "Public can record engagement for published artwork"
  on public.artwork_engagement_events for insert to anon, authenticated
  with check (exists (select 1 from public.artworks a where a.id = artwork_id and a.published = true));
drop policy if exists "Admins can read artwork engagement" on public.artwork_engagement_events;
create policy "Admins can read artwork engagement"
  on public.artwork_engagement_events for select to authenticated
  using (public.is_admin());
