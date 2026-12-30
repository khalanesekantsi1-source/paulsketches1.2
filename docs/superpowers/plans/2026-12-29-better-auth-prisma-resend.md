# Better Auth, Resend and Prisma Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace Supabase Auth with Better Auth and emailed codes, send all email through Resend, and manage the database with Prisma, without anyone losing their account.

**Architecture:** Signed-in work moves from browser-to-database calls to server actions. Each action finds the viewer, then calls a plain function in `lib/` that checks permission and uses Prisma. Public pages and anonymous counting keep using Supabase's public key under row rules. Every database change before the final clean-up also works with the old version, because both sites share one database.

**Tech Stack:** Next.js 16.5, Better Auth 1.7, Prisma 7 with `@prisma/adapter-pg`, Resend, Supabase (Postgres, Storage, Realtime), Vitest 5.

**Spec:** `docs/superpowers/specs/2026-12-29-better-auth-prisma-resend-design.md`

## Global Constraints

- **Ask the user before anything that touches the live database, the server, DNS or `main`.** Pushing `staging` deploys it.
- Use pnpm. Pin `prisma`, `@prisma/client` and `@prisma/adapter-pg` to `^7.10.1`; plain `prisma` installs 8, which Better Auth doesn't support.
- Read the matching guide in `node_modules/next/dist/docs/` before writing Next code.
- Run the dev server on port 3210. Never point it, or a test, at the live database.
- Secrets never go in the repo, the image, a `NEXT_PUBLIC_` name or the chat. Ask with `request_secret`.
- `pnpm build` and `/health` must work with none of the new secrets set, so `db()`, `auth()` and the storage client are created on first use.
- Codes: 6 digits, 600 seconds, 3 tries, stored hashed, resend after 60 seconds. Passwords: at least 8 characters. Sessions: 30 days.
- Sender: `Paulssketches <accounts@paulsketches.dartcloud.tech>`. Text says "enquiry", not "inquiry".
- Work on a feature branch (name it with the branch-naming skill). Between Tasks 5 and 10 the studio and admin don't fully work, so nothing is pushed to `staging` before Task 12.

## Review Focus

1. **Signing up twice before confirming** (closed the tab, came back): a fresh code arrives, not silence. Test in Task 4.
2. **Better Auth's tables read with Supabase's public key**: refused. Test in Task 3.
3. **An upload path in someone else's folder**, sent by hand to the server: refused, and that file isn't deleted. Test in Task 7.
4. **The account database is down**: visitors without a session cookie see every public page as usual. Test in Task 6.
5. **Resend refuses or times out** (100 a day on the free plan): the enquiry is still saved and the visitor sees success. Test in Task 10.

## Files

| File | Job |
|---|---|
| `prisma/schema.prisma`, `prisma/migrations/`, `prisma.config.ts` | schema and migrations |
| `prisma/copy-accounts.sql` | copies Supabase accounts; safe to run again |
| `supabase/config.toml` | local Supabase, for development and tests |
| `lib/db.ts` | `db()`, the Prisma client |
| `lib/result.ts` | `Result<T>`, what every action answers |
| `lib/email/messages.ts`, `lib/email/send.ts` | what emails say; sending them |
| `lib/auth/auth.ts`, `client.ts`, `passwords.ts`, `viewer.ts` | Better Auth; browser client; old and new hashes; who is asking |
| `lib/storage.ts` | upload addresses, removal, private pictures |
| `lib/studio.ts`, `lib/posts.ts`, `lib/moderation.ts`, `lib/enquiries.ts` | the rules, each taking a `Viewer` |
| `app/actions/*.ts` | thin server actions over those |
| `*.db.test.ts` | tests that need the local database (`pnpm test:db`) |

---

### Task 1: Prisma on a local copy of the database

**Files:** Create `supabase/config.toml`, `prisma.config.ts`, `prisma/schema.prisma`, `prisma/migrations/0_baseline/migration.sql`, `lib/db.ts`, `lib/db.db.test.ts`, `vitest.db.config.mts`. Modify `package.json`, `.gitignore`, `eslint.config.mjs`, `vitest.config.mts`, `.env.example`, `.github/workflows/deploy.yml`. Delete `supabase/migrations/`.

**Interfaces — Produces:** `db(): PrismaClient`; models named as the tables (`profiles`, `artworks`, `inquiries`, `community_posts`, `art_views`, `art_searches`, `site_visits`, `artwork_engagement_events`, and the older tables) with snake_case fields.

- [ ] **Step 1:** Get the user's yes and the live database password (`request_secret`, `delivery: "file"`). First ask whether the owner has it; reset it only if not.
- [ ] **Step 2:** Back up the live database, structure and rows of `public` and `auth`, to a folder outside the repo. Dump the structure of `public`, the policies on `storage.objects`, and the rows of `storage.buckets`, with `supabase db dump`. This only reads.
- [ ] **Step 3:** Write the baseline from that dump. Take out `create schema public`, lines starting with `\`, and `set_config('search_path', …)`, which break Prisma's own bookkeeping. Append the buckets, the storage policies and the `supabase_realtime` line for `artworks`.
- [ ] **Step 4:** Install the packages. Set up local Supabase with `[db.migrations] enabled = false`. Prisma's client goes to `lib/generated/prisma`, ignored by git and ESLint. Check the installed CLI for the config file's name; 7.10 may expect `prisma7.config.ts`. The config reads `MIGRATE_DATABASE_URL`; the site reads `DATABASE_URL`.

Scripts:

```json
"dev": "prisma generate && next dev",
"build": "prisma generate && next build",
"test": "prisma generate && vitest run",
"test:db": "prisma generate && vitest run --config vitest.db.config.mts",
"db:start": "supabase start",
"db:plan": "prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --script",
"db:migrate": "prisma migrate deploy"
```

`migrate dev` isn't used: its scratch database has no `auth` or `storage` schema.

- [ ] **Step 5:** Write the failing test. `vitest.db.config.mts` includes only `*.db.test.ts`, runs files one at a time, and refuses to start unless `DATABASE_URL` is on `127.0.0.1` or `localhost`. The normal config excludes those files.

```ts
test("reads the gallery's tables", async () => {
  expect(await db().artworks.count()).toBeGreaterThanOrEqual(0);
});
```

- [ ] **Step 6:** Run `pnpm test:db`. Expected: fails, `db` doesn't exist.
- [ ] **Step 7:** Run `pnpm db:migrate` locally, fill the schema with `prisma db pull`, give relations readable names, and write `lib/db.ts` (one client per process, throws a clear error without `DATABASE_URL`). If the pull refuses the link to `auth.users`, drop that link locally first; Task 3 drops it for good.
- [ ] **Step 8:** Run `pnpm test:db`, `pnpm test`, `pnpm build`. Expected: all pass, the build with no `DATABASE_URL`. `pnpm db:plan` prints no changes apart from that link.
- [ ] **Step 9:** In the workflow's `test` job, start local Supabase without Studio, analytics, mail and edge functions, then run `pnpm db:migrate` and `pnpm test:db`. Commit.

### Task 2: Emails

**Files:** Create `lib/email/messages.ts`, `lib/email/send.ts`, `lib/email/messages.test.ts`, `lib/email/send.test.ts`.

**Interfaces — Produces:**

```ts
type Message = { subject: string; text: string; html: string };
codeMessage(purpose: "confirm" | "reset", code: string): Message
existingAccountMessage(signInUrl: string): Message
enquiryMessage(e: { from: string; email: string; about: string | null; text: string; studioUrl: string }): Message
sendEmail(to: string | string[], message: Message, replyTo?: string): Promise<boolean>  // never throws
```

- [ ] **Step 1:** Write the failing tests.

```ts
expect(codeMessage("confirm", "042917").subject).toBe("042917 is your Paulssketches code");
expect(codeMessage("reset", "042917").text).toContain("10 minutes");
expect(enquiryMessage({ ...e, text: "<img src=x>" }).html).not.toContain("<img");
expect(enquiryMessage({ ...e, from: "Ana\r\nBcc: x@y.z" }).subject).not.toMatch(/[\r\n]/);
// Resend answers { data, error } and doesn't throw for a refusal.
expect(await sendEmail("a@b.c", m)).toBe(false); // mocked { data: null, error: { message: "daily limit" } }
expect(await sendEmail("a@b.c", m)).toBe(false); // mocked to reject
```

- [ ] **Step 2:** Run `pnpm test lib/email`. Expected: fails.
- [ ] **Step 3:** Implement. Without `RESEND_API_KEY`: in development, print the text and return `true`; in production, log an error and return `false`. Never log a code in production. Plain layout in the site's paper colours, no images.
- [ ] **Step 4:** Run again. Expected: passes. Commit.

### Task 3: Account tables and copying accounts

**Files:** Create `prisma/migrations/1_accounts/migration.sql`, `prisma/copy-accounts.sql`, `lib/auth/accounts.db.test.ts`. Modify `prisma/schema.prisma`.

**Interfaces — Produces:** models `user`, `session`, `account`, `verification` in schema `accounts`, UUID ids, `@map`ped to snake_case columns; database user `site`.

- [ ] **Step 1:** Write the failing tests. Put a user in local `auth.users` with a bcrypt password, run the copy script, then:

```ts
expect(copied.id).toBe(supabaseId);
expect(copied.emailVerified).toBe(true);           // and false for one without email_confirmed_at
expect(account.providerId).toBe("credential");
expect(account.password).toBe(encryptedPassword);
await runCopy();                                    // again: no error, nothing doubled, a changed password isn't overwritten
expect((await anon.schema("accounts").from("user").select("*")).error).not.toBeNull();
expect((await anon.from("_prisma_migrations").select("*")).data ?? []).toEqual([]);
```

- [ ] **Step 2:** Run `pnpm test:db`. Expected: fails.
- [ ] **Step 3:** Write the models from Better Auth's generated schema (`auth generate`), with `schemas = ["public", "accounts"]`. The migration:
  - creates schema `accounts` and its tables, row security on, no policies, nothing granted to `anon` or `authenticated`
  - drops the link from `profiles.id` to `auth.users`, so new accounts can have profiles; the trigger that makes profiles for Supabase sign-ups stays, because the live version needs it
  - turns on row security for `_prisma_migrations`, if that table exists
  - creates `site` if missing, `nologin bypassrls`, with row access to `public` and `accounts` and use of their functions, now and for later tables; its password is set by hand in Task 12
- [ ] **Step 4:** Write `copy-accounts.sql`: insert from `auth.users` where there's an email and no `deleted_at` or active ban, lower-cased email, name from the profile. Skip ids and emails already there, but turn `email_verified` on if Supabase has confirmed it since. End with a query listing any account that was skipped.
- [ ] **Step 5:** Run `pnpm test:db`. Expected: passes, and `pnpm db:plan` prints no changes. Commit.

### Task 4: Better Auth

**Files:** Create `lib/auth/passwords.ts`, `lib/auth/auth.ts`, `lib/auth/client.ts`, `app/api/auth/[...all]/route.ts`, `lib/auth/passwords.test.ts`, `lib/auth/auth.db.test.ts`.

**Interfaces — Consumes:** `db()`, `sendEmail`, `codeMessage`, `existingAccountMessage`. **Produces:** `auth()`, the Better Auth server; `authClient` with `emailOtp`; `hashPassword(password)`; `verifyPassword({ hash, password })`.

- [ ] **Step 1:** Write the failing tests, with `sendEmail` mocked so they can read the code.

```ts
expect(await verifyPassword({ hash: bcryptHash, password: "right one" })).toBe(true);
expect(await verifyPassword({ hash: await hashPassword("right one"), password: "wrong" })).toBe(false);

test("a copied artist signs in with the old password");
test("signing up sends a 6-digit code, makes an unapproved artist profile with the same id, and gives no session");
test("the right code confirms the address and signs in");
test("the third wrong code uses the code up, so the right one is refused");
test("signing in before confirming is refused and sends a code");
test("signing up again before confirming sends a new code");
test("signing up with a confirmed address answers like a new one, and emails existingAccountMessage");
test("a reset code sets the new password and ends other sessions");
test("the stored code isn't the code itself");
```

- [ ] **Step 2:** Run both test commands. Expected: fail.
- [ ] **Step 3:** Implement. `verifyPassword` uses `bcryptjs` for hashes starting `$2`, otherwise Better Auth's own. Settings:

```ts
baseURL: process.env.BETTER_AUTH_URL || process.env.SITE_URL,
emailAndPassword: { enabled: true, requireEmailVerification: true, minPasswordLength: 8, revokeSessionsOnPasswordReset: true,
  password: { hash: hashPassword, verify: verifyPassword }, onExistingUserSignUp },
emailVerification: { sendOnSignUp: true, sendOnSignIn: true, autoSignInAfterVerification: true },
session: { expiresIn: 60 * 60 * 24 * 30 },
advanced: { database: { generateId: "uuid" }, ipAddress: { ipAddressHeaders: ["cf-connecting-ip"] } },
rateLimit: { customRules: { "/email-otp/*": { window: 60, max: 5 }, "/sign-up/email": { window: 60, max: 5 } } },
plugins: [emailOTP({ otpLength: 6, expiresIn: 600, allowedAttempts: 3, storeOTP: "hashed", overrideDefaultEmailVerification: true, sendVerificationOTP }), nextCookies()],
```

  Check each name against the installed types. `databaseHooks.user.create.after` makes the profile. `onExistingUserSignUp` sends a code if the address isn't confirmed, otherwise the message. Emails aren't awaited, so timing doesn't reveal who has an account. The route passes requests to `auth().handler`.
- [ ] **Step 4:** Run again, then `pnpm build` without secrets. Expected: passes. Commit.

### Task 5: The sign-in page

**Files:** Modify `app/(site)/sign-in/page.tsx`. Create `lib/auth/steps.ts`, `lib/auth/steps.test.ts`. Delete `app/auth/callback/route.ts`.

**Interfaces — Consumes:** `authClient`. **Produces:** `type Step = "signin" | "signup" | "confirm" | "forgot" | "reset"`; `authMessage(error: { code?: string; status?: number }): string`; `cleanCode(typed: string): string`.

- [ ] **Step 1:** Write the failing tests.

```ts
expect(cleanCode(" 042 917\n")).toBe("042917");
expect(authMessage({ code: "INVALID_EMAIL_OR_PASSWORD" })).toBe("That email and password don’t match. Try again, or reset your password.");
expect(authMessage({ code: "INVALID_OTP" })).toBe("That code isn’t right. Check the latest email from us.");
expect(authMessage({ code: "OTP_EXPIRED" })).toBe("That code has expired. Send a new one.");
expect(authMessage({ code: "TOO_MANY_ATTEMPTS" })).toBe("That code was tried too many times. Send a new one.");
expect(authMessage({ status: 429 })).toBe("Too many tries. Wait a minute, then try again.");
expect(authMessage({})).toBe("Something went wrong. Please try again.");
```

- [ ] **Step 2:** Run them. Expected: fail.
- [ ] **Step 3:** Implement. Keep the layout and tabs. Sign-up leads to `confirm`; `EMAIL_NOT_VERIFIED` on sign-in does too. The code is one field: `inputMode="numeric"`, `autoComplete="one-time-code"`, label "6-digit code", with "We sent a code to {email}. It works for 10 minutes." "Send a new code" is off for 60 seconds, counting down. "Use a different email" goes back with what was typed kept. "Forgot password?" sits under the sign-in password. `reset` asks for the code and new password, then signs in. Focus moves to the first field of each step, and errors are announced. Success goes to `/studio`.
- [ ] **Step 4:** Run the tests. Then, against local Supabase on port 3210, sign up, confirm, sign out, sign in and reset, reading codes from the console. Commit.

### Task 6: Who is asking

**Files:** Create `lib/result.ts`, `lib/auth/viewer.ts`, `lib/auth/viewer.db.test.ts`, `app/api/viewer/route.ts`. Modify `lib/admin/session.ts`, `components/site/site-header.tsx`, `components/admin/admin-sidebar.tsx`, `components/gallery/use-view-counts.ts`, `components/site/audience.tsx`, `next.config.ts`. Delete `lib/supabase/is-administrator.ts`, `proxy.ts`.

**Interfaces — Produces:**

```ts
type Result<T = null> = { ok: true; data: T } | { ok: false; error: string };
type Viewer = { id: string; email: string; name: string; role: "artist" | "admin"; approved: boolean };
getViewer(): Promise<Viewer | null>           // cached per request
canSubmit(viewer: Viewer): boolean            // approved, or an administrator
requireAdmin(): Promise<Viewer>               // redirects everyone else, as today
GET /api/viewer -> { id: string | null; isAdmin: boolean }, "Cache-Control: private, no-store"
```

- [ ] **Step 1:** Write the failing tests: no cookie answers `null` without calling `db()` or `auth()`; a made-up cookie answers `null`; a signed-in administrator answers role `admin`; a user whose profile is missing answers `{ role: "artist", approved: false }`. For the header, `getIsAdmin()` answers `false` when `getViewer` throws.
- [ ] **Step 2:** Run. Expected: fail.
- [ ] **Step 3:** Implement. `getViewer` checks `getSessionCookie` first. `loadQueue` uses Prisma counts. The two counters fetch `/api/viewer`; if that fails they count nothing, as today. Sign-out uses `authClient.signOut()`. Add `experimental.serverActions.allowedOrigins: [new URL(SITE_URL).host]`, because staging's Worker changes the host.
- [ ] **Step 4:** Run. Expected: passes. Commit.

### Task 7: Uploads and the studio

**Files:** Create `lib/storage.ts`, `lib/studio.ts`, `app/actions/studio.ts`, `lib/upload.ts`, `lib/studio.db.test.ts`. Modify `app/(site)/studio/page.tsx`, `app/(site)/studio/studio-client.tsx`.

**Interfaces — Produces:**

```ts
// lib/storage.ts, server only, uses SUPABASE_SECRET_KEY
type Upload = { path: string; token: string };
approveUpload(viewer: Viewer, file: { type: string; size: number }, folder: "" | "community/"): Promise<Result<Upload>>
ownsPath(viewer: Viewer, path: string): boolean       // starts with `${viewer.id}/`, no ".."
removePictures(paths: string[]): Promise<boolean>
openReference(path: string): Promise<string | null>   // 300 seconds, only under "incoming/"
// lib/upload.ts, browser
sendFile(upload: Upload, file: File): Promise<boolean>
// lib/studio.ts
saveProfile(viewer: Viewer, input: ProfileInput): Promise<Result>
submitArtwork(viewer: Viewer, input: ArtworkInput): Promise<Result<StudioArtwork>>
setArtworkStatus(viewer: Viewer, id: string, status: string): Promise<Result>
deleteArtwork(viewer: Viewer, id: string): Promise<Result<{ picturesRemoved: boolean }>>
hideArtwork(viewer: Viewer, id: string): Promise<Result>
```

  `ProfileInput` and `ArtworkInput` hold the fields the two forms send today. `StudioArtwork` is the client's current `Artwork` type.

- [ ] **Step 1:** Write the failing tests, with `lib/storage.ts`'s network calls mocked.

```ts
test("saveProfile ignores role and approved sent by hand");
test("an unapproved artist can't get an upload address or submit");
test("submitArtwork always saves published false, room 0, no slot, and the viewer as artist");
test("submitArtwork refuses a path in another artist's folder and doesn't remove that file");
test("submitArtwork removes the picture when the row can't be saved");
test("setArtworkStatus refuses someone else's piece and a status outside the four");
test("an administrator may change and delete anyone's piece");
test("hideArtwork refuses the artist and works for an administrator");
test("approveUpload refuses image/svg+xml and 12 MB + 1 byte");
```

- [ ] **Step 2:** Run. Expected: fail.
- [ ] **Step 3:** Implement. Inputs are checked again on the server with the limits the forms and tables use now. Database errors are logged, and the person sees a plain sentence. Every function in `app/actions/studio.ts` calls `getViewer()` and answers "Please sign in again." without one. The studio page reads with Prisma, turns dates into ISO strings and decimals into numbers, and gives recent searches to administrators only, as the rules did.
- [ ] **Step 4:** Run. Expected: passes. Upload, change, hide and delete a piece locally. Commit.

### Task 8: Community posts

**Files:** Create `lib/posts.ts`, `app/actions/posts.ts`, `lib/posts.db.test.ts`. Modify `app/(site)/community/page.tsx`, `components/site/community-posts.tsx`, `lib/community.ts` (drop `POST_FIELDS`), `lib/community.test.ts`.

**Interfaces — Consumes:** `approveUpload`, `ownsPath`, `sendFile`. **Produces:** `loadPosts(viewer: Viewer | null): Promise<Post[]>`; `submitPost(viewer: Viewer, input: { body: string; path: string | null }): Promise<Result>`.

- [ ] **Step 1:** Write the failing tests: visitors see approved posts by approved artists **and administrators**, newest first, at most 30; authors also see their own waiting and refused posts, and nobody else's; `submitPost` always saves `pending`, trims, refuses an empty body, more than 3000 characters, an unapproved artist and another person's path.
- [ ] **Step 2:** Run. Expected: fail.
- [ ] **Step 3:** Implement. This also finishes the to-do item "Show the gallery's own posts". Without `DATABASE_URL`, or if the query fails, the page shows no posts instead of an error.
- [ ] **Step 4:** Run. Expected: passes. Commit.

### Task 9: The admin pages

**Files:** Create `lib/moderation.ts`, `app/actions/admin.ts`, `lib/moderation.db.test.ts`. Modify the pages in `app/(admin)/admin/`, `lib/admin/load-audience.ts`, `components/admin/use-save.ts`, `artists-view.tsx`, `artworks-view.tsx`, `enquiries-view.tsx`, `posts-view.tsx`, `components/site/inquiry-details.tsx`. Delete `lib/admin/rows.ts`, `lib/admin/rows.test.ts`.

**Interfaces — Produces:**

```ts
approveArtist(viewer: Viewer, id: string, approved: boolean): Promise<Result>
publishArtwork(viewer: Viewer, input: { id: string; room: number; credit: string; profileId: string | null }): Promise<Result>
takeDownArtwork(viewer: Viewer, id: string): Promise<Result>
moveEnquiry(viewer: Viewer, id: string, state: string): Promise<Result>
reviewPost(viewer: Viewer, input: { id: string; from: string; status: string; note: string | null }): Promise<Result>
openPicture(viewer: Viewer, path: string): Promise<Result<string>>
// use-save.ts: ask becomes () => Promise<Result<unknown>>
```

- [ ] **Step 1:** Write the failing tests: each function refuses an approved artist who isn't an administrator, and changes nothing; `publishArtwork` takes the first free frame, two at once get different frames, and a 14th corridor piece answers "That destination has no free frames. Choose another room or the corridor."; `reviewPost` refuses when the post is no longer in `from`, and records the reviewer from `viewer`, not the input; `openPicture` refuses a path outside `incoming/`.
- [ ] **Step 2:** Run. Expected: fail.
- [ ] **Step 3:** Implement. `publishArtwork` keeps using the database's `admin_publish_artwork`, which holds the locking. In one transaction, first tell the database who is asking, for that transaction only:

```ts
await tx.$executeRaw`select set_config('request.jwt.claims', ${JSON.stringify({ sub: viewer.id })}, true)`;
```

  Pass on only that function's own messages. `loadAudience` keeps its answer's shape and its limit of 20,000 rows, with `isCut` set beyond that.
- [ ] **Step 4:** Run both test commands. Expected: pass, including the existing analytics tests. Click through each admin page locally. Commit.

### Task 10: Enquiries, and the end of Supabase sign-in in the code

**Files:** Create `lib/enquiries.ts`, `app/actions/enquiries.ts`, `lib/enquiries.db.test.ts`, `lib/limit.ts`, `lib/limit.test.ts`. Modify `components/site/inquiry-form.tsx`, `components/site/commission-form.tsx`, their callers, `lib/supabase/client.ts`, `lib/supabase/server.ts`, `package.json`.

**Interfaces — Produces:** `sendEnquiry(input: EnquiryInput): Promise<Result>`, where `EnquiryInput` is `{ kind: "artwork"; artworkId; name; email; message; wantsToBuy }` or `{ kind: "commission"; name; email; message; artForm; size; neededBy; files }`; `limiter(most: number, windowMs: number): (key: string) => boolean`.

- [ ] **Step 1:** Write the failing tests.

```ts
test("the artist comes from the artwork, not from the visitor");
test("an unpublished piece, or one by an unapproved artist, is refused");
test("the artist is emailed, with the visitor's address to reply to");
test("a commission is emailed to every administrator");
test("NOTICES_TO replaces every recipient");
test("the enquiry is saved and answers ok when sendEmail answers false");
test("files outside incoming/ are refused");
```

- [ ] **Step 2:** Run. Expected: fail.
- [ ] **Step 3:** Implement. The action allows 5 enquiries in 10 minutes from one `cf-connecting-ip`, then answers "You’ve sent several enquiries. Please wait a few minutes." Visitors still upload commission pictures straight to `references`. Email isn't awaited.
- [ ] **Step 4:** Make both Supabase clients plain public ones from `@supabase/supabase-js`, with `persistSession: false` and `autoRefreshToken: false`, and one shared copy per browser. `lib/supabase/server.ts` stays `async` and calls `await connection()` first; without it, Next would freeze the gallery and sitemap at build time. Remove `@supabase/ssr`.
- [ ] **Step 5:** Check `rg "db\.auth|supabase\.auth|@supabase/ssr" app components lib` finds nothing, and `pnpm build` lists `/gallery`, `/discover`, `/artists` and `/sitemap.xml` as dynamic. Run all tests and lint. Commit.

### Task 11: Privacy page and guides

**Files:** Modify `app/(site)/privacy/page.tsx`, `README.md`, `docs/to-do.md`, `.env.example`.

- [ ] **Step 1:** On the privacy page, say that Resend delivers our emails and sees the address and contents, and update the date.
- [ ] **Step 2:** In the README, cover local setup, each variable, how to change the database (`db:plan`, a migration folder, `db:migrate`), who may do what, and making an administrator. Remove finished to-do items. Commit.

### Task 12: Staging

**Files:** Modify `deploy/compose.yaml`, `deploy/deploy.sh`, `README.md`.

- [ ] **Step 1:** Give each site its own settings file on the server, `main.env` and `staging.env`, readable by root only: `DATABASE_URL`, `BETTER_AUTH_SECRET` (different for each), `SUPABASE_SECRET_KEY`, `RESEND_API_KEY`, and `NOTICES_TO` on staging only. `DATABASE_URL` uses the `site` user through Supabase's session pooler, with a pool of at most 4, because the database allows 15 in all.
- [ ] **Step 2:** Build the image locally and run it with no secrets. Expected: `/health` answers, and so do the public pages. Run it again with local secrets and sign in.
- [ ] **Step 3:** With the user: add the domain in Resend, put its DNS records in Cloudflare, and make the Resend and Supabase keys.
- [ ] **Step 4:** Ask for a yes. Then on the live database: check the backup from Task 1 is still current or make a new one, mark `0_baseline` as applied, run `pnpm db:migrate`, set the `site` password, and run `copy-accounts.sql`. Check that the copied count matches `auth.users`, nothing was skipped by surprise, and the public key can't read `accounts`. **Check that sign-in and sign-up still work on the live site.**
- [ ] **Step 5:** Copy `compose.yaml` and the settings files to the server without touching anything else there. Ask for a yes, then merge the branch into `staging` and push.
- [ ] **Step 6:** On staging, with the user: sign in with an existing password, sign up with a real inbox, reset a password, upload and delete a piece, post, publish and take down, and send an enquiry. Check the live gallery still updates by itself.

### Task 13: The live site

- [ ] **Step 1:** Ask for a yes. Run `copy-accounts.sql` again, then merge `staging` into `main` and push. Once the new version is up, run it once more, for anyone who signed up in between.
- [ ] **Step 2:** Repeat the short checks: existing sign-in, new sign-up, the public pages, one enquiry. Watch the server's log.
- [ ] **Step 3:** If it goes wrong, start `paulssketches:main-previous` (README, "Deploying"). The old version still works with this database. Accounts made in between stay in Better Auth and work again once it's back.

### Task 14: Clean-up, after a few quiet days

**Files:** Create `prisma/migrations/3_retire_supabase_auth/migration.sql`. Modify `prisma/schema.prisma`, `docs/to-do.md`.

- [ ] **Step 1:** Ask for a yes, since going back isn't possible after this. Run `copy-accounts.sql` one last time and switch off sign-ups **and email sign-in** in Supabase, because an old password would otherwise still open Supabase's own API.
- [ ] **Step 2:** The migration drops the `on_auth_user_created` trigger, links `profiles.id` to `accounts.user` with delete cascade, and takes away `authenticated`'s and `anon`'s right to change `profiles`, `artworks`, `community_posts` and `inquiries`, their right to read `inquiries`, and the storage rules for signed-in people and administrators. Visitors keep adding views, visits, searches and `references` pictures, which the public pages use.
- [ ] **Step 3:** Test it locally: a leftover Supabase session can't change a profile, the public key can't add an enquiry directly, and the public key can still read published work. Then apply it to the live database and repeat the short checks.
- [ ] **Step 4:** Show the user what is in the older tables (`artists`, `artist_private`) and ask whether to delete them. Commit.
