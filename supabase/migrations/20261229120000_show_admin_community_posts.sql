-- Administrators can write community posts, but the policy below only ever showed posts by artists,
-- so an administrator's approved post stayed invisible to everyone else.
drop policy if exists "Public can read approved posts by approved artists" on public.community_posts;
drop policy if exists "Public can read approved posts" on public.community_posts;
create policy "Public can read approved posts"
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
        and p.approved = true
        and p.role in ('artist', 'admin')
    )
  )
  or author_id = (select auth.uid())
  or public.is_admin()
);
