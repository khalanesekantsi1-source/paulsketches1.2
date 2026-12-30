import { Resend } from "resend";
import type { Message } from "./messages";

const FROM = "Paulssketches <accounts@paulsketches.dartcloud.tech>";

/** Sends an email and says whether it was handed over. Never throws: an email that fails must not undo what it was about. */
export async function sendEmail(to: string | string[], message: Message, replyTo?: string): Promise<boolean> {
  if (to.length === 0) return false;
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    // The text can hold a sign-in code, so it's only ever printed while developing.
    if (process.env.NODE_ENV !== "production") {
      console.info(`Email to ${to}: ${message.subject}\n\n${message.text}`);
      return true;
    }
    console.error("RESEND_API_KEY isn’t set, so an email wasn’t sent.");
    return false;
  }
  try {
    // Resend answers with an error for a refusal, such as the daily limit, and throws only for some failures.
    const { error } = await new Resend(key).emails.send({ from: FROM, to, replyTo, ...message });
    if (error) console.error("Resend refused an email:", error.name, error.message);
    return !error;
  } catch (error) {
    console.error("An email couldn’t be sent:", error);
    return false;
  }
}
