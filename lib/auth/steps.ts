/** What the sign-in page is asking for. */
export type Step = "signin" | "signup" | "confirm" | "forgot" | "reset";

const MESSAGES: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD: "That email and password don’t match. Try again, or reset your password.",
  // Also for a code that's too old or was tried too often: saying which would tell who has an account.
  INVALID_OTP: "That code isn’t right, or it no longer works. Check the latest email from us, or send a new code.",
  TOO_MANY_EMAILS: "That’s all the emails we can send for today. Use the code in the latest one, or try again tomorrow.",
  PASSWORD_TOO_SHORT: "Use at least 8 characters for your password.",
  PASSWORD_TOO_LONG: "That password is too long. Use a shorter one.",
  INVALID_EMAIL: "Check your email address.",
};

export function authMessage({ code, status }: { code?: string; status?: number }): string {
  if (code && MESSAGES[code]) return MESSAGES[code];
  return status === 429 ? "Too many tries. Wait a minute, then try again." : "Something went wrong. Please try again.";
}

/** A code as it was sent, from whatever was typed or pasted. */
export const cleanCode = (typed: string) => typed.replace(/\D/g, "").slice(0, 6);
