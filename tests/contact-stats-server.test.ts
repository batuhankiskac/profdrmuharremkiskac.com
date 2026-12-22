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

const record = async (payload: Parameters<typeof recordContactEvent>[0], at = "2026-12-22T12:00:00Z") => {
  await recordContactEvent(payload, new Date(at));
  return mocks.set.mock.lastCall![0];
};

it("counts a view per real page, without visit totals or campaign", async () => {
  const data = await record({ event: "view", source: "ads", campaign: "24339297304", path: "/makaleler/makale" });
  expect(data).toEqual({ date: "2026-12-22", views: { "%2Fmakaleler%2Fmakale": 1 } });
});

it("puts views of unknown addresses under one key", async () => {
  for (const path of ["/makaleler/yok", "/abc", "/x/y/z"]) {
    const data = await record({ event: "view", source: "direct", path });
    expect(Object.keys(data.views)).toEqual([encodeURIComponent("/diğer")]);
  }
});

it("stores the entry page of a visit with its source and the hour (Istanbul)", async () => {
  const data = await record(
    { event: "landing", source: "organic", path: "/makaleler/makale" },
    "2026-12-22T21:30:00Z",
  );
  expect(data.entries).toEqual({ "%2Fmakaleler%2Fmakale": { organic: 1 } });
  expect(data.hours).toEqual({ "00": { landing: 1 } });
  expect(data.totals).toEqual({ "organic.landing": 1 });
});

it("credits a click to the entry page, and keeps unknown entries bounded", async () => {
  const data = await record({
    event: "whatsapp",
    source: "organic",
    path: "/iletisim",
    entry: "/makaleler/makale",
  });
  expect(data.entries).toEqual({ "%2Fmakaleler%2Fmakale": { whatsapp: 1 } });
  expect(data.hours).toEqual({ "15": { whatsapp: 1 } });
  const other = await record({ event: "phone", source: "ads", path: "/", entry: "/uydurma-adres" });
  expect(Object.keys(other.entries)).toEqual([encodeURIComponent("/diğer")]);
});

it("an old click without entry page is still counted", async () => {
  const data = await record({ event: "phone", source: "ads", path: "/iletisim" });
  expect(data.totals).toEqual({ "ads.phone": 1 });
  expect(data).not.toHaveProperty("entries");
});

it("counts the event even when the page lists cannot be read", async () => {
  mocks.getArticles.mockRejectedValue(new Error("down"));
  const data = await record({ event: "view", source: "direct", path: "/hakkinda" });
  expect(data.views).toEqual({ "%2Fhakkinda": 1 });
});
