# Paulssketches — platform upgrade

A Next.js App Router platform for original art, independent artist profiles and an immersive 3D gallery. The earlier standalone gallery is still at `public/gallery-experience.html` until the new one is approved.

## Stack

- Next.js App Router + React + TypeScript
- Supabase Auth, Postgres, Row Level Security and Storage
- Vercel preview and production deployment

## Local setup

1. Install Node.js 20.9+.
2. Install dependencies with `npm install`.
3. Copy `.env.example` to `.env.local`.
4. Set:
   - `NEXT_PUBLIC_SUPABASE_URL` — Supabase project URL.
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` — Supabase publishable key (or legacy anon key).
5. Apply SQL migrations in `supabase/migrations` using the Supabase SQL Editor, in filename order.
6. In Supabase Auth, enable email/password sign-up and configure the site URL and redirect URLs for localhost and your Vercel domain.
7. Run `npm run dev`; run `npm run build` before launch.

## Supabase setup

The first migration creates:

- `profiles` — public artist profile and private role/approval fields.
- `artworks` — artist-owned artwork, publication state and sale status.
- `inquiries` — public artwork/commission enquiries with private artist inbox access.
- `artworks` Storage bucket with public image reads and per-artist folder write policies.

After creating your own account, promote the gallery owner manually in the SQL Editor:

```sql
update public.profiles
set role = 'admin', approved = true
where id = '<YOUR AUTH USER UUID>';
```

Approve artist profiles from `/admin`. Artists can manage their profile and upload draft artwork after approval.

## Vercel environment

Add the two public Supabase values to the Vercel project's Development, Preview and Production environments. Do not add a Supabase `service_role` key to any `NEXT_PUBLIC_*` variable or client-side code. Redeploy after adding the variables.

## Routes

- `/` — editorial homepage
- `/discover` — searchable artwork collection
- `/artwork/[slug]` — artwork details and enquiry form
- `/artists` and `/artists/[id]` — approved artist directory and profiles
- `/community` — newest work by day, the artists, and how to take part
- `/sign-in` — artist account creation and sign-in
- `/studio` — artist profile, artwork upload, status and enquiries
- `/admin` — artist approvals and artwork moderation
- `/gallery` — the 3D gallery (built from `gallery-source/`, see `gallery-source/ASSETS.md`)

## Security notes

- The browser only uses the Supabase publishable/anon key.
- RLS protects profiles, artworks, enquiries and storage.
- Artist role and approval fields are protected by a database trigger; only an administrator can change them.
- Do not treat the standalone legacy gallery's browser-only demo password as production authentication.

## Staging

The `staging` branch runs at https://paulsketches.dartcloud.tech, in Docker on our own server behind a Cloudflare tunnel. `main` stays on Vercel.

Every push to `staging` updates it, in about five minutes. GitHub runs the tests, builds the image, checks that it starts and stores it (`.github/workflows/staging.yml`). The server looks for a new image every two minutes, and goes back to the one before if it doesn't come up healthy (`deploy/staging/update.sh`). Pull requests only run the tests.

- To see what the server did: `journalctl -u paulssketches-staging.service`
- Changes to the files in `deploy/staging` have to be copied to the server by hand: `update.sh` and `compose.yaml` go in `/opt/paulssketches-staging`, the timer and service in `/etc/systemd/system`.
- To put up a version without GitHub, start Docker and run `STAGING_SSH=user@server deploy/staging/deploy.sh`. The next push replaces it.
- It uses the live database, so uploads, enquiries and views there are real. Search engines are told to keep away.
- The first time on a server, put `TUNNEL_TOKEN=...` in `/opt/paulssketches-staging/tunnel.env`. The token is on the tunnel's page in Cloudflare.
- To go back to an older version, revert the commit and push. In a hurry, run this on the server: `docker tag paulssketches:previous paulssketches:staging && cd /opt/paulssketches-staging && docker compose up -d`

## Photos

Uploaded photos are resized by Cloudflare, through `lib/photos.ts` and the `Photo` component. This works from every copy of the site, Vercel included. If a photo can't be resized, the original is shown.
