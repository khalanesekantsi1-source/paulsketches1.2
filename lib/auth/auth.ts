import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";
import { emailOTP } from "better-auth/plugins";
import { db } from "@/lib/db";
import { codeMessage, existingAccountMessage } from "@/lib/email/messages";
import { sendEmail } from "@/lib/email/send";
import { limiter, visitorOf } from "@/lib/limit";
import { mayEmail } from "./code-limit";
import { hashPassword, verifyPassword } from "./passwords";

const LONGEST_NAME = 80;
const DAY = 60 * 60 * 24;

const ASK_FOR_CODE = "/email-otp/request-password-reset";
/** What the site's own pages ask for. Better Auth offers more, such as signing in without a password, and none of it is needed. */
const OPEN_PATHS = ["/sign-up/email", "/sign-in/email", "/sign-out", "/get-session", ASK_FOR_CODE, "/email-otp/reset-password"];
const BASE_PATH = "/api/auth";
const CODE_PROBLEMS = ["INVALID_OTP", "OTP_EXPIRED", "TOO_MANY_ATTEMPTS"];
const NO_MORE_TODAY = { code: "TOO_MANY_EMAILS", message: "Too many emails" };

/** Resend sends 100 emails a day for free. One visitor shouldn't be able to use them all up. */
const mayAskForEmail = limiter(30, DAY * 1000);

/**
 * There is one kind of code, and using it always sets a password. If confirming an address left the password alone,
 * a stranger could sign up with someone's address first, and keep a working password once its owner confirmed it.
 */
async function sendCode(email: string) {
  try {
    await auth().api.requestPasswordResetEmailOTP({ body: { email } });
  } catch (error) {
    // The code they were sent before still works.
    if (!(error instanceof APIError && error.status === "TOO_MANY_REQUESTS")) throw error;
  }
}

function create() {
  const secret = process.env.BETTER_AUTH_SECRET;
  const site = process.env.BETTER_AUTH_URL || process.env.SITE_URL;
  if (!secret || !site) throw new Error("BETTER_AUTH_SECRET or the site’s address isn’t set, so nobody can sign in.");

  return betterAuth({
    secret,
    baseURL: site,
    basePath: BASE_PATH,
    database: prismaAdapter(db(), { provider: "postgresql" }),
    emailAndPassword: {
      enabled: true,
      requireEmailVerification: true,
      minPasswordLength: 8,
      revokeSessionsOnPasswordReset: true,
      password: { hash: hashPassword, verify: verifyPassword },
      // The page can't say that an address has an account, or anyone could look up who does. Its owner is told instead.
      onExistingUserSignUp: async ({ user }) => {
        if (!user.emailVerified) await sendCode(user.email);
        else if ((await mayEmail(user.email)) === "yes") await sendEmail(user.email, existingAccountMessage(new URL("/sign-in", site).href));
      },
    },
    emailVerification: {
      sendOnSignUp: true,
      sendOnSignIn: true,
      sendVerificationEmail: ({ user }) => sendCode(user.email),
    },
    session: { expiresIn: 30 * DAY },
    hooks: {
      // Every code goes this way. It's checked before a new one is made, because that would end the one before.
      before: createAuthMiddleware(async ({ path, body }) => {
        if (path !== ASK_FOR_CODE || typeof body?.email !== "string") return;
        const may = await mayEmail(body.email);
        if (may !== "yes") throw new APIError("TOO_MANY_REQUESTS", may === "tomorrow" ? NO_MORE_TODAY : undefined);
      }),
    },
    databaseHooks: {
      user: {
        create: {
          before: async (user) => ({ data: { ...user, name: user.name.trim().slice(0, LONGEST_NAME) || "New artist" } }),
          // Everyone starts as an artist who waits for approval, whatever they sent.
          after: async ({ id, name }) => void (await db().profiles.create({ data: { id, display_name: name } })),
        },
      },
    },
    advanced: {
      // Refuse requests from other websites. Better Auth would otherwise skip this in tests.
      disableOriginCheck: false,
      database: { generateId: "uuid" },
      ipAddress: { ipAddressHeaders: ["cf-connecting-ip"] },
      // Nobody waits for an email to be sent. A longer wait would also tell which addresses have an account.
      backgroundTasks: { handler: (task) => void task.catch((error) => console.error("After a sign-in request:", error)) },
    },
    rateLimit: { customRules: { "/email-otp/*": { window: 60, max: 5 }, "/sign-up/email": { window: 60, max: 5 } } },
    plugins: [
      emailOTP({
        otpLength: 6,
        // lib/email/messages.ts tells people how long.
        expiresIn: 600,
        allowedAttempts: 3,
        storeOTP: "hashed",
        disableSignUp: true,
        sendVerificationOTP: async ({ email, otp }) => {
          const person = await db().user.findUnique({ where: { email }, select: { emailVerified: true } });
          await sendEmail(email, codeMessage(person?.emailVerified ? "reset" : "confirm", otp));
        },
      }),
      nextCookies(),
    ],
  });
}

const kept = globalThis as { paulssketchesAuth?: ReturnType<typeof create> };

/** Accounts and sign-in. Made on first use, because the site is built without its secrets. */
export function auth() {
  return (kept.paulssketchesAuth ??= create());
}

/** Answers the browser's sign-in requests. */
export async function answer(request: Request): Promise<Response> {
  const path = new URL(request.url).pathname.slice(BASE_PATH.length);
  if (!OPEN_PATHS.includes(path)) return Response.json({ message: "Not found" }, { status: 404 });
  const visitor = visitorOf(request.headers);
  if (visitor && [ASK_FOR_CODE, "/sign-up/email"].includes(path) && !mayAskForEmail(visitor)) return Response.json(NO_MORE_TODAY, { status: 429 });

  const response = await auth().handler(request);
  // The next two would otherwise differ in small ways between addresses with an account and those without.
  if (path === "/sign-up/email" && response.ok) return Response.json({ sent: true });
  if (path === "/email-otp/reset-password" && !response.ok) {
    const { code } = await response.clone().json().catch(() => ({}));
    if (CODE_PROBLEMS.includes(code)) return Response.json({ code: "INVALID_OTP", message: "Invalid code" }, { status: 400 });
  }
  return response;
}
