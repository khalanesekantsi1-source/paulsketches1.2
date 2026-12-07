-- Align the live admin predicate with the profile-based role model.
-- Some earlier project setup left public.is_admin() delegating to the legacy
-- is_artist() helper, so an account with profiles.role = 'admin' was denied.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and role = 'admin'
  );
$$;
