# Paulssketches

Original art from Lesotho, a page for each artist, and a 3D gallery to walk through.

## What it's made of

- Next.js App Router, React and TypeScript.
- Supabase for the database (Postgres) and the pictures. Its own sign-in isn't used.
- Better Auth for accounts, with codes sent by email (`lib/auth`).
- Prisma for the shape of the database, and for everything signed-in people do.
- Resend for email (`lib/email`).
- Docker on our own server, behind a Cloudflare tunnel (see [Deploying](#deploying)).

## Local setup

You need Node.js 24, pnpm and Docker. Everything runs on your computer, so nothing you do reaches the live site.

1. `pnpm install`
2. `pnpm db:start` starts a Supabase in Docker and prints its keys. The first time takes a few minutes.
3. `pnpm db:migrate` makes the tables, and `pnpm test:db` checks them and gives the `site` user its local password. **The tests empty the local database.**
4. Copy `.env.example` to `.env.development.local` and fill it in:

   | Variable | On your computer |
   |---|---|
   | `NEXT_PUBLIC_SUPABASE_URL` | `http://127.0.0.1:56321` |
   | `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | the publishable key from step 2 |
   | `DATABASE_URL` | `postgresql://site:site@127.0.0.1:56322/postgres` |
   | `BETTER_AUTH_SECRET` | any 32 characters or more |
   | `SUPABASE_SECRET_KEY` | the secret key from step 2 |
   | `SITE_URL` | `http://localhost:3210` |
   | `RESEND_API_KEY` | leave empty, and emails are printed by `pnpm dev` |
   | `NOTICES_TO` | leave empty |

5. `pnpm dev --port 3210`. Create an account, and copy the code from the terminal.

`pnpm test` runs the tests that need no database. Only `NEXT_PUBLIC_SUPABASE_URL` and the publishable key may reach the browser.
The others are secrets, and never get a `NEXT_PUBLIC_` name.

## Making an administrator

Create an account first. Then run this on the database, as its owner:

```sql
update public.profiles set role = 'admin', approved = true
where id = (select id from accounts."user" where email = 'someone@example.com');
```

On your computer: `docker exec -it supabase_db_paulssketches psql -U postgres`. Administrators approve everyone else at `/admin`.

## Removing someone

When a person asks for their account to go, note their id (`select id from accounts."user" where email = '...'`). Then, as the
database's owner:

```sql
delete from public.profiles where id = '<id>';   -- with their artworks and posts
delete from accounts."user" where id = '<id>';
delete from auth.users where id = '<id>';        -- the old account, or the next copy would bring it back
```

Their pictures are in the folder with that id, in the `artworks` bucket on Supabase's storage page.

## Changing the database

`prisma/schema.prisma` says what the tables look like. Row rules, triggers and functions are SQL inside `prisma/migrations`.

1. Change `prisma/schema.prisma`.
2. `pnpm db:plan` prints the SQL that would make the local database match. Put it in `prisma/migrations/<number>_<what it does>/migration.sql`,
   and add any row rules by hand. A new table in `public` needs row security, or anyone with the public key can read it.
3. `pnpm db:migrate`, then `pnpm db:plan` again. It should print an empty migration.
4. `pnpm test:db`

The live database is changed the same way, by hand, with the owner's address: `MIGRATE_DATABASE_URL=... pnpm db:migrate`. End that
address with `?sslmode=require&sslaccept=strict&sslcert=supabase-ca.crt`, so that the password only goes to Supabase. Staging and the
live site share it, so a change has to work with the version that is live now. The site itself connects as the user `site`, which can
change rows but not tables.

## Routes

- `/` — editorial homepage
- `/discover` — searchable artwork collection
- `/artwork/[slug]` — artwork details and enquiry form
- `/artists` and `/artists/[id]` — approved artist directory and profiles
- `/community` — newest work by day, the artists, and how to take part
- `/sign-in` — artist account creation and sign-in
- `/studio` — artist profile, artwork upload, status and enquiries
- `/admin` — artist approvals and artwork moderation
- `/gallery` — the 3D gallery (its materials and models are built in `gallery-source/`, see `gallery-source/ASSETS.md`)

## Who may do what

Checked on the server, in `lib/studio.ts`, `lib/posts.ts`, `lib/moderation.ts` and `lib/storage.ts`. The server actions in `app/actions`
find out who is asking and call those.

| Action | Who |
|---|---|
| Edit a profile | its owner, but never their role or approval |
| Send in artworks, posts and pictures | approved artists and administrators |
| Change the status of an artwork, or delete it | its artist and administrators |
| Publish, place, correct and take down artworks, approve or turn down artists and artworks, read posts, handle enquiries, open attached pictures | administrators |
| Ask again after being turned down | the person themselves |
| Send an enquiry | anyone, up to 5 in 10 minutes |

The public pages read with Supabase's public key, so the database's row rules decide what visitors can see. The accounts are in a schema
that key can't reach.

## Deploying

| Branch | Address |
|---|---|
| `main` | https://paulsketches.dartcloud.tech, the live site |
| `staging` | https://staging.paulsketches.dartcloud.tech, to try things out |

Both run in Docker on our own server, behind one Cloudflare tunnel. Every push updates its site in about five minutes. GitHub runs the tests, builds the image, checks that it starts and stores it (`.github/workflows/deploy.yml`). The server looks for new images every two minutes, and goes back to the one before if one doesn't come up healthy (`deploy/update.sh`). Pull requests only run the tests.

- To put staging's work on the live site, merge `staging` into `main` and push.
- To see what the server did: `journalctl -u paulssketches@main.service` (or `@staging`).
- To go back to an older version, revert the commit and push. In a hurry, run this on the server: `docker tag paulssketches:main-previous paulssketches:main && cd /opt/paulssketches && docker compose up -d --no-deps main`
- To put up a version without GitHub, start Docker and run `SERVER=user@server deploy/deploy.sh main`. The next push replaces it.
- Changes to the files in `deploy` have to be copied by hand: `update.sh` and `compose.yaml` go in `/opt/paulssketches` on the server, and the timer and service in `/etc/systemd/system`. `staging-worker.js` is the Cloudflare Worker `paulsketches-staging`, which passes staging's address on to the tunnel; the file says why it's needed.
- The first time on a server, put `TUNNEL_TOKEN=...` in `/opt/paulssketches/tunnel.env` (the token is on the tunnel's page in Cloudflare), then run `systemctl enable --now paulssketches@main.timer paulssketches@staging.timer`, and `docker compose up -d` once both images are there.
- The secrets are in `/opt/paulssketches/main.env` and `staging.env` on the server, readable by root only: `DATABASE_URL`,
  `BETTER_AUTH_SECRET` (a different one for each), `SUPABASE_SECRET_KEY` and `RESEND_API_KEY`. Staging also has `NOTICES_TO`, so that trying
  things there never emails an artist. After changing one, run `docker compose up -d --no-deps main` (or `staging`). Without them the public
  pages still work, but nobody can sign in or send an enquiry.
- `DATABASE_URL` is `postgresql://site.<project>:<password>@<pooler address>:5432/postgres`, Supabase's session pooler. The database allows 15
  connections in all, and each site uses up to 4. The connection is always encrypted, and checked with `prisma/supabase-ca.crt`, which
  is good until April 2031.
- Staging uses the live database, so uploads and enquiries there are real. Visits aren't counted, and search engines are told to keep away.

## Photos

Uploaded photos are resized by Cloudflare, through `lib/photos.ts` and the `Photo` component. This works from every copy of the site. If a photo can't be resized, the original is shown.
