import { expect, test } from "vitest";
import { codeMessage, enquiryMessage, existingAccountMessage, turnedDownMessage } from "./messages";

const enquiry = { from: "Ana", email: "ana@example.com", about: "Blue hills", text: "Is it still for sale?", studioUrl: "https://example.com/studio" };

test("a code is in the subject, so it can be read from the notification", () => {
  expect(codeMessage("confirm", "042917").subject).toBe("042917 is your Paulssketches code");
  expect(codeMessage("reset", "042917").subject).toBe("042917 is your Paulssketches code");
});

test("a code email says what the code is for and how long it works", () => {
  const confirm = codeMessage("confirm", "042917");
  const reset = codeMessage("reset", "042917");
  for (const body of [confirm.text, confirm.html, reset.text, reset.html]) {
    expect(body).toContain("042917");
    expect(body).toContain("10 minutes");
  }
  expect(confirm.text).toContain("confirm your email");
  expect(reset.text).toContain("new password");
});

test("someone who already has an account gets a way to sign in, and no code", () => {
  const message = existingAccountMessage("https://example.com/sign-in");
  expect(message.text).toContain("https://example.com/sign-in");
  expect(message.html).toContain('href="https://example.com/sign-in"');
  expect(message.text).toContain("already have an account");
});

test("an enquiry carries who asked, about what, and their message", () => {
  const { subject, text } = enquiryMessage(enquiry);
  expect(subject).toBe("Ana asked about Blue hills");
  for (const part of ["Ana", "ana@example.com", "Blue hills", "Is it still for sale?", "https://example.com/studio"]) expect(text).toContain(part);
});

test("a commission has no artwork", () => {
  expect(enquiryMessage({ ...enquiry, about: null }).subject).toBe("Ana sent a commission request");
});

test("what a visitor typed can't become part of the page", () => {
  const { html } = enquiryMessage({ ...enquiry, from: "<b>Ana</b>", text: '<img src=x onerror="x">\nSecond line' });
  expect(html).not.toContain("<img");
  expect(html).not.toContain("<b>Ana");
  expect(html).toContain("&lt;img");
  expect(html).toContain("Second line");
});

test("a line break in a name can't add a header", () => {
  expect(enquiryMessage({ ...enquiry, from: "Ana\r\nBcc: x@y.z" }).subject).not.toMatch(/[\r\n]/);
  expect(enquiryMessage({ ...enquiry, about: "Blue\nhills" }).subject).not.toMatch(/[\r\n]/);
});

test("a refusal carries the reason and the way back", () => {
  const person = turnedDownMessage({ title: null, note: "Tell us more.", studioUrl: "https://example.com/studio" });
  expect(person.subject).toBe("About your Paulssketches profile");
  for (const part of ["Tell us more.", "ask again", "https://example.com/studio"]) expect(person.text).toContain(part);
  const work = turnedDownMessage({ title: "Blue\nhills", note: "<b>Too dark</b>\nTry again", studioUrl: "https://example.com/studio" });
  expect(work.subject).toBe("About “Blue hills”");
  expect(work.html).toContain("&lt;b&gt;Too dark&lt;/b&gt;<br>Try again");
  expect(work.text).not.toContain("ask again");
});
