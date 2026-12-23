-- Guided artist profile themes. This is presentation-only and does not alter approval or artwork moderation.
alter table public.profiles
  add column if not exists profile_theme text not null default 'violet';

alter table public.profiles
  drop constraint if exists profiles_profile_theme_check;

alter table public.profiles
  add constraint profiles_profile_theme_check
  check (profile_theme in ('violet', 'midnight', 'paper', 'forest'));
