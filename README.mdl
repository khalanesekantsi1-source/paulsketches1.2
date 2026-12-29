# Paulssketches — platform upgrade

A Next.js App Router platform for original art, independent artist profiles and an immersive 3D gallery. The earlier standalone gallery is still at `public/gallery-experience.html` until the new one is approved.

## Stack

- Next.js App Router + React + TypeScript
- Supabase Auth, Postgres, Row Level Security and Storage
- Docker on our own server, behind a Cloudflare tunnel (see [Deploying](#deploying))

## Local setup

1. Install Node.js 20.9+.
2. Install dependencies with `npm install`.
3. Copy `.env.example` to `.env.local`.
4. Set:
   - `NEXT_PUBLIC_SUPABASE_URL` — Supabase project URL.
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` — Supabase publishable key (or legacy anon key).
5. Apply SQL migrations in `supabase/migrations` using the Supabase SQL Editor, in filename order.
6. In Supabase Auth, enable email/password sign-up and configure the site URL and redirect URLs for localhost and the addresses under [Deploying](#deploying), each with `/auth/callback`.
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

## Keys

The two public Supabase values are in the repository's Actions secrets, and go into the images GitHub builds. Do not add a Supabase `service_role` key to any `NEXT_PUBLIC_*` variable or client-side code.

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
- Staging uses the live database, so uploads and enquiries there are real. Visits aren't counted, and search engines are told to keep away.

## Photos

Uploaded photos are resized by Cloudflare, through `lib/photos.ts` and the `Photo` component. This works from every copy of the site. If a photo can't be resized, the original is shown.
