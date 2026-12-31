import { hashSync } from "bcryptjs";
import { beforeEach, expect, test, vi } from "vitest";
import { db } from "@/lib/db";
import type { Message } from "@/lib/email/messages";
import { emptyDatabase } from "@/lib/testing/database";

const outbox = vi.hoisted(() => [] as { to: string; message: Message }[]);
vi.mock("@/lib/email/send", () => ({
  sendEmail: async (to: string, message: Message) => (outbox.push({ to, message }), true),
}));
const { answer } = await import("./auth");

const EMAIL = "lerato@example.com";

/** What the sign-in page's requests look like to the server. */
async function ask(path: string, body: object, cookie = "", from = "") {
  const response = await answer(
    new Request("http://localhost:3210/api/auth" + path, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: "http://localhost:3210", Cookie: cookie, ...(from && { "cf-connecting-ip": from }) },
      body: JSON.stringify(body),
    }),
  );
  const cookies = response.headers.getSetCookie().map((each) => each.split(";")[0]);
  return { status: response.status, body: await response.json().catch(() => null), cookie: cookies.join("; "), signedIn: cookies.some((each) => /session_token=./.test(each)) };
}
const signUp = (password = "right one", email = EMAIL) => ask("/sign-up/email", { name: "Lerato", email, password });
const signIn = (password = "right one", email = EMAIL) => ask("/sign-in/email", { email, password });
const askForCode = (email = EMAIL) => ask("/email-otp/request-password-reset", { email });
const enterCode = (otp: string, password = "right one", email = EMAIL) => ask("/email-otp/reset-password", { email, otp, password });

async function whoIs(cookie: string) {
  const response = await answer(new Request("http://localhost:3210/api/auth/get-session", { headers: { Cookie: cookie } }));
  return (await response.json())?.user ?? null;
}
/** Emails are sent without making anyone wait for them. */
async function emails(count: number) {
  await vi.waitFor(() => expect(outbox.length).toBeGreaterThanOrEqual(count));
  return outbox;
}
/** An address can have one email a minute. */
const aMinuteLater = () => db().$executeRaw`update accounts.code_limit set sent_at = sent_at - interval '60 seconds', first_sent_at = first_sent_at - interval '60 seconds'`;
const codeIn = ({ message }: { message: Message }) => message.text.match(/\b\d{6}\b/)![0];
const otherThan = (code: string) => (code === "000000" ? "111111" : "000000");

/** Someone whose address is confirmed. */
async function member(password = "right one") {
  await signUp(password);
  await enterCode(codeIn((await emails(1))[0]), password);
  outbox.length = 0;
  await aMinuteLater();
}

beforeEach(async () => {
  await emptyDatabase();
  outbox.length = 0;
});

test("a copied artist signs in with the password they always had", async () => {
  const { id } = await db().user.create({ data: { name: "Lerato", email: EMAIL, emailVerified: true } });
  await db().account.create({ data: { userId: id, providerId: "credential", accountId: id, password: hashSync("right one", 4) } });
  expect((await signIn("wrong one")).status).toBe(401);
  const { status, cookie } = await signIn();
  expect(status).toBe(200);
  expect(await whoIs(cookie)).toMatchObject({ id, email: EMAIL });
});

test("signing up sends a 6-digit code, makes a profile that waits for approval, and signs nobody in", async () => {
  const { status, signedIn } = await signUp();
  expect(status).toBe(200);
  expect(signedIn).toBe(false);

  const [email] = await emails(1);
  expect(email.to).toBe(EMAIL);
  expect(email.message.text).toContain("confirm your email");
  expect(codeIn(email)).toMatch(/^\d{6}$/);

  const { id } = await db().user.findUniqueOrThrow({ where: { email: EMAIL } });
  expect(await db().profiles.findUniqueOrThrow({ where: { id } })).toMatchObject({ display_name: "Lerato", role: "artist", approved: false });
});

test("nobody signs up as an administrator", async () => {
  await ask("/sign-up/email", { name: "Lerato", email: EMAIL, password: "right one", role: "admin", approved: true, emailVerified: true });
  const { id, emailVerified } = await db().user.findUniqueOrThrow({ where: { email: EMAIL } });
  expect(emailVerified).toBe(false);
  expect(await db().profiles.findUniqueOrThrow({ where: { id } })).toMatchObject({ role: "artist", approved: false });
});

test("the code confirms the address, after which the password works", async () => {
  await signUp();
  const [email] = await emails(1);
  expect((await enterCode(codeIn(email))).status).toBe(200);
  expect((await db().user.findUniqueOrThrow({ where: { email: EMAIL } })).emailVerified).toBe(true);
  expect((await signIn()).signedIn).toBe(true);
});

test("a code works once", async () => {
  await signUp();
  const code = codeIn((await emails(1))[0]);
  await enterCode(code);
  expect((await enterCode(code, "another one")).status).toBe(400);
  expect((await signIn("another one")).status).toBe(401);
});

test("three wrong tries use the code up", async () => {
  await signUp();
  const code = codeIn((await emails(1))[0]);
  for (let i = 0; i < 3; i++) expect((await enterCode(otherThan(code))).body.code).toBe("INVALID_OTP");
  expect((await enterCode(code)).body.code).toBe("INVALID_OTP");
  expect((await signIn()).body.code).toBe("EMAIL_NOT_VERIFIED");
});

test("a code stops working after 10 minutes", async () => {
  await signUp();
  const code = codeIn((await emails(1))[0]);
  const { expiresAt } = await db().verification.findFirstOrThrow();
  expect(Math.round((expiresAt.getTime() - Date.now()) / 60_000)).toBe(10);
  await db().verification.updateMany({ data: { expiresAt: new Date(Date.now() - 1000) } });
  expect((await enterCode(code)).body.code).toBe("INVALID_OTP");
});

test("signing in before confirming is refused, and sends a code", async () => {
  await signUp();
  await emails(1);
  await aMinuteLater();
  const { status, body, signedIn } = await signIn();
  expect(status).toBe(403);
  expect(body.code).toBe("EMAIL_NOT_VERIFIED");
  expect(signedIn).toBe(false);
  const second = (await emails(2))[1];
  expect(second.message.text).toContain("confirm your email");
  expect((await enterCode(codeIn(second))).status).toBe(200);
});

test("signing up again before confirming sends a new code", async () => {
  await signUp();
  await emails(1);
  await aMinuteLater();
  expect((await signUp()).status).toBe(200);
  const second = (await emails(2))[1];
  expect((await enterCode(codeIn(second))).status).toBe(200);
  expect((await signIn()).signedIn).toBe(true);
});

test("whoever signs up first with someone else's address gets nothing from it", async () => {
  await signUp("the stranger's");
  await emails(1);
  await aMinuteLater();
  await signUp("the owner's");
  await enterCode(codeIn((await emails(2))[1]), "the owner's");
  expect((await signIn("the stranger's")).status).toBe(401);
  expect((await signIn("the owner's")).signedIn).toBe(true);
});

test("signing up with an address that has an account looks the same, and tells only its owner", async () => {
  const as = (name: string, email: string) => ask("/sign-up/email", { name, email, password: "another one" });
  const first = await as("Neo ", "new@example.com");
  await emails(1);
  outbox.length = 0;
  await member();
  const second = await as("Neo ", EMAIL);
  expect(second.status).toBe(first.status);
  expect(second.body).toEqual(first.body);

  const [email] = await emails(1);
  expect(email.to).toBe(EMAIL);
  expect(email.message.text).toContain("already have an account");
  expect(email.message.text).toContain("http://localhost:3210/sign-in");
  expect(email.message.text).not.toMatch(/\b\d{6}\b/);
  expect((await signIn("another one")).status).toBe(401);
});

test("a reset code sets the new password and ends every other visit", async () => {
  await member();
  const { cookie } = await signIn();
  expect(await whoIs(cookie)).not.toBeNull();

  expect((await askForCode()).status).toBe(200);
  const [email] = await emails(1);
  expect(email.message.text).toContain("new password");
  await enterCode(codeIn(email), "a new one");

  expect(await whoIs(cookie)).toBeNull();
  expect((await signIn()).status).toBe(401);
  expect((await signIn("a new one")).signedIn).toBe(true);
});

test("asking for a code with an address nobody uses looks the same, and sends nothing", async () => {
  await member();
  const known = await askForCode();
  await emails(1);
  const unknown = await askForCode("nobody@example.com");
  expect([unknown.status, unknown.body]).toEqual([known.status, known.body]);
  await new Promise((done) => setTimeout(done, 200));
  expect(outbox).toHaveLength(1);
});

test("the code isn't kept as it was sent", async () => {
  await signUp();
  const code = codeIn((await emails(1))[0]);
  expect(JSON.stringify(await db().verification.findMany())).not.toContain(code);
});

test("a short password is refused", async () => {
  expect((await signUp("seven77")).status).toBe(400);
  expect(await db().user.count()).toBe(0);
});

test("a visit lasts 30 days", async () => {
  await member();
  await signIn();
  const { expiresAt } = await db().session.findFirstOrThrow();
  expect(Math.round((expiresAt.getTime() - Date.now()) / 86_400_000)).toBe(30);
});

test("only the ways in that the site uses are open", async () => {
  await signUp();
  const code = codeIn((await emails(1))[0]);
  for (const path of ["/email-otp/verify-email", "/sign-in/email-otp", "/email-otp/check-verification-otp", "/email-otp/send-verification-otp", "/send-verification-email", "/update-user", "/request-password-reset"]) {
    expect((await ask(path, { email: EMAIL, otp: code, type: "email-verification" })).status, path).toBe(404);
  }
});

test("another website can't sign someone in", async () => {
  await member();
  const response = await answer(
    new Request("http://localhost:3210/api/auth/sign-in/email", {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: "https://elsewhere.example", Cookie: "a=b" },
      body: JSON.stringify({ email: EMAIL, password: "right one" }),
    }),
  );
  expect(response.status).toBe(403);
});

test("wrong codes get the same answers, whether or not the address has an account", async () => {
  await member();
  await askForCode();
  const code = codeIn((await emails(1))[0]);
  for (let i = 0; i < 4; i++) {
    const [known, unknown] = [await enterCode(otherThan(code)), await enterCode(otherThan(code), "right one", "nobody@example.com")];
    expect([known.status, known.body]).toEqual([unknown.status, unknown.body]);
  }
});

test("an address gets one code a minute, and the one it has keeps working", async () => {
  await member();
  expect((await askForCode()).status).toBe(200);
  const code = codeIn((await emails(1))[0]);
  expect((await askForCode()).status).toBe(429);
  expect((await askForCode(EMAIL.toUpperCase())).status).toBe(429);
  await signUp();
  await new Promise((done) => setTimeout(done, 200));
  expect(outbox).toHaveLength(1);
  expect((await enterCode(code, "a new one")).status).toBe(200);
});

test("an address gets ten emails a day, whoever asks and however", async () => {
  await member(); // the first
  for (let i = 2; i <= 10; i++) {
    expect((await (i % 2 ? askForCode() : signUp())).status).toBe(200);
    await emails(i - 1);
    await aMinuteLater();
  }
  expect((await askForCode()).body.code).toBe("TOO_MANY_EMAILS");
  expect((await signUp()).status).toBe(200);
  await new Promise((done) => setTimeout(done, 200));
  expect(outbox).toHaveLength(9);

  await db().$executeRaw`update accounts.code_limit set first_sent_at = first_sent_at - interval '1 day'`;
  expect((await askForCode()).status).toBe(200);
});

test("an address without an account is limited the same way", async () => {
  expect((await askForCode("nobody@example.com")).status).toBe(200);
  expect((await askForCode("nobody@example.com")).status).toBe(429);
});

test("codes asked for at the same moment count as one", async () => {
  await member();
  const answers = await Promise.all(Array.from({ length: 5 }, () => askForCode()));
  expect(answers.filter((each) => each.status === 200)).toHaveLength(1);
});

test("one visitor can't use up the day's emails", async () => {
  const from = (i: number, ip: string) => ask("/email-otp/request-password-reset", { email: `person${i}@example.com` }, "", ip);
  for (let i = 0; i < 30; i++) expect((await from(i, `2001:db8:1:2::${i}`)).status).toBe(200);
  expect((await from(30, "2001:db8:1:2::99")).body.code).toBe("TOO_MANY_EMAILS");
  expect((await from(30, "2001:db8:1:3::1")).status).toBe(200);
});
