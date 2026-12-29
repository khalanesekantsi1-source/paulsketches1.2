-- Record anonymous site sessions and aggregate daily counts in Lesotho time.
create table public.site_visits (
  id uuid primary key default gen_random_uuid(),
  visitor_key text not null check (char_length(visitor_key) between 36 and 80),
  session_key text not null unique check (char_length(session_key) between 36 and 80),
  entry_path text not null check (char_length(entry_path) between 1 and 200 and left(entry_path, 1) = '/'),
  created_at timestamptz not null default now()
);

create index site_visits_created_at_idx on public.site_visits (created_at desc);
create index site_visits_visitor_created_idx on public.site_visits (visitor_key, created_at desc);

alter table public.site_visits enable row level security;
revoke all on table public.site_visits from public, anon, authenticated;
grant insert on table public.site_visits to anon, authenticated;
grant select on table public.site_visits to authenticated;

create policy "Public can record anonymous site visits"
on public.site_visits
for insert
to anon, authenticated
with check (
  char_length(visitor_key) between 36 and 80
  and char_length(session_key) between 36 and 80
  and char_length(entry_path) between 1 and 200
  and left(entry_path, 1) = '/'
);

create policy "Admins can read site visit records"
on public.site_visits
for select
to authenticated
using (public.is_admin());

create or replace function public.get_site_visit_stats(
  p_day date default ((now() at time zone 'Africa/Maseru')::date)
)
returns table (visits bigint, unique_visitors bigint)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    count(*)::bigint as visits,
    count(distinct v.visitor_key)::bigint as unique_visitors
  from public.site_visits as v
  where public.is_admin()
    and v.created_at >= (p_day::timestamp at time zone 'Africa/Maseru')
    and v.created_at < ((p_day + 1)::timestamp at time zone 'Africa/Maseru');
$$;

revoke all on function public.get_site_visit_stats(date) from public, anon;
grant execute on function public.get_site_visit_stats(date) to authenticated;
