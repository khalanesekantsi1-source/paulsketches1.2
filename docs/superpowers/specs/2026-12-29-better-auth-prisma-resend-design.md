# Better Auth, Resend and Prisma: design

Approved in conversation on 29 December 2026. Lines marked *(call)* were decided while writing this up.

## Why

Accounts and their emails should belong to the site instead of Supabase, whose email limits block sign-ups. The database's
shape should live in Prisma. Supabase stays for the database, file storage and live updates.

## Goals

- Better Auth handles accounts. Existing artists keep their account, their password and everything attached to it.
- Resend sends all email. A 6-digit code replaces the confirmation link, and "Forgot password" works the same way.
- An artist gets an email when someone asks about their piece.
- Prisma holds the schema and migrations.
- Public pages, live gallery updates, the visitor counter and photo addresses stay as they are.

## Not doing

Social sign-in, changing an email address, emails about approvals, artist profile photos, a separate staging database.

## It has failed if

- anyone loses their account or work, or has to register again
- a signed-in person can do something the database rules used to refuse
- password hashes, codes or sessions can be read through Supabase's public API
- the live site breaks while only staging has the new version

## How it works today

Browsers talk to the database directly. Row rules and triggers decide what is allowed, using the Supabase login
(`auth.uid()`). Without that login, the studio, the admin pages, uploads and posting stop working, so they move too.
Staging and the live site share one database. The live database also has older tables that `supabase/migrations` doesn't create.

## Approaches

1. **Through our server (chosen).** Everything tied to an account goes through server code that checks who is asking.
   More code changes, one place for permissions.
2. **Supabase-style passes from Better Auth.** The browser code and row rules stay. Less code to change, but two permission
   systems to keep in step, and a signing key that can impersonate anyone.

## Design

**Accounts.** Better Auth with email and password, at least 8 characters. Its tables go in a separate `accounts` schema, because
Supabase publishes the `public` schema through its API *(call)*. Ids are the same UUIDs as today, so `profiles.id` still points at
its owner. Role and approval stay on `profiles`. Copied bcrypt passwords keep working; new ones use Better Auth's own format *(call)*.
Sessions last 30 days *(call)*. A password reset signs out every other device.

**Codes.** 6 digits, 10 minutes, 3 tries, stored hashed, a new one after 60 seconds. The code is typed on the sign-in page, and the
right one signs you in. Signing in to an unconfirmed account sends a code and shows the same step. Signing up with an address that
already has an account shows the same screen as anyone else sees, and emails its owner to say so.

**Email.** From `Paulssketches <accounts@paulsketches.dartcloud.tech>`. Four messages: confirm your email, reset your password, you
already have an account, new enquiry. An enquiry goes to the artist, and replying answers the visitor. A commission has no artist, so it
goes to the administrators *(call)*. On staging, enquiry emails go to one address we choose, never to real artists *(call)*. An email that
fails to send never loses an enquiry. Without a Resend key, development prints emails to the console.

**Data.** Prisma, on the server only, for the studio, the admin pages, community posts and enquiries. Public pages keep reading with
Supabase's public key, so the row rules still decide what visitors can see *(call)*. Visits, views and searches also stay as they are.

**Permissions**, now checked on the server:

| Action | Who |
|---|---|
| Edit a profile | its owner, never role or approval |
| Send in artwork, post, upload pictures | approved artists and administrators |
| Change status, delete artwork | its artist and administrators |
| Publish, place, take down, approve, moderate, handle enquiries, open attached pictures | administrators |

**Uploads.** The server approves an upload and hands out a one-use address in the person's own folder. The file goes straight to
Supabase. The bucket's own limits on size and type still apply.

**Prisma.** Version 7, because Better Auth doesn't support 8 yet. It starts from a copy of the live database's structure. Row rules,
triggers and functions stay as SQL inside its migrations. The site connects as its own database user, which can change rows but not
tables. Migrations are run by hand with the database owner's password, never by the site *(call)*.

**Old gallery page** (`public/gallery-experience.html`). Deleted on 29 December 2026, with the user's yes. Its address leads to `/gallery`.

## Rollout

1. Back up. Apply changes that only add, or that the live version doesn't notice.
2. Copy accounts, then try everything on staging.
3. Copy accounts again and merge to `main`. The old version still works on the same database, so going back is possible.
4. A few days later: switch off Supabase sign-ups and remove what only the old version used. After this there is no going back.

Each step on the live database, and the merge, needs a yes first.

## Needed

- The database password. It can't be viewed, only reset. The site itself doesn't use it, but another tool might.
- A Supabase secret key, for storage.
- A Resend account with `paulsketches.dartcloud.tech` verified through DNS records in Cloudflare.
