import { artForms } from "./artwork";
import { longDate } from "./dates";
import { db } from "./db";
import { enquiryMessage, type EnquiryNotice } from "./email/messages";
import { sendEmail } from "./email/send";
import { isId, text } from "./input";
import { done, refused, type Result } from "./result";
import { isReference } from "./storage";

const EMAIL = /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const MOST_FILES = 5;

type Visitor = { name: string; email: string; message: string };
export type EnquiryInput =
  | (Visitor & { kind: "artwork"; artworkId: string; wantsToBuy: boolean })
  /** `files` are the pictures the visitor has already uploaded to `references`. */
  | (Visitor & { kind: "commission"; artForm: string; size: string; neededBy: string; files: string[] });

/** Tells whoever should answer. On staging NOTICES_TO is set, so real artists never hear about a test. */
async function notify(artistId: string | null, notice: Omit<EnquiryNotice, "studioUrl">) {
  try {
    const instead = process.env.NOTICES_TO;
    if (process.env.STAGING && !instead) throw new Error("NOTICES_TO isn’t set on staging, so no artist is emailed by mistake.");
    const ids = artistId ? [artistId] : (await db().profiles.findMany({ where: { role: "admin" }, select: { id: true } })).map((admin) => admin.id);
    const to = instead ? [instead] : (await db().user.findMany({ where: { id: { in: ids } }, select: { email: true } })).map((user) => user.email);
    const studioUrl = process.env.SITE_URL + (artistId ? "/studio" : "/admin/enquiries");
    await sendEmail(to, enquiryMessage({ ...notice, studioUrl }), notice.email);
  } catch (error) {
    console.error("Nobody was told about an enquiry:", error);
  }
}

/** Saves what a visitor asks. Anyone can call this, so nothing in it is taken on trust. */
export async function sendEnquiry(input: EnquiryInput): Promise<Result> {
  const [name, email, message] = [text(input.name), text(input.email), text(input.message)];
  if (!name || name.length > 100) return refused("Enter your name, in up to 100 characters.");
  if (!EMAIL.test(email) || email.length > 254) return refused("Check your email address, so we can reply.");
  if (message.length > 2000) return refused("Keep your message under 2,000 characters.");

  if (input.kind === "artwork") {
    const artwork = isId(input.artworkId)
      ? await db().artworks.findFirst({ where: { id: input.artworkId, published: true, artist: { approved: true } }, select: { id: true, artist_id: true, title: true } })
      : null;
    if (!artwork) return refused("This piece is no longer on show.");
    const wantsToBuy = input.wantsToBuy === true;
    await db().inquiries.create({
      data: { kind: "artwork", artwork_id: artwork.id, artist_id: artwork.artist_id, name, email, message, details: wantsToBuy ? { wants_to_buy: "yes" } : {} },
      select: { id: true },
    });
    const said = [message || "They didn’t add a message.", wantsToBuy && "They would like to buy it."].filter(Boolean).join("\n\n");
    // Not awaited: the visitor is done, whatever happens to the email.
    void notify(artwork.artist_id, { from: name, email, about: artwork.title, text: said });
    return done;
  }

  if (input.kind === "commission") {
    const [artForm, size, neededBy, files] = [text(input.artForm), text(input.size), text(input.neededBy), input.files];
    if (!message) return refused("Tell us what you would like made.");
    if (!artForms.includes(artForm) || size.length > 60) return refused("Choose an art form and a size from the lists.");
    if (neededBy && (!DAY.test(neededBy) || Number.isNaN(Date.parse(neededBy)))) return refused("Check the date you need it by.");
    if (!Array.isArray(files) || files.length > MOST_FILES || !files.every(isReference)) return refused("Your pictures didn’t arrive. Try again, or send your request without them.");
    await db().inquiries.create({
      data: {
        kind: "commission", name, email, message,
        details: { art_form: artForm, size, ...(neededBy && { needed_by: neededBy }), ...(files.length && { files }) },
      },
      select: { id: true },
    });
    const facts = [
      `Art form: ${artForm}`,
      size && `Size: ${size}`,
      neededBy && `Needed by: ${longDate(neededBy)}`,
      files.length > 0 && `${files.length} ${files.length === 1 ? "picture" : "pictures"} attached, which you can open in the admin pages`,
    ].filter(Boolean);
    void notify(null, { from: name, email, about: null, text: `${message}\n\n${facts.join("\n")}` });
    return done;
  }
  return refused("That can’t be sent.");
}
