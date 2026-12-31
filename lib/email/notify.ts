import { db } from "@/lib/db";
import type { Message } from "./messages";
import { sendEmail } from "./send";

/** Emails people by their ids, or every administrator. Never throws. On staging NOTICES_TO is set, so real artists never hear about a test. */
export async function notify(who: string[] | "administrators", message: Message, replyTo?: string): Promise<void> {
  try {
    const instead = process.env.NOTICES_TO;
    if (process.env.STAGING && !instead) throw new Error("NOTICES_TO isn’t set on staging, so no artist is emailed by mistake.");
    const ids = who === "administrators" ? (await db().profiles.findMany({ where: { role: "admin" }, select: { id: true } })).map((admin) => admin.id) : who;
    const to = instead ? [instead] : (await db().user.findMany({ where: { id: { in: ids } }, select: { email: true } })).map((user) => user.email);
    await sendEmail(to, message, replyTo);
  } catch (error) {
    console.error("Nobody was told by email:", error);
  }
}
