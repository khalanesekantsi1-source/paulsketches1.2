/** What the sign-in page is asking for. */
export type Step = "signin" | "signup" | "confirm" | "forgot" | "reset";

const MESSAGES: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD: "That email and password don’t match. Try again, or reset your password.",
  INVALID_OTP: "That code isn’t right. Check the latest email from us.",
  OTP_EXPIRED: "That code has expired. Send a new one.",
  TOO_MANY_ATTEMPTS: "That code was tried too many times. Send a new one.",
  PASSWORD_TOO_SHORT: "Use at least 8 characters for your password.",
  PASSWORD_TOO_LONG: "That password is too long. Use a shorter one.",
  INVALID_EMAIL: "Check your email address.",
};

export function authMessage({ code, status }: { code?: string; status?: number }): string {
  if (status === 429) return "Too many tries. Wait a minute, then try again.";
  return (code && MESSAGES[code]) || "Something went wrong. Please try again.";
}

/** A code as it was sent, from whatever was typed or pasted. */
export const cleanCode = (typed: string) => typed.replace(/\D/g, "").slice(0, 6);
