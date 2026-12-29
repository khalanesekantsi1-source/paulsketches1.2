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
- **Contact email.** Check that hello@paulsketches.co.ls exists and that somebody reads it.

## Before going live

- Try the whole site on a real phone: walking, double-tapping doorways, music and speed.
- **Email links from staging.** Add `https://paulssketches.dartcloud.tech/auth/callback` to the allowed redirect addresses in
  Supabase, or confirming an account made on staging leads to the live site.
- **Update staging by itself on every push.** The workflow (`.github/workflows/staging.yml`) and the server's script
  (`deploy/staging/update.sh`) are written. Still to do: add the two `NEXT_PUBLIC_SUPABASE_` values to the repository's Actions
  secrets, push `staging`, and turn on the timer on the server.
- Decide whether to delete the old gallery, `public/gallery-experience.html`. It's being kept for now.

## Tidying up

- Clear the older lint errors in the admin, discover and sign-in pages and the install button.
