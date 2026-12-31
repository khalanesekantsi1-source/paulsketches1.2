import { db } from "@/lib/db";

const MOST_A_DAY = 10;

/**
 * Whether an address may be sent another email: one a minute, and ten a day. With three tries for each code, that also keeps
 * anyone from guessing their way in. It counts addresses without an account too, so the answer says nothing about who has one.
 */
export async function mayEmail(address: string): Promise<"yes" | "wait" | "tomorrow"> {
  const email = address.trim().toLowerCase();
  // One statement, so that requests made at the same moment can't all pass.
  const passed = await db().$executeRaw`
    insert into accounts.code_limit as l (email, sent, first_sent_at, sent_at) values (${email}, 1, now(), now())
    on conflict (email) do update set
      sent = case when l.first_sent_at <= now() - interval '1 day' then 1 else l.sent + 1 end,
      first_sent_at = case when l.first_sent_at <= now() - interval '1 day' then now() else l.first_sent_at end,
      sent_at = now()
    where l.sent_at <= now() - interval '60 seconds'
      and (l.sent < ${MOST_A_DAY} or l.first_sent_at <= now() - interval '1 day')`;
  if (passed) {
    await db().$executeRaw`delete from accounts.code_limit where sent_at < now() - interval '1 day'`;
    return "yes";
  }
  const { sent } = (await db().code_limit.findUnique({ where: { email }, select: { sent: true } })) ?? { sent: 0 };
  return sent < MOST_A_DAY ? "wait" : "tomorrow";
}
