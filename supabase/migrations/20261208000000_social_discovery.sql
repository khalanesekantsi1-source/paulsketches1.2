-- Paulssketches social graph, artwork likes, and discovery ranking
-- Run once in Supabase Dashboard -> SQL Editor. Safe to re-run.

create table if not exists public.community_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default 'Community member',
  account_type text not null default 'viewer' check (account_type in ('viewer','artist')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.follows (
  follower_id uuid not null references public.community_profiles(id) on delete cascade,
  followed_id uuid not null references public.community_profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, followed_id),
  constraint follows_no_self_follow check (follower_id <> followed_id)
);

create table if not exists public.artwork_likes (
  user_id uuid not null references public.community_profiles(id) on delete cascade,
  artwork_id uuid not null references public.artworks(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, artwork_id)
);

create index if not exists follows_followed_id_idx on public.follows(followed_id);
create index if not exists artwork_likes_artwork_id_idx on public.artwork_likes(artwork_id);
create index if not exists artwork_likes_created_at_idx on public.artwork_likes(created_at desc);

alter table public.community_profiles enable row level security;
alter table public.follows enable row level security;
alter table public.artwork_likes enable row level security;

drop policy if exists "Community profiles are public" on public.community_profiles;
create policy "Community profiles are public" on public.community_profiles
  for select using (true);
drop policy if exists "Users create their own community profile" on public.community_profiles;
create policy "Users create their own community profile" on public.community_profiles
  for insert to authenticated with check (id = auth.uid());
drop policy if exists "Users update their own community profile" on public.community_profiles;
create policy "Users update their own community profile" on public.community_profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists "Follows are publicly readable" on public.follows;
create policy "Follows are publicly readable" on public.follows
  for select using (true);
drop policy if exists "Users follow from their own account" on public.follows;
create policy "Users follow from their own account" on public.follows
  for insert to authenticated with check (follower_id = auth.uid() and followed_id <> auth.uid());
drop policy if exists "Users unfollow from their own account" on public.follows;
create policy "Users unfollow from their own account" on public.follows
  for delete to authenticated using (follower_id = auth.uid());

drop policy if exists "Artwork likes are publicly readable" on public.artwork_likes;
create policy "Artwork likes are publicly readable" on public.artwork_likes
  for select using (true);
drop policy if exists "Users like published artwork" on public.artwork_likes;
create policy "Users like published artwork" on public.artwork_likes
  for insert to authenticated with check (
    user_id = auth.uid()
    and exists (select 1 from public.artworks w where w.id = artwork_id and w.published = true)
  );
drop policy if exists "Users remove their own artwork likes" on public.artwork_likes;
create policy "Users remove their own artwork likes" on public.artwork_likes
  for delete to authenticated using (user_id = auth.uid());

-- Create a community profile automatically for every new viewer or artist account.
create or replace function public.handle_new_community_profile()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.community_profiles (id, display_name, account_type)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data->>'display_name',''), split_part(coalesce(new.email,''),'@',1), 'Community member'),
    case when new.raw_user_meta_data->>'account_type' = 'artist' then 'artist' else 'viewer' end
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created_community_profile on auth.users;
create trigger on_auth_user_created_community_profile
  after insert on auth.users
  for each row execute function public.handle_new_community_profile();

-- Keep an artist's public community name in sync with their artist profile.
create or replace function public.sync_artist_community_profile()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.community_profiles (id, display_name, account_type)
  values (new.id, coalesce(nullif(new.display_name,''),'Artist'), 'artist')
  on conflict (id) do update
    set display_name = excluded.display_name,
        account_type = 'artist',
        updated_at = now();
  return new;
end;
$$;

drop trigger if exists on_artist_profile_social_sync on public.artists;
create trigger on_artist_profile_social_sync
  after insert or update of display_name on public.artists
  for each row execute function public.sync_artist_community_profile();

-- Backfill accounts that already existed before this migration.
insert into public.community_profiles (id, display_name, account_type)
select
  u.id,
  coalesce(nullif(a.display_name,''), nullif(u.raw_user_meta_data->>'display_name',''), split_part(coalesce(u.email,''),'@',1), 'Community member'),
  case when a.id is not null then 'artist'
       when u.raw_user_meta_data->>'account_type' = 'artist' then 'artist'
       else 'viewer' end
from auth.users u
left join public.artists a on a.id = u.id
on conflict (id) do update
  set display_name = case
        when excluded.account_type = 'artist' then excluded.display_name
        when public.community_profiles.display_name = '' then excluded.display_name
        else public.community_profiles.display_name
      end,
      account_type = case when excluded.account_type = 'artist' then 'artist' else public.community_profiles.account_type end,
      updated_at = now();

-- Discovery feed: engagement and recent activity lift work, while new work gets an
-- explicit freshness boost and the New & Emerging lane favours less-followed creators.
create or replace function public.get_discovery_feed(p_mode text default 'for_you', p_limit integer default 36)
returns table (
  id uuid,
  title text,
  slug text,
  image_path text,
  thumb_path text,
  artist_id uuid,
  artist_name text,
  medium text,
  status text,
  width_cm numeric,
  height_cm numeric,
  created_at timestamptz,
  like_count bigint,
  follower_count bigint,
  recent_likes bigint,
  liked_by_me boolean,
  following_artist boolean
)
language sql
stable
security definer
set search_path = public, auth
as $$
  with ranked as (
    select
      w.id, w.title, w.slug, w.image_path, w.thumb_path, w.artist_id,
      coalesce(a.display_name, 'Paulssketches') as artist_name,
      w.medium, w.status, w.width_cm, w.height_cm, w.created_at,
      (select count(*) from public.artwork_likes l where l.artwork_id = w.id) as like_count,
      (select count(*) from public.follows f where f.followed_id = w.artist_id) as follower_count,
      (select count(*) from public.artwork_likes l where l.artwork_id = w.id and l.created_at >= now() - interval '7 days') as recent_likes,
      exists (select 1 from public.artwork_likes l where l.artwork_id = w.id and l.user_id = auth.uid()) as liked_by_me,
      exists (select 1 from public.follows f where f.followed_id = w.artist_id and f.follower_id = auth.uid()) as following_artist
    from public.artworks w
    left join public.artists a on a.id = w.artist_id
    where w.published = true and (w.artist_id is null or a.status = 'approved')
  )
  select r.id, r.title, r.slug, r.image_path, r.thumb_path, r.artist_id, r.artist_name,
         r.medium, r.status, r.width_cm, r.height_cm, r.created_at, r.like_count,
         r.follower_count, r.recent_likes, r.liked_by_me, r.following_artist
  from ranked r
  order by
    case
      when lower(coalesce(p_mode,'for_you')) = 'most' then r.like_count::numeric
      when lower(coalesce(p_mode,'for_you')) = 'new' then extract(epoch from r.created_at)::numeric / 86400 - r.follower_count::numeric * 0.1
      else r.like_count::numeric * 3 + r.recent_likes::numeric * 2
           + r.follower_count::numeric * 0.15
           + case when r.created_at >= now() - interval '7 days' then 4 else 0 end
           + case when r.following_artist then 3 else 0 end
    end desc,
    r.created_at desc
  limit greatest(1, least(coalesce(p_limit,36),100));
$$;

create or replace function public.get_community_people(p_limit integer default 60)
returns table (
  profile_id uuid,
  display_name text,
  account_type text,
  district text,
  follower_count bigint,
  following_count bigint,
  is_following boolean
)
language sql
stable
security definer
set search_path = public, auth
as $$
  select
    cp.id as profile_id,
    coalesce(nullif(cp.display_name,''),'Community member') as display_name,
    cp.account_type,
    a.district,
    (select count(*) from public.follows f where f.followed_id = cp.id) as follower_count,
    (select count(*) from public.follows f where f.follower_id = cp.id) as following_count,
    exists (select 1 from public.follows f where f.follower_id = auth.uid() and f.followed_id = cp.id) as is_following
  from public.community_profiles cp
  left join public.artists a on a.id = cp.id
  where (auth.uid() is null or cp.id <> auth.uid())
    and (cp.account_type = 'viewer' or a.status = 'approved')
  order by follower_count desc, cp.created_at desc
  limit greatest(1, least(coalesce(p_limit,60),100));
$$;

grant execute on function public.get_discovery_feed(text, integer) to anon, authenticated;
grant execute on function public.get_community_people(integer) to anon, authenticated;
