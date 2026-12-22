// BH-10: every admin page and server action verifies the session itself.
import { globSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  requireAdmin: vi.fn(),
  getAdminDb: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth", () => ({ requireAdmin: mocks.requireAdmin }));
vi.mock("@/lib/firebase-admin", () => ({
  getAdminDb: mocks.getAdminDb,
  getAdminStorage: vi.fn(),
}));
vi.mock("next/cache", () => ({
  updateTag: vi.fn(),
  unstable_cache: (fn: unknown) => fn,
}));

const root = new URL("../src/app/admin/", import.meta.url).pathname;
const pages = globSync("**/page.tsx", { cwd: root });

beforeEach(() => {
  vi.clearAllMocks();
  mocks.requireAdmin.mockRejectedValue(new Error("NO_SESSION"));
});

describe("admin guard", () => {
  it("finds the admin pages", () => {
    expect(pages.length).toBeGreaterThanOrEqual(12);
  });

  it.each(pages)("page %s refuses to render without a session", async (file) => {
    const { default: Page } = await import(/* @vite-ignore */ `${root}${file}`);
    await expect(
      (async () => Page({ params: Promise.resolve({ id: "doc-1" }) }))(),
    ).rejects.toThrow("NO_SESSION");
    expect(mocks.getAdminDb).not.toHaveBeenCalled();
  });

  it("every server action refuses to run without a session", async () => {
    const actions = Object.entries(await import("@/app/admin/actions"));
    expect(actions.length).toBeGreaterThanOrEqual(11);
    for (const [name, action] of actions) {
      // Refused by a redirect, or by an error message where text was typed.
      const outcome = await (action as (...args: unknown[]) => Promise<{ error?: string }>)(
        "doc-1",
        {},
        new FormData(),
      ).catch((error: Error) => ({ error: error.message }));
      expect(outcome.error, name).toMatch(/^NO_SESSION$|^Oturumunuz doğrulanamadı/);
    }
    expect(mocks.getAdminDb).not.toHaveBeenCalled();
  });
});
