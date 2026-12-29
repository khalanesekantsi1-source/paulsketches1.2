# To do

Things we want for the site that aren't done yet. Take a line out when it's finished.

## To build

- **Artist profile photos.** Let artists upload a photo of themselves in the studio, and show it wherever their initials
  are now: the artists page, their profile and the community page. Artists without one keep their initials.
  The `profiles` table already has an `avatar_path` column, but nothing fills it. It needs an upload with a size limit, a
  square crop, and a way to change or remove the photo.
- **Choosing what stands on the easels.** Today a room's last few works go on easels by themselves. The admin page could
  let you pick which ones.
- **Easels in the first view on phones.** They sit just outside the screen when you walk into a room, so you have to turn
  a little to see them.

## Content

- **Fill Rooms I, II and III.** They stay closed on the live site until work is published into them. A room shows its first
  easel at 3 works, a second at 5 and a third at 7.
- **Martin** is credited on two works but has no artist profile, so he isn't on the artists page.
- **Kevin** has a profile but no published work.
- **Artist details.** Professor Calvin and Kevin have no district, art forms or biography. Sekantsi Khalane has no biography.
- **Typos in artwork details.** "Carcoal" should be "Charcoal" on several drawings, and one title reads "NOT AVALAIBLE".
- **Contact email.** hello@paulsketches.co.ls can't receive email: its domain doesn't exist (checked 29 December 2026). Set it up or use
  another address.

## Before going live

- **Tell Google about the site.** Once it's live, add its address to Google Search Console and submit `/sitemap.xml` there. If the
  site gets its own domain, add it in Vercel first: page addresses, the sitemap and shared links follow it from the next deploy.
- **Descriptions for the artworks.** None has one yet, so search results show the medium, size and price instead. A sentence or
  two from the artist says more.
- Try the whole site on a real phone: walking, double-tapping doorways, music and speed.
- **Show the gallery's own posts.** Visitors can't see Community posts written by an administrator, even approved ones, until
  `supabase/migrations/20261229120000_show_admin_community_posts.sql` is run on the database.
- **Which version is live.** The live site was built from the branch `fix/community-public-feed-route`, not from `main` (checked
  29 December 2026). Its visitor counts and artists' posts are now in `staging`. When `staging` goes into `main`, check in Vercel
  that the live site is built from `main` again.
- **Email links from staging.** Add `https://paulsketches.dartcloud.tech/auth/callback` to the allowed redirect addresses in
  Supabase, or confirming an account made on staging leads to the live site.
- Decide whether to delete the old gallery, `public/gallery-experience.html`. It's being kept for now.

## Tidying up

- Clear the older lint errors in the discover page and the install button.
