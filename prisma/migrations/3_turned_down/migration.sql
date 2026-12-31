-- Why the gallery turned a person down, and when. The version of the site that knows nothing of this keeps working.
-- AlterTable
ALTER TABLE "public"."profiles" ADD COLUMN     "review_note" TEXT,
ADD COLUMN     "turned_down_at" TIMESTAMPTZ(6);

alter table public.profiles add constraint profiles_review_note_length check (char_length(review_note) <= 500);

-- What is public can be read by anyone, so a note to its artist can't stay on it.
create function public.clear_profile_review() returns trigger language plpgsql set search_path to '' as $$
begin
  new.turned_down_at := null;
  new.review_note := null;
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
