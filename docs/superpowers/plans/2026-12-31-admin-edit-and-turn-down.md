# Admin Editing and Turning Down Implementation Plan

> **Changed when `main` was merged in (2026-12-31):** the columns are `profiles.rejected_at` and `profiles.rejection_reason`, which the live database already had, not `turned_down_at` and `review_note`. The triggers are in `prisma/migrations/4_turned_down`.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Administrators can correct pieces that are on show, and turn down artists and pieces with a reason the person can read.

**Architecture:** The rules go in `lib/moderation.ts` and `lib/studio.ts`, each taking a `Viewer`, and are called by thin server actions. A migration adds two columns to `profiles` and a trigger that clears notes as soon as something becomes public. The admin pages get a shared "turn down" dialog and an editing panel.

**Tech Stack:** Next.js 16.5, React 19, Prisma 7 on Supabase Postgres, Resend, Base UI components, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-31-admin-edit-and-turn-down-design.md`

## Global Constraints

- Use pnpm. Read the matching guide in `node_modules/next/dist/docs/` before changing Next.js code.
- `pnpm test:db` needs Docker and `pnpm db:start`. It only ever touches the local database.
- Never run a migration on the live database in this plan. Kamohelo has to agree first.
- The version that is live now must keep working after the migration.
- A reason is required and at most 500 characters. Refusals: "Say why, so the artist knows." and "Keep your note under 500 characters."
- Anyone but an administrator gets "Only a gallery administrator can do this."
- Picture, room, slot and slug never change when a piece is edited.
- Emails go to `NOTICES_TO` when it is set. With `STAGING` set and no `NOTICES_TO`, nobody is emailed.
- Copy uses curly quotes and plain words, like the rest of the site.

## Review Focus

1. The live version, which knows nothing of notes, approves someone who was turned down: their note must not become public. (Task 1)
2. A piece is linked to an artist whose approval was withdrawn: fixing its title must work, and must keep the link. (Task 3)
3. An artist marks a piece as sold while an administrator has the panel open: saving a new title keeps it sold. (Task 3)
4. Two administrators decide at once: the second gets "Nothing was changed", and only one email goes out. (Task 2)
5. A title or note with HTML or a line break in it: the email shows it as text, with one subject line. (Task 2)

---

### Task 1: Remember what was turned down

**Files:**
- Create: `prisma/migrations/3_turned_down/migration.sql`
- Modify: `prisma/schema.prisma`, `lib/admin/session.ts`
- Test: `lib/moderation.db.test.ts`, `lib/auth/viewer.db.test.ts`

**Interfaces:**
- Produces: `profiles.turned_down_at: DateTime?` and `profiles.review_note: String?`. A person is turned down when `turned_down_at` is set. A piece is turned down when it is unpublished and `moderation_status` is `"rejected"`.

- [ ] **Step 1: Write the failing tests**

```ts
test("a note is gone as soon as its artist or piece is public", async () => {
  await db().profiles.update({ where: { id: waiting.id }, data: { turned_down_at: new Date(), review_note: "Too short" } });
  await sql("update public.profiles set approved = true where id = $1", [waiting.id]); // as the older version does it
  expect(await db().profiles.findUnique({ where: { id: waiting.id } })).toMatchObject({ approved: true, turned_down_at: null, review_note: null });
  const { id } = await piece({ moderation_status: "rejected", review_note: "Too dark" });
  await publishArtwork(admin, placing(id));
  expect(await db().artworks.findUnique({ where: { id } })).toMatchObject({ published: true, moderation_status: "approved", review_note: null });
  await takeDownArtwork(admin, id);
  expect(await db().artworks.findUnique({ where: { id } })).toMatchObject({ published: false, moderation_status: "approved" });
});
```

In `viewer.db.test.ts`, add one turned-down person and one turned-down piece to the `loadQueue` test. Its expected counts stay `{ artworks: 1, artists: 1, posts: 1, enquiries: 1 }`.

- [ ] **Step 2: Start the database and see them fail.** Run: `pnpm db:start`, then `pnpm test:db`. Expected: FAIL, unknown field `turned_down_at`.
- [ ] **Step 3: Add the columns** to `profiles` in `schema.prisma` (`turned_down_at DateTime? @db.Timestamptz(6)`, `review_note String?`). Make the migration with `pnpm db:plan`, then add by hand:

```sql
alter table public.profiles add constraint profiles_review_note_length check (char_length(review_note) <= 500);

-- What is public can be read by anyone, so a note to its artist can't stay on it.
create function public.clear_profile_review() returns trigger language plpgsql set search_path to '' as $$
begin
  new.turned_down_at := null;
  new.review_note := null;
  return new;
end;
$$;
create trigger clear_profile_review before insert or update on public.profiles
  for each row when (new.approved) execute function public.clear_profile_review();

create function public.clear_artwork_review() returns trigger language plpgsql set search_path to '' as $$
begin
  new.moderation_status := 'approved';
  new.review_note := null;
  return new;
end;
$$;
create trigger clear_artwork_review before insert or update on public.artworks
  for each row when (new.published) execute function public.clear_artwork_review();
```

- [ ] **Step 4: Count only what waits.** In `loadQueue`, artworks: `{ published: false, moderation_status: { not: "rejected" } }`; artists: also `turned_down_at: null`.
- [ ] **Step 5:** Run `pnpm db:migrate`, `pnpm db:plan` (expected: an empty migration) and `pnpm test:db` (expected: PASS).
- [ ] **Step 6: Commit** "Remember who and what was turned down, and never in public"

---

### Task 2: Turn down, tell the person, and ask again

**Files:**
- Create: `lib/email/notify.ts`
- Modify: `lib/email/messages.ts`, `lib/enquiries.ts`, `lib/moderation.ts`, `lib/studio.ts`, `app/actions/admin.ts`, `app/actions/studio.ts`
- Test: `lib/email/messages.test.ts`, `lib/moderation.db.test.ts`, `lib/studio.db.test.ts`

**Interfaces:**
- Consumes: Task 1's columns.
- Produces, with server actions of the same names without `viewer`:
  - `notify(ids: string[], message: Message, replyTo?: string): Promise<void>` in `lib/email/notify.ts`. Never throws.
  - `turnedDownMessage(notice: { title: string | null; note: string; studioUrl: string }): Message`. `title` is `null` for a person.
  - `turnDownArtist(viewer: Viewer, id: string, note: string): Promise<Result>` and `turnDownArtwork(viewer: Viewer, id: string, note: string): Promise<Result>`
  - `askAgain(viewer: Viewer): Promise<Result>` in `lib/studio.ts`
  - `loadStudio` also returns `turnedDown: string | null` (the reason, only while turned down), and each artwork has `moderation_status` and `review_note`.

- [ ] **Step 1: Write the failing tests**

```ts
// messages.test.ts
test("a refusal carries the reason and the way back", () => {
  const person = turnedDownMessage({ title: null, note: "Tell us more.", studioUrl: "https://example.com/studio" });
  expect(person.subject).toBe("About your Paulssketches profile");
  for (const part of ["Tell us more.", "ask again", "https://example.com/studio"]) expect(person.text).toContain(part);
  const work = turnedDownMessage({ title: "Blue\nhills", note: "<b>Too dark</b>", studioUrl: "https://example.com/studio" });
  expect(work.subject).toBe("About “Blue hills”");
  expect(work.html).toContain("&lt;b&gt;Too dark");
  expect(work.text).not.toContain("ask again");
});

// moderation.db.test.ts, with sendEmail mocked as in enquiries.db.test.ts
test("turning a person down keeps the reason and emails them once", async () => {
  const answers = await Promise.all([turnDownArtist(admin, waiting.id, " Tell us more. "), turnDownArtist(admin, waiting.id, "No")]);
  expect(answers.filter((answer) => answer.ok)).toHaveLength(1);
  expect(await db().profiles.findUnique({ where: { id: waiting.id } })).toMatchObject({ approved: false, turned_down_at: expect.any(Date), review_note: expect.any(String) });
  await vi.waitFor(() => expect(sendEmail).toHaveBeenCalledTimes(1));
  expect(sendEmail.mock.calls[0][0]).toEqual([waiting.email]);
});
test("turning a piece down keeps the reason, who decided, and emails its artist", async () => {
  const { id } = await piece();
  expect((await turnDownArtwork(admin, id, " Too dark ")).ok).toBe(true);
  expect(await db().artworks.findUnique({ where: { id } })).toMatchObject({ published: false, moderation_status: "rejected", review_note: "Too dark", reviewed_by: admin.id, reviewed_at: expect.any(Date) });
  await vi.waitFor(() => expect(sendEmail.mock.calls[0]?.[0]).toEqual([artist.email]));
});
test("nothing public is turned down, and a reason is needed", async () => {
  const shown = await piece({ published: true, slot: 0 });
  expect((await turnDownArtwork(admin, shown.id, "No")).ok).toBe(false);
  expect((await turnDownArtist(admin, artist.id, "No")).ok).toBe(false);
  for (const note of [" ", "x".repeat(501), null as never]) expect((await turnDownArtist(admin, waiting.id, note)).ok).toBe(false);
  expect(sendEmail).not.toHaveBeenCalled();
});

// studio.db.test.ts
test("someone turned down sees why, and can ask again", async () => {
  expect((await askAgain(waiting)).ok).toBe(false);
  await db().profiles.update({ where: { id: waiting.id }, data: { turned_down_at: new Date(), review_note: "Tell us more." } });
  expect((await loadStudio(waiting)).turnedDown).toBe("Tell us more.");
  expect((await askAgain(waiting)).ok).toBe(true);
  expect((await loadStudio(waiting)).turnedDown).toBeNull();
  expect(await db().profiles.findUnique({ where: { id: waiting.id } })).toMatchObject({ approved: false, review_note: "Tell us more." });
});
```

Also add both new functions to the existing tests "an approved artist can do none of it" and "an id that isn't one changes nothing".

- [ ] **Step 2:** Run `pnpm test` and `pnpm test:db`. Expected: FAIL, the functions don't exist.
- [ ] **Step 3: Move the recipient rules** (`NOTICES_TO`, `STAGING`, looking up addresses, catching errors) from `lib/enquiries.ts` into `notify`, and have enquiries use it. Its tests stay as they are.
- [ ] **Step 4: Write `turnedDownMessage`** with this copy, then the note, then the last line:
  - Person: "The gallery looked at your profile and hasn’t approved it yet. This is why:" … "You can change your profile and ask again in your studio: {studioUrl}"
  - Piece: "The gallery looked at “{title}” and decided not to show it. This is why:" … "You can send in another piece from your studio: {studioUrl}"
- [ ] **Step 5: Write the three functions.** Each is one `updateMany` whose `where` holds the state it expects, so the second of two gets `NOT_CHANGED`: a person has `role: "artist", approved: false, turned_down_at: null`; a piece has `published: false, moderation_status: { not: "rejected" }`. Share the note check with `reviewPost`. Call `void notify(...)` only when a row changed. `askAgain` clears `turned_down_at` and keeps the note; otherwise it refuses with "Nothing was changed. Refresh the page and try again."
- [ ] **Step 6:** Run `pnpm test` and `pnpm test:db`. Expected: PASS.
- [ ] **Step 7: Commit** "Let administrators turn down artists and pieces, and tell them why"

---

### Task 3: Edit a piece that is on show

**Files:**
- Create: `lib/artwork-details.ts`
- Modify: `lib/studio.ts`, `lib/moderation.ts`, `app/actions/admin.ts`
- Test: `lib/moderation.db.test.ts`

**Interfaces:**
- Produces:
  - `type ArtworkDetails = { title: string; artist_credit: string; category: string; medium: string; description: string; width_cm: number | null; height_cm: number | null; price_amount: number | null }`
  - `readDetails(input: ArtworkDetails): Result<ArtworkDetails>`, holding the checks and sentences now in `submitArtwork`. An empty `medium` becomes the category.
  - `type ArtworkEdit = ArtworkDetails & { id: string; profileId: string | null; status: string | null }`, where a `null` status means "leave it".
  - `editArtwork(viewer: Viewer, edit: ArtworkEdit): Promise<Result>`, and its server action.

- [ ] **Step 1: Write the failing tests**

```ts
const edit = (id: string, more: object = {}) => ({
  id, title: " Charcoal hills ", artist_credit: "Lerato M.", category: "Drawing", medium: "", description: "Dawn.", width_cm: 40.5, height_cm: null, price_amount: 900, profileId: null, status: null, ...more,
});
test("editing changes the details, and never the frame, picture or address", async () => {
  const { id } = await piece({ published: true, room: 1, slot: 3 });
  const before = await db().artworks.findUniqueOrThrow({ where: { id } });
  expect(await editArtwork(admin, edit(id, { profileId: artist.id, slug: "x", room: 2, slot: 9, image_path: "b.jpeg", published: false } ))).toEqual({ ok: true, data: null });
  const after = await db().artworks.findUniqueOrThrow({ where: { id } });
  expect(after).toMatchObject({ title: "Charcoal hills", artist_credit: "Lerato M.", medium: "Drawing", description: "Dawn.", credited_profile_id: artist.id, height_cm: null });
  expect([Number(after.width_cm), Number(after.price_amount)]).toEqual([40.5, 900]);
  for (const key of ["slug", "room", "slot", "image_path", "thumb_path", "published", "artist_id"] as const) expect(after[key]).toEqual(before[key]);
});
test("a status is only saved when it was changed", async () => {
  const { id } = await piece({ published: true, slot: 0, status: "sold" });
  await editArtwork(admin, edit(id));
  expect((await db().artworks.findUniqueOrThrow({ where: { id } })).status).toBe("sold");
  await editArtwork(admin, edit(id, { status: "available" }));
  expect((await db().artworks.findUniqueOrThrow({ where: { id } })).status).toBe("available");
});
test("a link to an artist who isn't approved can stay, but not be made", async () => {
  const [linked, free] = [await piece({ published: true, slot: 0, credited_profile_id: waiting.id }), await piece({ published: true, slot: 1 })];
  expect((await editArtwork(admin, edit(linked.id, { profileId: waiting.id }))).ok).toBe(true);
  expect(await editArtwork(admin, edit(free.id, { profileId: waiting.id }))).toEqual({ ok: false, error: "Choose an approved artist profile, or credit by name only." });
});
test("a wrong edit, or one of a piece that isn't on show, changes nothing", async () => {
  const [shown, hidden] = [await piece({ published: true, slot: 0 }), await piece()];
  for (const wrong of [{ title: " " }, { category: "Nonsense" }, { width_cm: 0 }, { price_amount: -1 }, { status: "stolen" }, { profileId: "nonsense" }]) {
    expect((await editArtwork(admin, edit(shown.id, wrong))).ok, JSON.stringify(wrong)).toBe(false);
  }
  expect((await editArtwork(admin, edit(hidden.id))).ok).toBe(false);
  expect(await db().artworks.count({ where: { title: "Hills" } })).toBe(2);
});
```

Also add `editArtwork` to "an approved artist can do none of it" and "an id that isn't one changes nothing".

- [ ] **Step 2:** Run `pnpm test:db`. Expected: FAIL, `editArtwork` doesn't exist.
- [ ] **Step 3:** Move the checks out of `submitArtwork` into `readDetails`, then write `editArtwork`. Name each column in `data`; never spread the input.
- [ ] **Step 4:** Run `pnpm test:db`. Expected: PASS, including the existing `submitArtwork` tests.
- [ ] **Step 5: Commit** "Let administrators correct a piece that is on show"

---

### Task 4: The admin pages

**Files:**
- Create: `components/admin/turn-down.tsx`, `components/admin/edit-artwork.tsx`
- Modify: `components/admin/posts-view.tsx`, `components/admin/artists-view.tsx`, `components/admin/artworks-view.tsx`, `app/(admin)/admin/artists/page.tsx`, `app/(admin)/admin/artworks/page.tsx`

**Interfaces:**
- Consumes: the actions `turnDownArtist(id, note)`, `turnDownArtwork(id, note)` and `editArtwork(edit)`.
- Produces: `<TurnDown open title action isBusy onConfirm={(note: string) => void} onClose />` and `<EditArtwork work artists onClose />`.

- [ ] **Step 1:** Move the note dialog out of `PostsView` into `TurnDown`, unchanged to look at, and use it for posts, artists and pieces.
- [ ] **Step 2: Artists page.** Load `review_note` and `turned_down_at`. Tabs: "To approve", "Approved", "Turned down". A waiting card has "Approve artist" and an outline "Turn down". If it has a note, show "You turned them down before: {note}". A turned-down card shows "Your note: {note}" and "Approve artist". Empty tab: "Nobody turned down" / "People you turn down are kept here, in case you change your mind."
- [ ] **Step 3: Artworks page.** Load the turned-down pieces separately (`published: false, moderation_status: "rejected"`, newest 100) and leave them out of "To place". Tabs: "To place", "On show", "Turned down". Submissions get an outline "Turn down". Turned-down ones keep the publishing form, show "Your note: {note}", and have no "Turn down". Empty tab: "Nothing turned down" / "Pieces you turn down are kept here, in case you change your mind."
- [ ] **Step 4: Editing.** For pieces on show, also load `description`, `width_cm`, `height_cm`, `price_amount` (as numbers) and the linked profile's name. Add "Edit details" above "Take down" in the menu. It opens a `Sheet` with a scrolling form and "Save changes" always in view, using the studio's labels and limits. If the linked artist isn't in the approved list, add them to the options under their own name. If the art form isn't in the list, show "Choose an art form". Send `status: null` unless it was changed. The panel stays open, with everything typed, when saving fails.
- [ ] **Step 5:** Run `pnpm exec tsc --noEmit`, `pnpm lint` and `pnpm build`. Expected: no new errors (the discover page and the install button have older lint errors).
- [ ] **Step 6: Commit** "Add editing and turning down to the admin pages"

---

### Task 5: The artist's studio, and a check of the whole path

**Files:**
- Modify: `app/(site)/studio/studio-client.tsx`, `README.md`

**Interfaces:**
- Consumes: `askAgain()`, `initial.turnedDown`, and `moderation_status` and `review_note` on each artwork.

- [ ] **Step 1: A person who was turned down** sees the badge "Not approved" instead of "Awaiting approval", and in place of the waiting notice: "The gallery hasn’t approved your profile yet." with "From the gallery: {note}", "Change your profile below, then ask again." and a button "Ask again". After it: the toast "You’ve asked again", the waiting badge and the waiting notice.
- [ ] **Step 2: A piece that was turned down** has the badge "Turned down" instead of "Awaiting review", with "From the gallery: {note}" under it. Published pieces never show a note.
- [ ] **Step 3: README.** In "Who may do what", add editing pieces on show and turning down to the administrators' row, and "Ask again after being turned down | the person themselves".
- [ ] **Step 4: Try it** with `pnpm dev --port 3210` and the local database, on a wide and a phone-sized window: turn down a new artist, read the email in the terminal, ask again, approve; send in a piece, turn it down, publish it from "Turned down"; correct its title, and see it on its page at the same address.
- [ ] **Step 5:** Run `pnpm test`, `pnpm test:db` and `pnpm build`. Expected: all pass.
- [ ] **Step 6: Commit** "Show artists why something was turned down, and let them ask again"

## After this plan

Ask Kamohelo before adding the columns to the live database. First check with a read-only query whether any live pieces already have
`moderation_status = 'rejected'`, because they would appear under "Turned down". The migration goes in before the new version is deployed.
