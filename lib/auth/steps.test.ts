import { expect, test } from "vitest";
import { authMessage, cleanCode } from "./steps";

test("a pasted code is only its digits", () => {
  expect(cleanCode(" 042 917\n")).toBe("042917");
  expect(cleanCode("Your code is 042917.")).toBe("042917");
  expect(cleanCode("0429178")).toBe("042917");
});

test("every problem is told in plain words", () => {
  expect(authMessage({ code: "INVALID_EMAIL_OR_PASSWORD" })).toBe("That email and password don’t match. Try again, or reset your password.");
  expect(authMessage({ code: "INVALID_OTP" })).toBe("That code isn’t right, or it no longer works. Check the latest email from us, or send a new code.");
  expect(authMessage({ code: "TOO_MANY_EMAILS", status: 429 })).toBe("That’s all the emails we can send for today. Use the code in the latest one, or try again tomorrow.");
  expect(authMessage({ code: "PASSWORD_TOO_SHORT" })).toBe("Use at least 8 characters for your password.");
  expect(authMessage({ code: "INVALID_EMAIL" })).toBe("Check your email address.");
  expect(authMessage({ status: 429 })).toBe("Too many tries. Wait a minute, then try again.");
  expect(authMessage({})).toBe("Something went wrong. Please try again.");
});
