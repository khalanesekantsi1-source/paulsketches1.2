-- Enforce admin-only publication and gallery placement for artwork submissions.
-- The earlier permissive INSERT policies are combined with OR semantics in Postgres.
-- A trigger is therefore required to enforce moderation regardless of which policy matches.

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
      if new.slot is not null then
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

drop trigger if exists protect_artwork_publication on public.artworks;
create trigger protect_artwork_publication
before insert or update on public.artworks
for each row execute function public.guard_artwork_publication();
