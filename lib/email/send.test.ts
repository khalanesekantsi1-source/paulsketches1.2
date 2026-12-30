import { afterEach, beforeEach, expect, test, vi } from "vitest";

const send = vi.hoisted(() => vi.fn());
vi.mock("resend", () => ({ Resend: class { emails = { send }; } }));
const { sendEmail } = await import("./send");

const message = { subject: "042917 is your Paulssketches code", text: "Your code is 042917.", html: "<p>042917</p>" };
const log = vi.spyOn(console, "info").mockImplementation(() => {});
const logError = vi.spyOn(console, "error").mockImplementation(() => {});

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("RESEND_API_KEY", "re_test");
  send.mockResolvedValue({ data: { id: "1" }, error: null });
});
afterEach(() => vi.unstubAllEnvs());

test("sends from the site's address, with an address to reply to", async () => {
  expect(await sendEmail("a@example.com", message, "visitor@example.com")).toBe(true);
  expect(send).toHaveBeenCalledWith(
    expect.objectContaining({ from: "Paulssketches <accounts@paulsketches.dartcloud.tech>", to: "a@example.com", replyTo: "visitor@example.com", ...message }),
  );
});

test("a refusal is an answer, not a crash", async () => {
  send.mockResolvedValue({ data: null, error: { name: "daily_quota_exceeded", message: "daily limit" } });
  expect(await sendEmail("a@example.com", message)).toBe(false);
  expect(logError).toHaveBeenCalled();
});

test("neither is a lost connection", async () => {
  send.mockRejectedValue(new Error("offline"));
  expect(await sendEmail("a@example.com", message)).toBe(false);
});

test("without a key, development prints the email", async () => {
  vi.stubEnv("RESEND_API_KEY", "");
  vi.stubEnv("NODE_ENV", "development");
  expect(await sendEmail("a@example.com", message)).toBe(true);
  expect(log.mock.calls.flat().join(" ")).toContain("042917");
  expect(send).not.toHaveBeenCalled();
});

test("without a key, the real site says so and never logs what the email says", async () => {
  vi.stubEnv("RESEND_API_KEY", "");
  vi.stubEnv("NODE_ENV", "production");
  expect(await sendEmail("a@example.com", message)).toBe(false);
  expect(logError).toHaveBeenCalled();
  expect([...log.mock.calls, ...logError.mock.calls].flat().join(" ")).not.toContain("042917");
});

test("nobody to send to means nothing to send", async () => {
  expect(await sendEmail([], message)).toBe(false);
  expect(send).not.toHaveBeenCalled();
});
