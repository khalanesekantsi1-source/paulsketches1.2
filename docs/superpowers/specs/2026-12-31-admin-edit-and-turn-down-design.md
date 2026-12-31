# Editing published work and turning down requests: design

> **Changed when `main` was merged in (2026-12-31):** the columns are `profiles.rejected_at` and `profiles.rejection_reason`, which the live database already had, not `turned_down_at` and `review_note`. The triggers are in `prisma/migrations/4_turned_down`.

Approved in conversation on 31 December 2026. Lines marked *(call)* were decided while writing this up.

## Why

Administrators can only say yes. A mistake in a published piece ("Carcoal") can't be corrected, and an artist or a piece the
gallery doesn't want stays in the waiting list for good. Community posts can already be turned down with a note.

## Goals

- An administrator can correct the details of a piece that is on show.
- An administrator can turn down a person who asks to be an artist, and a piece someone sends in, with a reason.
- The person learns the reason in their studio and by email.
- A person who was turned down can improve their profile and ask again.

## Not doing

Changing a piece's picture, frame or web address; editing pieces that aren't on show; letting artists edit their own pieces;
emails about approvals or posts; deleting accounts.

## It has failed if

- anyone but an administrator can edit a piece this way or turn something down
- a visitor can read a note meant for an artist
- something that was turned down is still counted as waiting, or is lost
- links people already shared to a piece stop working
- the version that is live now breaks once the database has changed
- trying it on staging emails a real artist

## Approaches

For remembering that a person was turned down:

1. **Two new columns on `profiles` (chosen):** `turned_down_at` and `review_note`. `approved` keeps its meaning, so the row rules and
   the version that is live now work unchanged.
2. **One status in place of `approved`.** Tidier, but every row rule, function and page that reads `approved` changes at once, while
   staging and the live site share the database.
3. **Delete the account.** Nothing to store, but the person never learns why and can't ask again.

Pieces need no new columns: `artworks` already has `moderation_status`, `review_note`, `reviewed_by` and `reviewed_at`, all unused.

The database itself clears a note when its artist is approved or its piece is published *(call)*. Until the new version is live, the
older one can still approve people, and it knows nothing of notes that would then be public.

## Design

**Editing a piece.** "Edit details" in the menu of each piece on show opens a side panel *(call)* with title, credit, linked artist, art
form, material, width, height, price, description and availability. The limits are the ones for sending in a piece. The site shows the
change on the next page load. A linked artist has to be approved, unless the link was already there *(call)*. Availability is only saved
if the administrator changed it, so it can't undo an artist marking the piece as sold in the meantime *(call)*.

**Turning down a person.** "Turn down" sits beside "Approve artist" and asks for a reason of up to 500 characters. The person moves to a
"Turned down" tab, where they can still be approved. Their studio shows the reason, and "Ask again" saves an open profile form and moves them back to "To approve". The
administrator then sees the earlier reason *(call)*. Approving clears it, because approved profiles are public. "Withdraw approval" stays
as it is, and puts the person back in "To approve".

**Turning down a piece.** The same button and dialog, beside "Approve and publish". The piece moves to a "Turned down" tab with its
publishing form, so it can still go up. In the artist's studio it is marked "Turned down" with the reason. To try again they send in a
new piece. Publishing clears the reason. A piece that is taken down goes back to "To place", as now.

**Two administrators.** Approving or publishing from a list loaded before someone else turned the person or piece down is refused, and asks
for a refresh. Otherwise the reason would vanish while its email is already out *(added after review)*. A piece that is turned down also
gives up the frame it had.

**Telling people.** One email each time, with the reason and a link to the studio. It follows the rules for enquiries: a failed email
never undoes the decision, and on staging everything goes to `NOTICES_TO`. Two clicks, or two administrators at once, send one
email *(call)*.

**Counts.** The numbers in the admin menu and on the overview leave out what was turned down.

## Constraints

The new columns and that rule are added to the live database by hand, only after Kamohelo agrees, and before the new version is deployed.
