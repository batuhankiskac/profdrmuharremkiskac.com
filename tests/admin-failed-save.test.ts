// BH-100: a failed save must report an error instead of throwing or redirecting,
// because both replace the form and the text typed into it.
import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ getAdminDb: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth", () => ({
  requireAdmin: async () => {
    throw new Error("NEXT_REDIRECT");
  },
}));
vi.mock("@/lib/firebase-admin", () => ({
  getAdminDb: mocks.getAdminDb,
  getAdminStorage: vi.fn(),
}));
vi.mock("next/cache", () => ({ updateTag: vi.fn() }));

import * as actions from "@/app/admin/actions";
import { settle } from "@/components/admin/settle";
import { proxy } from "@/proxy";

afterEach(() => vi.clearAllMocks());

describe("BH-100 failed saves keep the form", () => {
  it.each([
    ["createArticle", () => actions.createArticle({}, new FormData())],
    ["updateArticle", () => actions.updateArticle("a", {}, new FormData())],
    ["createService", () => actions.createService({}, new FormData())],
    ["updateService", () => actions.updateService("a", {}, new FormData())],
    ["createVideo", () => actions.createVideo({}, new FormData())],
    ["rejectArticleAction", () => actions.rejectArticleAction({}, new FormData())],
  ])("%s returns an error when the session has ended", async (_name, run) => {
    expect((await run()).error).toMatch(/oturum/i);
    expect(mocks.getAdminDb).not.toHaveBeenCalled();
  });

  it("a lost connection becomes an error message", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const state = await settle(async () => {
      throw new TypeError("Failed to fetch");
    });
    expect(state.error).toMatch(/bağlantı/i);
    // BH-311: a new record may be stored although the answer was lost.
    expect(state.error).toMatch(/yeni sekmede listeyi kontrol edin/);
    // After a new deployment only a reload helps (BH-184).
    expect(state.error).toMatch(/kopyalayıp sayfayı yenileyin/);
  });

  it("the redirect after a successful save still happens", async () => {
    const redirectError = Object.assign(new Error("NEXT_REDIRECT"), {
      digest: "NEXT_REDIRECT;push;/admin/makaleler;307;",
    });
    await expect(
      settle(async () => {
        throw redirectError;
      }),
    ).rejects.toBe(redirectError);
  });

  it("the proxy lets a form submission without a cookie reach its action", () => {
    const url = "https://profdrmuharremkiskac.com/admin/makaleler/ekle";
    const submit = proxy(
      new NextRequest(url, { method: "POST", headers: { "next-action": "abc" } }),
    );
    expect(submit.headers.get("location")).toBeNull();
    expect(proxy(new NextRequest(url)).headers.get("location")).toContain("/login");
    // Only submissions: a page request cannot use the header to skip the redirect.
    expect(
      proxy(new NextRequest(url, { headers: { "next-action": "abc" } })).headers.get("location"),
    ).toContain("/login");
  });
});
