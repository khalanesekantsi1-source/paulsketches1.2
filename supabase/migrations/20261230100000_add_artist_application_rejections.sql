-- Record rejected artist applications without changing the existing approval model.
alter table public.profiles
  add column if not exists rejected_at timestamptz,
  add column if not exists rejection_reason text;

create index if not exists profiles_rejected_artist_applications_idx
  on public.profiles (rejected_at desc)
  where role = 'artist' and rejected_at is not null;

-- Return an applicant's auth email only to an authenticated site administrator.
create or replace function public.admin_get_artist_email(p_artist_id uuid)
returns text
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
declare
  v_email text;
begin
  if not public.is_admin() then
    raise exception 'Only administrators can view applicant email addresses'
      using errcode = '42501';
  end if;

  select u.email
    into v_email
  from auth.users u
  join public.profiles p on p.id = u.id
  where u.id = p_artist_id
    and p.role = 'artist';

  return v_email;
end;
$$;

revoke all on function public.admin_get_artist_email(uuid) from public, anon;
grant execute on function public.admin_get_artist_email(uuid) to authenticated;
