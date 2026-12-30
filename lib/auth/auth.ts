import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { nextCookies } from "better-auth/next-js";
import { emailOTP } from "better-auth/plugins";
import { db } from "@/lib/db";
import { codeMessage, existingAccountMessage } from "@/lib/email/messages";
import { sendEmail } from "@/lib/email/send";
import { hashPassword, verifyPassword } from "./passwords";

const LONGEST_NAME = 80;
const DAY = 60 * 60 * 24;

/** What the site's own pages ask for. Better Auth offers more, such as signing in without a password, and none of it is needed. */
const OPEN_PATHS = ["/sign-up/email", "/sign-in/email", "/sign-out", "/get-session", "/email-otp/request-password-reset", "/email-otp/reset-password"];
const BASE_PATH = "/api/auth";

/**
 * There is one kind of code, and using it always sets a password. If confirming an address left the password alone,
 * a stranger could sign up with someone's address first, and keep a working password once its owner confirmed it.
 */
const sendCode = (email: string) => auth().api.requestPasswordResetEmailOTP({ body: { email } });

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
        if (user.emailVerified) await sendEmail(user.email, existingAccountMessage(new URL("/sign-in", site).href));
        else await sendCode(user.email);
      },
    },
    emailVerification: {
      sendOnSignUp: true,
      sendOnSignIn: true,
      sendVerificationEmail: async ({ user }) => void (await sendCode(user.email)),
    },
    session: { expiresIn: 30 * DAY },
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
  return auth().handler(request);
}
