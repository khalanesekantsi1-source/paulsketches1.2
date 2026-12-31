-- Why the gallery turned a person down is in `profiles.rejection_reason`, and when in `rejected_at`.
-- What is public can be read by anyone, so a note to its artist can't stay on it.
create function public.clear_profile_review() returns trigger language plpgsql set search_path to '' as $$
begin
  new.rejected_at := null;
  new.rejection_reason := null;
  return new;
end;
$$;
create trigger clear_profile_review before insert or update on public.profiles
  for each row when (new.approved) execute function public.clear_profile_review();

create function public.clear_artwork_review() returns trigger language plpgsql set search_path to '' as $$
begin
  new.moderation_status := 'approved';
  new.review_note := null;
  new.reviewed_by := null;
  new.reviewed_at := null;
  return new;
end;
$$;
create trigger clear_artwork_review before insert or update on public.artworks
  for each row when (new.published) execute function public.clear_artwork_review();
