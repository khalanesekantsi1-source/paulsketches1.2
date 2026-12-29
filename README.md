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

The `staging` branch runs at https://paulssketches.dartcloud.tech, in Docker on our own server behind a Cloudflare tunnel. `main` stays on Vercel.

To update it, start Docker, check out `staging`, and run:

```bash
STAGING_SSH=user@server deploy/staging/deploy.sh
```

- It uses the live database, so uploads, enquiries and views there are real. Search engines are told to keep away.
- The first time on a server, put `TUNNEL_TOKEN=...` in `/opt/paulssketches-staging/tunnel.env`. The token is on the tunnel's page in Cloudflare.
- To go back to the version before, run this on the server: `docker tag paulssketches:previous paulssketches:staging && cd /opt/paulssketches-staging && docker compose up -d`

## Photos

Uploaded photos are resized by Cloudflare, through `lib/photos.ts` and the `Photo` component. This works from every copy of the site, Vercel included. If a photo can't be resized, the original is shown.
