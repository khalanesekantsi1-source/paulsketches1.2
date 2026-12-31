export type Message = { subject: string; text: string; html: string };

const ENTITIES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
const escape = (text: string) => text.replace(/[&<>"']/g, (c) => ENTITIES[c]);

/** A subject is a header, so a line break in it could start another one. */
const oneLine = (text: string) => text.replace(/\s+/g, " ").trim();

/** What someone typed, with their line breaks. */
const lines = (text: string) => escape(text).replace(/\r?\n/g, "<br>");
const paragraph = (html: string) => `<p style="margin:0 0 16px">${html}</p>`;
const link = (url: string, label: string) => `<a href="${escape(url)}" style="color:#7d5a2c">${escape(label)}</a>`;

/** The site's paper colours, without pictures or web fonts, so it looks the same in every mail app. */
const page = (body: string) =>
  `<!doctype html><html lang="en"><body style="margin:0;padding:32px 16px;background:#f3f0e9;color:#191916;font:16px/1.6 Georgia,serif">` +
  `<div style="max-width:480px;margin:0 auto;padding:32px;background:#fbf9f4;border:1px solid #d5d0c6">` +
  `<p style="margin:0 0 24px;font-size:20px">Paulssketches</p>${body}</div></body></html>`;

/** The 10 minutes match how long lib/auth/auth.ts keeps a code. */
export function codeMessage(purpose: "confirm" | "reset", code: string): Message {
  const [why, ignore] =
    purpose === "confirm"
      ? ["Use this code to confirm your email address:", "If you didn’t create an account, you can ignore this email."]
      : ["Use this code to choose a new password:", "If you didn’t ask for this, you can ignore this email. Your password stays the same."];
  const lasts = "It works for 10 minutes. Never share it: we won’t ask you for it.";
  return {
    subject: `${code} is your Paulssketches code`,
    text: `${why}\n\n${code}\n\n${lasts}\n\n${ignore}\n`,
    html: page(paragraph(why) + `<p style="margin:0 0 16px;font:32px/1.2 monospace;letter-spacing:6px">${escape(code)}</p>` + paragraph(lasts) + paragraph(ignore)),
  };
}

/** Sent when someone signs up with an address that has an account. The page itself doesn't tell, so nobody can look up who has one. */
export function existingAccountMessage(signInUrl: string): Message {
  const what = "Someone tried to create an account with this email address. You already have an account, so nothing has changed.";
  return {
    subject: "You already have a Paulssketches account",
    text: `${what}\n\nSign in, or choose a new password if you’ve forgotten yours: ${signInUrl}\n\nIf this wasn’t you, you can ignore this email.\n`,
    html: page(paragraph(what) + paragraph(`${link(signInUrl, "Sign in")}, or choose a new password there if you’ve forgotten yours.`) + paragraph("If this wasn’t you, you can ignore this email.")),
  };
}

export type EnquiryNotice = {
  from: string;
  email: string;
  /** The artwork's title, or `null` for a commission. */
  about: string | null;
  text: string;
  studioUrl: string;
};

export function enquiryMessage({ from, email, about, text, studioUrl }: EnquiryNotice): Message {
  const title = oneLine(about ? `${from} asked about ${about}` : `${from} sent a commission request`);
  const reply = `Reply to this email to answer ${oneLine(from)} (${oneLine(email)}).`;
  return {
    subject: title,
    text: `${title}.\n\n${text}\n\n${reply}\nAll your enquiries: ${studioUrl}\n`,
    html: page(paragraph(`${escape(title)}.`) + paragraph(lines(text)) + paragraph(escape(reply)) + paragraph(link(studioUrl, "See all your enquiries"))),
  };
}

/** `title` is the piece that was turned down, or `null` when it's the person. */
export type Refusal = { title: string | null; note: string; studioUrl: string };

export function turnedDownMessage({ title, note, studioUrl }: Refusal): Message {
  const piece = title === null ? null : `“${oneLine(title)}”`;
  const [subject, what, next] = piece
    ? [`About ${piece}`, `The gallery looked at ${piece} and decided not to show it. This is why:`, "You can send in another piece from your studio"]
    : ["About your Paulssketches profile", "The gallery looked at your profile and hasn’t approved it yet. This is why:", "You can change your profile and ask again in your studio"];
  return {
    subject,
    text: `${what}\n\n${note}\n\n${next}: ${studioUrl}\n`,
    html: page(paragraph(escape(what)) + paragraph(lines(note)) + paragraph(link(studioUrl, next))),
  };
}
