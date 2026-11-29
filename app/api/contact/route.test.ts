import { afterEach, expect, it, vi } from "vitest";

const send = vi.fn(async () => ({ data: { id: "1" }, error: null }));
vi.mock("resend", () => ({ Resend: vi.fn(() => ({ emails: { send } })) }));

afterEach(() => { vi.unstubAllEnvs(); vi.resetModules(); send.mockClear(); });

const valid = { name: "Ada", email: "ada@example.com", message: "Hello there, a real message." };
const post = (body: unknown, headers: Record<string, string> = {}) =>
  new Request("https://www.amirshetaia.com/api/contact", {
    method: "POST",
    headers: { "content-type": "application/json", "x-forwarded-for": crypto.randomUUID(), ...headers },
    body: JSON.stringify(body),
  });

it("rejects a request from a foreign origin before doing anything", async () => {
  vi.stubEnv("SITE_URL", "https://www.amirshetaia.com");
  vi.stubEnv("RESEND_API_KEY", "k");
  const { POST } = await import("./route");
  expect((await POST(post(valid, { origin: "https://evil.example" }))).status).toBe(403);
  expect(send).not.toHaveBeenCalled();
});

it("silently accepts honeypot submissions without sending email", async () => {
  vi.stubEnv("RESEND_API_KEY", "k");
  const { POST } = await import("./route");
  const res = await POST(post({ ...valid, website: "spam.example" }));
  expect(await res.json()).toEqual({ ok: true });
  expect(send).not.toHaveBeenCalled();
});

it("returns 503 instead of dropping the message when Resend isn't configured", async () => {
  vi.stubEnv("RESEND_API_KEY", "");
  const { POST } = await import("./route");
  expect((await POST(post(valid))).status).toBe(503);
});

it("sends a valid message", async () => {
  vi.stubEnv("RESEND_API_KEY", "k");
  const { POST } = await import("./route");
  expect((await POST(post(valid))).status).toBe(200);
  expect(send).toHaveBeenCalledOnce();
});
