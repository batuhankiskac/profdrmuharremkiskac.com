// BH-290: the daily statistics document holds real pages only and stays small.
import { beforeEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ set: vi.fn(), getArticles: vi.fn(), getServices: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("firebase-admin/firestore", () => ({ FieldValue: { increment: (n: number) => n } }));
vi.mock("@/lib/firebase-admin", () => ({
  getAdminDb: () => ({ collection: () => ({ doc: () => ({ set: mocks.set }) }) }),
}));
vi.mock("@/lib/content", () => ({
  getArticles: mocks.getArticles,
  getServices: mocks.getServices,
  articlePath: ({ slug }: { slug: string }) => `/makaleler/${slug}`,
  servicePath: ({ slug }: { slug: string }) => `/hizmetler/${slug}`,
}));

import { recordContactEvent } from "@/lib/contact-stats-server";

const click = async (path: string, campaign?: string, day = "2026-12-22") => {
  await recordContactEvent(
    { event: "phone", source: "ads", path, campaign },
    new Date(`${day}T12:00:00Z`),
  );
  return mocks.set.mock.lastCall![0];
};
const page = async (path: string) => decodeURIComponent(Object.keys((await click(path)).pages)[0]);

beforeEach(() => {
  vi.clearAllMocks();
  mocks.getArticles.mockResolvedValue([{ id: "1", slug: "makale" }]);
  mocks.getServices.mockResolvedValue([{ id: "2", slug: "hizmet" }]);
});

it("counts real pages one by one and everything else together", async () => {
  for (const path of ["/", "/iletisim", "/videolar", "/makaleler/makale", "/hizmetler/hizmet"]) {
    expect(await page(path)).toBe(path);
  }
  expect(await page("/iletisim/")).toBe("/iletisim");
  expect(await page("/makaleler/yok")).toBe("/diğer");
  expect(await page("/abc")).toBe("/diğer");
});

it("still counts the click when the lists cannot be read", async () => {
  mocks.getArticles.mockRejectedValue(new Error("down"));
  expect(await page("/iletisim")).toBe("/iletisim");
  expect(await page("/hizmetler/hizmet")).toBe("/diğer");
});

it("limits the number of unknown campaigns per day, never the named ones", async () => {
  const stored = async (id: string, day?: string) => Boolean((await click("/", id, day)).campaigns);
  for (let i = 0; i < 100; i++) expect(await stored(String(1000 + i))).toBe(true);
  expect(await stored("5000")).toBe(false);
  expect(await stored("1000")).toBe(true);
  expect(await stored("24339297304")).toBe(true);
  expect(await stored("5000", "2026-12-23")).toBe(true);
});
