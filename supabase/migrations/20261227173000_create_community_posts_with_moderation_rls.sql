create table public.community_posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles(id) on delete cascade,
  body text not null,
  image_path text,
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'rejected')),
  review_note text,
  reviewed_by uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint community_posts_body_length
    check (char_length(btrim(body)) between 1 and 3000),
  constraint community_posts_review_note_length
    check (review_note is null or char_length(review_note) <= 500)
);

create index community_posts_public_feed_idx
  on public.community_posts (created_at desc)
  where status = 'approved';

create index community_posts_author_idx
  on public.community_posts (author_id, created_at desc);

alter table public.community_posts enable row level security;

revoke all on table public.community_posts from public, anon, authenticated;
grant select on table public.community_posts to anon, authenticated;
grant insert, update, delete on table public.community_posts to authenticated;

create policy "Public can read approved posts by approved artists"
on public.community_posts
for select
to anon, authenticated
using (
  (
    status = 'approved'
    and exists (
      select 1
      from public.profiles p
      where p.id = community_posts.author_id
        and p.role = 'artist'
        and p.approved = true
    )
  )
  or author_id = (select auth.uid())
  or exists (
    select 1
    from public.profiles p
    where p.id = (select auth.uid())
      and p.role = 'admin'
  )
);

create policy "Approved artists and admins can submit community posts"
on public.community_posts
for insert
to authenticated
with check (
  author_id = (select auth.uid())
  and (
    exists (
      select 1
      from public.profiles p
      where p.id = (select auth.uid())
        and p.role = 'artist'
        and p.approved = true
    )
    or exists (
      select 1
      from public.profiles p
      where p.id = (select auth.uid())
        and p.role = 'admin'
    )
  )
);

create policy "Only admins can moderate community posts"
on public.community_posts
for update
to authenticated
using (
  exists (
    select 1
    from public.profiles p
    where p.id = (select auth.uid())
      and p.role = 'admin'
  )
)
with check (
  exists (
    select 1
    from public.profiles p
    where p.id = (select auth.uid())
      and p.role = 'admin'
  )
);

create policy "Authors can delete their pending or rejected posts and admins can delete any post"
on public.community_posts
for delete
to authenticated
using (
  exists (
    select 1
    from public.profiles p
    where p.id = (select auth.uid())
      and p.role = 'admin'
  )
  or (
    author_id = (select auth.uid())
    and status in ('pending', 'rejected')
  )
);
