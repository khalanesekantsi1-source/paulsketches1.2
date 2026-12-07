-- Keep pending-review lists fast and calculate artist view totals in the database.
create index if not exists profiles_pending_review_created_idx
  on public.profiles (created_at desc)
  where approved = false;

create index if not exists artworks_pending_review_created_idx
  on public.artworks (created_at desc)
  where published = false;

create index if not exists art_views_created_at_idx
  on public.art_views (created_at desc);

create or replace function public.artist_artwork_view_counts(p_artist_id uuid)
returns table (artwork_id uuid, views bigint)
language sql
stable
security invoker
set search_path = public
as $$
  select w.id, count(v.id)::bigint
  from public.artworks as w
  left join public.art_views as v
    on v.artwork_id = w.id
   and v.created_at >= now() - interval '30 days'
  where w.artist_id = p_artist_id
    and (w.artist_id = auth.uid() or public.is_admin())
  group by w.id;
$$;

revoke all on function public.artist_artwork_view_counts(uuid) from public, anon;
grant execute on function public.artist_artwork_view_counts(uuid) to authenticated;
