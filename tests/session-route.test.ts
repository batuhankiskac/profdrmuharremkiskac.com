// The login endpoint: who gets a session cookie and what logout does.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const auth = vi.hoisted(() => ({
  verifyIdToken: vi.fn(),
  createSessionCookie: vi.fn(),
  verifySessionCookie: vi.fn(),
  revokeRefreshTokens: vi.fn(),
}));
vi.mock("@/lib/firebase-admin", () => ({ getAdminAuth: () => auth }));

import { DELETE, POST } from "@/app/api/session/route";

const url = "https://profdrmuharremkiskac.com/api/session";
const login = (body: string) => POST(new NextRequest(url, { method: "POST", body }));
const now = () => Math.floor(Date.now() / 1000);

beforeEach(() => {
  vi.resetAllMocks();
  auth.createSessionCookie.mockResolvedValue("session");
});

describe("/api/session", () => {
  it("gives a fresh admin login an HttpOnly, SameSite=Strict cookie", async () => {
    auth.verifyIdToken.mockResolvedValue({ admin: true, auth_time: now() });
    const response = await login('{"idToken":"t"}');
    expect(response.status).toBe(200);
    expect(auth.verifyIdToken).toHaveBeenCalledWith("t", true);
    const cookie = response.headers.get("set-cookie")!;
    expect(cookie).toMatch(/admin_session=session;.*HttpOnly/i);
    expect(cookie).toMatch(/SameSite=strict/i);
  });

  it.each([
    ["no admin claim", { auth_time: now() }, 403],
    ["admin claim is not true", { admin: "true", auth_time: now() }, 403],
    ["an old login", { admin: true, auth_time: now() - 600 }, 401],
  ])("refuses %s", async (_name, token, status) => {
    auth.verifyIdToken.mockResolvedValue(token);
    const response = await login('{"idToken":"t"}');
    expect(response.status).toBe(status);
    expect(response.headers.get("set-cookie")).toBeNull();
  });

  it("refuses invalid tokens and bodies", async () => {
    auth.verifyIdToken.mockRejectedValue(new Error("invalid"));
    for (const body of ['{"idToken":"t"}', "{}", "null", "x"]) {
      const response = await login(body);
      expect(response.status).toBeGreaterThanOrEqual(400);
      expect(response.headers.get("set-cookie")).toBeNull();
    }
  });

  it("logout clears the cookie even when the session is no longer valid", async () => {
    auth.verifySessionCookie.mockRejectedValue(new Error("expired"));
    const response = await DELETE(
      new NextRequest(url, { method: "DELETE", headers: { cookie: "admin_session=old" } }),
    );
    expect(response.status).toBe(200);
    expect(response.headers.get("set-cookie")).toMatch(/admin_session=;.*Max-Age=0/i);
  });
});
